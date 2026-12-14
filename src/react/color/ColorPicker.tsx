import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable, useOpenState } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { Popover } from "../popover/index.js";
import { SegmentedControl } from "../tabs/index.js";
import { formatColor, parseColor, type ColorFormat } from "./color.js";
import { ColorArea } from "./ColorArea.js";
import { ColorField } from "./ColorField.js";
import { ColorSlider } from "./ColorSlider.js";
import { ColorSwatch } from "./ColorSwatch.js";
import { ColorSwatchPicker, type ColorSwatchOption } from "./ColorSwatchPicker.js";
import { ColorContext, DEFAULT_COLOR, useColorState } from "./state.js";
import { colorPickerMessages } from "./messages.js";

export interface ColorPickerProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children" | "ref"> {
  /** The colour as hex: "#rrggbb", or "#rrggbbaa" when it isn't opaque (default "#336791"). */
  value?: string;
  defaultValue?: string;
  /** Called with the hex on every change (while dragging too). */
  onValueChange?: (value: string) => void;
  /** The value once a gesture ends: a drag released, a key step, a typed colour tidied, a swatch picked. */
  onValueCommit?: (value: string) => void;
  /** An opacity slider in the panel (the value then carries alpha). */
  alpha?: boolean;
  /** How the panel's text field and the trigger write the colour (default "hex"); the panel switches it. */
  format?: ColorFormat;
  defaultFormat?: ColorFormat;
  onFormatChange?: (format: ColorFormat) => void;
  /** The formats the switch offers (default all three; one hides the switch). */
  formats?: ColorFormat[];
  /** Colours to pick from at the foot of the panel. */
  swatches?: (string | ColorSwatchOption)[];
  /** Submits the hex with a form (a hidden input). */
  name?: string;
  form?: string;
  disabled?: boolean;
  size?: "md" | "sm";
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The panel's own content instead of the default (area, hue, opacity, field, swatches): `ColorPicker.Area`,
   * `ColorPicker.Slider`, `ColorPicker.Field`, `ColorPicker.Swatches` take the picker's colour. */
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const FORMATS: ColorFormat[] = ["hex", "rgb", "hsl"];
const CHEVRON = (
  <svg className="color-picker-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
);

/**
 * A colour picker: a trigger showing the colour (a swatch and its text) that opens a panel with a saturation/brightness
 * area, a hue slider, an optional opacity slider, a text field (hex, rgb() or hsl(), switchable) and optional swatches.
 * The parts share one state, so a hue turned while the colour is black or grey is kept. The value is hex ("#rrggbbaa"
 * with alpha); `name` submits it and a native form reset puts back the first one. In a Field its label names the
 * trigger with the colour. On a phone the panel is a bottom sheet.
 */
function ColorPickerRoot(props: ColorPickerProps) {
  const m = useMessages(colorPickerMessages);
  const {
    value, defaultValue, onValueChange, onValueCommit, alpha = false, format: formatProp, defaultFormat = "hex", onFormatChange, formats = FORMATS,
    swatches, name, form, disabled, size, open: openProp, defaultOpen, onOpenChange, children, className, style, ref,
    id, "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy, ...rest
  } = props;
  const field = useFieldControl({ id, "aria-describedby": describedBy, disabled });
  const fieldLabel = useFieldContext()?.labelId;
  const root = useRef<HTMLDivElement>(null);
  const color = useColorState(value, defaultValue, onValueChange, root, { fallback: DEFAULT_COLOR, onCommit: onValueCommit });
  const [format, setFormat] = useControllable(formatProp, defaultFormat, onFormatChange);
  const off = !!field.disabled;
  const [open, setOpen] = useOpenState(off ? false : openProp, defaultOpen ?? false, onOpenChange);
  const valueId = useId(), selfId = useId();
  const parsed = parseColor(color.hex);
  const text = parsed ? formatColor(parsed, format) : "";

  // Each open starts on the area (the panel remounts as it opens, before its marked control takes the focus).
  const [gen, setGen] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    let stale = false;
    const before = (e: Event) => {
      if ((e as ToggleEvent).newState !== "open") stale = true;
      else if (stale) {
        stale = false;
        queueMicrotask(() => flushSync(() => setGen((g) => g + 1)));
      }
    };
    el.addEventListener("beforetoggle", before);
    return () => el.removeEventListener("beforetoggle", before);
  }, []);

  const named = labelledBy ?? fieldLabel;
  const body = children ?? (
    <>
      <ColorArea />
      <ColorSlider channel="hue" />
      {alpha && <ColorSlider channel="alpha" />}
      <div className="color-picker-row">
        {formats.length > 1 && (
          <SegmentedControl size="sm" aria-label={m.format} value={format} onValueChange={(f) => setFormat(f as ColorFormat)} options={formats.map((f) => ({ value: f, label: f.toUpperCase() }))} />
        )}
        <ColorField aria-label={m.value} format={format} alpha={alpha} size="sm" swatch={false} />
      </div>
      {swatches && swatches.length > 0 && <ColorSwatchPicker aria-label={m.swatches} colors={swatches} size="sm" />}
    </>
  );

  return (
    <div ref={root} className={cx("color-picker", className)} style={style} data-disabled={off || undefined} {...rest}>
      <Popover
        ref={panel}
        open={open}
        onOpenChange={setOpen}
        align="start"
        aria-label={m.dialog}
        className="color-picker-panel"
        trigger={(p) => (
          <ButtonRef
            {...p}
            buttonRef={ref}
            id={field.id}
            className={cx("field-control color-picker-trigger", size === "sm" && "control-sm")}
            disabled={off}
            aria-labelledby={`${named ?? selfId} ${valueId}`}
            aria-describedby={field["aria-describedby"]}
          >
            <ColorSwatch color={color.hex} size={size === "sm" ? "sm" : "md"} aria-hidden />
            <span id={valueId} className="color-picker-value">{text}</span>
            {CHEVRON}
            {!named && <span id={selfId} hidden>{ariaLabel ?? m.label}</span>}
          </ButtonRef>
        )}
        content={
          <ColorContext key={gen} value={{ ...color, inPicker: true }}>
            <div className="color-picker-body">{body}</div>
          </ColorContext>
        }
      />
      {name && <input type="hidden" name={name} form={form} value={color.hex} disabled={off} />}
    </div>
  );
}

/** The trigger: a button that takes Popover's props and ref along with the picker's own ref. */
function ButtonRef({ buttonRef, ref, ...rest }: ComponentProps<"button"> & { buttonRef?: Ref<HTMLButtonElement> }) {
  const merged = useMergedRefs(ref, buttonRef);
  return <button type="button" ref={merged} {...rest} />;
}

export const ColorPicker = Object.assign(ColorPickerRoot, { Area: ColorArea, Slider: ColorSlider, Field: ColorField, Swatches: ColorSwatchPicker, Swatch: ColorSwatch });
