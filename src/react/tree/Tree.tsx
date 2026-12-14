import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { inlineStep } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { matchesTypeahead } from "../internal/typeahead.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { treeMessages } from "./messages.js";

/** One node of a Tree. Ids are unique across the whole tree. */
export interface TreeNode {
  id: string;
  label: ReactNode;
  /** What typeahead matches; defaults to the label when it is a string. */
  textValue?: string;
  /** Its children (an empty array: a leaf). */
  children?: TreeNode[];
  /** It has children that aren't loaded yet: `loadChildren` fetches them the first time it opens. */
  hasChildren?: boolean;
  disabled?: boolean;
  /** A leading icon (an <svg>, 18px). */
  icon?: ReactNode;
}

export interface TreeProps extends Omit<ComponentProps<"ul">, "defaultValue" | "onChange" | "children"> {
  items: TreeNode[];
  /**
   * none: nothing is chosen (a click on a branch opens it). single (default): one at most. multiple: any number — a
   * click chooses one, Ctrl/⌘+click adds or removes, Shift+click takes the range (a tap adds or removes).
   */
  selectionMode?: "none" | "single" | "multiple";
  /** A tri-state checkbox per node (any number checked): checking a branch checks what is under it, and a branch is
   * checked when all its children are, mixed when some are. The value lists every checked node, branches included. */
  checkboxes?: boolean;
  /** The chosen (or checked) node ids. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** The open branches' ids. */
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (expanded: string[]) => void;
  /** Fetches the children of a node marked `hasChildren` the first time it opens; a spinner shows meanwhile. If it
   * fails, the node closes again and the next open tries again. */
  loadChildren?: (node: TreeNode) => Promise<TreeNode[]>;
  /** Accessible name (unless aria-labelledby is given or it sits in a Field, whose label names it). */
  label?: string;
  /** Submitted with the form under this name: one hidden input per chosen id. */
  name?: string;
  form?: string;
  disabled?: boolean;
  /** Shown when there are no items. */
  emptyLabel?: ReactNode;
  /** Read after the name of a node whose children are loading. */
  loadingLabel?: string;
}

type Check = "checked" | "mixed" | "unchecked";
interface Entry {
  node: TreeNode;
  parent: string | null;
  level: number;
  /** Its known children (given or loaded); undefined while not loaded. */
  kids: TreeNode[] | undefined;
  /** It opens: known children, or children still to load. */
  branch: boolean;
  pos: number;
  size: number;
}

const CHEVRON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 18 6-6-6-6" /></svg>
);
const BOX = (
  <svg viewBox="0 0 18 18" aria-hidden><path className="tree-check-tick" pathLength={1} d="M4.5 9.2l3 3 6-6.4" /><path className="tree-check-bar" d="M5 9h8" /></svg>
);
const textOf = (n: TreeNode) => n.textValue ?? (typeof n.label === "string" ? n.label : n.id);
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Every known node, depth first (a Map keeps that order). */
function indexTree(items: TreeNode[], loaded: Record<string, TreeNode[]>, lazy: boolean) {
  const map = new Map<string, Entry>();
  const walk = (list: TreeNode[], parent: string | null, level: number) =>
    list.forEach((node, i) => {
      const kids = node.children ?? loaded[node.id];
      map.set(node.id, { node, parent, level, kids, branch: kids ? kids.length > 0 : lazy && !!node.hasChildren, pos: i + 1, size: list.length });
      if (kids) walk(kids, node.id, level + 1);
    });
  walk(items, null, 1);
  return map;
}

/**
 * The checkbox state of every node for a set of checked ids. A checked id checks its enabled descendants too (giving a
 * branch's id is enough); then a node with enabled children follows them (checked when all are, mixed when some are),
 * and a leaf, a node whose children aren't loaded, or one whose children are all disabled is checked by itself. A
 * disabled child keeps its own state and only makes its parent mixed.
 */
function checkStates(items: TreeNode[], index: Map<string, Entry>, set: Set<string>) {
  const out = new Map<string, Check>();
  const visit = (node: TreeNode, inherited: boolean): Check => {
    const own = set.has(node.id) || (inherited && !node.disabled);
    const kids = index.get(node.id)?.kids ?? [];
    const states = kids.map((k) => visit(k, own));
    const enabled = states.filter((_, i) => !kids[i]!.disabled);
    const any = states.some((s) => s !== "unchecked");
    let s: Check;
    if (!enabled.length) s = own ? "checked" : any ? "mixed" : "unchecked";
    else s = enabled.every((x) => x === "checked") ? "checked" : any ? "mixed" : "unchecked";
    out.set(node.id, s);
    return s;
  };
  items.forEach((n) => visit(n, false));
  return out;
}

/**
 * A hierarchical list (WAI-ARIA APG tree view): folders, a site map, categories. Branches open and close (their height
 * eases from where it is, as Accordion's), one Tab stop with roving focus: ↑/↓ move, → opens or goes into a branch, ←
 * closes it or goes to its parent (mirrored right to left), Home/End, `*` opens every sibling, typing jumps (a lone
 * Hangul initial matches a first syllable). Choosing is none, single or multiple (Shift and Ctrl/⌘ ranges, Space
 * toggles, Ctrl/⌘+A), or tri-state checkboxes whose branches follow their children. Children can load on demand.
 *
 * Data in, not parts: the tree needs every node (closed ones too) to move by key, take ranges, cascade checks and load
 * lazily, so it takes `items` like Listbox's `options`.
 */
export function Tree(props: TreeProps) {
  const m = useMessages(treeMessages);
  const {
    items, selectionMode = "single", checkboxes = false, value, defaultValue = [], onValueChange, expanded: expandedProp, defaultExpanded = [],
    onExpandedChange, loadChildren, label, name, form, disabled, emptyLabel = m.empty, loadingLabel = m.loading,
    className, onKeyDown, onFocus, onClick, onMouseDown, onPointerDown, "aria-label": ariaLabel, ref, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl({ id: rest.id, "aria-describedby": rest["aria-describedby"], disabled });
  const off = !!field.disabled;
  const mode = checkboxes ? "multiple" : selectionMode;
  const [selected, setSelected] = useControllable(value, defaultValue, onValueChange);
  const [expanded, setExpanded] = useControllable(expandedProp, defaultExpanded, onExpandedChange);
  const [initial] = useState(() => value ?? defaultValue);
  const [loaded, setLoaded] = useState<Record<string, TreeNode[]>>({});
  const [loading, setLoading] = useState<string[]>([]);
  const [focused, setFocused] = useState<string | undefined>();
  const root = useRef<HTMLUListElement>(null);
  const setRoot = useMergedRefs(root, ref);
  const typed = useRef({ text: "", at: 0 });
  const anchor = useRef<string | null>(null);
  const pointer = useRef("");
  // Branches whose rows have been rendered (kept mounted once open, so closing eases), and those first rendered after
  // the tree itself (only those ease open from nothing: an open branch in the server HTML is just there).
  const mounted = useRef(false);
  const rendered = useRef(new Set<string>()).current;
  const entering = useRef(new Set<string>()).current;

  const index = useMemo(() => indexTree(items, loaded, !!loadChildren), [items, loaded, loadChildren]);
  const open = new Set(expanded);
  const chosen = new Set(selected);
  const checks = useMemo(() => (checkboxes ? checkStates(items, index, new Set(selected)) : null), [checkboxes, items, index, selected]);
  // The rows on screen, in order: every node whose ancestors are all open.
  const visible: string[] = [];
  const walk = (list: TreeNode[]) => {
    for (const n of list) {
      visible.push(n.id);
      const e = index.get(n.id)!;
      if (e.branch && e.kids && open.has(n.id)) walk(e.kids);
    }
  };
  walk(items);
  const usable = off ? [] : visible.filter((id) => !index.get(id)!.node.disabled);
  // The Tab stop: the node last focused, else the first chosen one on screen, else the first.
  const stop = usable.find((id) => id === focused) ?? usable.find((id) => chosen.has(id)) ?? usable[0];

  const latest = useRef({ selected, expanded });
  latest.current = { selected, expanded };
  const owner = useMemo(() => ({ get current() { return (form && root.current?.ownerDocument.getElementById(form)) || root.current; } }), [form]);
  useFormReset(owner, () => !same(latest.current.selected, initial) && setSelected(initial));

  useEffect(() => void (mounted.current = true), []);
  // Focus left inside a branch that closed (by its parent's `expanded`, or a click on an ancestor's arrow) goes to the
  // nearest row still on screen.
  useLayoutEffect(() => {
    const active = root.current?.ownerDocument.activeElement as HTMLElement | null;
    const id = active?.getAttribute("role") === "treeitem" && root.current?.contains(active) ? active.dataset.id : undefined;
    if (id === undefined || visible.includes(id)) return;
    let up = index.get(id)?.parent ?? null;
    while (up !== null && !visible.includes(up)) up = index.get(up)?.parent ?? null;
    if (up !== null) focus(up);
  });

  const el = (id: string) => [...(root.current?.querySelectorAll<HTMLElement>("[role=treeitem]") ?? [])].find((x) => x.dataset.id === id);
  const focus = (id: string) => {
    setFocused(id);
    const target = el(id);
    target?.focus({ preventScroll: true });
    // The row only: the item holds its open branch too.
    (target?.querySelector(":scope > .tree-row") ?? target)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  };

  // Selection: in tree order, so the value doesn't depend on the order of the clicks.
  const order = [...index.keys()];
  const set = (next: string[]) => {
    const keep = order.filter((id) => next.includes(id));
    if (!same(keep, selected)) setSelected(keep);
  };
  const range = (from: string | null, to: string) => {
    const a = usable.indexOf(from ?? to), b = usable.indexOf(to);
    if (b < 0) return [to];
    const [lo, hi] = a < 0 ? [b, b] : a < b ? [a, b] : [b, a];
    return usable.slice(lo, hi + 1);
  };
  /** The node and all of its known descendants that can change (a disabled one keeps its subtree as it is). */
  const subtree = (id: string): string[] => {
    const e = index.get(id);
    if (!e || e.node.disabled) return [];
    return [id, ...(e.kids ?? []).flatMap((k) => subtree(k.id))];
  };
  /** Checks or unchecks nodes with what is under them; unchecking takes the ancestors' ids out too (they would check
   * it again). The value is then every node that ends up checked. */
  const check = (ids: string[], on: boolean) => {
    // From what shows as checked now: a branch's id given alone (["photos"]) stands for its children too, so unchecking
    // one child keeps its siblings.
    const next = new Set(checks ? order.filter((x) => checks.get(x) === "checked") : selected);
    for (const id of ids) {
      for (const x of subtree(id)) on ? next.add(x) : next.delete(x);
      for (let up = index.get(id)?.parent ?? null; !on && up !== null; up = index.get(up)?.parent ?? null) next.delete(up);
    }
    const states = checkStates(items, index, next);
    set(order.filter((x) => states.get(x) === "checked"));
  };
  const choose = (id: string, how: "only" | "toggle" | "range" | "add") => {
    if (mode === "none" || index.get(id)?.node.disabled) return;
    if (checkboxes) {
      // Shift+click: the whole range takes the state the clicked box turns to.
      const on = checks?.get(id) !== "checked";
      if (how === "range") return check(range(anchor.current, id), on);
      anchor.current = id;
      return check([id], on);
    }
    if (mode === "single") return set([id]);
    if (how === "range") return set(range(anchor.current, id));
    anchor.current = id;
    if (how === "toggle") return set(chosen.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    if (how === "add") return set(chosen.has(id) ? selected : [...selected, id]);
    set([id]);
  };

  // Opening and closing (children to load are fetched on the first open).
  const load = (e: Entry) => {
    const id = e.node.id;
    if (!loadChildren || e.kids || loading.includes(id)) return;
    setLoading((l) => [...l, id]);
    loadChildren(e.node).then(
      (kids) => {
        setLoaded((l) => ({ ...l, [id]: kids }));
        setLoading((l) => l.filter((x) => x !== id));
        // Children of a checked branch arrive checked.
        if (checkboxes && latest.current.selected.includes(id)) setSelected([...latest.current.selected, ...kids.filter((k) => !k.disabled).map((k) => k.id)]);
      },
      () => {
        setLoading((l) => l.filter((x) => x !== id));
        setExpanded(latest.current.expanded.filter((x) => x !== id));
      },
    );
  };
  const setOpen = (ids: string[], now: boolean) => {
    const cur = latest.current.expanded;
    const next = now ? [...cur, ...ids.filter((id) => !cur.includes(id))] : cur.filter((id) => !ids.includes(id));
    if (!same(next, cur)) {
      latest.current.expanded = next;
      setExpanded(next);
    }
    if (now) ids.forEach((id) => load(index.get(id)!));
  };
  const toggleOpen = (id: string) => {
    const e = index.get(id);
    if (e?.branch && !e.node.disabled) setOpen([id], !open.has(id));
  };

  const keyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(e);
    const item = e.target as HTMLElement;
    // Only the items' own keys (a control inside a label keeps its own).
    if (e.defaultPrevented || item.getAttribute("role") !== "treeitem" || !usable.length) return;
    const id = item.dataset.id!;
    const entry = index.get(id)!;
    const at = usable.indexOf(id);
    const multi = mode === "multiple";
    // Ranges by key are for chosen rows; checkboxes take theirs from a Shift+click.
    const ranges = multi && !checkboxes;
    const mod = e.ctrlKey || e.metaKey;
    const go = (to: string | undefined, extend = false) => {
      e.preventDefault();
      if (to === undefined) return;
      focus(to);
      // Shift extends from the anchor; a plain move takes the anchor along (where a Shift+click range will start).
      if (extend && ranges) choose(to, "range");
      else if (multi) anchor.current = to;
    };
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (e.shiftKey && ranges && anchor.current === null) anchor.current = id;
      return go(usable[Math.max(0, Math.min(usable.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))], e.shiftKey);
    }
    if (e.key === "Home" || e.key === "End") {
      const to = e.key === "Home" ? usable[0] : usable.at(-1);
      if (mod && e.shiftKey && ranges && to !== undefined) {
        e.preventDefault();
        anchor.current = id;
        focus(to);
        return choose(to, "range");
      }
      return go(to);
    }
    const step = inlineStep(e.key, e.currentTarget);
    if (step === 1) {
      e.preventDefault();
      if (!entry.branch) return;
      if (!open.has(id)) return setOpen([id], true);
      const first = entry.kids?.find((k) => !k.disabled);
      return first && focus(first.id);
    }
    if (step === -1) {
      e.preventDefault();
      if (entry.branch && open.has(id)) return setOpen([id], false);
      return entry.parent !== null && focus(entry.parent);
    }
    if (e.key === "*") {
      e.preventDefault();
      const siblings = entry.parent === null ? items : (index.get(entry.parent)!.kids ?? []);
      return setOpen(siblings.filter((s) => index.get(s.id)!.branch && !s.disabled).map((s) => s.id), true);
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (mode === "none") return toggleOpen(id);
      return choose(id, checkboxes ? "toggle" : "only");
    }
    if (e.key === " ") {
      e.preventDefault();
      if (mode === "none") return toggleOpen(id);
      if (e.shiftKey && ranges) return choose(id, "range");
      return choose(id, multi ? "toggle" : "only");
    }
    if (multi && mod && (e.key === "a" || e.key === "A")) {
      e.preventDefault();
      if (checkboxes) return check(items.map((n) => n.id), !items.every((n) => n.disabled || checks?.get(n.id) === "checked"));
      const all = usable.every((x) => chosen.has(x));
      return set(all ? selected.filter((x) => !usable.includes(x)) : [...selected, ...usable]);
    }
    // Typeahead, as in Listbox: one letter (or the same one again) moves on to the next node starting with it; a longer
    // prefix refines the node it is on. Only rows on screen count.
    if (e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = performance.now();
      const text = (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, at: now };
      const chars = [...text];
      const cycle = chars.every((c) => c === chars[0]);
      const q = cycle ? chars[0]! : text;
      const fits = (x: string) => matchesTypeahead(textOf(index.get(x)!.node), q);
      const hit = usable.find((x, i) => (cycle ? i > at : i >= at) && fits(x)) ?? usable.find(fits);
      if (hit) go(hit);
    }
  };

  const renderItem = (node: TreeNode): ReactNode => {
    const e = index.get(node.id)!;
    const id = node.id;
    const isOpen = e.branch && open.has(id);
    const busy = loading.includes(id);
    const dim = node.disabled || off;
    const check = checks?.get(id);
    const showKids = !!e.kids?.length && (isOpen || rendered.has(id));
    if (showKids && !rendered.has(id)) {
      rendered.add(id);
      if (mounted.current) entering.add(id);
    }
    return (
      <li
        key={id}
        role="treeitem"
        className="tree-item"
        data-id={id}
        aria-level={e.level}
        aria-setsize={e.size}
        aria-posinset={e.pos}
        aria-expanded={e.branch ? isOpen : undefined}
        aria-selected={mode === "none" || checkboxes ? undefined : chosen.has(id)}
        aria-checked={check === undefined ? undefined : check === "mixed" ? "mixed" : check === "checked"}
        aria-disabled={dim || undefined}
        aria-busy={busy || undefined}
        tabIndex={id === stop ? 0 : -1}
      >
        <div className="tree-row" data-state={check} style={{ "--tree-level": e.level - 1 } as CSSProperties}>
          <span className="tree-toggle" data-leaf={e.branch ? undefined : ""} aria-hidden>
            {busy ? <span className="spinner spinner-sm" /> : e.branch && CHEVRON}
          </span>
          {checkboxes && <span className="tree-check" aria-hidden>{BOX}</span>}
          {node.icon != null && <span className="tree-icon">{node.icon}</span>}
          <span className="tree-label">{node.label}</span>
          {busy && <>{" "}<span className="sr-only">{loadingLabel}</span></>}
        </div>
        {showKids && (
          <div role="none" className="tree-group" data-state={isOpen ? "open" : "closed"} data-enter={entering.has(id) ? "" : undefined}>
            <ul role="group" className="tree-group-inner">{e.kids!.map(renderItem)}</ul>
          </div>
        )}
      </li>
    );
  };

  return (
    <ul
      // Native attributes first: the role, state, name and handlers below are the component's own.
      {...rest}
      ref={setRoot}
      role="tree"
      aria-label={rest["aria-labelledby"] || ctx?.labelId ? undefined : ariaLabel ?? label}
      aria-labelledby={rest["aria-labelledby"] ?? ctx?.labelId}
      aria-multiselectable={mode === "multiple" || undefined}
      aria-disabled={off || undefined}
      data-checkboxes={checkboxes || undefined}
      className={cx("tree", className)}
      onKeyDown={keyDown}
      onFocus={(e) => {
        onFocus?.(e);
        const t = e.target as HTMLElement;
        if (t.getAttribute("role") === "treeitem" && t.dataset.id !== focused) setFocused(t.dataset.id);
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        pointer.current = e.pointerType;
      }}
      onMouseDown={(e) => {
        onMouseDown?.(e);
        // A disabled node isn't focused by a press either; Shift+click shouldn't select the page's text.
        const item = (e.target as Element).closest<HTMLElement>("[role=treeitem]");
        if (item?.getAttribute("aria-disabled") === "true") return e.preventDefault();
        if (e.shiftKey && mode === "multiple") {
          e.preventDefault();
          // Holding back the default holds back focus too: move it by hand, so Shift+↓ goes on from the clicked row.
          item?.focus({ preventScroll: true });
        }
      }}
      onClick={(e) => {
        onClick?.(e);
        const row = (e.target as Element).closest(".tree-row");
        const item = row?.parentElement;
        const touch = pointer.current === "touch";
        pointer.current = "";
        if (e.defaultPrevented || !item || !root.current?.contains(item) || item.getAttribute("aria-disabled") === "true") return;
        const id = item.dataset.id!;
        setFocused(id);
        if ((e.target as Element).closest(".tree-toggle") || mode === "none") return toggleOpen(id);
        if (mode === "multiple" && e.shiftKey) return choose(id, "range");
        choose(id, mode === "multiple" && (e.ctrlKey || e.metaKey || touch) ? "toggle" : "only");
      }}
      id={field.id}
      aria-describedby={field["aria-describedby"]}
    >
      {items.map(renderItem)}
      {!items.length && <li role="none" className="tree-empty">{emptyLabel}</li>}
      {name && selected.map((v) => <li key={`input:${v}`} role="none" hidden><input type="hidden" name={name} form={form} value={v} disabled={off} /></li>)}
    </ul>
  );
}
