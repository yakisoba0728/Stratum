import {
  Children, createContext, isValidElement, useContext, useId, useLayoutEffect, useMemo, useRef, useState,
  type ComponentProps, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactElement, type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { inlineStep, isRtl } from "../internal/direction.js";
import { returnFocus } from "../internal/focus.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import type { Messages } from "../locale/messages.js";
import { autoScroll, INTERACTIVE, trackPointer } from "./drag.js";
import { gridIndex, listIndex, shiftsEntering, shiftsLeaving, shiftsWithin, type Flow, type Point, type Rect } from "./geometry.js";
import { arrayMove } from "./move.js";
import { sortableMessages } from "./messages.js";

export type SortableOrientation = "vertical" | "horizontal" | "grid";

/** A move between the lists of a Sortable.Group (or within one): `index` on the `to` side is where it ends up. */
export interface SortableMove {
  /** The moved item's `value`. */
  value: string;
  from: { list: string; index: number };
  to: { list: string; index: number };
}

export interface SortableProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  /**
   * The items' order, as their `value`s: children are shown in this order. Leave both this and `defaultValue` out to
   * show the children as given (reorder your own array in `onReorder`).
   */
  value?: string[];
  defaultValue?: string[];
  /** The new order after a drop (with `value` or `defaultValue`). */
  onValueChange?: (order: string[]) => void;
  /** An item moved within this list: from its index to the index it ends up at (`arrayMove(list, from, to)`). */
  onReorder?: (from: number, to: number) => void;
  /** vertical (default): rows, ↑/↓. horizontal: a row, ←/→ (mirrored in RTL). grid: cells that wrap, all four arrows. */
  orientation?: SortableOrientation;
  /** This list's key in a Sortable.Group (`SortableMove.from.list`). Default: its React id. */
  listId?: string;
  /** Nothing in it can be picked up, and nothing from another list can be dropped in it. */
  disabled?: boolean;
  /** The list's name: aria-label, and the list named in announcements when an item moves between lists. */
  label?: string;
  /** The keyboard instructions every item (or grip) is described by. */
  instructions?: string;
}

export interface SortableItemProps extends ComponentProps<"div"> {
  /** The item's key: unique across the lists of a group. */
  value: string;
  /** Can't be picked up (it still steps aside for the others). */
  disabled?: boolean;
  /** The item's name in announcements and on its grip. Default: its text. */
  label?: string;
}

export interface SortableHandleProps extends Omit<ComponentProps<"button">, "children"> {
  /** The grip's name. Default "{item} 옮기기" / "Reorder {item}" (the item's label). */
  label?: string;
  children?: ReactNode;
}

interface ListProps { listId: string; disabled: boolean; orientation: SortableOrientation; label?: string; onReorder?: (from: number, to: number) => void; reorder?: (from: number, to: number) => void }
interface ListEntry { el: HTMLDivElement; props: ListProps; live: () => HTMLElement | null }
interface Measured { entry: ListEntry; els: HTMLElement[]; offs: Rect[]; scroll0: Point; flow: Flow; grid: boolean; start: Point }
interface Session {
  value: string;
  item: HTMLElement;
  label: string;
  source: ListEntry;
  from: number;
  keyboard: boolean;
  /** The item's box when it was picked up (viewport), and where the pointer held it. */
  box: Rect;
  grab: Point;
  pointer: Point | null;
  lists: Measured[];
  target: { list: Measured; index: number };
  touched: Set<HTMLElement>;
  stopScroll?: () => void;
  stopPointer?: () => void;
}
interface Controller {
  lists: Set<ListEntry>;
  session: Session | null;
  setActive: (v: string | null) => void;
  onMove?: (move: SortableMove) => void;
  /** The announcements' words (the latest list's table). */
  m?: SortableMessages;
}
type SortableMessages = Messages["sortable"];

const GroupContext = createContext<{ ctl: Controller; active: string | null } | null>(null);
const ListContext = createContext<{ entry: () => ListEntry | null; describedBy: string; disabled: boolean } | null>(null);
const ItemContext = createContext<{ label: () => string; disabled: boolean; setHandle: (on: boolean) => void } | null>(null);

const ITEM = "[data-sortable-item]";
const SLOT = "[data-sortable-item], [data-sortable-placeholder]";
const FLIP = "sortable-flip";

function useController(onMove?: (move: SortableMove) => void) {
  const [active, setActive] = useState<string | null>(null);
  const ctl = useRef<Controller>(null as unknown as Controller);
  ctl.current ??= { lists: new Set(), session: null, setActive };
  ctl.current.setActive = setActive;
  ctl.current.onMove = onMove;
  return { ctl: ctl.current, active };
}

/** The items (and the dragged item's placeholder) that belong to `list`, not to a list nested in it. */
const slotsOf = (list: HTMLElement, selector = SLOT) =>
  [...list.querySelectorAll<HTMLElement>(selector)].filter((el) => el.closest("[data-sortable-list]") === list);

const textOf = (el: HTMLElement) => el.getAttribute("data-label") || (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
const flowOf = (entry: ListEntry): Flow => (entry.props.orientation === "vertical" ? { x: 0, y: 1 } : { x: isRtl(entry.el) ? -1 : 1, y: 0 });

/** Where the first item of an empty list goes: inside its padding, at the start edge. */
function startOf(entry: ListEntry, item: { w: number }): Point {
  const r = entry.el.getBoundingClientRect(), s = getComputedStyle(entry.el);
  const rtl = isRtl(entry.el);
  const top = r.top + (parseFloat(s.paddingTop) || 0) + (parseFloat(s.borderTopWidth) || 0);
  const x = rtl ? r.right - (parseFloat(s.paddingRight) || 0) - (parseFloat(s.borderRightWidth) || 0) - item.w : r.left + (parseFloat(s.paddingLeft) || 0) + (parseFloat(s.borderLeftWidth) || 0);
  return { x, y: top };
}

function measure(entry: ListEntry, dragged: HTMLElement): Measured {
  const lr = entry.el.getBoundingClientRect();
  const els = slotsOf(entry.el).filter((el) => el !== dragged);
  for (const el of els) for (const a of el.getAnimations?.() ?? []) if (a.id === FLIP) a.cancel();
  const offs = els.map((el) => {
    const r = rectOf(el);
    return { x: r.x - lr.left, y: r.y - lr.top, w: r.w, h: r.h };
  });
  const box = rectOf(dragged);
  const start = startOf(entry, box);
  return {
    entry, els, offs, scroll0: { x: entry.el.scrollLeft, y: entry.el.scrollTop }, flow: flowOf(entry),
    grid: entry.props.orientation === "grid", start: { x: start.x - lr.left, y: start.y - lr.top },
  };
}

/** The measured boxes where they are now: the list may have scrolled, or the page around it. */
function current(m: Measured): { rects: Rect[]; start: Point; box: DOMRect } {
  const lr = m.entry.el.getBoundingClientRect();
  const dx = lr.left - (m.entry.el.scrollLeft - m.scroll0.x), dy = lr.top - (m.entry.el.scrollTop - m.scroll0.y);
  return { rects: m.offs.map((o) => ({ x: o.x + dx, y: o.y + dy, w: o.w, h: o.h })), start: { x: m.start.x + lr.left, y: m.start.y + lr.top }, box: lr };
}

const motion = () => !reducedMotion();

/**
 * Lists whose items are put in order by dragging (a pointer, a finger, or the keyboard). The other items step aside as
 * one is dragged and it lands in its slot when dropped; near the edge of the list (or the page) it scrolls. Keyboard
 * (each item, or its grip, is one Tab stop): Space or Enter picks it up, the arrows move it, Space or Enter drops it,
 * Escape puts it back, and each step is announced. Several lists in a `Sortable.Group` trade items (a board's columns).
 *
 * Give each child `Sortable.Item` a `value`. Put a `Sortable.Handle` in an item to drag it only by that grip (needed
 * when the item holds buttons or fields of its own). Under reduced motion nothing slides: items take their places at once.
 */
function SortableRoot(props: SortableProps) {
  const group = useContext(GroupContext);
  const own = useController();
  const { ctl, active } = group ?? own;
  const m = useMessages(sortableMessages);
  const {
    value, defaultValue, onValueChange, onReorder, orientation = "vertical", listId, disabled = false, label, instructions = m.instructions,
    className, children, ref, onPointerDown, onKeyDown, "aria-label": ariaLabel, ...rest
  } = props;
  const uid = useId();
  const id = listId ?? uid;
  const describedBy = `${uid}-instructions`;
  const el = useRef<HTMLDivElement>(null);
  const live = useRef<HTMLDivElement>(null);
  const setEl = useMergedRefs(el, ref);

  // The order: `value`, or our own from `defaultValue`; without either, the children's own order.
  const childValues = Children.toArray(children).flatMap((c) => (isValidElement<{ value?: unknown }>(c) && typeof c.props.value === "string" ? [c.props.value] : []));
  const ordered = value !== undefined || defaultValue !== undefined;
  const [order, setOrder] = useControllable(value, defaultValue ?? childValues, onValueChange);
  const shown = useMemo(() => {
    const list = Children.toArray(children);
    if (!ordered) return list;
    const at = new Map(order.map((v, i) => [v, i]));
    const slots: number[] = [];
    const items: ReactElement<{ value: string }>[] = [];
    list.forEach((c, i) => {
      if (isValidElement<{ value?: unknown }>(c) && typeof c.props.value === "string") {
        slots.push(i);
        items.push(c as ReactElement<{ value: string }>);
      }
    });
    // Values the order doesn't know (just added) keep their place after the known ones.
    const rank = (v: string) => at.get(v) ?? order.length + childValues.indexOf(v);
    items.sort((a, b) => rank(a.props.value) - rank(b.props.value));
    const out = list.slice();
    slots.forEach((s, k) => (out[s] = items[k]!));
    return out;
  }, [children, order, ordered]);

  const latest = useRef<ListProps>(null as unknown as ListProps);
  latest.current = {
    listId: id, disabled, orientation, label: label ?? ariaLabel, onReorder,
    reorder: ordered ? (from, to) => {
      const values = Children.toArray(shown).flatMap((c) => (isValidElement<{ value?: unknown }>(c) && typeof c.props.value === "string" ? [c.props.value] : []));
      setOrder(arrayMove(values, from, to));
    } : undefined,
  };
  const entry = useRef<ListEntry | null>(null);
  useLayoutEffect(() => {
    const e: ListEntry = { el: el.current!, get props() { return latest.current; }, live: () => live.current };
    entry.current = e;
    ctl.lists.add(e);
    return () => {
      ctl.lists.delete(e);
      entry.current = null;
      if (ctl.session?.source === e) end(ctl, false);
    };
  }, [ctl]);

  const listCtx = useMemo(() => ({ entry: () => entry.current, describedBy, disabled }), [describedBy, disabled]);
  const groupCtx = useMemo(() => ({ ctl, active }), [ctl, active]);
  ctl.m = m;

  const list = (
    <ListContext value={listCtx}>
      <div
        {...rest}
        ref={setEl}
        role="list"
        aria-label={ariaLabel ?? label}
        aria-disabled={disabled || undefined}
        className={cx("sortable", className)}
        data-orientation={orientation}
        data-sortable-list=""
        onPointerDown={(e) => {
          onPointerDown?.(e);
          if (!e.defaultPrevented && entry.current) pointerDown(ctl, entry.current, e);
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (!e.defaultPrevented && entry.current) keyDown(ctl, entry.current, e, m);
        }}
      >
        {shown}
      </div>
      {/* Beside the list, not in it: a role="list" owns list items only. */}
      <span id={describedBy} hidden>{instructions}</span>
      <div ref={live} className="sr-only" aria-live="assertive" aria-atomic="true" />
    </ListContext>
  );
  // A list on its own is its own group.
  return group ? list : <GroupContext value={groupCtx}>{list}</GroupContext>;
}

/* ---------- The drag session ---------- */

function say(entry: ListEntry | undefined, text: string) {
  const region = entry?.live();
  if (!region) return;
  // Cleared first, so the same words twice are still announced.
  region.textContent = "";
  setTimeout(() => (region.textContent = text), 30);
}

function canDrag(ctl: Controller, entry: ListEntry, item: HTMLElement | null): item is HTMLElement {
  return !!item && !ctl.session && !entry.props.disabled && item.getAttribute("aria-disabled") !== "true" && item.closest("[data-sortable-list]") === entry.el;
}

function pointerDown(ctl: Controller, entry: ListEntry, e: ReactPointerEvent<HTMLDivElement>) {
  if (e.button !== 0 || ctl.session) return;
  const t = e.target as Element;
  const item = t.closest<HTMLElement>(ITEM);
  if (!canDrag(ctl, entry, item)) return;
  const handle = item.querySelector<HTMLElement>("[data-sortable-handle]");
  const onHandle = !!handle && handle.contains(t);
  // With a grip, only the grip drags; without one, anything but the item's own controls.
  if (handle ? !onHandle || (handle as HTMLButtonElement).disabled : t !== item && t.closest(INTERACTIVE)) return;
  // The mouse would select text and start a native drag of a link or picture; the grip is kept focusable by hand.
  if (e.pointerType === "mouse") {
    e.preventDefault();
    (handle ?? item).focus({ preventScroll: true });
  }
  const native = e.nativeEvent;
  const stop = trackPointer(native, {
    onStart: (ev) => start(ctl, entry, item, { x: ev.clientX, y: ev.clientY }, { x: native.clientX, y: native.clientY }),
    onMove: (ev) => {
      const s = ctl.session;
      if (!s) return;
      s.pointer = { x: ev.clientX, y: ev.clientY };
      update(ctl);
    },
    onEnd: () => end(ctl, true),
    onCancel: () => end(ctl, false),
  }, { touchDelay: onHandle ? 0 : 250 });
  // Kept so an unmount mid-drag can stop listening.
  pending.set(ctl, stop);
}
const pending = new WeakMap<Controller, () => void>();

function start(ctl: Controller, entry: ListEntry, item: HTMLElement, pointer: Point | null, down?: Point): boolean {
  const value = item.dataset.value!;
  const box = rectOf(item);
  const source = slotsOf(entry.el, ITEM);
  const from = source.indexOf(item);
  if (from < 0) return false;
  for (const a of item.getAnimations?.() ?? []) if (a.id === FLIP) a.cancel();
  const grab = down ? { x: down.x - box.x, y: down.y - box.y } : { x: box.w / 2, y: box.h / 2 };
  // The placeholder (rendered by the item) takes its slot; the item itself floats above, where it was.
  flushSync(() => ctl.setActive(value));
  const st = item.style;
  st.position = "fixed";
  st.left = `${box.x}px`;
  st.top = `${box.y}px`;
  st.width = `${box.w}px`;
  st.height = `${box.h}px`;
  st.margin = "0";
  // A transformed ancestor holds fixed boxes too: undo how far that puts it from where it was.
  const now = rectOf(item);
  if (Math.abs(now.x - box.x) > 0.5) st.left = `${2 * box.x - now.x}px`;
  if (Math.abs(now.y - box.y) > 0.5) st.top = `${2 * box.y - now.y}px`;
  item.setAttribute("data-dragging", "");
  const lists = [...ctl.lists].filter((l) => l.el.isConnected).sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  const measured = lists.map((l) => measure(l, item));
  for (const l of lists) l.el.setAttribute("data-sorting", "");
  const home = measured.find((l) => l.entry === entry)!;
  const slot = home.els.findIndex((el) => el.hasAttribute("data-sortable-placeholder"));
  ctl.session = {
    value, item, label: textOf(item), source: entry, from: slot < 0 ? from : slot, keyboard: !pointer, box, grab,
    pointer, lists: measured, target: { list: home, index: slot < 0 ? from : slot }, touched: new Set(),
  };
  if (pointer) ctl.session.stopScroll = autoScroll(entry.el, () => ctl.session?.pointer ?? null, () => update(ctl));
  if (!scrolling.size) window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  scrolling.add(ctl);
  return true;
}
// Scrolling the page by wheel mid-drag moves the slots under the item (and the keyboard's landing spot).
const scrolling = new Set<Controller>();
function onScroll() {
  for (const ctl of scrolling) if (ctl.session) update(ctl, true);
}

/** The list under the pointer (or, for the keyboard, the target), and the index the item would land at there. */
function locate(s: Session): { list: Measured; index: number } {
  const p = s.pointer;
  if (!p) return s.target;
  const center = { x: p.x - s.grab.x + s.box.w / 2, y: p.y - s.grab.y + s.box.h / 2 };
  const over = s.lists.find((l) => {
    if (l.entry.props.disabled && l.entry !== s.source) return false;
    const r = l.entry.el.getBoundingClientRect();
    return p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
  }) ?? s.target.list;
  const { rects } = current(over);
  if (over.entry === s.source) {
    return { list: over, index: over.grid ? gridIndex(rects, center) : listIndex(rects.filter((_, i) => i !== s.from), center, over.flow) };
  }
  if (over.grid) {
    // The slots it could take there: before each item, or after the last.
    const end = shiftsEntering(rects, rects.length, over.flow, true, s.box, current(over).start).landing;
    return { list: over, index: gridIndex([...rects, { ...end, w: s.box.w, h: s.box.h }], center) };
  }
  return { list: over, index: listIndex(rects, center, over.flow) };
}

/** Moves the others aside for the current target, and returns where the item would land (viewport). */
function layoutFor(s: Session): Point {
  let landing: Point = { x: s.box.x, y: s.box.y };
  for (const l of s.lists) {
    const { rects, start } = current(l);
    let shifts: Point[];
    const placeholder = l.entry === s.source ? l.els[s.from] : undefined;
    if (l.entry === s.source && s.target.list === l) {
      shifts = shiftsWithin(rects, s.from, s.target.index, l.flow, l.grid);
      const at = rects[s.from]!, d = shifts[s.from]!;
      landing = { x: at.x + d.x, y: at.y + d.y };
    } else if (l.entry === s.source) {
      shifts = shiftsLeaving(rects, s.from, l.flow, l.grid);
    } else if (s.target.list === l) {
      const r = shiftsEntering(rects, s.target.index, l.flow, l.grid, s.box, start);
      shifts = r.shifts;
      landing = r.landing;
    } else shifts = rects.map(() => ({ x: 0, y: 0 }));
    l.els.forEach((el, i) => {
      const d = shifts[i]!;
      const next = d.x || d.y ? `${Math.round(d.x * 100) / 100}px ${Math.round(d.y * 100) / 100}px` : "";
      if (el.style.translate !== next) el.style.translate = next;
      if (next) s.touched.add(el);
    });
    placeholder?.toggleAttribute("data-away", s.target.list !== l);
  }
  return landing;
}

function update(ctl: Controller, scrolled = false) {
  const s = ctl.session;
  if (!s) return;
  const next = locate(s);
  const changed = next.list !== s.target.list || next.index !== s.target.index;
  s.target = next;
  const landing = changed || scrolled || s.keyboard ? layoutFor(s) : null;
  if (s.pointer) {
    s.item.style.translate = `${s.pointer.x - s.grab.x - s.box.x}px ${s.pointer.y - s.grab.y - s.box.y}px`;
  } else if (landing) {
    s.item.style.translate = `${landing.x - s.box.x}px ${landing.y - s.box.y}px`;
  }
}

/** Positions (1-based) and totals for announcements. */
function where(s: Session) {
  const l = s.target.list;
  const total = l.entry === s.source ? l.els.length : l.els.length + 1;
  return { position: s.target.index + 1, total, list: l.entry === s.source ? undefined : l.entry.props.label };
}

function end(ctl: Controller, drop: boolean, m = ctl.m) {
  const s = ctl.session;
  if (!s) return;
  ctl.session = null;
  pending.get(ctl)?.();
  pending.delete(ctl);
  s.stopScroll?.();
  scrolling.delete(ctl);
  if (!scrolling.size) window.removeEventListener("scroll", onScroll, { capture: true });

  const to = s.target;
  const same = to.list.entry === s.source;
  const changed = drop && (!same || to.index !== s.from);
  const focused = s.item.contains(document.activeElement);

  // First: where everything is on screen now (mid-slide, and the item under the pointer).
  const all = () => s.lists.flatMap((l) => (l.entry.el.isConnected ? slotsOf(l.entry.el, ITEM) : []));
  const before = new Map(all().map((el) => [el.dataset.value!, rectOf(el)]));
  before.set(s.value, rectOf(s.item));
  for (const el of s.touched) el.style.translate = "";
  for (const el of s.lists.flatMap((l) => l.els)) el.removeAttribute("data-away");
  const st = s.item.style;
  for (const k of ["position", "left", "top", "width", "height", "margin", "translate"] as const) st[k] = "";
  s.item.removeAttribute("data-dragging");
  for (const l of s.lists) l.entry.el.removeAttribute("data-sorting");

  const move: SortableMove = { value: s.value, from: { list: s.source.props.listId, index: s.from }, to: { list: to.list.entry.props.listId, index: to.index } };
  flushSync(() => {
    ctl.setActive(null);
    if (!changed) return;
    if (same) {
      s.source.props.reorder?.(s.from, to.index);
      s.source.props.onReorder?.(s.from, to.index);
    }
    ctl.onMove?.(move);
  });

  // Last: everything glides from where it was to its new place, the dropped item too (it lands).
  const items = all();
  const dropped = items.find((el) => el.dataset.value === s.value);
  if (motion()) {
    const opts = { duration: duration("--dur-slow"), easing: easing("--ease-out"), id: FLIP };
    for (const el of items) {
      const b = before.get(el.dataset.value!);
      if (!b) continue;
      const a = rectOf(el), dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      if (el === dropped) el.setAttribute("data-dropping", "");
      const anim = animateOnce(el, FLIP, [{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], opts);
      const done = () => el.removeAttribute("data-dropping");
      if (anim) anim.finished.then(done, done);
      else done();
    }
  }
  if (dropped && (s.keyboard || focused)) {
    const target = dropped.querySelector<HTMLElement>("[data-sortable-handle]") ?? dropped;
    returnFocus(target);
  }
  if (m && s.keyboard) {
    const w = where(s);
    say(to.list.entry, drop
      ? m.dropped(s.label, s.from + 1, to.index + 1, same ? undefined : w.list)
      : m.cancelled(s.label, s.from + 1));
  } else if (m && changed) {
    say(to.list.entry, m.dropped(s.label, s.from + 1, to.index + 1, same ? undefined : to.list.entry.props.label));
  }
}

function keyDown(ctl: Controller, entry: ListEntry, e: ReactKeyboardEvent<HTMLDivElement>, m: SortableMessages) {
  const t = e.target as HTMLElement;
  const item = t.closest<HTMLElement>(ITEM);
  // Only the item itself (no grip) or its grip takes these keys, not a field inside it.
  if (!item || !(t === item ? !item.querySelector("[data-sortable-handle]") : t.hasAttribute("data-sortable-handle"))) return;
  const s = ctl.session;
  if (!s) {
    if ((e.key === " " || e.key === "Enter") && !e.repeat && canDrag(ctl, entry, item)) {
      e.preventDefault();
      if (!start(ctl, entry, item, null)) return;
      const blur = () => ctl.session?.item === item && end(ctl, false, m);
      t.addEventListener("blur", blur, { once: true });
      update(ctl);
      const w = where(ctl.session!);
      say(entry, m.lifted(ctl.session!.label, w.position, w.total));
    }
    return;
  }
  if (!s.keyboard || s.item !== item) return;
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    return end(ctl, false, m);
  }
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    return end(ctl, true, m);
  }
  if (e.key === "Tab") return end(ctl, false, m);
  const l = s.target.list, own = l.entry === s.source;
  const count = own ? l.els.length : l.els.length + 1;
  const vertical = l.entry.props.orientation === "vertical", horizontal = l.entry.props.orientation === "horizontal";
  const step = inlineStep(e.key, l.entry.el);
  const ud = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
  let index = s.target.index, list = l;
  const lists = s.lists.filter((x) => x.entry === s.source || !x.entry.props.disabled);
  const at = lists.indexOf(l);
  const jump = (d: number) => {
    const next = lists[at + d];
    if (!next) return;
    list = next;
    const n = next.entry === s.source ? next.els.length : next.els.length + 1;
    index = Math.min(s.target.index, n - 1);
  };
  if (l.grid) {
    const { rects } = current(l);
    const cols = Math.max(1, rects.filter((r) => Math.abs(r.y - rects[0]!.y) < 1).length);
    if (step) index += step;
    else if (ud) index += ud * cols;
    else if (e.key === "Home") index = 0;
    else if (e.key === "End") index = count - 1;
    else return;
  } else if ((vertical && ud) || (horizontal && step)) index += vertical ? ud : step;
  else if (vertical && step) jump(step);
  else if (horizontal && ud) jump(ud);
  else if (e.key === "Home") index = 0;
  else if (e.key === "End") index = count - 1;
  else return;
  e.preventDefault();
  const n = list.entry === s.source ? list.els.length : list.els.length + 1;
  index = Math.max(0, Math.min(n - 1, index));
  if (list === s.target.list && index === s.target.index) return;
  s.target = { list, index };
  const landing = layoutFor(s);
  s.item.style.translate = `${landing.x - s.box.x}px ${landing.y - s.box.y}px`;
  reveal(list.entry.el, { ...landing, w: s.box.w, h: s.box.h });
  const w = where(s);
  say(list.entry, m.moved(s.label, w.position, w.total, w.list));
}

/** Scrolls the list (and the page) so a box is in view: where a keyboard move is about to land. */
function reveal(list: HTMLElement, box: Rect) {
  const pad = 8;
  for (const sc of [list, document.scrollingElement].filter(Boolean) as Element[]) {
    const page = sc === document.scrollingElement;
    const r = page ? { top: 0, bottom: innerHeight, left: 0, right: innerWidth } : sc.getBoundingClientRect();
    if (box.y < r.top + pad) sc.scrollTop -= r.top + pad - box.y;
    else if (box.y + box.h > r.bottom - pad) sc.scrollTop += box.y + box.h - (r.bottom - pad);
  }
}

/* ---------- Parts ---------- */

/** One item: give it a `value`. Native props go to its box. */
function SortableItem(props: SortableItemProps) {
  const group = useContext(GroupContext);
  const list = useContext(ListContext);
  const { value, disabled = false, label, className, children, ref, style, ...rest } = props;
  const [handle, setHandle] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  const setEl = useMergedRefs(el, ref);
  const active = group ? group.active === value : false;
  const ctx = useMemo(() => ({ label: () => (el.current ? textOf(el.current) : label ?? ""), disabled, setHandle }), [disabled, label]);
  const off = disabled || !!list?.disabled;
  return (
    <ItemContext value={ctx}>
      {active && (
        <div
          aria-hidden
          className="sortable-placeholder"
          data-sortable-placeholder=""
          style={{ width: el.current?.offsetWidth, height: el.current?.offsetHeight, borderRadius: el.current ? getComputedStyle(el.current).borderRadius : undefined }}
        />
      )}
      <div
        {...rest}
        ref={setEl}
        role="listitem"
        className={cx("sortable-item", className)}
        style={style}
        data-sortable-item=""
        data-value={value}
        data-label={label}
        data-handle={handle ? "" : undefined}
        aria-disabled={off || undefined}
        tabIndex={handle || off ? undefined : 0}
        aria-describedby={handle || off ? rest["aria-describedby"] : cx(list?.describedBy, rest["aria-describedby"]) || undefined}
      >
        {children}
      </div>
    </ItemContext>
  );
}

const GRIP = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
  </svg>
);

/** The grip an item is dragged by (and the Tab stop that picks it up from the keyboard). Children replace the dots. */
function SortableHandle(props: SortableHandleProps) {
  const m = useMessages(sortableMessages);
  const item = useContext(ItemContext);
  const list = useContext(ListContext);
  const { label, className, children, disabled, ref, ...rest } = props;
  const own = useRef<HTMLButtonElement>(null);
  const setOwn = useMergedRefs(own, ref);
  useLayoutEffect(() => {
    item?.setHandle(true);
    return () => item?.setHandle(false);
  }, [item]);
  const [name, setName] = useState(label);
  // The item's text is only known once it is on the page (read from the item box around the grip: the item's own ref
  // isn't attached yet when this runs).
  useLayoutEffect(() => {
    const box = own.current?.closest<HTMLElement>(ITEM);
    setName(label ?? m.handle(box ? textOf(box) : item?.label() ?? ""));
  });
  const off = disabled || !!item?.disabled || !!list?.disabled;
  return (
    <button
      {...rest}
      ref={setOwn}
      type="button"
      className={cx("sortable-handle", className)}
      data-sortable-handle=""
      aria-label={name ?? m.handle("")}
      aria-describedby={off ? rest["aria-describedby"] : cx(list?.describedBy, rest["aria-describedby"]) || undefined}
      disabled={off}
    >
      {children ?? GRIP}
    </button>
  );
}

export interface SortableGroupProps {
  /** An item was dropped: within a list, or into another one (`from.list !== to.list`). Update your lists here
   * (`moveBetween(lists, move)`). */
  onMove?: (move: SortableMove) => void;
  children?: ReactNode;
}

/** Lets the Sortable lists inside it trade items: drag one into another list, or move it there with ←/→ (↑/↓ for rows). */
function SortableGroup({ onMove, children }: SortableGroupProps) {
  const { ctl, active } = useController(onMove);
  const value = useMemo(() => ({ ctl, active }), [ctl, active]);
  return <GroupContext value={value}>{children}</GroupContext>;
}

export const Sortable = Object.assign(SortableRoot, { Item: SortableItem, Handle: SortableHandle, Group: SortableGroup });
export { SortableItem, SortableHandle, SortableGroup };
