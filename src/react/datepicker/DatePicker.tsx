import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from "react";
import { IconButton } from "../button/index.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable, useOpenState } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { flushSync } from "react-dom";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { Popover } from "../popover/index.js";
import { Calendar, type DateRange } from "./Calendar.js";
import { parseISODate } from "./dates.js";

const CALENDAR = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

type InputBase = Omit<ComponentProps<"input">, "value" | "defaultValue" | "size" | "min" | "max" | "type" | "prefix">;
interface PickerBase {
  min?: string;
  max?: string;
  isDateDisabled?: (date: string) => boolean;
  locale?: string;
  weekStartsOn?: number;
  size?: "md" | "sm";
  /** The message for text that isn't a real day in YYYY-MM-DD. */
  invalidMessage?: string;
  /** The message for a real day outside min/max or disabled. */
  unavailableMessage?: string;
  /** Accessible name of the calendar button. */
  openLabel?: string;
  /** Accessible name of the calendar panel. */
  dialogLabel?: string;
  /** Months shown side by side in the panel (one on a phone). */
  months?: number;
  /** Accessible names of the calendar's previous and next month buttons. */
  prevLabel?: string;
  nextLabel?: string;
  /** Controlled: the calendar shows while true; the parent updates it from onOpenChange. Never shown while disabled or
   * readOnly. */
  open?: boolean;
  /** Uncontrolled: open on first render. */
  defaultOpen?: boolean;
  /** Called when the user opens or closes the calendar (the button, Alt+↓, a click outside, Escape, a pick that
   * finishes the value); not for changes made through `open`. */
  onOpenChange?: (open: boolean) => void;
}

/**
 * The calendar's open state. Disabled or readOnly holds it closed as if `open={false}` were passed (a controlled `open`
 * shows again once allowed; an uncontrolled one stays closed). Each change is reported once, whichever path asks.
 */
function useOpen(openProp: boolean | undefined, defaultOpen = false, onOpenChange: ((open: boolean) => void) | undefined, blocked: boolean) {
  return useOpenState(blocked ? false : openProp, defaultOpen, onOpenChange);
}

/**
 * Eight digits typed without hyphens ("20261123") become "2026-11-23" as the eighth goes in: a phone's number pad
 * (`inputMode="numeric"` on iOS) has no hyphen, and the input carries the form value, so it is never sent bare.
 */
const tidy = (t: string) => (/^\d{8}$/.test(t.trim()) ? t.trim().replace(/^(\d{4})(\d{2})/, "$1-$2-") : t);

/** Text → day: "" for empty, null when it isn't an allowed day. */
function useDayText(props: PickerBase) {
  const m = useMessages().datePicker;
  const { min, max, isDateDisabled, invalidMessage = m.invalid, unavailableMessage = m.unavailable } = props;
  const off = (d: string) => !!((min && d < min) || (max && d > max) || isDateDisabled?.(d));
  return {
    day: (t: string) => {
      const s = t.trim();
      if (!s) return "";
      const d = parseISODate(s);
      return d && !off(d) ? d : null;
    },
    problem: (t: string) => {
      const s = t.trim();
      const d = s ? parseISODate(s) : "";
      return d === null ? invalidMessage : d && off(d) ? unavailableMessage : "";
    },
  };
}

interface ShellProps extends PickerBase {
  open: boolean;
  setOpen: (open: boolean) => void;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  inputs: ReactNode;
  calendar: ReactNode;
}

/** The field box (inputs + calendar button) and the Popover with the calendar. */
function Shell(props: ShellProps) {
  const m = useMessages().datePicker;
  const { open, setOpen, disabled, size = "md", className, style, inputs, calendar, openLabel = m.open, dialogLabel = m.dialog } = props;
  // Each open after a close starts fresh, on the chosen month, whatever month was browsed to. Remounted as it opens,
  // not after a close (nothing changes while the panel fades out), and before the toggle event focuses a day in it: the
  // native click opens the panel before React hears of it, so a microtask after beforetoggle, flushed at once.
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
  return (
    <Popover
      ref={panel}
      open={open}
      onOpenChange={setOpen}
      align="end"
      aria-label={dialogLabel}
      className="datepicker-panel"
      trigger={(p) => (
        <div
          className={cx("field-control field-box datepicker", size === "sm" && "control-sm", className)}
          style={style}
          onMouseDown={(e) => {
            if ((e.target as Element).closest("input, button")) return;
            e.preventDefault();
            e.currentTarget.querySelector("input")?.focus();
          }}
        >
          {inputs}
          <IconButton size="xs" label={openLabel} icon={CALENDAR} {...p} disabled={disabled} />
        </div>
      )}
      content={<div key={gen}>{calendar}</div>}
    />
  );
}

/** Keeps validity on the input and, after a pick, tells form listeners (Field, SaveBar) the value changed. */
function useValidity(input: { current: HTMLInputElement | null }, message: string, announce: { current: boolean }) {
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.setCustomValidity(message);
    if (announce.current) {
      announce.current = false;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
}

/**
 * Typing, handled on the input itself rather than in React's onChange (which runs at the root, after the Field's own
 * listener). On real input the browser runs microtasks between listeners, so the Field re-reads validity and may
 * re-render before onChange; a controlled input re-rendered with the old text there loses the keystroke. Here the text
 * and validity are updated first.
 */
function useTyping(input: { current: HTMLInputElement | null }, onType: (text: string, el: HTMLInputElement) => void) {
  const latest = useRef(onType);
  latest.current = onType;
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    const on = () => latest.current(el.value, el);
    el.addEventListener("input", on);
    return () => el.removeEventListener("input", on);
  }, [input]);
}

/**
 * A controlled parent may refuse a typed or picked day (its `value` stays). The text then goes back to the value, so the
 * input (which carries `name`) never shows or submits a day the parent didn't take. The returned `offer` notes each one.
 */
function useRefusal<T>(value: T, same: (a: T, b: T) => boolean, revert: () => void, announce: { current: boolean }) {
  const offered = useRef<{ day: T } | null>(null);
  useLayoutEffect(() => {
    const o = offered.current;
    offered.current = null;
    if (!o || same(o.day, value)) return;
    announce.current = false;
    revert();
  });
  return (day: T) => void (offered.current = { day });
}

const openKey = (e: KeyboardEvent, setOpen: (o: boolean) => void, readOnly?: boolean) => {
  if (e.altKey && e.key === "ArrowDown" && !readOnly) {
    e.preventDefault();
    setOpen(true);
  }
};

export interface DatePickerProps extends InputBase, PickerBase {
  /** The day as "YYYY-MM-DD", "" for none. */
  value?: string;
  defaultValue?: string;
  /** Called with each new allowed day (typed or picked), or "" when cleared. */
  onValueChange?: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
}

/**
 * A date field: type YYYY-MM-DD (or its eight digits, which get their hyphens) or pick from the calendar (button, or
 * Alt+↓). Text that isn't an allowed day is a constraint error (setCustomValidity), so a Field shows it after blur or
 * submit. The input carries `name`; a native form reset puts back the day it mounted with.
 */
export function DatePicker({
  value: valueProp, defaultValue = "", onValueChange, min, max, isDateDisabled, locale, weekStartsOn, months, size, invalidMessage, unavailableMessage, openLabel, dialogLabel,
  prevLabel, nextLabel, open: openProp, defaultOpen, onOpenChange, className, style, placeholder = "YYYY-MM-DD", onChange, onBlur, onKeyDown, ref, ...rest
}: DatePickerProps) {
  const ctx = useFieldContext();
  const field = useFieldControl(rest);
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  // What a native form reset goes back to: the day it mounted with (a controlled one's too).
  const [initial] = useState(() => valueProp ?? defaultValue);
  const [text, setText] = useState(value);
  const [open, setOpen] = useOpen(openProp, defaultOpen, onOpenChange, !!(field.disabled || rest.readOnly));
  const [blurred, setBlurred] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const announce = useRef(false);
  const { day, problem } = useDayText({ min, max, isDateDisabled, invalidMessage, unavailableMessage });
  const message = problem(text);

  // A value set from outside rewrites the text, unless the text already means it.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (day(text) !== value) setText(value);
  }
  const offer = useRefusal(value, (a, b) => a === b, () => setText(value), announce);
  useValidity(input, message, announce);
  useTyping(input, (raw, el) => {
    const t = tidy(raw);
    el.setCustomValidity(problem(t));
    setText(t);
    const d = day(t);
    if (d !== null && d !== value) {
      offer(d);
      setValue(d);
    }
  });

  const pick = (d: string) => {
    announce.current = true;
    offer(d);
    setText(d);
    setValue(d);
    setOpen(false);
  };
  // The day that already is the value: the Calendar reports no change, yet the pick (a click, or Enter on the day it
  // opened on) still closes the panel and puts back text that was being edited. Heard as the click bubbles to its root.
  const pickAgain = (e: MouseEvent<HTMLElement>) => {
    const d = (e.target as Element).closest<HTMLElement>(".calendar-day:not([aria-disabled=true])")?.dataset.day;
    if (!d || d !== value) return;
    if (text !== d) announce.current = true;
    setText(d);
    setOpen(false);
  };
  // A native form reset puts back the first day and its text (onValueChange says so when controlled); the error waits
  // for the next blur again.
  useFormReset(input, () => {
    setBlurred(false);
    setText(initial);
    if (value !== initial) {
      offer(initial);
      setValue(initial);
    }
  });

  return (
    <Shell
      {...{ open, setOpen, size, className, style, openLabel, dialogLabel }}
      disabled={field.disabled || rest.readOnly}
      inputs={
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          {...rest}
          {...field}
          ref={inputRef}
          className="field-input"
          // Inside a Field, the Field decides when the error shows.
          aria-invalid={field["aria-invalid"] ?? ((!ctx && blurred && !!message) || undefined)}
          value={text}
          onChange={onChange ?? (() => {})} // typing is handled by useTyping
          onBlur={(e) => {
            onBlur?.(e);
            setBlurred(true);
          }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            openKey(e, setOpen, rest.readOnly);
          }}
        />
      }
      calendar={<Calendar value={value} onValueChange={pick} onClick={pickAgain} {...{ min, max, isDateDisabled, locale, weekStartsOn, months, prevLabel, nextLabel }} />}
    />
  );
}

/** A ready-made range offered beside the calendar ("최근 7일"). */
export interface DateRangePreset { label: ReactNode; range: DateRange }

export interface DateRangePickerProps extends Omit<InputBase, "name" | "placeholder" | "onChange">, PickerBase {
  value?: DateRange;
  defaultValue?: DateRange;
  /** Called when both ends are allowed days in order (either may be ""), typed or picked. */
  onValueChange?: (value: DateRange) => void;
  /** Form names of the two inputs. */
  startName?: string;
  endName?: string;
  startLabel?: string;
  endLabel?: string;
  /** The message when the end is before the start. */
  orderMessage?: string;
  /** Ranges picked in one go from a list beside the calendar; one outside min/max or with a disabled end is disabled. */
  presets?: DateRangePreset[];
  /** Accessible name of the preset list. */
  presetsLabel?: string;
  ref?: Ref<HTMLInputElement>;
}

/**
 * A start and an end date in one box, with a range calendar: the first pick sets the start, the second the end (and
 * closes). Each input is checked like DatePicker's; an end before the start is an error on the end input. A native form
 * reset puts back the range it mounted with.
 */
export function DateRangePicker(props: DateRangePickerProps) {
  const m = useMessages().datePicker;
  const {
    value: valueProp, defaultValue = { start: "", end: "" }, onValueChange, min, max, isDateDisabled, locale, weekStartsOn, months, size, invalidMessage, unavailableMessage, openLabel, dialogLabel,
    prevLabel, nextLabel, startName, endName, startLabel = m.start, endLabel = m.end, orderMessage = m.order, presets, presetsLabel = m.presets, open: openProp, defaultOpen, onOpenChange, className, style, onBlur, onKeyDown, ref, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl(rest);
  const endId = useId();
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  // What a native form reset goes back to: the range it mounted with (a controlled one's too).
  const [initial] = useState(() => valueProp ?? defaultValue);
  const [texts, setTexts] = useState([value.start, value.end] as const);
  // Stays open after the first pick (the start); the end closes it.
  const [open, setOpen] = useOpen(openProp, defaultOpen, onOpenChange, !!(field.disabled || rest.readOnly));
  const [blurred, setBlurred] = useState(false);
  const startInput = useRef<HTMLInputElement>(null);
  const startRef = useMergedRefs(startInput, ref);
  const endInput = useRef<HTMLInputElement>(null);
  const announce = useRef(false);
  const { day, problem } = useDayText({ min, max, isDateDisabled, invalidMessage, unavailableMessage });
  const messages = (t: readonly [string, string]) => {
    const [a, b] = t.map(day);
    return [problem(t[0]), problem(t[1]) || (a && b && b < a ? orderMessage : "")] as const;
  };
  const [a, b] = texts.map(day);
  const [startMessage, endMessage] = messages(texts);

  const [seen, setSeen] = useState(value);
  if (seen.start !== value.start || seen.end !== value.end) {
    setSeen(value);
    if (a !== value.start || b !== value.end) setTexts([value.start, value.end]);
  }
  const offer = useRefusal(value, (x, y) => x.start === y.start && x.end === y.end, () => setTexts([value.start, value.end]), announce);
  useValidity(startInput, startMessage, announce);
  useValidity(endInput, endMessage, { current: false });
  useTyping(startInput, (t) => type([tidy(t), texts[1]]));
  useTyping(endInput, (t) => type([texts[0], tidy(t)]));

  const type = (next: readonly [string, string]) => {
    const [ms, me] = messages(next);
    startInput.current?.setCustomValidity(ms);
    endInput.current?.setCustomValidity(me);
    setTexts(next);
    const [s, e] = next.map(day);
    if (s === null || e === null || (s && e && e < s)) return;
    if (s !== value.start || e !== value.end) {
      offer({ start: s!, end: e! });
      setValue({ start: s!, end: e! });
    }
  };
  const pick = (r: DateRange) => {
    announce.current = true;
    offer(r);
    setTexts([r.start, r.end]);
    setValue(r);
    if (r.end) setOpen(false);
  };
  useFormReset(startInput, () => {
    setBlurred(false);
    setTexts([initial.start, initial.end]);
    if (value.start !== initial.start || value.end !== initial.end) {
      offer(initial);
      setValue(initial);
    }
  });

  const shared = (which: 0 | 1, label: string, message: string) => ({
    type: "text",
    inputMode: "numeric" as const,
    autoComplete: "off",
    spellCheck: false,
    placeholder: "YYYY-MM-DD",
    ...rest,
    ...field,
    className: "field-input",
    "aria-label": label,
    // Its own label after the Field's: "기간 시작 날짜".
    "aria-labelledby": ctx?.labelId ? `${ctx.labelId} ${which ? endId : field.id}` : undefined,
    // A Field error marks the input it is about, or both when it is about neither (an `error` on the whole range).
    "aria-invalid": rest["aria-invalid"] ?? ((ctx ? ctx.invalid && (!!message || (!startMessage && !endMessage)) : blurred && !!message) || undefined),
    value: texts[which],
    onChange: () => {}, // typing is handled by useTyping
    onBlur: (e: FocusEvent<HTMLInputElement>) => {
      onBlur?.(e);
      setBlurred(true);
    },
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(e);
      openKey(e, setOpen, rest.readOnly);
    },
  });

  return (
    <Shell
      {...{ open, setOpen, size, className, style, openLabel, dialogLabel }}
      disabled={field.disabled || rest.readOnly}
      inputs={
        <>
          <input {...shared(0, startLabel, startMessage)} ref={startRef} name={startName} />
          <span className="datepicker-dash" aria-hidden>–</span>
          <input {...shared(1, endLabel, endMessage)} ref={endInput} id={endId} name={endName} />
        </>
      }
      calendar={
        <div className="datepicker-body">
          {!!presets?.length && (
            <ul className="datepicker-presets" aria-label={presetsLabel}>
              {presets.map(({ label, range: r }, i) => (
                <li key={i}>
                  <button type="button" className="datepicker-preset" disabled={!r.start || !r.end || r.end < r.start || !day(r.start) || !day(r.end)} onClick={() => pick(r)}>
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Calendar mode="range" value={value} onValueChange={pick} {...{ min, max, isDateDisabled, locale, weekStartsOn, months, prevLabel, nextLabel }} />
        </div>
      }
    />
  );
}
