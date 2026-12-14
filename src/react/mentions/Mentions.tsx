import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { matchQuery } from "../combobox/match.js";
import { useListbox, type ComboboxOption } from "../combobox/listbox.js";
import { Textarea, type TextareaProps } from "../form/Input.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { place } from "../popover/place.js";
import { caretBox, type CaretBox } from "./caret.js";
import { findMention, type ActiveMention } from "./text.js";

export interface MentionOption {
  /** What goes into the text after the prefix ("김하나" makes "@김하나"). Unique within a list. */
  value: string;
  /** What the list shows (default the value). */
  label?: ReactNode;
  /** What the filter matches, when the label isn't a string (default the label or the value). */
  textValue?: string;
  /** A quieter second line (a team, an email). */
  description?: ReactNode;
  /** Before the label (an Avatar). */
  avatar?: ReactNode;
  disabled?: boolean;
  /** A heading to list it under. */
  group?: string;
}

export interface MentionsProps extends Omit<TextareaProps, "value" | "defaultValue" | "onSelect" | "prefix"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** The suggestions: one list for every prefix, or a list per prefix ({ "@": people, "#": channels }). */
  options?: MentionOption[] | Record<string, MentionOption[]>;
  /** What opens the suggestions (default "@"); several may be given. */
  prefix?: string | string[];
  /** Put after an inserted mention (default " "). */
  split?: string;
  /** Which options a query keeps. Default: the label (or value) contains it, Korean initials too ("ㄱㅎ" finds 김하나).
   * false keeps them all (a server already filtered them). */
  filter?: ((option: MentionOption, query: string, trigger: string) => boolean) | false;
  /** Suggestions from a server: called after a short pause in typing, earlier calls aborted. Its results aren't filtered
   * again unless `filter` is given. */
  loadOptions?: (query: string, trigger: string, signal: AbortSignal) => Promise<MentionOption[]>;
  /** The pause before `loadOptions` (ms, default 200). */
  loadDelay?: number;
  /** Called as the query changes (for an app that loads `options` itself; pair it with `loading`). */
  onSearch?: (query: string, trigger: string) => void;
  /** Shows the loading row (with `onSearch`). */
  loading?: boolean;
  /** Called after a suggestion is inserted. */
  onSelect?: (option: MentionOption, trigger: string) => void;
  /** Shown when nothing matches (default "맞는 항목이 없습니다" / "No matches"); null closes the list instead. */
  emptyLabel?: ReactNode | null;
  loadingLabel?: ReactNode;
  /** The suggestion list's name (default "제안" / "Suggestions"). */
  listLabel?: string;
  /** Classes and style for the box around the textarea and the list (the rest go to the textarea). */
  containerClassName?: string;
  containerStyle?: CSSProperties;
}

const listOf = (options: MentionsProps["options"], trigger: string): MentionOption[] =>
  !options ? [] : Array.isArray(options) ? options : options[trigger] ?? [];
const textOf = (o: MentionOption) => o.textValue ?? (typeof o.label === "string" ? o.label : o.value);
const defaultFilter = (o: MentionOption, q: string) => matchQuery(textOf(o), q) || matchQuery(o.value, q);

/**
 * A textarea that suggests people (or channels, tags) when a prefix is typed: "@" opens a list at the caret that
 * filters as the name is typed — Korean initials too ("@ㄱㅎ" finds 김하나) — from local options or a server. ↑/↓ choose,
 * Enter or Tab inserts "@이름 ", Escape closes. While an IME composes it never opens the list, and its keys stay the
 * IME's. The value is plain text (`parseMentions` reads the mentions back out). A Field, `name`, reset and the
 * Textarea's growth and limit work as usual.
 */
export function Mentions(props: MentionsProps) {
  const m = useMessages().mentions;
  const {
    value: valueProp, defaultValue = "", onValueChange, options, prefix = "@", split = " ", filter, loadOptions, loadDelay = 200, onSearch,
    loading: loadingProp, onSelect, emptyLabel = m.empty, loadingLabel = m.loading, listLabel = m.list, containerClassName, containerStyle,
    ref, onChange, onKeyDown, onKeyUp, onClick, onBlur, onScroll, onCompositionStart, onCompositionEnd, "aria-describedby": describedBy, ...rest
  } = props;
  const prefixes = typeof prefix === "string" ? [prefix] : prefix;
  const uid = useId();
  const hintId = `${uid}h`;
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [mention, setMention] = useState<ActiveMention | null>(null);
  const [at, setAt] = useState<CaretBox | null>(null);
  const [remote, setRemote] = useState<{ key: string; options: MentionOption[] } | null>(null);
  const [fetching, setFetching] = useState(false);

  const ta = useRef<HTMLTextAreaElement>(null);
  const taRef = useMergedRefs(ta, ref);
  const box = useRef<HTMLDivElement>(null);
  const anchorEl = useRef<HTMLSpanElement>(null);
  const composing = useRef(false);
  /** A mention closed with Escape stays closed until the caret leaves it (or another starts). */
  const dismissed = useRef<number | null>(null);
  /** Where the caret goes after a pick (set once the new value is in the textarea). */
  const caretAfter = useRef<number | null>(null);

  // The options the list shows: a server's for this query, or the local ones filtered.
  const trigger = mention?.trigger ?? prefixes[0]!;
  const query = mention?.query ?? "";
  const keep = (o: MentionOption) => (filter === false ? true : filter ? filter(o, query, trigger) : defaultFilter(o, query));
  const source = loadOptions ? (remote?.key === `${trigger}\0${query}` || fetching ? remote?.options ?? [] : []) : listOf(options, trigger);
  const shown = loadOptions && !filter ? source : source.filter(keep);
  const byValue = new Map(shown.map((o) => [o.value, o]));
  const loading = !!loadingProp || (!!loadOptions && fetching);

  const pick = (o: MentionOption) => {
    const el = ta.current;
    if (!el || !mention) return;
    const caret = el.selectionStart ?? value.length;
    const before = value.slice(0, mention.start);
    let after = value.slice(Math.max(caret, mention.start + mention.trigger.length + mention.query.length));
    if (split && after.startsWith(split)) after = after.slice(split.length);
    const inserted = `${mention.trigger}${o.value}${split}`;
    caretAfter.current = before.length + inserted.length;
    setValue(before + inserted + after);
    setMention(null);
    dismissed.current = null;
    lb.hide();
    onSelect?.(o, mention.trigger);
  };

  const lb = useListbox({
    options: shown.map<ComboboxOption>((o) => ({
      value: o.value,
      label: (
        <span className="mentions-option">
          {o.avatar}
          <span>{o.label ?? o.value}</span>
        </span>
      ),
      textValue: textOf(o),
      description: o.description,
      disabled: o.disabled,
      group: o.group,
    })),
    selected: () => false,
    onPick: (co) => {
      const o = byValue.get(co.value);
      if (o) pick(o);
    },
    autoActivate: true,
    loading,
    loadingLabel,
    emptyLabel,
    statusLabel: m.status,
    label: listLabel,
  });

  /** Reads the mention at the caret and opens, follows or closes the list. */
  const sync = (el: HTMLTextAreaElement) => {
    const caret = el.selectionStart, end = el.selectionEnd;
    const found = caret === end ? findMention(el.value, caret, prefixes) : null;
    if (!found) {
      dismissed.current = null;
      if (mention) setMention(null);
      if (lb.want) lb.hide();
      return;
    }
    if (dismissed.current === found.start) return;
    // While an IME composes the list never opens (an open one keeps filtering by the syllable being typed).
    if (composing.current && !lb.want) return;
    const same = mention && mention.start === found.start && mention.trigger === found.trigger;
    if (!same || mention.query !== found.query) {
      setMention(found);
      lb.reset();
      onSearch?.(found.query, found.trigger);
    }
    if (!same) setAt(caretBox(el, found.start));
    if (!lb.want) lb.show();
  };

  // A server's suggestions for the query, after a pause; a newer query aborts the older one.
  useEffect(() => {
    if (!loadOptions || !mention) return;
    const key = `${mention.trigger}\0${mention.query}`;
    if (remote?.key === key) return;
    const ctl = new AbortController();
    setFetching(true);
    const timer = setTimeout(() => {
      loadOptions(mention.query, mention.trigger, ctl.signal).then(
        (list) => {
          if (ctl.signal.aborted) return;
          setRemote({ key, options: list });
          setFetching(false);
        },
        () => !ctl.signal.aborted && setFetching(false),
      );
    }, loadDelay);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mention?.trigger, mention?.query, !!loadOptions]);

  // After a pick: the caret right after the inserted mention.
  useLayoutEffect(() => {
    const el = ta.current, to = caretAfter.current;
    if (!el || to === null || el.value !== value) return;
    caretAfter.current = null;
    el.setSelectionRange(to, to);
  });

  // The list hangs from the prefix's line, lined up with the prefix; placed again when that moves.
  useLayoutEffect(() => {
    const anchor = anchorEl.current, list = document.getElementById(lb.inputProps["aria-controls"])?.parentElement;
    if (lb.open && anchor && list) place(list, anchor, "start", true);
  }, [at, lb.open]);

  useFormReset(ta, () => {
    if (valueProp === undefined) setValue(defaultValue);
    setMention(null);
    lb.hide();
  });

  /** The list is on screen. Not `lb.open` alone: that follows the queued toggle event, so a key pressed right after
   *  the "@" that opened the list (↑, Enter) came before it and went to the textarea. */
  const showing = () =>
    lb.open || !!document.getElementById(lb.inputProps["aria-controls"])?.parentElement?.matches(":popover-open");

  const keyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    // A key that ends a Hangul syllable belongs to the IME (Safari reports keyCode 229 instead of isComposing).
    if (e.nativeEvent.isComposing || e.keyCode === 229 || composing.current || !showing()) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // the list closes, not the dialog the field is in
      dismissed.current = mention?.start ?? null;
      lb.hide();
      return;
    }
    if (e.key === "Tab" && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const id = lb.inputProps["aria-activedescendant"];
      const o = id ? byValue.get(document.getElementById(id)?.dataset.value ?? "") : undefined;
      if (o && !o.disabled) {
        e.preventDefault();
        pick(o);
      }
      return;
    }
    if (["ArrowDown", "ArrowUp", "Enter", "Home", "End"].includes(e.key) && !e.shiftKey) {
      lb.keyDown(e as unknown as KeyboardEvent<HTMLInputElement>);
    }
  };

  const describe = cx(describedBy, hintId);
  const hint = m.hint(prefixes.join(" · "));
  return (
    <div ref={box} className={cx("mentions", containerClassName)} style={containerStyle}>
      <Textarea
        ref={taRef}
        {...rest}
        value={value}
        aria-describedby={describe}
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-controls={lb.open ? lb.inputProps["aria-controls"] : undefined}
        aria-activedescendant={lb.inputProps["aria-activedescendant"]}
        onChange={(e) => {
          onChange?.(e);
          setValue(e.target.value);
          sync(e.target);
        }}
        onKeyDown={keyDown}
        onKeyUp={(e) => {
          onKeyUp?.(e);
          // The caret moved by a key (arrows, Home/End): into or out of a mention.
          if (!e.nativeEvent.isComposing && !composing.current && /^(Arrow(Left|Right)|Home|End|PageUp|PageDown)$/.test(e.key)) sync(e.currentTarget);
        }}
        onClick={(e) => {
          onClick?.(e);
          sync(e.currentTarget);
        }}
        onCompositionStart={(e) => {
          onCompositionStart?.(e);
          composing.current = true;
        }}
        onCompositionEnd={(e) => {
          onCompositionEnd?.(e);
          composing.current = false;
          sync(e.currentTarget);
        }}
        onScroll={(e) => {
          onScroll?.(e);
          if (mention && lb.open) setAt(caretBox(e.currentTarget, mention.start));
        }}
        onBlur={(e) => {
          onBlur?.(e);
          lb.hide();
        }}
      />
      {/* The point the list hangs from: the prefix's place in the textarea, under its line. */}
      <span
        ref={(el) => {
          anchorEl.current = el;
          lb.anchor(el);
        }}
        className="mentions-anchor"
        aria-hidden
        style={at && ta.current ? { left: ta.current.offsetLeft + at.left, top: ta.current.offsetTop + at.top, height: at.height } : undefined}
      />
      {lb.panel}
      <span id={hintId} hidden>{hint}</span>
      <span role="status" className="combobox-status">{lb.status}</span>
    </div>
  );
}
