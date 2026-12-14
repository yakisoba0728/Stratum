import { useEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type Ref } from "react";
import { flushSync } from "react-dom";
import { IconButton } from "../button/index.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable, useOpenState } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useHydrated } from "../internal/platform.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { Popover } from "../popover/index.js";
import { formatTime, parseTime, secondsOf, timePattern, timeSlots } from "./times.js";
import { useRefusal, useTyping, useValidity } from "../internal/typing.js";
import { timePickerMessages } from "./messages.js";

const CLOCK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
);

type InputBase = Omit<ComponentProps<"input">, "value" | "defaultValue" | "size" | "min" | "max" | "step" | "type" | "prefix">;

export interface TimePickerProps extends InputBase {
  /** The time as "HH:mm" ("HH:mm:ss" with `seconds`), 24-hour; "" for none. */
  value?: string;
  defaultValue?: string;
  /** Called with each new allowed time (typed or picked), or "" when cleared. */
  onValueChange?: (value: string) => void;
  /** Earliest time that can be chosen ("HH:mm"). */
  min?: string;
  /** Latest time that can be chosen ("HH:mm"). */
  max?: string;
  /** Times that can't be chosen (shown disabled in the list). */
  isTimeDisabled?: (time: string) => boolean;
  /** Minutes between the times in the list (default 30). Typed times needn't fall on it. */
  step?: number;
  /** Seconds in the value and the text ("HH:mm:ss"). */
  seconds?: boolean;
  /** 12 (with AM/PM) or 24; default: the locale's. */
  hourCycle?: 12 | 24;
  /** How times are written and read (the AM/PM words). Default: LocaleProvider's, else "ko-KR". */
  locale?: string;
  size?: "md" | "sm";
  /** The message for text that isn't a time. */
  invalidMessage?: string;
  /** The message for a time outside min/max or disabled. */
  unavailableMessage?: string;
  /** A constraint message while it is empty (DateTimePicker's "시간도 입력하세요" once the date is filled). */
  emptyMessage?: string;
  /** Accessible name of the list button. */
  openLabel?: string;
  /** Accessible name of the list (and its popover). */
  dialogLabel?: string;
  /** Controlled: the list shows while true. Never shown while disabled or readOnly. */
  open?: boolean;
  defaultOpen?: boolean;
  /** Called when the user opens or closes the list (the button, Alt+↓, a click outside, Escape, a pick). */
  onOpenChange?: (open: boolean) => void;
  ref?: Ref<HTMLInputElement>;
}

interface ListProps {
  times: string[];
  step: number;
  value: string;
  off: (time: string) => boolean;
  label: string;
  text: (time: string) => string;
  /** Read typed digits and AM/PM words (typeahead). */
  read: (text: string) => string | "" | null;
  onPick: (time: string) => void;
}

/** The time the list opens on: the value, else the first one after it, else the one nearest now (browser only). */
function startOf(times: string[], value: string, off: (t: string) => boolean, now: number | null) {
  const usable = times.filter((t) => !off(t));
  if (!usable.length) return "";
  if (usable.includes(value)) return value;
  const target = value ? secondsOf(value) : now;
  if (target === null) return usable[0]!;
  return usable.find((t) => secondsOf(t)! >= target) ?? usable[usable.length - 1]!;
}

/** The list in the popover: one Tab stop, ↑/↓, Home/End, PageUp/PageDown by an hour, typing digits jumps there. */
function TimeList({ times, step, value, off, label, text, read, onPick }: ListProps) {
  // Now is only known in the browser: the server and the hydrating render open on the first time instead.
  const hydrated = useHydrated();
  const now = hydrated ? new Date().getHours() * 3600 + new Date().getMinutes() * 60 : null;
  const [focused, setFocused] = useState("");
  const usable = times.filter((t) => !off(t));
  const stop = usable.includes(focused) ? focused : startOf(times, value, off, now);
  const root = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const go = (t: string | undefined) => {
    if (!t) return;
    setFocused(t);
    const el = root.current?.querySelector<HTMLElement>(`[data-time="${t}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView?.({ block: "nearest" });
  };
  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !usable.length) return;
    const at = Math.max(0, usable.indexOf(stop));
    const hour = Math.max(1, Math.round(60 / step));
    const to =
      e.key === "ArrowDown" ? at + 1
      : e.key === "ArrowUp" ? at - 1
      : e.key === "Home" ? 0
      : e.key === "End" ? usable.length - 1
      : e.key === "PageDown" ? at + hour
      : e.key === "PageUp" ? at - hour
      : null;
    if (to !== null) {
      e.preventDefault();
      return go(usable[Math.max(0, Math.min(usable.length - 1, to))]);
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      return onPick(stop);
    }
    // Typing jumps: digits (and AM/PM words) typed within a second are read as a time, and the list goes to the first
    // time at or after it ("1", "4" → 14:00; "9p" → 21:00).
    if (e.key.length === 1) {
      const nowMs = performance.now();
      const buffer = (nowMs - typed.current.at < 1000 ? typed.current.text : "") + e.key;
      typed.current = { text: buffer, at: nowMs };
      const t = read(buffer);
      if (!t) return;
      const s = secondsOf(t)!;
      go(usable.find((x) => secondsOf(x)! >= s) ?? usable[usable.length - 1]);
    }
  };

  return (
    <div ref={root} role="listbox" aria-label={label} className="timepicker-list" onKeyDown={keyDown}>
      {times.map((t) => {
        const disabled = off(t);
        return (
          <div
            key={t}
            role="option"
            className="timepicker-option"
            data-time={t}
            aria-selected={t === value}
            aria-disabled={disabled || undefined}
            tabIndex={t === stop ? 0 : -1}
            data-autofocus={t === stop ? "" : undefined}
            onFocus={() => t !== focused && !disabled && setFocused(t)}
            onClick={() => !disabled && onPick(t)}
            onMouseDown={(e) => disabled && e.preventDefault()}
          >
            <span className="timepicker-option-text">{text(t)}</span>
            {CHECK}
          </div>
        );
      })}
    </div>
  );
}

/**
 * A time field: type a time as people write it ("930", "9:30", "21:30", "오후 9:30", "9:30 pm") or pick from a list
 * every `step` minutes (the button, or Alt+↓). The text follows the locale's clock (12 or 24 hours, `hourCycle` to
 * choose) and is tidied to it on blur; the value is always "HH:mm" (24-hour). Text that isn't an allowed time is a
 * constraint error, so a Field shows it after blur or submit. `name` submits the value with the form (a hidden input);
 * a native form reset puts back the time it mounted with. On a phone the list is a bottom sheet.
 */
export function TimePicker({
  value: valueProp, defaultValue = "", onValueChange, min, max, isTimeDisabled, step = 30, seconds = false, hourCycle, locale: localeProp, size,
  invalidMessage, unavailableMessage, emptyMessage, openLabel, dialogLabel, open: openProp, defaultOpen, onOpenChange, className, style, placeholder,
  name, form, onBlur, onKeyDown, onChange, ref, ...rest
}: TimePickerProps) {
  const m = useMessages(timePickerMessages);
  const locale = useIntlLocale(localeProp);
  const ctx = useFieldContext();
  const field = useFieldControl(rest);
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [initial] = useState(() => valueProp ?? defaultValue);
  const fmt = { locale, hourCycle, seconds };
  const show = (t: string) => (t ? formatTime(t, fmt) : "");
  const [text, setText] = useState(() => show(value));
  const [open, setOpen] = useOpenState(field.disabled || rest.readOnly ? false : openProp, defaultOpen ?? false, onOpenChange);
  const [blurred, setBlurred] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const announce = useRef(false);

  const off = (t: string) => !!((min && t < min) || (max && t > max) || isTimeDisabled?.(t));
  const read = (t: string) => parseTime(t, { seconds, locale });
  /** Text → time: "" for empty, null when it isn't an allowed time. */
  const time = (t: string) => {
    const v = read(t);
    return v === null || (v && off(v)) ? null : v;
  };
  const problem = (t: string) => {
    const v = read(t);
    return v === null ? invalidMessage ?? m.invalid : v && off(v) ? unavailableMessage ?? m.unavailable : !v && emptyMessage ? emptyMessage : "";
  };
  const message = problem(text);

  // A value set from outside rewrites the text, unless the text already means it (or the locale/clock changed).
  const [seen, setSeen] = useState({ value, key: `${locale}|${hourCycle}|${seconds}` });
  const key = `${locale}|${hourCycle}|${seconds}`;
  if (seen.value !== value || seen.key !== key) {
    setSeen({ value, key });
    if (time(text) !== value || seen.key !== key) setText(show(value));
  }
  const offer = useRefusal(value, (a, b) => a === b, () => setText(show(value)), announce);
  useValidity(input, message, announce);
  useTyping(input, (raw, el) => {
    el.setCustomValidity(problem(raw));
    setText(raw);
    const t = time(raw);
    if (t !== null && t !== value) {
      offer(t);
      setValue(t);
    }
  });

  const pick = (t: string) => {
    if (show(t) !== text) announce.current = true;
    if (t !== value) {
      offer(t);
      setValue(t);
    }
    setText(show(t));
    setOpen(false);
  };
  useFormReset(input, () => {
    setBlurred(false);
    setText(show(initial));
    if (value !== initial) {
      offer(initial);
      setValue(initial);
    }
  });

  // Each open after a close starts fresh on the value (the list remounts as it opens, before the toggle event focuses
  // its marked option), and the marked option is scrolled to the middle of the list once the panel shows.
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
    const toggle = (e: Event) => {
      if ((e as ToggleEvent).newState !== "open") return;
      const list = el.querySelector<HTMLElement>(".timepicker-list");
      const at = list?.querySelector<HTMLElement>("[data-autofocus]");
      if (list && at) list.scrollTop = at.offsetTop - (list.clientHeight - at.offsetHeight) / 2;
    };
    el.addEventListener("beforetoggle", before);
    el.addEventListener("toggle", toggle);
    return () => {
      el.removeEventListener("beforetoggle", before);
      el.removeEventListener("toggle", toggle);
    };
  }, []);

  const disabled = field.disabled || rest.readOnly;
  const label = dialogLabel ?? m.dialog;
  return (
    <Popover
      ref={panel}
      open={open}
      onOpenChange={setOpen}
      align="end"
      aria-label={label}
      className="timepicker-panel"
      trigger={(p) => (
        <div
          className={cx("field-control field-box timepicker", size === "sm" && "control-sm", className)}
          style={style}
          onMouseDown={(e) => {
            if ((e.target as Element).closest("input, button")) return;
            e.preventDefault();
            input.current?.focus();
          }}
        >
          <input
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={placeholder ?? timePattern(fmt)}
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
              // Tidied to the locale's way of writing it ("930" → "오전 9:30").
              const t = time(text);
              if (t && show(t) !== text) setText(show(t));
            }}
            onKeyDown={(e) => {
              onKeyDown?.(e);
              if (e.altKey && e.key === "ArrowDown" && !rest.readOnly) {
                e.preventDefault();
                setOpen(true);
              }
            }}
          />
          {name && <input type="hidden" name={name} form={form} value={value} disabled={field.disabled} />}
          <IconButton size="xs" label={openLabel ?? m.open} icon={CLOCK} {...p} disabled={disabled} />
        </div>
      )}
      content={
        <TimeList
          key={gen}
          times={timeSlots(step, min, max, seconds)}
          step={step}
          value={value}
          off={off}
          label={label}
          text={show}
          read={read}
          onPick={pick}
        />
      }
    />
  );
}
