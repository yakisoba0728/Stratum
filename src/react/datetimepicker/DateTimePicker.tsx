import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type Ref } from "react";
import { DatePicker, type DatePickerProps } from "../datepicker/DatePicker.js";
import { parseISODate } from "../datepicker/dates.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { TimePicker, type TimePickerProps } from "../timepicker/TimePicker.js";
import { parseISOTime } from "../timepicker/times.js";
import { useRefusal } from "../internal/typing.js";
import { dateTimePickerMessages } from "./messages.js";

export interface DateTimePickerProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  /** The moment as "YYYY-MM-DDTHH:mm" ("…THH:mm:ss" with `seconds`), local time; "" for none. */
  value?: string;
  defaultValue?: string;
  /** Called with each new allowed moment, once both halves are filled, or "" when one is cleared. */
  onValueChange?: (value: string) => void;
  /** Earliest moment ("YYYY-MM-DDTHH:mm"): days before it can't be chosen, and on its day, times before it. */
  min?: string;
  /** Latest moment ("YYYY-MM-DDTHH:mm"). */
  max?: string;
  isDateDisabled?: (date: string) => boolean;
  isTimeDisabled?: (time: string, date: string) => boolean;
  /** Minutes between the times in the list (default 30). */
  step?: number;
  seconds?: boolean;
  hourCycle?: 12 | 24;
  /** Month, weekday and AM/PM names, the clock and the week start. Default: LocaleProvider's, else "ko-KR". */
  locale?: string;
  weekStartsOn?: number;
  months?: number;
  /** The time filled in when a day is chosen while the time is empty ("09:00"). Default: none, the time stays empty. */
  defaultTime?: string;
  /** Submitted with the form under this name (a hidden input carries the value). */
  name?: string;
  form?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  size?: "md" | "sm";
  /** Accessible names of the two inputs (after the Field's label: "출발 날짜", "출발 시간"). */
  dateLabel?: string;
  timeLabel?: string;
  /** The messages while only one half is filled. */
  missingDateMessage?: string;
  missingTimeMessage?: string;
  /** Anything else for the DatePicker or the TimePicker (their placeholders, messages, button names). */
  dateProps?: Partial<DatePickerProps>;
  timeProps?: Partial<TimePickerProps>;
  ref?: Ref<HTMLDivElement>;
}

interface Parts { date: string; time: string }
const join = (p: Parts) => (p.date && p.time ? `${p.date}T${p.time}` : "");

/**
 * A date and a time side by side: a DatePicker and a TimePicker (each with its own popover, Field-aware, a sheet on a
 * phone) whose value is one "YYYY-MM-DDTHH:mm". The value is "" until both halves are filled; while only one is, the
 * group carries a constraint error for the other ("시간도 입력하세요"). `min`/`max` bound the days, and on their own days,
 * the times. `name` submits the value with the form; a native form reset puts back the value it mounted with, reported
 * once.
 */
export function DateTimePicker(props: DateTimePickerProps) {
  const m = useMessages(dateTimePickerMessages);
  const {
    value: valueProp, defaultValue = "", onValueChange, min, max, isDateDisabled, isTimeDisabled, step, seconds = false, hourCycle, locale, weekStartsOn, months,
    defaultTime, name, form, required, disabled, readOnly, size, dateLabel = m.date, timeLabel = m.time, missingDateMessage = m.missingDate,
    missingTimeMessage = m.missingTime, dateProps, timeProps, id, className, ref, "aria-label": ariaLabel, "aria-labelledby": labelledBy,
    "aria-describedby": describedBy, "aria-invalid": ariaInvalid, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl({ id, "aria-describedby": describedBy, "aria-invalid": ariaInvalid, required, disabled });
  const ownId = useId();
  const dateId = field.id ?? `${ownId}d`;
  const timeId = `${ownId}t`;
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [initial] = useState(() => valueProp ?? defaultValue);

  const split = (v: string): Parts => {
    const [d = "", t = ""] = v ? v.split("T") : [];
    return { date: parseISODate(d) ?? "", time: parseISOTime(t, seconds) ?? "" };
  };
  const [parts, setParts] = useState(() => split(value));
  // The latest halves and the last value sent, ahead of renders: a reset and the pickers' own resets can all report
  // before React re-renders, and they make one change.
  const latest = useRef(parts);
  latest.current = parts;
  const sent = useRef(value);
  sent.current = value;

  // A value set from outside replaces both halves, unless they already make it (a half-filled pair makes "").
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (join(parts) !== value) setParts(split(value));
  }
  const offer = useRefusal(value, (a, b) => a === b, () => setParts(split(value)), { current: false });

  const [minDate = "", minTime = ""] = min?.split("T") ?? [];
  const [maxDate = "", maxTime = ""] = max?.split("T") ?? [];
  const allowed = (v: string) => !!v && !(min && v < min) && !(max && v > max) && !isDateDisabled?.(v.slice(0, 10)) && !isTimeDisabled?.(v.slice(11), v.slice(0, 10));

  const update = (next: Parts) => {
    latest.current = next;
    setParts(next);
    const v = join(next);
    // Only an allowed moment (or "") is sent: a time made unavailable by a new day keeps the last value, as a mistyped
    // day keeps DatePicker's, while the TimePicker shows why.
    if (v === sent.current || (v && !allowed(v))) return;
    sent.current = v;
    offer(v);
    setValue(v);
  };
  const onDate = (date: string) => update({ date, time: latest.current.time || (date && defaultTime ? parseISOTime(defaultTime, seconds) ?? "" : "") });
  const onTime = (time: string) => update({ ...latest.current, time });

  // A form reset puts back the first value, reported once. Heard on the document in the capture phase, so it runs before
  // the two pickers' own resets (which then find their halves already back and report nothing new).
  const root = useRef<HTMLDivElement>(null);
  const resetRef = useRef(() => {});
  resetRef.current = () => {
    const back = split(initial);
    latest.current = back;
    setParts(back);
    if (sent.current !== initial) {
      sent.current = initial;
      offer(initial);
      setValue(initial);
    }
  };
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const doc = el.ownerDocument;
    const on = (e: Event) => {
      const owner = (form && doc.getElementById(form)) || el.closest("form");
      if (e.target === owner) setTimeout(() => !e.defaultPrevented && resetRef.current());
    };
    doc.addEventListener("reset", on, true);
    return () => doc.removeEventListener("reset", on, true);
  }, [form]);

  // Half filled: a missing time is the time input's own error (so a Field focuses it); a missing date is on a carrier of
  // the group's own (validated, never submitted), and a Field sends focus to its control, the date input.
  const carrier = useRef<HTMLInputElement>(null);
  const missing = !parts.date && parts.time ? missingDateMessage : "";
  useLayoutEffect(() => carrier.current?.setCustomValidity(missing));

  const setRoot = useMergedRefs(root, ref);
  // Each input is named by the group's label and its own: "출발 날짜", "출발 시간".
  const group = labelledBy ?? ctx?.labelId;
  const names = (own: string, inputId: string) => ({ "aria-label": own, "aria-labelledby": group ? `${group} ${inputId}` : undefined });
  // The Field's id, description, invalid, required and disabled reach the pickers through its context; these are the
  // group's own.
  const shared = { required, disabled, readOnly, size, "aria-describedby": describedBy, "aria-invalid": ariaInvalid, form };
  return (
    <div
      ref={setRoot}
      role="group"
      aria-label={group ? undefined : ariaLabel}
      aria-labelledby={group}
      className={cx("datetimepicker", className)}
      {...rest}
    >
      <DatePicker
        {...shared}
        {...names(dateLabel, dateId)}
        {...dateProps}
        id={dateId}
        value={parts.date}
        onValueChange={onDate}
        min={minDate || undefined}
        max={maxDate || undefined}
        {...{ isDateDisabled, locale, weekStartsOn, months }}
      />
      <TimePicker
        {...shared}
        {...names(timeLabel, timeId)}
        {...timeProps}
        id={timeId}
        emptyMessage={parts.date ? missingTimeMessage : undefined}
        value={parts.time}
        onValueChange={onTime}
        // On the first and last allowed days, the times before and after the bounds are out too.
        min={parts.date && parts.date === minDate ? minTime || undefined : undefined}
        max={parts.date && parts.date === maxDate ? maxTime || undefined : undefined}
        isTimeDisabled={isTimeDisabled && ((t) => isTimeDisabled(t, parts.date))}
        {...{ step, seconds, hourCycle, locale }}
      />
      <input
        ref={carrier}
        className="field-validity"
        tabIndex={-1}
        aria-hidden
        autoComplete="off"
        form={form}
        disabled={field.disabled}
        onFocus={() => root.current?.ownerDocument.getElementById(dateId)?.focus()}
      />
      {name && <input type="hidden" name={name} form={form} value={value} disabled={field.disabled} />}
    </div>
  );
}
