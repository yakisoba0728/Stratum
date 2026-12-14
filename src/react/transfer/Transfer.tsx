import { useId, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { matchQuery } from "../combobox/match.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { Listbox, type ListboxOption } from "../listbox/Listbox.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { Checkbox } from "../selection/Checkbox.js";
import { Sortable } from "../sortable/Sortable.js";
import { arrayMove } from "../sortable/move.js";
import { transferMessages } from "./messages.js";

/** An option of a Transfer: the same shape as a Listbox's (label, textValue, disabled, description, icon, group). */
export type TransferOption = ListboxOption;

export interface TransferProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  options: TransferOption[];
  /** The values on the target (right) side, in their order there. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** The two lists' titles. Default "선택 가능", "선택됨" / "Available", "Selected". */
  titles?: [ReactNode, ReactNode];
  /** A search box over each list (Hangul initials too: "ㅅㅇ" finds 서울). Default true. */
  searchable?: boolean;
  /** The target side is put in order by dragging (or the keyboard: a grip per row). Off while that side is searched. */
  sortable?: boolean;
  /** Submitted with the form under this name: one entry per target value, in order. */
  name?: string;
  form?: string;
  disabled?: boolean;
  /** Accessible name of the whole (unless aria-labelledby is given or it sits in a Field). */
  label?: string;
}

const textOf = (o: TransferOption) => o.textValue ?? (typeof o.label === "string" ? o.label : o.value);
const SEARCH = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);
const arrow = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const TO_TARGET = arrow("m9 6 6 6-6 6");
const TO_SOURCE = arrow("m15 6-6 6 6 6");

/**
 * Two lists to move options between (as Ant Design's Transfer and Mantine's TransferList): what is available on one
 * side, what is chosen on the other. Each side is a multiple-selection Listbox (arrows, Space, Shift, Ctrl/⌘+A,
 * typeahead) with a select-all box (checked, mixed or clear) that counts what is checked, and an optional search
 * (Hangul initials too). Two named buttons move the checked options across; disabled options stay put. The value is the
 * target side in its order, which `sortable` lets the user rearrange (Sortable). Submitted under `name`, one entry per
 * value; a form reset brings the first value back.
 */
export function Transfer(props: TransferProps) {
  const m = useMessages(transferMessages);
  const {
    options, value: valueProp, defaultValue = [], onValueChange, titles, searchable = true, sortable = false, name, form, disabled, label,
    className, ref, "aria-label": ariaLabel, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl({ id: rest.id, "aria-describedby": rest["aria-describedby"], disabled });
  const off = !!field.disabled;
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [initial] = useState(() => valueProp ?? defaultValue);
  const [checked, setChecked] = useState<{ source: string[]; target: string[] }>({ source: [], target: [] });
  const [query, setQuery] = useState({ source: "", target: "" });
  const [said, setSaid] = useState("");
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  const setRoot = useMergedRefs(root, ref);
  const latest = useRef(value);
  latest.current = value;
  useFormReset(root, () => {
    setChecked({ source: [], target: [] });
    if (latest.current.join("\u0000") !== initial.join("\u0000")) setValue(initial);
  });

  const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
  // The target side in the value's order (values the options don't know are dropped); the source side in the options'.
  const targetAll = value.flatMap((v) => byValue.get(v) ?? []);
  const sourceAll = options.filter((o) => !value.includes(o.value));
  const sent = targetAll.map((o) => o.value);
  const titleOf = { source: titles?.[0] ?? m.source, target: titles?.[1] ?? m.target };
  const textTitle = (side: "source" | "target") => {
    const t = titleOf[side];
    return typeof t === "string" ? t : side === "source" ? m.source : m.target;
  };

  const move = (from: "source" | "target") => {
    const to = from === "source" ? "target" : "source";
    const all = from === "source" ? sourceAll : targetAll;
    const moving = all.filter((o) => checked[from].includes(o.value) && !o.disabled).map((o) => o.value);
    if (!moving.length || off) return;
    setValue(from === "source" ? [...value, ...moving] : value.filter((v) => !moving.includes(v)));
    setChecked((c) => ({ ...c, [from]: c[from].filter((v) => !moving.includes(v)) }));
    setSaid(m.moved(moving.length, textTitle(to)));
  };

  const side = (s: "source" | "target") => {
    const all = s === "source" ? sourceAll : targetAll;
    const q = query[s];
    const shown = q.trim() ? all.filter((o) => matchQuery(textOf(o), q)) : all;
    const pickable = shown.filter((o) => !o.disabled);
    const mine = checked[s].filter((v) => all.some((o) => o.value === v));
    const on = pickable.filter((o) => mine.includes(o.value)).length;
    const titleId = `${uid}-${s}`;
    const setMine = (next: string[]) => setChecked((c) => ({ ...c, [s]: next }));
    const reorder = sortable && s === "target";
    return (
      <div className="transfer-list" data-side={s}>
        <div className="transfer-head">
          <Checkbox
            aria-label={m.selectAll(textTitle(s))}
            checked={pickable.length > 0 && on === pickable.length}
            indeterminate={on > 0 && on < pickable.length}
            disabled={off || !pickable.length}
            onCheckedChange={(now) => setMine(now ? [...new Set([...mine, ...pickable.map((o) => o.value)])] : mine.filter((v) => !pickable.some((o) => o.value === v)))}
            className="transfer-all"
          />
          <span id={titleId} className="transfer-title">{titleOf[s]}</span>
          <span className="transfer-count">{m.count(mine.length, all.length)}</span>
        </div>
        {searchable && (
          <div className="transfer-search">
            {SEARCH}
            <input
              type="search"
              aria-label={m.search(textTitle(s))}
              placeholder={m.search(textTitle(s))}
              autoComplete="off"
              spellCheck={false}
              value={q}
              disabled={off}
              onChange={(e) => setQuery((x) => ({ ...x, [s]: e.target.value }))}
            />
          </div>
        )}
        {reorder && !q.trim() && shown.length > 0 ? (
          <Sortable
            aria-labelledby={titleId}
            className="transfer-sortable"
            disabled={off}
            onReorder={(from, to) => setValue(arrayMove(value.filter((v) => byValue.has(v)), from, to))}
          >
            {shown.map((o) => (
              <Sortable.Item key={o.value} value={o.value} disabled={o.disabled} label={textOf(o)}>
                <Sortable.Handle />
                <Checkbox
                  label={o.label}
                  description={o.description}
                  checked={mine.includes(o.value)}
                  disabled={off || o.disabled}
                  onCheckedChange={(now) => setMine(now ? [...mine, o.value] : mine.filter((v) => v !== o.value))}
                />
              </Sortable.Item>
            ))}
          </Sortable>
        ) : (
          <Listbox
            // Its own id: inside a Field, the Field's id (and its label) belong to the Transfer as a whole.
            id={`${titleId}-list`}
            aria-labelledby={titleId}
            className="transfer-listbox"
            selectionMode="multiple"
            options={shown}
            value={mine.filter((v) => shown.some((o) => o.value === v))}
            onValueChange={(next) => setMine([...mine.filter((v) => !shown.some((o) => o.value === v)), ...next])}
            disabled={off}
            emptyLabel={q.trim() && all.length ? m.noMatch : m.empty}
          />
        )}
      </div>
    );
  };

  const can = (from: "source" | "target") => !off && (from === "source" ? sourceAll : targetAll).some((o) => !o.disabled && checked[from].includes(o.value));
  const button = (from: "source" | "target") => {
    const ok = can(from);
    return (
      <button
        type="button"
        className="btn btn-secondary btn-sm transfer-move"
        aria-label={from === "source" ? m.toTarget : m.toSource}
        // aria-disabled, not disabled: a button that just moved its items keeps the focus that pressed it.
        aria-disabled={!ok || undefined}
        disabled={off}
        onClick={() => ok && move(from)}
      >
        {from === "source" ? TO_TARGET : TO_SOURCE}
      </button>
    );
  };

  return (
    <div
      {...rest}
      ref={setRoot}
      role="group"
      aria-label={rest["aria-labelledby"] || ctx?.labelId ? undefined : (ariaLabel ?? label)}
      aria-labelledby={rest["aria-labelledby"] ?? ctx?.labelId}
      aria-describedby={field["aria-describedby"]}
      aria-disabled={off || undefined}
      id={field.id}
      className={cx("transfer", className)}
    >
      {side("source")}
      <div className="transfer-actions">
        {button("source")}
        {button("target")}
      </div>
      {side("target")}
      <div className="sr-only" role="status">{said}</div>
      {name != null && sent.map((v) => <input key={v} type="hidden" name={name} form={form} value={v} disabled={off} />)}
    </div>
  );
}
