import { useContext, useRef, useState, type ComponentProps } from "react";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useRefusal, useTyping, useValidity } from "../internal/typing.js";
import { formatColor, formatHex, parseColor, type ColorFormat } from "./color.js";
import { ColorSwatch } from "./ColorSwatch.js";
import { ColorContext } from "./state.js";
import { colorFieldMessages } from "./messages.js";

export interface ColorFieldProps extends Omit<ComponentProps<"input">, "value" | "defaultValue" | "size" | "type"> {
  /** The colour as hex ("#336791", "#33679180" with alpha), "" for none. Inside a ColorPicker, the picker's. */
  value?: string;
  defaultValue?: string;
  /** Called with the hex as soon as the text is a colour (and "" when it is cleared). */
  onValueChange?: (value: string) => void;
  /** How the text writes the colour once tidied (on blur, Enter or paste): hex (default), rgb() or hsl(). Any of them
   * can be typed. */
  format?: ColorFormat;
  /** Keeps a typed alpha (default true); false makes every colour opaque. */
  alpha?: boolean;
  /** The swatch before the text (default true). */
  swatch?: boolean;
  size?: "md" | "sm";
  /** The message while the text isn't a colour. */
  invalidMessage?: string;
}

const PLACEHOLDER: Record<ColorFormat, string> = { hex: "#336791", rgb: "rgb(51, 103, 145)", hsl: "hsl(207, 48%, 38%)" };

/** Pasted CSS, cleaned to its value: `color: #fff;`, `"#336791"`, `rgb(…) !important`. */
export function cleanColorText(text: string): string {
  return text
    .trim()
    .replace(/^[a-z-]+\s*:\s*/i, "")
    .replace(/\s*!important\s*;?$/i, "")
    .replace(/;+$/, "")
    .trim()
    .replace(/^(["'`])(.*)\1$/, "$2")
    .trim();
}

/**
 * A text box for a colour, with a swatch of it: types hex (with or without "#", 3–8 digits), rgb() or hsl(), and a
 * pasted CSS declaration ("color: #fff;") is cleaned to its value. The value (hex) follows as soon as the text is a
 * colour; on blur, Enter or paste the text is tidied to `format`. Text that isn't a colour is a constraint error, so a
 * Field shows it after blur or submit. `name` submits the hex (a hidden input); a native form reset puts back the first
 * value.
 */
export function ColorField({
  value: valueProp, defaultValue = "", onValueChange, format = "hex", alpha = true, swatch = true, size, invalidMessage, className, style,
  placeholder, name, form, onBlur, onKeyDown, onPaste, onChange, ref, ...rest
}: ColorFieldProps) {
  const m = useMessages(colorFieldMessages);
  const ctx = useFieldContext();
  const field = useFieldControl(rest);
  const shared = useContext(ColorContext);
  const [own, setOwn] = useControllable(valueProp, defaultValue, onValueChange);
  const value = shared ? shared.hex : own;
  const [initial] = useState(() => valueProp ?? defaultValue);
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const announce = useRef(false);
  const [blurred, setBlurred] = useState(false);

  const show = (hex: string) => {
    const c = hex ? parseColor(hex) : null;
    return c ? formatColor(c, format) : "";
  };
  /** Text → hex: "" for empty, null when it isn't a colour. */
  const read = (t: string): string | null => {
    const s = cleanColorText(t);
    if (!s) return "";
    const c = parseColor(s);
    return c ? formatHex(alpha ? c : { ...c, a: 1 }) : null;
  };
  const [text, setText] = useState(() => show(value));
  const message = read(text) === null ? invalidMessage ?? m.invalid : "";

  // A value set from outside (a picker's area being dragged) rewrites the text, unless the text already means it.
  const [seen, setSeen] = useState({ value, format });
  if (seen.value !== value || seen.format !== format) {
    setSeen({ value, format });
    if (read(text) !== formatHex(parseColor(value) ?? { r: 0, g: 0, b: 0, a: 0 }) || seen.format !== format) setText(show(value));
  }
  const setValue = (hex: string) => {
    // A picker always has a colour: clearing the text leaves it as it is.
    if (shared) return hex && shared.setHex(hex);
    offer(hex);
    setOwn(hex);
  };
  const offer = useRefusal(value, (a, b) => a === b, () => setText(show(value)), announce);
  useValidity(input, message, announce);
  useTyping(input, (raw, el) => {
    el.setCustomValidity(read(raw) === null ? invalidMessage ?? m.invalid : "");
    setText(raw);
    const v = read(raw);
    if (v !== null && v !== value) setValue(v);
  });
  /** Tidies the text to `format` (blur, Enter): the picker hears of the colour once here. */
  const tidy = () => {
    const v = read(text);
    if (v && show(v) !== text) setText(show(v));
    shared?.commit();
  };
  useFormReset(input, () => {
    if (shared) return;
    setBlurred(false);
    setText(show(initial));
    if (value !== initial) setValue(initial);
  });

  return (
    <div
      className={cx("field-control field-box color-field", size === "sm" && "control-sm", className)}
      style={style}
      onMouseDown={(e) => {
        if ((e.target as Element).closest("input, button")) return;
        e.preventDefault();
        input.current?.focus();
      }}
    >
      {swatch && <ColorSwatch color={read(text) ?? value} size="sm" className="color-field-swatch" aria-hidden />}
      <input
        type="text"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder ?? PLACEHOLDER[format]}
        {...rest}
        {...field}
        form={form}
        ref={inputRef}
        className="field-input"
        aria-invalid={field["aria-invalid"] ?? ((!ctx && blurred && !!message) || undefined)}
        value={text}
        onChange={onChange ?? (() => {})} // typing is handled by useTyping
        onBlur={(e) => {
          onBlur?.(e);
          setBlurred(true);
          tidy();
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.key === "Enter") tidy();
        }}
        onPaste={(e) => {
          onPaste?.(e);
          if (e.defaultPrevented || rest.readOnly) return;
          // A pasted colour replaces the text, tidied ("color: #FFF;" → "#ffffff").
          const v = read(e.clipboardData.getData("text"));
          if (!v) return;
          e.preventDefault();
          announce.current = true;
          setText(show(v));
          if (v !== value) setValue(v);
          shared?.commit();
        }}
      />
      {name && !shared && <input type="hidden" name={name} form={form} value={value} disabled={field.disabled} />}
    </div>
  );
}
