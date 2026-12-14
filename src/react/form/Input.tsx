import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentProps, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "../button/index.js";
import { cx } from "../internal/cx.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { isKey } from "../internal/keys.js";
import { useIsMac } from "../internal/platform.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { setNativeValue, useFieldContext, useFieldControl } from "./Field.js";
import { plainNumber } from "./number.js";
import { numberInputMessages, passwordInputMessages, searchInputMessages, textareaMessages } from "./messages.js";

const icon = (d: string[]) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d.map((p) => <path key={p} d={p} />)}
  </svg>
);
const SEARCH = icon(["M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "m21 21-4.3-4.3"]);
const CLEAR = icon(["M18 6 6 18", "m6 6 12 12"]);
const MINUS = icon(["M5 12h14"]);
const PLUS = icon(["M5 12h14", "M12 5v14"]);
const WARN = icon(["m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3", "M12 9v4", "M12 17h.01"]);
const EYE = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
    <circle cx="12" cy="12" r="3" />
    <path className="eye-cut" pathLength={1} d="m3 3 18 18" />
    <path className="eye-slash" pathLength={1} d="m3 3 18 18" />
  </svg>
);

/** Buttons inside a box keep the focus in its input, so blur checks and caps state don't fire. */
const keepFocus = (e: MouseEvent) => e.preventDefault();

type Size = "md" | "sm";
interface BoxProps { size: Size; className?: string; style?: CSSProperties; kind?: string; filled?: boolean; children: ReactNode }
/** The one control box around a bare input, its adornments and buttons. Clicking its padding focuses the input. */
function Box({ size, className, style, kind, filled, children }: BoxProps) {
  return (
    <div
      className={cx("field-control field-box", kind, size === "sm" && "control-sm", className)}
      style={style}
      data-filled={filled || undefined}
      onMouseDown={(e) => {
        if ((e.target as Element).closest("input, button")) return;
        e.preventDefault();
        e.currentTarget.querySelector("input")?.focus();
      }}
    >
      {children}
    </div>
  );
}
const affix = (n: ReactNode) => (n == null || n === false ? null : <span className="field-affix">{n}</span>);

export interface InputProps extends Omit<ComponentProps<"input">, "size" | "prefix"> {
  size?: Size;
  /** Shown inside the box before the text ("https://", "₩"). */
  prefix?: ReactNode;
  /** Shown inside the box after the text ("MB", "개"). */
  suffix?: ReactNode;
}

/** A text input in the field box. `className` and `style` go to the box when there are adornments. */
export function Input({ size = "md", prefix, suffix, className, style, ...rest }: InputProps) {
  const field = useFieldControl(rest);
  if (prefix == null && suffix == null) return <input className={cx("field-control", size === "sm" && "control-sm", className)} style={style} {...rest} {...field} />;
  return (
    <Box size={size} className={className} style={style}>
      {affix(prefix)}
      <input className="field-input" {...rest} {...field} />
      {affix(suffix)}
    </Box>
  );
}

export interface TextareaProps extends ComponentProps<"textarea"> {
  /** Shows a "n / limit" counter (warning from 80%, danger past it); past the limit the field is invalid. Typing isn't cut off. */
  limit?: number;
  /** The constraint message past the limit. */
  limitMessage?: (over: number, limit: number) => string;
  /** Grows with its text between these row counts (eased), then scrolls. */
  minRows?: number;
  maxRows?: number;
}

const tone = (n: number, limit?: number) => (!limit ? undefined : n > limit ? "danger" : n >= limit * 0.8 ? "warning" : undefined);

/** A textarea that grows with its text. Inside a Field its counter sits at the end of the label row. */
export function Textarea(props: TextareaProps) {
  const m = useMessages(textareaMessages);
  const { limit, limitMessage = m.limit, minRows = 3, maxRows = 10, className, onChange, ref, ...rest } = props;
  const ctx = useFieldContext();
  const field = useFieldControl(rest);
  const el = useRef<HTMLTextAreaElement>(null);
  const elRef = useMergedRefs(el, ref);
  const mirror = useRef<HTMLTextAreaElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const [ownLength, setOwnLength] = useState(() => String(rest.defaultValue ?? "").length);
  const length = rest.value !== undefined ? String(rest.value).length : ownLength;
  const message = limit && length > limit ? limitMessage(length - limit, limit) : "";

  // Measured on a hidden twin: setting the live element to `auto` to measure would restart its height transition.
  const grow = () => {
    const t = el.current, m = mirror.current;
    if (!t || !m) return;
    const cs = getComputedStyle(t);
    const line = parseFloat(cs.lineHeight) || 22;
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const border = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    m.style.width = `${t.offsetWidth}px`;
    m.value = t.value || " ";
    const content = m.scrollHeight + border;
    const max = maxRows * line + pad + border;
    t.style.height = `${Math.min(max, Math.max(minRows * line + pad + border, content))}px`;
    t.style.overflowY = content > max ? "auto" : "hidden";
  };
  useLayoutEffect(() => {
    grow();
    el.current?.setCustomValidity(message);
  });
  // A form reset puts the text back to its default: the count (and with it the constraint) and the height follow it.
  useFormReset(el, () => {
    if (el.current) setOwnLength(el.current.value.length);
    grow();
  });
  const growRef = useRef(grow);
  growRef.current = grow;
  // Re-measured whenever the box changes width (a late stylesheet, a resize) and once fonts load. Height changes are
  // grow()'s own and are skipped, so it never loops.
  useEffect(() => {
    const t = el.current;
    if (!t) return;
    let alive = true, w = -1;
    document.fonts?.ready.then(() => alive && growRef.current());
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
      if (t.offsetWidth !== w) { w = t.offsetWidth; growRef.current(); }
    }) : null;
    ro?.observe(t);
    return () => { alive = false; ro?.disconnect(); };
  }, []);

  // The counter gives a small pop when it changes tone (normal → warning → danger).
  const t = tone(length, limit);
  const was = useRef(t);
  useEffect(() => {
    if (was.current !== t && count.current && !reducedMotion()) animateOnce(count.current, "pop", [{ scale: 1.18 }, { scale: 1 }], { duration: duration("--dur-slow"), easing: easing("--ease-spring") });
    was.current = t;
  }, [t]);

  const counter = limit ? <span ref={count} className="field-count" data-tone={t} aria-hidden>{length} / {limit}</span> : null;
  return (
    <>
      <textarea
        ref={elRef}
        className={cx("field-control field-textarea", className)}
        rows={minRows}
        onChange={(e) => {
          setOwnLength(e.target.value.length);
          e.target.setCustomValidity(limit && e.target.value.length > limit ? limitMessage(e.target.value.length - limit, limit) : "");
          onChange?.(e);
        }}
        {...rest}
        {...field}
      />
      <textarea ref={mirror} className={cx("field-control field-textarea field-mirror", className)} rows={1} tabIndex={-1} aria-hidden readOnly />
      {counter && (ctx?.aside ? createPortal(counter, ctx.aside) : <span className="field-hint">{counter}</span>)}
    </>
  );
}

export interface SearchInputProps extends Omit<InputProps, "type" | "prefix" | "suffix"> {
  /** ⌘K / Ctrl+K anywhere, and "/" outside text fields, focus this search. Off by default (one per page). */
  shortcut?: boolean;
  clearLabel?: string;
  /** Runs after the clear button or Escape empties the field. */
  onClear?: () => void;
}

/**
 * A search field: the clear button pops in once there is text; Escape clears (or leaves an empty field). Outside a Field,
 * without aria-label, aria-labelledby or a <label> of its own, it is named "검색" / "Search" (a placeholder is
 * not a name).
 */
export function SearchInput(props: SearchInputProps) {
  const m = useMessages(searchInputMessages);
  const { size = "md", shortcut, clearLabel = m.clear, onClear, placeholder = m.placeholder, className, style, onChange, onKeyDown, ref, ...rest } = props;
  const field = useFieldControl(rest);
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const inField = !!useFieldContext();
  // A <label for> or a wrapping <label> is only known once the input is in the document.
  const [labelled, setLabelled] = useState(false);
  useLayoutEffect(() => setLabelled(!!input.current?.labels?.length), []);
  const named = inField || labelled || !!rest["aria-labelledby"];
  const [own, setOwn] = useState(() => String(rest.defaultValue ?? "") !== "");
  const filled = rest.value !== undefined ? String(rest.value) !== "" : own;
  const mac = useIsMac();
  // A form reset puts the text back to its default; the clear button follows.
  useFormReset(input, () => input.current && setOwn(input.current.value !== ""));

  // Read-only or disabled text is not the user's to clear: no clear button, and Escape only leaves.
  const locked = !!(rest.readOnly || field.disabled);
  const clear = () => {
    if (!input.current || input.current.readOnly || input.current.disabled) return;
    setNativeValue(input.current, "");
    onClear?.();
  };

  useEffect(() => {
    if (!shortcut) return;
    const key = (e: globalThis.KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const t = e.target as Element | null;
      const typing = !!t?.closest?.("input, textarea, select, [role=combobox], [contenteditable]");
      if (e.defaultPrevented) return; // another listener (a CommandPalette) took it
      if ((mod && isKey(e, "k")) || (e.key === "/" && !mod && !e.altKey && !typing)) {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [shortcut]);

  return (
    <Box size={size} kind="field-search" className={className} style={style} filled={filled}>
      {SEARCH}
      <input
        ref={inputRef}
        type="search"
        className="field-input"
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        aria-keyshortcuts={shortcut ? "Meta+K Control+K /" : undefined}
        onChange={(e) => {
          setOwn(e.target.value !== "");
          onChange?.(e);
        }}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          onKeyDown?.(e);
          // Escape during an IME composition cancels the composition; it must not clear the field too.
          if (e.defaultPrevented || e.key !== "Escape" || e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.currentTarget.value && !e.currentTarget.readOnly) {
            e.preventDefault();
            clear();
          } else e.currentTarget.blur();
        }}
        {...rest}
        {...field}
        aria-label={rest["aria-label"] ?? (named ? undefined : m.label)}
      />
      <span className="field-trail">
        {shortcut && <kbd aria-hidden>{mac ? "⌘K" : "Ctrl K"}</kbd>}
        <IconButton
          size="xs"
          className="field-clear"
          label={clearLabel}
          icon={CLEAR}
          tabIndex={-1}
          aria-hidden={!filled || locked || undefined}
          disabled={locked}
          onMouseDown={keepFocus}
          onClick={() => {
            clear();
            input.current?.focus();
          }}
        />
      </span>
    </Box>
  );
}

export interface PasswordInputProps extends Omit<InputProps, "type" | "suffix"> {
  /** Name of the reveal toggle (it is a toggle button: aria-pressed says whether the text is shown). */
  revealLabel?: string;
  /** Shown under the box while Caps Lock is on and the field has focus. */
  capsLockMessage?: ReactNode;
}

/** A password field with a reveal toggle (the caret stays where it was) and a Caps Lock warning. */
export function PasswordInput(props: PasswordInputProps) {
  const m = useMessages(passwordInputMessages);
  const { size = "md", prefix, revealLabel = m.reveal, capsLockMessage = m.capsLock, className, style, onKeyDown, onKeyUp, onBlur, ref, ...rest } = props;
  const field = useFieldControl(rest);
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  // Each time the warning turns on its text is a new node, so the status region announces it again.
  const [capsTimes, setCapsTimes] = useState(0);
  const caret = useRef<[number | null, number | null] | null>(null);
  // Switching the type can reset the selection; put it back where it was.
  useLayoutEffect(() => {
    const el = input.current, c = caret.current;
    caret.current = null;
    if (el && c && document.activeElement === el) el.setSelectionRange(c[0], c[1]);
  }, [shown]);
  const track = (e: KeyboardEvent<HTMLInputElement>) => {
    const on = !!e.getModifierState?.("CapsLock");
    if (on && !caps) setCapsTimes((n) => n + 1);
    setCaps(on);
  };
  return (
    <>
      <Box size={size} className={className} style={style}>
        {affix(prefix)}
        <input
          ref={inputRef}
          type={shown ? "text" : "password"}
          className="field-input"
          spellCheck={false}
          onKeyDown={(e) => { track(e); onKeyDown?.(e); }}
          onKeyUp={(e) => { track(e); onKeyUp?.(e); }}
          onBlur={(e) => { setCaps(false); onBlur?.(e); }}
          {...rest}
          {...field}
        />
        <IconButton
          size="xs"
          className="field-eye"
          label={revealLabel}
          icon={EYE}
          aria-pressed={shown}
          disabled={field.disabled}
          onMouseDown={keepFocus}
          onClick={() => {
            const el = input.current;
            caret.current = el ? [el.selectionStart, el.selectionEnd] : null;
            setShown((s) => !s);
          }}
        />
      </Box>
      <div className="field-reveal" data-open={caps || undefined} data-tone="warning">
        <div role="status"><p key={capsTimes}>{WARN}{capsLockMessage}</p></div>
      </div>
    </>
  );
}

export interface NumberInputProps extends Omit<InputProps, "type" | "value" | "defaultValue" | "min" | "max" | "step"> {
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  decrementLabel?: string;
  incrementLabel?: string;
  /** The constraint message for a value outside min–max, or not a number. */
  rangeMessage?: (min?: number, max?: number) => string;
}

const never = () => () => {};
/** An iPhone (not an iPad, whose number pad has a minus key); false on the server and in the hydrating render. */
const useIsIPhone = () => useSyncExternalStore(never, () => /iPhone|iPod/.test(navigator.userAgent), () => false);
const decimals = (n: number) => (String(n).split(".")[1] ?? "").length;

/**
 * A number field (role spinbutton) with steppers: press and hold repeats, faster after eight steps, and stops at the
 * limit. ↑/↓ step (Shift ×10), Home/End jump to min/max. Each change ticks the value in from the side it moves toward.
 *
 * Typing takes the input locale's (LocaleProvider, else ko-KR) digit grouping and decimal sign: "1,234.5" in ko and
 * en, "1.234,5" in de. A lone "." is always the decimal point, and a fractional step also takes a comma as one ("1,5").
 * The text stays as typed until the field loses focus, then reads as a plain number ("1234.5"); the form gets the
 * plain number either way.
 */
export function NumberInput(props: NumberInputProps) {
  const m = useMessages(numberInputMessages);
  const {
    size = "md", prefix, suffix, value: valueProp, defaultValue = null, onValueChange, min, max, step = 1, decrementLabel = m.decrement, incrementLabel = m.increment,
    rangeMessage = m.range, className, style, onChange, onKeyDown, onBlur, ref, ...rest
  } = props;
  const field = useFieldControl(rest);
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const hold = useRef(0);
  const locale = useIntlLocale();
  const fractional = step % 1 !== 0;
  /** The text as a plain number string ("1,234.5" → "1234.5"), or null when it isn't one. */
  const plain = (t: string) => plainNumber(t, locale, fractional);
  const parse = (t: string) => {
    const p = plain(t);
    return p == null ? null : Number(p);
  };
  // NaN (an owner's `Number("")`) is no number: an empty box. Left as is it never equals itself, so the "changed from
  // outside" check below would set state on every render.
  const value = valueProp != null && Number.isNaN(valueProp) ? null : valueProp;
  const iPhone = useIsIPhone();
  const [text, setText] = useState(() => (value ?? defaultValue)?.toString() ?? "");
  const [initial] = useState(() => (value !== undefined ? value : defaultValue));
  // Set by each change of the text: once the owner has had its say, a controlled value that didn't follow puts its own
  // text back (like a controlled native input), so the box never shows or submits a number the owner refused.
  const asked = useRef(false);
  // A controlled value that changes from outside (a revert) replaces the text unless it already reads as that number.
  const [seen, setSeen] = useState(value);
  if (!Object.is(value, seen)) {
    setSeen(value);
    if (value !== undefined && parse(text) !== value) setText(value?.toString() ?? "");
  }
  const n = parse(text);
  const error = (t: string) => {
    const v = parse(t);
    if (t.trim() === "") return "";
    return v == null || (min != null && v < min) || (max != null && v > max) ? rangeMessage(min, max) : "";
  };
  useLayoutEffect(() => input.current?.setCustomValidity(error(text)));
  useLayoutEffect(() => {
    if (!asked.current) return;
    asked.current = false;
    if (value !== undefined && parse(text) !== value) setText(value?.toString() ?? "");
  });
  useEffect(() => () => clearTimeout(hold.current), []);
  // The form gets the plain number ("1234.5"), also when it is sent before the field loses focus (Enter, a script).
  useEffect(() => {
    const el = input.current, form = el?.form;
    if (!el || !form) return;
    const send = (e: Event) => {
      const p = plain(el.value);
      if (!el.name || el.disabled || p == null || p === el.value) return;
      const data = (e as FormDataEvent).formData;
      const all = data.getAll(el.name);
      const i = all.indexOf(el.value);
      if (i < 0) return;
      all[i] = p;
      data.delete(el.name);
      for (const v of all) data.append(el.name, v);
    };
    form.addEventListener("formdata", send);
    return () => form.removeEventListener("formdata", send);
  });
  // A form reset brings back the first value (a controlled field asks for it through onValueChange). The browser alone
  // would keep the current text: React keeps the value attribute equal to it.
  useFormReset(input, () => {
    if (text === (initial?.toString() ?? "")) return;
    asked.current = true;
    setText(initial?.toString() ?? "");
    onValueChange?.(initial ?? null);
  });

  const clamp = (v: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
  const tick = (dir: number) => {
    if (input.current && !reducedMotion())
      animateOnce(input.current, "tick", [{ translate: `0 ${dir * 7}px`, opacity: 0.2 }, { translate: "0 0", opacity: 1 }], { duration: duration("--dur"), easing: easing("--ease-out"), fill: "backwards" });
  };
  /** One step; false when it changed nothing (at a limit). */
  const stepBy = (dir: number, by = 1) => {
    const el = input.current;
    if (!el || field.disabled || el.readOnly) return false;
    const typed = parse(el.value);
    // An empty box counts as 0, as a native number input does; when 0 is out of range the first step lands on the
    // nearest limit (↑ with min 5 is 5, not 6).
    const cur = typed ?? 0;
    const next = typed == null && clamp(0) !== 0
      ? clamp(0)
      // Kept to the finest of step, min and the current value (step 1 from 2.5 is 3.5, not 4), without float noise.
      : Number(clamp(cur + dir * step * by).toFixed(Math.max(decimals(step), decimals(min ?? 0), decimals(cur))));
    if (String(next) === el.value) return false;
    setNativeValue(el, String(next));
    tick(dir);
    return true;
  };
  const stop = () => clearTimeout(hold.current);
  const stepper = (dir: number, label: string, icn: ReactNode, off: boolean) => (
    <IconButton
      size="xs"
      label={label}
      icon={icn}
      tabIndex={-1}
      aria-disabled={off || undefined}
      disabled={field.disabled}
      onMouseDown={keepFocus}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        input.current?.focus({ preventScroll: true });
        e.currentTarget.setPointerCapture?.(e.pointerId);
        stop();
        let count = 0;
        // Hold: one step now, a pause, then repeats that speed up after eight steps; stops at the limit.
        const again = () => {
          if (!stepBy(dir)) return;
          count++;
          hold.current = window.setTimeout(again, count < 8 ? 90 : 40);
        };
        if (stepBy(dir)) hold.current = window.setTimeout(again, 400);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      // A keyboard or assistive-technology click (no pointer) steps once.
      onClick={(e) => { if (e.detail === 0) stepBy(dir); }}
    />
  );

  return (
    <Box size={size} kind="field-number" className={className} style={style}>
      {affix(prefix)}
      <input
        ref={inputRef}
        className="field-input"
        // A field that takes negatives (no min, or one below 0) needs a minus key: Android's decimal pad has one, an
        // iPhone's numeric and decimal pads both don't, so there it gets the full keyboard.
        inputMode={min == null || min < 0 ? (iPhone ? "text" : "decimal") : step % 1 ? "decimal" : "numeric"}
        role="spinbutton"
        autoComplete="off"
        aria-valuenow={n ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        value={text}
        onChange={(e) => {
          // Commas and dots stay as typed ("1,234.5" is on its way to a number): `plainNumber` reads them, in the
          // locale's grouping, and a comma that reads as nothing leaves the value invalid instead of silently becoming
          // another number ("1,5" in a whole-step field isn't 15). Other characters (spaces, ’) are dropped.
          // Full-width digits and signs (a Korean IME in full-width mode: "１２") read as their ASCII forms first.
          const clean = e.target.value.normalize("NFKC").replace(/[^\d.,\-]/g, "");
          e.target.setCustomValidity(error(clean));
          setText(clean);
          asked.current = true;
          onValueChange?.(parse(clean));
          onChange?.(e);
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented) return;
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            stepBy(e.key === "ArrowUp" ? 1 : -1, e.shiftKey ? 10 : 1);
          } else if ((e.key === "Home" && min != null) || (e.key === "End" && max != null)) {
            e.preventDefault();
            const target = e.key === "Home" ? min! : max!;
            // Like ↑/↓ (stepBy): a read-only or disabled value stays.
            if (input.current && !input.current.readOnly && !field.disabled && input.current.value !== String(target)) {
              setNativeValue(input.current, String(target));
              tick(e.key === "Home" ? -1 : 1);
            }
          }
        }}
        onBlur={(e) => {
          stop();
          // Leaving the field, the text reads as the plain number it is ("1,234.5" → "1234.5"); the value is the same.
          const p = plain(text);
          if (p != null && p !== text) setText(p);
          onBlur?.(e);
        }}
        {...rest}
        {...field}
      />
      {affix(suffix)}
      <span className="field-steppers">
        {stepper(-1, decrementLabel, MINUS, n != null && min != null && n <= min)}
        {stepper(1, incrementLabel, PLUS, n != null && max != null && n >= max)}
      </span>
    </Box>
  );
}
