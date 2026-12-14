import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { IconButton } from "../button/index.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { canAnimate, focusHere, IN, ms, OUT, play } from "./play.js";
import { selectionBarMessages } from "./messages.js";

export interface SelectionBarProps extends ComponentProps<"div"> {
  /** Number of selected items; the bar slides up while it is above zero. */
  count: number;
  /** Accessible name of the bar's region. Default "선택한 항목" / "Selected items". */
  label?: string;
  /** Text after the number. Default "개 선택됨" / " selected" ("3개 선택됨", "3 selected"). */
  unit?: string;
  /** Shows a clear (×) button. */
  onClear?: () => void;
  clearLabel?: string;
}

const X = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
);

/**
 * A bar for acting on a selection. Place it inside a positioned container (`.data-table-card`): it slides up from that
 * container's bottom edge, over a footer, and leaves faster than it came. The number rolls when it changes.
 * Actions go in as children. When the count drops to zero with focus inside (an action that cleared the selection), the
 * bar hands focus to the table in the same container (its current row or cell, else the grid), so it doesn't fall to the page.
 * Move it yourself to override this (an undo button, say): the bar only acts if focus is still inside it.
 */
export function SelectionBar(props: SelectionBarProps) {
  const m = useMessages(selectionBarMessages);
  const { count, label = m.label, unit = m.unit, onClear, clearLabel = m.clear, className, children, ref, ...rest } = props;
  const open = count > 0;
  // While sliding away, keep showing the last count instead of 0.
  const [last, setLast] = useState(count);
  if (open && count !== last) setLast(count);
  const shown = open ? count : last;

  const roll = useRef<HTMLSpanElement>(null);
  const prev = useRef({ shown, open });
  useLayoutEffect(() => {
    const p = prev.current;
    prev.current = { shown, open };
    const box = roll.current, now = box?.firstElementChild;
    if (!box || !now || p.shown === shown || !p.open || !open || !canAnimate() || reducedMotion()) return;
    // The old number leaves one way while the new one comes in from the other (up when it grows).
    box.querySelectorAll("[data-ghost]").forEach((g) => g.remove());
    const ghost = document.createElement("span");
    ghost.dataset.ghost = "";
    ghost.setAttribute("aria-hidden", "true");
    ghost.textContent = String(p.shown);
    box.append(ghost);
    const d = shown > p.shown ? 70 : -70;
    play(now, "roll", [{ transform: `translateY(${d}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: ms("--dur") * 1.2, easing: OUT(), fill: "backwards" });
    const a = ghost.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${-d}%)`, opacity: 0 }], { duration: ms("--dur-fast") * 1.33, easing: IN(), fill: "forwards" });
    a.finished.then(() => ghost.remove(), () => ghost.remove());
  }, [shown, open]);

  // Closing turns the bar inert, and the browser would drop focus held inside to <body>.
  const self = useRef<HTMLDivElement>(null);
  const selfRef = useMergedRefs(self, ref);
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    const was = wasOpen.current, bar = self.current;
    wasOpen.current = open;
    if (!was || open || !bar?.contains(document.activeElement)) return;
    // After this commit's follow-ups (the table dropping the rows that went, the app's own focus move).
    queueMicrotask(() => {
      const now = document.activeElement;
      if (now && now !== document.body && !bar.contains(now)) return;
      const scope = bar.parentElement ?? document;
      // The table's Tab stop: its current row, or with cell navigation its active cell (or that cell's only widget).
      const row = scope.querySelector<HTMLElement>(".data-table-row[tabindex='0'], .data-table[data-navigation='cell'] .data-table-grid [tabindex='0']");
      if (row) row.focus({ preventScroll: true });
      else focusHere(scope.querySelector<HTMLElement>(".data-table-grid"));
    });
  }, [open]);

  return (
    <div ref={selfRef} role="region" aria-label={label} className={cx("selection-bar", className)} data-state={open ? "open" : "closed"} inert={!open || undefined} {...rest}>
      <span className="selection-bar-count" aria-live="polite" aria-atomic="true">
        <span className="selection-bar-roll" ref={roll}><span>{shown}</span></span>
        {unit}
      </span>
      <span className="selection-bar-actions">{children}</span>
      {onClear && <IconButton label={clearLabel} icon={<X />} onClick={onClear} />}
    </div>
  );
}
