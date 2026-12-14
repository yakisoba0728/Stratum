import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";
import { Button } from "../button/index.js";
import { Calendar, type DateRange } from "../datepicker/Calendar.js";
import { weekStart } from "../datepicker/dates.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable, useOpenState } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useHydrated } from "../internal/platform.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import type { Messages } from "../locale/messages.js";
import { SegmentedControl } from "../tabs/index.js";
import { Popover } from "../popover/index.js";
import {
  defaultTimeRangePresets, editableEnd, formatTimeRange, hasOffset, isRelative, readRangeEnd, resolveTime, resolveTimeRange, sameRange, shiftTimeRange,
  toAbsolute, zoomTimeRange, type ResolveOptions, type TimeRange, type TimeRangeWords, type TimeZoneMode,
} from "./ranges.js";
import { timeRangePickerMessages } from "./messages.js";

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const PREV = icon("m15 18-6-6 6-6");
const NEXT = icon("m9 18 6-6-6-6");
const ZOOM_OUT = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3M8 11h6" />
  </svg>
);
const CLOCK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
const CHEVRON = (
  <svg className="timerange-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
);

/** A range offered in the panel's quick list, under its own label (else the range's label). */
export interface TimeRangePreset { label?: ReactNode; range: TimeRange }

export interface TimeRangePickerProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  /** Each end a relative expression ("now-1h", "now/d") or an absolute ISO moment ("2026-12-14T09:00:00",
   * "2026-12-14T00:00:00.000Z": what a chart's drag-to-zoom reports takes as is). */
  value?: TimeRange;
  /** Default `{ from: "now-1h", to: "now" }`. */
  defaultValue?: TimeRange;
  /** Called with each range chosen: from the panel, or by the step and zoom buttons (those give absolute moments). */
  onValueChange?: (value: TimeRange) => void;
  /** The quick list (default: the last 5 minutes to 30 days, today, yesterday, this week). */
  presets?: (TimeRange | TimeRangePreset)[];
  /** The earliest allowed moment (an expression like "now-90d", or ISO). */
  min?: string;
  /** The latest allowed moment ("now" keeps the future out). */
  max?: string;
  /** Zone-less moments, rounding and the labels in local time (default) or UTC. */
  timeZone?: TimeZoneMode;
  defaultTimeZone?: TimeZoneMode;
  onTimeZoneChange?: (timeZone: TimeZoneMode) => void;
  /** A local/UTC switch at the foot of the panel. */
  timeZoneSwitch?: boolean;
  /** Ranges applied from the panel's own fields, most recent first, shown above the quick list. Keeping them (say in
   * localStorage) is the app's: take `onRecentRangesChange` and pass them back. */
  recentRanges?: TimeRange[];
  defaultRecentRanges?: TimeRange[];
  onRecentRangesChange?: (ranges: TimeRange[]) => void;
  /** How many recent ranges are kept (default 4). */
  recentLimit?: number;
  /** Submits both ends with the form under this one name (`getAll(name)` → [from, to]). */
  name?: string;
  /** Or each end under its own name. */
  fromName?: string;
  toName?: string;
  form?: string;
  disabled?: boolean;
  size?: "md" | "sm";
  /** The ◀ ▶ buttons (move by the range's length) and zoom out (twice as long). Default true. */
  navigation?: boolean;
  /** Date and time formatting and the first day of the week. Default: LocaleProvider's, else "ko-KR". */
  locale?: string;
  weekStartsOn?: number;
  /** Something after the bar (an auto-refresh menu of your own). */
  addon?: ReactNode;
  /** What "now" is (default: the clock). */
  now?: () => Date;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  ref?: Ref<HTMLDivElement>;
}

const DEFAULT: TimeRange = { from: "now-1h", to: "now" };
/** ◀ ▶ and zoom stop on whole minutes inside min/max. */
const MIN = 60e3;
const presetOf = (p: TimeRange | TimeRangePreset): TimeRangePreset => ("range" in p ? p : { range: p });

interface Bounds { opts: ResolveOptions; min?: string; max?: string; now: () => Date }
/** What is wrong with a range ("" when nothing): which end, and the message key. */
function flaw(range: { from: string | null; to: string | null }, b: Bounds): { at: "from" | "to"; why: "invalid" | "order" | "outOfBounds" } | null {
  if (range.from === null) return { at: "from", why: "invalid" };
  if (range.to === null) return { at: "to", why: "invalid" };
  const now = b.now();
  const from = resolveTime(range.from, now, false, b.opts), to = resolveTime(range.to, now, true, b.opts);
  if (!from) return { at: "from", why: "invalid" };
  if (!to) return { at: "to", why: "invalid" };
  const lo = b.min ? resolveTime(b.min, now, false, b.opts) : null, hi = b.max ? resolveTime(b.max, now, true, b.opts) : null;
  if (lo && from < lo) return { at: "from", why: "outOfBounds" };
  if (hi && to > hi) return { at: "to", why: "outOfBounds" };
  if (to <= from) return { at: "to", why: "order" };
  return null;
}

interface PanelProps {
  value: TimeRange;
  presets: TimeRangePreset[];
  recent: TimeRange[];
  bounds: Bounds;
  tz: TimeZoneMode;
  locale: string;
  weekStartsOn: number;
  words: TimeRangeWords;
  m: Messages["timeRangePicker"];
  hydrated: boolean;
  onApply: (range: TimeRange, custom: boolean) => void;
  timeZoneSwitch: boolean;
  onTimeZone: (tz: TimeZoneMode) => void;
}

/** The panel: the quick list (recent, presets: one Tab stop, ↑/↓/Home/End) and the From/To fields with a range calendar. */
function Panel({ value, presets, recent, bounds, tz, locale, weekStartsOn, words, m, hydrated, onApply, timeZoneSwitch, onTimeZone }: PanelProps) {
  const uid = useId();
  const [fromText, setFromText] = useState(() => editableEnd(value.from, tz));
  const [toText, setToText] = useState(() => editableEnd(value.to, tz));
  const [shown, setShown] = useState({ from: false, to: false });
  // A field's message shows once it is left, but not while a press in the panel is under way: the message pushes what
  // is below it down, and the press (on Apply, a calendar day) would end beside its target and click nothing. It shows
  // after that click.
  const press = useRef<{ from?: boolean; to?: boolean } | null>(null);
  const reveal = (at: "from" | "to") => {
    if (press.current) press.current[at] = true;
    else setShown((s) => (s[at] ? s : { ...s, [at]: true }));
  };
  const pressStart = () => {
    if (press.current) return;
    press.current = {};
    const done = () => {
      window.removeEventListener("pointerup", done, true);
      window.removeEventListener("pointercancel", done, true);
      setTimeout(() => {
        const p = press.current;
        press.current = null;
        if (p?.from || p?.to) setShown((s) => ({ from: s.from || !!p.from, to: s.to || !!p.to }));
      });
    };
    window.addEventListener("pointerup", done, true);
    window.addEventListener("pointercancel", done, true);
  };
  // The calendar's first pick, waiting for the second (the fields already show that one day).
  const [pending, setPending] = useState("");
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  const quick = useRef<HTMLDivElement>(null);
  // The zone switch rewrites the absolute ends in the new zone (the same moments).
  const [seenTz, setSeenTz] = useState(tz);
  if (seenTz !== tz) {
    setSeenTz(tz);
    const move = (text: string) => {
      const v = readRangeEnd(text, seenTz);
      return v && !isRelative(v) ? editableEnd(hasOffset(v) ? v : toAbsolute(resolveTime(v, new Date(), false, { timeZone: seenTz })!, tz), tz) : text;
    };
    setFromText(move(fromText));
    setToText(move(toText));
  }

  const typed = { from: readRangeEnd(fromText, tz), to: readRangeEnd(toText, tz) };
  // Only in the browser: what is out of bounds depends on now.
  const bad = hydrated ? flaw(typed, bounds) : null;
  const message = (at: "from" | "to") => (bad?.at === at ? m[bad.why] : "");
  const apply = () => {
    if (bad) {
      setShown({ from: true, to: true });
      (bad.at === "from" ? fromRef : toRef).current?.focus();
      return;
    }
    onApply({ from: typed.from!, to: typed.to! }, true);
  };
  const allowed = (r: TimeRange) => !hydrated || !flaw(r, bounds);
  const label = (p: TimeRangePreset) => p.label ?? formatTimeRange(p.range, { locale, timeZone: tz, words });

  // The calendar shows the absolute days typed; a pick fills whole days (the first pick one day, the second the end).
  const day = (text: string) => {
    const v = readRangeEnd(text, tz);
    const d = v && !isRelative(v) ? resolveTime(v, new Date(), false, { timeZone: tz }) : null;
    return d ? toAbsolute(d, tz).slice(0, 10) : "";
  };
  const days: DateRange = pending ? { start: pending, end: "" } : { start: day(fromText), end: day(toText) };
  const pickDays = (r: DateRange) => {
    setPending(r.end ? "" : r.start);
    setFromText(`${r.start} 00:00`);
    setToText(`${r.end || r.start} 23:59:59`);
    setShown({ from: false, to: false });
  };

  // The quick list is one Tab stop: the current range's item (else the first); ↑/↓, Home/End move.
  const items = [...recent.map((r) => ({ range: r } as TimeRangePreset)), ...presets];
  const current = items.findIndex((p) => sameRange(p.range, value));
  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = [...(quick.current?.querySelectorAll<HTMLButtonElement>(".timerange-option:not(:disabled)") ?? [])];
    const at = all.indexOf(e.target as HTMLButtonElement);
    if (at < 0) return;
    const to = e.key === "ArrowDown" ? at + 1 : e.key === "ArrowUp" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = all[Math.max(0, Math.min(all.length - 1, to))]!;
    for (const b of all) b.tabIndex = b === next ? 0 : -1;
    next.focus();
  };
  const option = (p: TimeRangePreset, i: number) => {
    const on = sameRange(p.range, value);
    return (
      <li key={i}>
        <button
          type="button"
          className="timerange-option"
          aria-current={on || undefined}
          tabIndex={i === (current < 0 ? 0 : current) ? 0 : -1}
          data-autofocus={on ? "" : undefined}
          disabled={!allowed(p.range)}
          onClick={() => onApply(p.range, false)}
        >
          {label(p)}
        </button>
      </li>
    );
  };

  const input = (at: "from" | "to", ref: typeof fromRef, text: string, set: (t: string) => void) => {
    const msg = shown[at] ? message(at) : "";
    return (
      <div className="timerange-input">
        <label className="field-label" htmlFor={`${uid}${at}`}>{at === "from" ? m.from : m.to}</label>
        <input
          ref={ref}
          id={`${uid}${at}`}
          type="text"
          className="field-control"
          autoComplete="off"
          spellCheck={false}
          value={text}
          placeholder={at === "from" ? "now-6h" : "now"}
          aria-invalid={msg ? true : undefined}
          aria-describedby={`${uid}hint ${uid}${at}err`}
          data-autofocus={at === "from" && current < 0 ? "" : undefined}
          onChange={(e) => {
            set(e.target.value);
            setPending("");
          }}
          onBlur={() => reveal(at)}
          onKeyDown={(e) => {
            // Enter applies, never submits a form the picker sits in.
            if (e.key !== "Enter") return;
            e.preventDefault();
            apply();
          }}
        />
        <p id={`${uid}${at}err`} className="timerange-error" aria-live="polite">{msg}</p>
      </div>
    );
  };

  return (
    <div className="timerange-body" onPointerDown={pressStart}>
      <div ref={quick} className="timerange-quick" onKeyDown={keyDown}>
        {recent.length > 0 && (
          <>
            <p id={`${uid}recent`} className="timerange-heading">{m.recent}</p>
            <ul className="timerange-list" aria-labelledby={`${uid}recent`}>{recent.map((r, i) => option({ range: r }, i))}</ul>
          </>
        )}
        <p id={`${uid}presets`} className="timerange-heading">{m.presets}</p>
        <ul className="timerange-list" aria-labelledby={`${uid}presets`}>{presets.map((p, i) => option(p, recent.length + i))}</ul>
      </div>
      <div className="timerange-custom" role="group" aria-labelledby={`${uid}custom`}>
        <p id={`${uid}custom`} className="timerange-heading">{m.custom}</p>
        {input("from", fromRef, fromText, setFromText)}
        {input("to", toRef, toText, setToText)}
        <p id={`${uid}hint`} className="timerange-hint">{m.hint}</p>
        <Calendar mode="range" value={days} onValueChange={pickDays} locale={locale} weekStartsOn={weekStartsOn} defaultMonth={days.end || days.start || undefined} />
        <Button type="button" onClick={apply}>{m.apply}</Button>
      </div>
      {timeZoneSwitch && (
        <div className="timerange-foot">
          <span id={`${uid}tz`} className="timerange-heading">{m.timeZone}</span>
          <SegmentedControl
            size="sm"
            aria-labelledby={`${uid}tz`}
            value={tz}
            onValueChange={(v) => onTimeZone(v as TimeZoneMode)}
            options={[{ value: "local", label: m.local }, { value: "UTC", label: m.utc }]}
          />
        </div>
      )}
    </div>
  );
}

/**
 * A time range for dashboards (Grafana-style): relative ("지난 1시간", "now-15m → now", today) or absolute (two
 * moments). The bar shows the range's label; ◀ ▶ move it by its own length and zoom out makes it twice as long. The
 * panel offers recent ranges and presets (one Tab stop, ↑/↓), and From/To fields that take expressions ("now-6h",
 * "now/d"), shorthands ("15m") or moments ("2026-12-14 09:00"), with a range calendar for whole days. A range that ends
 * before it starts or leaves `min`/`max` is an error (in the panel, and on the group inside a Field). `name` submits
 * both ends; a native form reset puts back the first range. On a phone the panel is a bottom sheet.
 */
export function TimeRangePicker(props: TimeRangePickerProps) {
  const m = useMessages(timeRangePickerMessages);
  const {
    value: valueProp, defaultValue = DEFAULT, onValueChange, presets: presetsProp = defaultTimeRangePresets, min, max, timeZone: tzProp, defaultTimeZone = "local",
    onTimeZoneChange, timeZoneSwitch = false, recentRanges, defaultRecentRanges = [], onRecentRangesChange, recentLimit = 4, name, fromName, toName, form,
    disabled, size, navigation = true, locale: localeProp, weekStartsOn, addon, now: nowProp, open: openProp, defaultOpen, onOpenChange,
    id, className, ref, "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy, ...rest
  } = props;
  const locale = useIntlLocale(localeProp);
  const ctx = useFieldContext();
  const field = useFieldControl({ id, "aria-describedby": describedBy, disabled });
  const hydrated = useHydrated();
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [initial] = useState(() => valueProp ?? defaultValue);
  const [tz, setTz] = useControllable(tzProp, defaultTimeZone, onTimeZoneChange);
  const [recent, setRecent] = useControllable(recentRanges, defaultRecentRanges, onRecentRangesChange);
  const off = !!field.disabled;
  const [open, setOpen] = useOpenState(off ? false : openProp, defaultOpen ?? false, onOpenChange);
  const first = weekStartsOn ?? weekStart(locale);
  const now = nowProp ?? (() => new Date());
  const bounds: Bounds = { opts: { timeZone: tz, weekStartsOn: first }, min, max, now };
  const words: TimeRangeWords = m;
  const presets = presetsProp.map(presetOf);
  const uid = useId();
  const labelId = `${uid}l`;
  const [said, setSaid] = useState("");

  // A moment that names its offset is shown in the browser's zone only once hydrated (the server's zone may differ).
  const zoned = tz === "local" && (hasOffset(value.from) || hasOffset(value.to));
  const named = presets.find((p) => sameRange(p.range, value))?.label;
  const label = named ?? formatTimeRange(value, { locale, timeZone: zoned && !hydrated ? "UTC" : tz, words });

  const commit = (next: TimeRange, announce = false) => {
    if (!sameRange(next, value)) setValue(next);
    if (announce) setSaid(formatTimeRange(next, { locale, timeZone: tz, words }));
  };
  const apply = (next: TimeRange, custom: boolean) => {
    commit(next);
    if (custom) {
      const list = [next, ...recent.filter((r) => !sameRange(r, next))].slice(0, Math.max(0, recentLimit));
      if (list.length !== recent.length || list.some((r, i) => !sameRange(r, recent[i]!))) setRecent(list);
    }
    setOpen(false);
  };

  // ◀ ▶ and zoom stay inside min/max: a step that would cross one stops at it, keeping the length.
  const clamp = (r: TimeRange | null): TimeRange | null => {
    if (!r) return null;
    const n = now();
    const res = resolveTimeRange(r, n, bounds.opts);
    if (!res) return null;
    let from = res.from.getTime(), to = res.to.getTime();
    const span = to - from;
    const lo = min ? resolveTime(min, n, false, bounds.opts)?.getTime() : undefined;
    const hi = max ? resolveTime(max, n, true, bounds.opts)?.getTime() : undefined;
    // Clamped ends land on a whole minute inside the bound: an absolute end keeps only seconds, and a relative bound
    // ("now-30d") moves on, so the bound itself would be out of bounds a moment later.
    if (hi !== undefined && to > hi) [from, to] = [Math.floor(hi / MIN) * MIN - span, Math.floor(hi / MIN) * MIN];
    if (lo !== undefined && from < lo) {
      const start = Math.ceil(lo / MIN) * MIN;
      [from, to] = [start, Math.min(start + span, hi === undefined ? Infinity : Math.floor(hi / MIN) * MIN)];
    }
    if (to <= from) return null;
    const exact = from === res.from.getTime() && to === res.to.getTime();
    return exact ? r : { from: toAbsolute(new Date(from), tz), to: toAbsolute(new Date(to), tz) };
  };
  const res = hydrated ? resolveTimeRange(value, now(), bounds.opts) : null;
  const lo = hydrated && min ? resolveTime(min, now(), false, bounds.opts) : null;
  const hi = hydrated && max ? resolveTime(max, now(), true, bounds.opts) : null;
  // Against the whole minutes ◀ ▶ stop at (see clamp), or a range stopped there would still offer a step that can't move.
  const canPrev = !res || !lo || res.from.getTime() > Math.ceil(lo.getTime() / MIN) * MIN;
  const canNext = !res || !hi || res.to.getTime() < Math.floor(hi.getTime() / MIN) * MIN;
  const step = (dir: -1 | 1) => {
    const next = clamp(shiftTimeRange(value, dir, now(), bounds.opts));
    if (next) commit(next, true);
  };
  const zoom = () => {
    const next = clamp(zoomTimeRange(value, 2, now(), bounds.opts));
    if (next) commit(next, true);
  };

  // A value that can't be a range (from outside: unreadable, backwards, out of bounds) is a constraint error on the
  // group, so a Field shows it and a form won't submit it.
  const carrier = useRef<HTMLInputElement>(null);
  const valueFlaw = hydrated ? flaw(value, bounds) : null;
  const invalid = valueFlaw ? m[valueFlaw.why] : "";
  useLayoutEffect(() => carrier.current?.setCustomValidity(invalid));

  const root = useRef<HTMLDivElement>(null);
  const setRoot = useMergedRefs(root, ref);
  useFormReset(root, () => {
    setOpen(false);
    if (!sameRange(value, initial)) setValue(initial);
  });

  // Each open starts fresh on the current range (the panel remounts as it opens, before its marked item takes focus).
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

  const group = labelledBy ?? ctx?.labelId;
  const sm = size === "sm";
  return (
    <div
      ref={setRoot}
      role="group"
      aria-label={group ? undefined : ariaLabel ?? m.label}
      aria-labelledby={group}
      className={cx("timerange", sm && "timerange-sm", className)}
      data-disabled={off || undefined}
      {...rest}
    >
      <div className="timerange-bar" data-invalid={(ctx?.invalid ?? !!invalid) || undefined}>
        {navigation && (
          <button type="button" className="timerange-step" aria-label={m.earlier} title={m.earlier} disabled={off || !canPrev} onClick={() => step(-1)}>{PREV}</button>
        )}
        <Popover
          ref={panel}
          open={open}
          onOpenChange={setOpen}
          align="start"
          aria-label={m.dialog}
          className="timerange-panel"
          trigger={(p) => (
            <button
              type="button"
              {...p}
              id={field.id}
              className="timerange-trigger"
              disabled={off}
              // Named by the Field's label and the range ("기간 지난 1시간"), else by the range alone.
              aria-labelledby={group ? `${group} ${labelId}` : undefined}
              aria-describedby={field["aria-describedby"]}
            >
              {CLOCK}
              <span id={labelId} className="timerange-label">
                {label}
                {tz === "UTC" && <span className="timerange-sr"> (UTC)</span>}
              </span>
              {tz === "UTC" && <span className="timerange-zone" aria-hidden>UTC</span>}
              {CHEVRON}
            </button>
          )}
          content={
            <Panel
              key={gen}
              {...{ value, presets, recent, bounds, tz, locale, words, m, hydrated, timeZoneSwitch }}
              weekStartsOn={first}
              onApply={apply}
              onTimeZone={setTz}
            />
          }
        />
        {navigation && (
          <>
            <button type="button" className="timerange-step" aria-label={m.later} title={m.later} disabled={off || !canNext} onClick={() => step(1)}>{NEXT}</button>
            <button type="button" className="timerange-step" aria-label={m.zoomOut} title={m.zoomOut} disabled={off} onClick={zoom}>{ZOOM_OUT}</button>
          </>
        )}
      </div>
      {addon}
      <span className="timerange-live" aria-live="polite">{said}</span>
      <input ref={carrier} className="field-validity" tabIndex={-1} aria-hidden autoComplete="off" form={form} disabled={off} onFocus={() => root.current?.querySelector<HTMLElement>(".timerange-trigger")?.focus()} />
      {name && <input type="hidden" name={name} form={form} value={value.from} disabled={off} />}
      {name && <input type="hidden" name={name} form={form} value={value.to} disabled={off} />}
      {fromName && <input type="hidden" name={fromName} form={form} value={value.from} disabled={off} />}
      {toName && <input type="hidden" name={toName} form={form} value={value.to} disabled={off} />}
    </div>
  );
}
