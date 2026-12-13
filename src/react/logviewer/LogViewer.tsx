import {
  useDeferredValue, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type ComponentProps, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref,
} from "react";
import { IconButton, Button } from "../button/Button.js";
import { CopyButton } from "../clipboard/CopyButton.js";
import { copyText } from "../clipboard/copy.js";
import { Input } from "../form/Input.js";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { isRtl } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { Toggle } from "../toggle/Toggle.js";
import { Toolbar, ToolbarSeparator } from "../toolbar/Toolbar.js";
import { useAnnouncer } from "../virtual/announce.js";
import { useVirtualizer } from "../virtual/useVirtualizer.js";
import { ansiCss, parseAnsi, stripAnsi, type AnsiSpan } from "./ansi.js";
import { compile, firstFrom, inLine, MAX_MATCHES, search, type LogMatch } from "./search.js";

export type LogLevel = "debug" | "info" | "warn" | "error";
/** A line with what is known about it; a plain string is a line of text (its level read from it). */
export interface LogEntry {
  text: string;
  level?: LogLevel;
  /** When it was written: a timestamp column shows it. */
  time?: Date | number | string;
}
export type LogLine = string | LogEntry;
/** Selected lines, by index, both ends included. */
export interface LogSelection {
  start: number;
  end: number;
}
export interface LogViewerHandle {
  /** Scrolls a line (an index) into view; `select` also selects it. */
  scrollToLine: (index: number, options?: { select?: boolean }) => void;
  /** To the last line: following new lines resumes. */
  scrollToEnd: () => void;
  /** Focuses the search field. */
  focusSearch: () => void;
}

export interface LogViewerProps extends Omit<ComponentProps<"div">, "children"> {
  /** The lines, oldest first. For a stream, `useLogBuffer` batches them. */
  lines: readonly LogLine[];
  /** The level of a line without one. Default: a level word in the text (INFO, WARN, ERROR, DEBUG, level=…). */
  getLevel?: (line: LogLine, text: string) => LogLevel | undefined;
  /** The number of the first line (when older lines were dropped). Default 1. */
  firstLineNumber?: number;
  /** A column of line numbers that select lines (default true). */
  lineNumbers?: boolean;
  /** Long lines wrap instead of scrolling sideways. */
  wrap?: boolean;
  defaultWrap?: boolean;
  onWrapChange?: (wrap: boolean) => void;
  /** ANSI colours and styles (SGR) are drawn; off, the escapes are only removed. Default on. */
  ansi?: boolean;
  defaultAnsi?: boolean;
  onAnsiChange?: (ansi: boolean) => void;
  /** The timestamp column (lines with `time`). Default on when the first line has one. */
  timestamps?: boolean;
  defaultTimestamps?: boolean;
  onTimestampsChange?: (shown: boolean) => void;
  /** Formats a timestamp. Default hours to milliseconds in the locale (24-hour). */
  formatTime?: (time: Date) => string;
  /** Stays at the last line as lines come, until scrolled up (a "jump to the end" button then). Default true. */
  follow?: boolean;
  selection?: LogSelection | null;
  defaultSelection?: LogSelection | null;
  /** Lines selected (a click on a line number; Shift extends; Space and Shift+↑/↓ from the keyboard), or null. */
  onLineSelect?: (selection: LogSelection | null, lines: LogLine[]) => void;
  /** The search field in the toolbar; ⌘F / Ctrl+F reaches it while focus is in the viewer. Default true. */
  searchable?: boolean;
  defaultQuery?: string;
  /** The toolbar (search, wrap, ANSI, timestamps, copy). Default true. */
  toolbar?: boolean;
  /** More controls at the end of the toolbar (pause, clear, download). */
  actions?: ReactNode;
  /** New lines are announced, counted, at most once per `announceInterval` ms. Default true. */
  announce?: boolean;
  announceInterval?: number;
  /** A line's height before it is measured (px). Default 20. */
  estimateLineHeight?: number;
  /** Shown when there are no lines. */
  empty?: ReactNode;
  handleRef?: Ref<LogViewerHandle>;
}

const LEVEL_WORDS: Record<string, LogLevel> = {
  TRACE: "debug", DEBUG: "debug", INFO: "info", NOTICE: "info", WARN: "warn", WARNING: "warn", ERROR: "error", ERR: "error", FATAL: "error", CRITICAL: "error", PANIC: "error",
};
const LEVEL_RE = /\b(TRACE|DEBUG|INFO|NOTICE|WARN(?:ING)?|ERR(?:OR)?|FATAL|CRITICAL|PANIC)\b|\blevel=(\w+)/;

/** A level word near the start of the line: an upper-case one (INFO, WARN, ERROR…) or `level=…`. */
export function detectLevel(text: string): LogLevel | undefined {
  const m = LEVEL_RE.exec(text.length > 200 ? text.slice(0, 200) : text);
  if (!m) return undefined;
  return LEVEL_WORDS[(m[1] ?? m[2] ?? "").toUpperCase()];
}

const textOf = (l: LogLine) => (typeof l === "string" ? l : l.text);

/** The plain text split at style and match boundaries: styled runs, and marks over them. */
function pieces(text: string, spans: AnsiSpan[], marks: { start: number; end: number; current: boolean }[]): ReactNode[] {
  if (!spans.length && !marks.length) return [text];
  const cuts = new Set([0, text.length]);
  for (const s of spans) cuts.add(s.start).add(s.end);
  for (const mk of marks) cuts.add(mk.start).add(mk.end);
  const at = [...cuts].filter((c) => c >= 0 && c <= text.length).sort((a, b) => a - b);
  const out: ReactNode[] = [];
  let si = 0, mi = 0;
  for (let k = 0; k < at.length - 1; k++) {
    const a = at[k]!, b = at[k + 1]!;
    while (si < spans.length && spans[si]!.end <= a) si++;
    while (mi < marks.length && marks[mi]!.end <= a) mi++;
    const span = spans[si] && spans[si]!.start <= a ? spans[si] : undefined;
    const mark = marks[mi] && marks[mi]!.start <= a ? marks[mi] : undefined;
    const chunk = text.slice(a, b);
    const styled = span ? <span key={`s${a}`} style={ansiCss(span.style) as CSSProperties}>{chunk}</span> : chunk;
    out.push(mark ? <mark key={`m${a}`} className="log-mark" data-current={mark.current ? "" : undefined}>{styled}</mark> : typeof styled === "string" ? <span key={`t${a}`}>{styled}</span> : styled);
  }
  return out;
}

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const icons = {
  search: <Svg><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Svg>,
  up: <Svg><path d="m18 15-6-6-6 6" /></Svg>,
  down: <Svg><path d="m6 9 6 6 6-6" /></Svg>,
  wrap: <Svg><path d="M3 6h18M3 12h15a3 3 0 0 1 0 6h-4" /><path d="m16 16-2 2 2 2" /><path d="M3 18h7" /></Svg>,
  ansi: <Svg><path d="M4 20 10 4h1l6 16M6.5 14h9" /></Svg>,
  time: <Svg><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>,
  end: <Svg><path d="M12 4v14m-6-6 6 6 6-6M5 20h14" /></Svg>,
  warn: <Svg><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4m0 3h.01" /></Svg>,
  error: <Svg><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6m0-6-6 6" /></Svg>,
  debug: <Svg><path d="M8 12h8" /></Svg>,
};

/**
 * A log: a virtualized list of lines (100,000 and more) with line numbers, levels, ANSI colours, timestamps, search
 * (⌘F / Ctrl+F while focus is in it; Enter and Shift+Enter go through the matches), line selection and copy. It follows
 * the last line as lines come until the user scrolls up, then offers a jump back. New lines are announced as a count,
 * at most every few seconds; the lines themselves are not read out (`role="log"` with its live region off).
 */
/**
 * A line number's name ("24번 줄", "Line 24") from its content, the number shown and the words around it hidden: an
 * aria-label would not contain the visible "24" as a word of its own ("24번"), and speech input users say what they see.
 */
function lineName(label: string, n: number) {
  const num = String(n), at = label.indexOf(num);
  if (at < 0) return <>{num}<span className="log-viewer-sr"> {label}</span></>;
  const before = label.slice(0, at), after = label.slice(at + num.length);
  return (
    <>
      {before && <span className="log-viewer-sr">{before}</span>}
      {num}
      {after && <span className="log-viewer-sr">{after}</span>}
    </>
  );
}

export function LogViewer(props: LogViewerProps) {
  const m = useMessages().logViewer;
  const locale = useIntlLocale();
  const {
    lines, getLevel = (_l: LogLine, t: string) => detectLevel(t), firstLineNumber = 1, lineNumbers = true,
    wrap: wrapProp, defaultWrap = false, onWrapChange, ansi: ansiProp, defaultAnsi = true, onAnsiChange,
    timestamps: tsProp, defaultTimestamps, onTimestampsChange, formatTime, follow = true,
    selection: selProp, defaultSelection = null, onLineSelect, searchable = true, defaultQuery = "", toolbar = true, actions,
    announce: speak = true, announceInterval = 5000, estimateLineHeight = 20, empty, handleRef,
    className, style, onKeyDown, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, ...rest
  } = props;
  const count = lines.length;
  const first = lines[0];
  const [wrap, setWrap] = useControllable(wrapProp, defaultWrap, onWrapChange);
  const [ansi, setAnsi] = useControllable(ansiProp, defaultAnsi, onAnsiChange);
  const hasTime = first !== undefined && typeof first !== "string" && first.time !== undefined;
  const [timestamps, setTimestamps] = useControllable(tsProp, defaultTimestamps ?? hasTime, onTimestampsChange);
  const [selection, setSelection] = useControllable<LogSelection | null>(selProp, defaultSelection, (s) =>
    onLineSelect?.(s, s ? lines.slice(s.start, s.end + 1) : []),
  );
  const anchor = useRef<number | null>(null);

  // ---- Search ------------------------------------------------------------------------------------------------------
  const [query, setQuery] = useState(defaultQuery);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [regex, setRegex] = useState(false);
  const deferred = useDeferredValue(query);
  const re = useMemo(() => compile(deferred, { caseSensitive, regex }), [deferred, caseSensitive, regex]);
  const invalid = regex && query !== "" && compile(query, { caseSensitive, regex }) === null;
  const found = useRef<{ re: RegExp | null; lines: readonly LogLine[]; matches: LogMatch[] }>({ re: null, lines: [], matches: [] });
  const matches = useMemo(() => {
    if (!re) return (found.current = { re, lines, matches: [] }).matches;
    const prev = found.current, n = prev.lines.length;
    // Only grew (a stream): search the new lines only.
    const grew = prev.re === re && n > 0 && count >= n && lines[0] === prev.lines[0] && lines[n - 1] === prev.lines[n - 1];
    const plain = (i: number) => stripAnsi(textOf(lines[i]!));
    const out = grew ? search(plain, count, re, n, prev.matches.slice()) : search(plain, count, re);
    found.current = { re, lines, matches: out };
    return out;
  }, [re, lines, count]);
  const [current, setCurrent] = useState(-1);
  const cur = current >= 0 && current < matches.length ? current : -1;

  // ---- Lines -------------------------------------------------------------------------------------------------------
  const [focusWithin, setFocusWithin] = useState(false);
  const [active, setActive] = useState(-1);
  const v = useVirtualizer({
    count, estimateSize: estimateLineHeight, overscan: 8, initialAlign: follow ? "end" : "start", follow: follow ? "end" : false,
    initialCount: 30, keepMounted: focusWithin && active >= 0 && active < count ? [active] : undefined,
  });
  const scroller = useRef<HTMLDivElement>(null);
  const scrollerRefs = useMergedRefs<HTMLDivElement>(scroller, v.scrollRef);
  const searchInput = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<number | null>(null);
  const searchId = useId(), countId = useId();

  const goToMatch = (k: number) => {
    if (!matches.length) return;
    const n = (k + matches.length) % matches.length;
    setCurrent(n);
    const line = matches[n]!.line, vis = v.visibleRange();
    if (line < vis.start || line >= vis.end) v.scrollToIndex(line, { align: "center" });
  };
  // A new search starts at the first match from the top of the view.
  useEffect(() => {
    if (!re) return setCurrent(-1);
    const k = firstFrom(found.current.matches, v.visibleRange().start);
    setCurrent(k);
    if (k >= 0) {
      const line = found.current.matches[k]!.line, vis = v.visibleRange();
      if (line < vis.start || line >= vis.end) v.scrollToIndex(line, { align: "center" });
    }
  }, [re]);
  // The current match, sideways too (long lines that don't wrap).
  useLayoutEffect(() => {
    if (cur < 0) return;
    scroller.current?.querySelector("mark[data-current]")?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [cur, matches]);

  const select = (i: number, extend: boolean) => {
    if (extend && anchor.current !== null) {
      const a = Math.min(anchor.current, i), b = Math.max(anchor.current, i);
      setSelection({ start: a, end: b });
      return;
    }
    anchor.current = i;
    setSelection(selection && selection.start === i && selection.end === i ? null : { start: i, end: i });
  };
  const moveTo = (i: number, extend: boolean) => {
    const j = Math.max(0, Math.min(count - 1, i));
    if (extend) {
      if (anchor.current === null) anchor.current = active >= 0 ? active : j;
      select(j, true);
    }
    setActive(j);
    pendingFocus.current = j;
    v.scrollToIndex(j, { align: "auto" });
  };
  useLayoutEffect(() => {
    const j = pendingFocus.current;
    if (j === null) return;
    const el = scroller.current?.querySelector<HTMLElement>(`[data-line="${j}"] .log-line-number`);
    if (el) {
      pendingFocus.current = null;
      el.focus({ preventScroll: true });
    }
  });

  const selectedText = () => {
    const s = selection;
    const part = s ? lines.slice(s.start, s.end + 1) : lines;
    return part.map((l) => stripAnsi(textOf(l))).join("\n");
  };

  const onLineKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const page = Math.max(1, v.visibleRange().end - v.visibleRange().start - 1);
    const rtl = scroller.current ? isRtl(scroller.current) : false;
    switch (e.key) {
      case "ArrowDown": moveTo(i + 1, e.shiftKey); break;
      case "ArrowUp": moveTo(i - 1, e.shiftKey); break;
      case "PageDown": moveTo(i + page, e.shiftKey); break;
      case "PageUp": moveTo(i - page, e.shiftKey); break;
      case "Home": moveTo(0, e.shiftKey); break;
      case "End": moveTo(count - 1, e.shiftKey); break;
      case "ArrowLeft":
      case "ArrowRight": {
        const sc = scroller.current;
        if (!sc || wrap) return;
        const toEnd = (e.key === "ArrowRight") !== rtl;
        sc.scrollLeft += (toEnd ? 40 : -40) * (rtl ? -1 : 1);
        break;
      }
      case "Escape":
        if (!selection) return;
        setSelection(null);
        anchor.current = null;
        break;
      case "c":
      case "C":
        if (!(e.metaKey || e.ctrlKey) || !selection || window.getSelection()?.toString()) return;
        void copyText(selectedText());
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  };

  // ---- Following, and the jump back ----------------------------------------------------------------------------------
  const end = firstLineNumber + count; // past the last line's number: grows with every line, also when old ones drop
  const leftAt = useRef<number | null>(null);
  if (v.atEnd) leftAt.current = null;
  else leftAt.current ??= end;
  const unseen = leftAt.current === null ? 0 : end - leftAt.current;
  const showJump = follow && !v.atEnd && count > 0;

  // ---- Announcing new lines: a count (and how many are errors), at most once per interval ------------------------
  const [region, say] = useAnnouncer("log-viewer-status", 0);
  const told = useRef<{ end: number; lines: number; errors: number; timer?: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => {
    const t = told.current;
    if (!t) {
      told.current = { end, lines: 0, errors: 0 };
      return;
    }
    if (end <= t.end) {
      t.end = end;
      return;
    }
    const added = Math.min(end - t.end, count);
    t.end = end;
    if (!speak) return;
    t.lines += added;
    for (let i = Math.max(0, count - Math.min(added, 2000)); i < count; i++) {
      const l = lines[i]!;
      if (((typeof l !== "string" ? l.level : undefined) ?? getLevel(l, stripAnsi(textOf(l)))) === "error") t.errors++;
    }
    t.timer ??= setTimeout(() => {
      say(m.newLines(t.lines, t.errors));
      t.lines = t.errors = 0;
      t.timer = undefined;
    }, announceInterval);
  }, [end]);
  useEffect(() => () => clearTimeout(told.current?.timer), []);

  useImperativeHandle(handleRef, () => ({
    scrollToLine: (i, { select: sel } = {}) => {
      const j = Math.max(0, Math.min(count - 1, i));
      v.scrollToIndex(j, { align: "center" });
      setActive(j);
      if (sel) {
        anchor.current = j;
        setSelection({ start: j, end: j });
      }
    },
    scrollToEnd: () => v.scrollToEnd(),
    focusSearch: () => searchInput.current?.focus(),
  }));

  const fmt = useMemo(() => {
    if (formatTime) return formatTime;
    const f = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", fractionalSecondDigits: 3 } as Intl.DateTimeFormatOptions);
    return (d: Date) => f.format(d);
  }, [formatTime, locale]);

  const vis = v.visibleRange();
  const tabLine = active >= v.range.start && active < v.range.end ? active : Math.max(v.range.start, Math.min(vis.start, count - 1));
  const digits = String(firstLineNumber + Math.max(0, count - 1)).length;
  const label = ariaLabel ?? (ariaLabelledby ? undefined : m.label);

  const row = (i: number, kept: boolean, start: number) => {
    const line = lines[i]!;
    const raw = textOf(line);
    const parsed = ansi ? parseAnsi(raw) : { text: stripAnsi(raw), spans: [] };
    const level = (typeof line !== "string" ? line.level : undefined) ?? getLevel(line, parsed.text);
    const time = typeof line !== "string" && line.time !== undefined ? new Date(line.time) : undefined;
    const { from, to } = re ? inLine(matches, i) : { from: 0, to: 0 };
    const marks = [];
    for (let k = from; k < to; k++) marks.push({ start: matches[k]!.start, end: matches[k]!.end, current: k === cur });
    const selected = !!selection && i >= selection.start && i <= selection.end;
    return (
      <div
        key={i}
        ref={v.measureElement}
        data-index={i}
        data-line={i}
        className="log-line"
        data-level={level}
        data-selected={selected ? "" : undefined}
        data-kept={kept ? "" : undefined}
        style={kept ? { position: "absolute", insetBlockStart: start, insetInline: 0 } : undefined}
      >
        {lineNumbers && (
          <button
            type="button"
            className="log-line-number"
            tabIndex={i === tabLine ? 0 : -1}
            aria-pressed={selected}
            onClick={(e) => {
              setActive(i);
              select(i, e.shiftKey);
            }}
            onFocus={() => setActive(i)}
            onKeyDown={(e) => onLineKey(e, i)}
          >
            {lineName(m.line(firstLineNumber + i), firstLineNumber + i)}
          </button>
        )}
        {timestamps && (
          <span className="log-line-time">{time && !Number.isNaN(time.getTime()) ? <time dateTime={time.toISOString()} suppressHydrationWarning>{fmt(time)}</time> : null}</span>
        )}
        <span className="log-line-level">
          {level === "warn" || level === "error" || level === "debug" ? icons[level] : null}
          {level && level !== "info" ? <span className="log-viewer-sr">{m.levels[level]} </span> : null}
        </span>
        <span className="log-line-text">{pieces(parsed.text, parsed.spans, marks)}</span>
      </div>
    );
  };

  const counter = !re ? (invalid ? m.invalidRegex : "") : matches.length === 0 ? m.noMatches : m.matches(cur + 1, matches.length, matches.length >= MAX_MATCHES);

  return (
    <div
      {...rest}
      className={cx("log-viewer", className)}
      style={{ ...style, "--log-digits": digits } as CSSProperties}
      data-wrap={wrap ? "" : undefined}
      data-ansi={ansi ? "" : undefined}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        if (searchable && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "f") {
          e.preventDefault();
          searchInput.current?.focus();
          searchInput.current?.select();
        }
      }}
      onFocus={() => setFocusWithin(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusWithin(false);
      }}
    >
      {toolbar && (
        <Toolbar className="log-viewer-toolbar" aria-label={m.tools}>
          {searchable && (
            <>
              <Input
                ref={searchInput}
                id={searchId}
                type="search"
                size="sm"
                className="log-viewer-search"
                prefix={icons.search}
                suffix={counter ? <span id={countId} className="log-viewer-count" data-invalid={invalid ? "" : undefined}>{counter}</span> : undefined}
                aria-label={m.search}
                aria-describedby={counter ? countId : undefined}
                aria-invalid={invalid || undefined}
                placeholder={m.searchPlaceholder}
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    goToMatch(cur < 0 ? 0 : cur + (e.shiftKey ? -1 : 1));
                  } else if (e.key === "Escape" && query) {
                    e.preventDefault();
                    e.stopPropagation();
                    setQuery("");
                  }
                }}
              />
              <IconButton size="sm" icon={icons.up} label={m.prev} disabled={!matches.length} onClick={() => goToMatch(cur - 1)} />
              <IconButton size="sm" icon={icons.down} label={m.next} disabled={!matches.length} onClick={() => goToMatch(cur + 1)} />
              <Toggle size="sm" pressed={caseSensitive} onPressedChange={setCaseSensitive} label={m.matchCase} icon={<span className="log-viewer-glyph" aria-hidden>Aa</span>} />
              <Toggle size="sm" pressed={regex} onPressedChange={setRegex} label={m.regex} icon={<span className="log-viewer-glyph" aria-hidden>.*</span>} />
              <ToolbarSeparator />
            </>
          )}
          <Toggle size="sm" pressed={wrap} onPressedChange={setWrap} label={m.wrap} icon={icons.wrap} />
          <Toggle size="sm" pressed={ansi} onPressedChange={setAnsi} label={m.ansi} icon={icons.ansi} />
          {(hasTime || tsProp !== undefined) && <Toggle size="sm" pressed={timestamps} onPressedChange={setTimestamps} label={m.timestamps} icon={icons.time} />}
          <ToolbarSeparator />
          <CopyButton value={selectedText} label={selection ? m.copySelection(selection.end - selection.start + 1) : m.copyAll} disabled={!count} />
          {actions}
        </Toolbar>
      )}
      <div className="log-viewer-body">
        <div
          ref={scrollerRefs}
          className="log-viewer-scroller"
          role="log"
          aria-live="off"
          aria-label={label}
          aria-labelledby={ariaLabelledby}
          tabIndex={lineNumbers && count ? undefined : 0}
        >
          {count === 0 ? (
            <div className="log-viewer-empty">{empty ?? m.empty}</div>
          ) : (
            <div ref={v.listRef} className="log-viewer-lines" data-timestamps={timestamps ? "" : undefined} style={{ paddingBlockStart: v.before, paddingBlockEnd: v.after }}>
              {v.items.map((it) => row(it.index, it.kept, it.start))}
            </div>
          )}
        </div>
        {showJump && (
          <Button size="sm" variant="secondary" className="log-viewer-jump" icon={icons.end} onClick={() => v.scrollToEnd({ behavior: "smooth" })}>
            {unseen > 0 ? m.jumpNew(unseen) : m.jump}
          </Button>
        )}
      </div>
      {region}
    </div>
  );
}
