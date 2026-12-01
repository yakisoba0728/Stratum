import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Button } from "../button/index.js";
import { cx } from "../internal/cx.js";
import { isKey } from "../internal/keys.js";
import { animateOnce, duration, easing, reducedMotion, replayClass } from "../internal/motion.js";
import { useIsMac } from "../internal/platform.js";
import { useMergedRefs } from "../internal/refs.js";

export interface SaveBarMessages {
  /** `n` is the rolling count element. */
  dirty: (n: ReactNode) => ReactNode;
  guard: (n: ReactNode) => ReactNode;
  saving: ReactNode;
  saved: ReactNode;
  error: (n: ReactNode, error: unknown) => ReactNode;
  save: string;
  retry: string;
  revert: string;
  discard: string;
  region: string;
}

const MESSAGES: SaveBarMessages = {
  dirty: (n) => <>저장하지 않은 변경 {n}건</>,
  guard: (n) => <>변경 {n}건을 저장하지 않아 이동하지 않았습니다. 저장하거나 버리고 이동하세요.</>,
  saving: "저장하는 중…",
  saved: "저장했습니다",
  error: (n, e) => <>저장하지 못했습니다{e instanceof Error && e.message ? ` (${e.message})` : ""}. 변경 {n}건은 그대로 있습니다.</>,
  save: "저장",
  retry: "다시 시도",
  revert: "되돌리기",
  discard: "버리고 이동",
  region: "저장",
};

export interface SaveBarProps extends Omit<ComponentProps<"div">, "children"> {
  /** How many fields differ from the saved values; the bar rises above 0 and slides away at 0. */
  count: number;
  /** Runs after the form passes native validation. Resolve when saved (commit the new baseline then), reject to show the error tone. */
  onSave: () => unknown;
  /** Restore the saved values. Return the names of the restored fields to have each box blink once. */
  onRevert: () => readonly string[] | void;
  /** Increment on each blocked attempt to leave with unsaved changes: the bar says so, shakes and offers `onDiscard`. */
  guard?: number;
  /** "버리고 이동": drop the changes and go on. */
  onDiscard?: () => void;
  /** The form's id when the bar is rendered outside it; otherwise the enclosing form. */
  form?: string;
  /** ⌘S / Ctrl+S saves (and never opens the browser's save dialog while the bar is mounted). Default: on for a docked
   * bar, off for an inline one (`docked={false}`, often one of several on a page). */
  shortcut?: boolean;
  /** Fixed at the bottom of the viewport. Default true. */
  docked?: boolean;
  /** Asks before the page unloads while there are unsaved changes. Default: on for a docked bar, off for an inline one. */
  warnOnUnload?: boolean;
  messages?: Partial<SaveBarMessages>;
}

type State = "hidden" | "dirty" | "saving" | "saved" | "error";

/** The space each shown docked bar takes at the viewport bottom; --savebar-space on :root is the largest. */
const spaces = new Map<object, number>();
function fileSpace(key: object, px: number | null) {
  if (px === null) spaces.delete(key);
  else spaces.set(key, px);
  const root = document.documentElement.style;
  if (spaces.size) root.setProperty("--savebar-space", `${Math.max(...spaces.values())}px`);
  else root.removeProperty("--savebar-space");
}
const SAVED_FOR = 1400;
const SHAKE = [0, -5, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` }));

/** The count digit rolls: up when it grows, down when it shrinks; the old digit leaves first and faster. */
function Roll({ value }: { value: number }) {
  const ref = useRef<HTMLElement>(null);
  const shown = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prev = shown.current;
    shown.current = value;
    if (prev === value) return;
    const next = document.createElement("span");
    next.textContent = String(value);
    if (prev === null || reducedMotion() || typeof el.animate !== "function") return el.replaceChildren(next);
    el.querySelectorAll("[data-out]").forEach((s) => s.remove());
    const old = el.lastElementChild as HTMLElement | null;
    el.append(next);
    const d = value > prev ? 1 : -1;
    if (old) {
      old.dataset.out = "";
      old.setAttribute("aria-hidden", "true");
      old.animate([{ translate: "0 0", opacity: 1 }, { translate: `0 ${-d * 100}%`, opacity: 0 }], { duration: duration("--dur-fast"), easing: easing("--ease-in"), fill: "forwards" });
      setTimeout(() => old.remove(), duration("--dur-fast") + 60);
    }
    next.animate([{ translate: `0 ${d * 100}%`, opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: duration("--dur-slow"), easing: easing("--ease-out"), fill: "backwards" });
  }, [value]);
  return <b ref={ref} className="savebar-num" />;
}

/**
 * A bar that rises while a form has unsaved changes: the count rolls as it changes; 되돌리기 restores (each restored box
 * blinks); 저장 (or ⌘S / Ctrl+S, or a submit of its form) validates natively, then saves → a tick → it slides away. A failed
 * save keeps the bar in the danger tone with 다시 시도. A blocked leave (`guard`) says so in place and shakes.
 */
export function SaveBar({
  count, onSave, onRevert, guard = 0, onDiscard, form: formId, shortcut: shortcutProp, docked = true, warnOnUnload: warnProp, messages, className, onFocus, ref, ...rest
}: SaveBarProps) {
  // The page-wide keys and the unload prompt belong to the page's one docked bar; an inline bar opts in.
  const shortcut = shortcutProp ?? docked;
  const warnOnUnload = warnProp ?? docked;
  const m = { ...MESSAGES, ...messages };
  const mac = useIsMac();
  const bar = useRef<HTMLDivElement>(null);
  const barRef = useMergedRefs(bar, ref);
  const [phase, setPhase] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [failure, setFailure] = useState<unknown>(null);
  const [guarding, setGuarding] = useState(false);
  const timer = useRef(0);
  const returnTo = useRef<HTMLElement | null>(null);
  const live = useRef({ count, phase, onSave });
  live.current = { count, phase, onSave };

  const state: State = phase === "idle" || (phase === "error" && !count) ? (count ? "dirty" : "hidden") : phase;
  const shown = state !== "hidden";
  // While the bar slides away it keeps the line, count and icon of the state it left.
  const last = useRef({ state: "dirty" as State, count, guarding });
  if (shown) last.current = { state, count, guarding };
  const view = last.current;
  const lineKey = view.guarding && view.state !== "saving" ? "guard" : view.state;

  // A bar that just rose gets its line in place (it is already moving); a change inside a shown bar rises the new line.
  const prevState = useRef<State>("hidden");
  const line = useRef({ key: "", swap: false });
  if (line.current.key !== lineKey) line.current = { key: lineKey, swap: prevState.current !== "hidden" };
  useEffect(() => void (prevState.current = state));

  const formEl = useCallback(
    () => (formId ? (document.getElementById(formId) as HTMLFormElement | null) : (bar.current?.closest("form") ?? null)),
    [formId],
  );

  const run = useCallback(() => {
    const { count: n, phase: p, onSave: save } = live.current;
    if (p === "saving" || (!n && p !== "error")) return;
    clearTimeout(timer.current);
    setGuarding(false);
    setPhase("saving");
    Promise.resolve()
      .then(() => save())
      .then(
        () => {
          if (!bar.current) return;
          setGuarding(false); // a leave attempt during saving is answered by the result itself
          setPhase("saved");
          timer.current = window.setTimeout(() => setPhase("idle"), SAVED_FOR);
        },
        (e: unknown) => {
          if (!bar.current) return;
          setGuarding(false);
          setFailure(e);
          setPhase("error");
        },
      );
  }, []);

  /** Validates through the form (its submit event then runs the save), or saves directly without one. */
  const save = useCallback(() => {
    const { count: n, phase: p } = live.current;
    if (p === "saving" || (!n && p !== "error")) return;
    const f = formEl();
    if (f) f.requestSubmit();
    else run();
  }, [formEl, run]);

  useEffect(() => {
    const f = formEl();
    if (!f) return;
    const submit = (e: Event) => {
      e.preventDefault();
      run();
    };
    const input = () => setGuarding(false);
    f.addEventListener("submit", submit);
    f.addEventListener("input", input);
    return () => {
      f.removeEventListener("submit", submit);
      f.removeEventListener("input", input);
    };
  }, [formEl, run]);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (phase === "error" && !count) setPhase("idle");
    // An edit while the tick shows is a new unsaved change: back to the count at once.
    if (phase === "saved" && count) {
      clearTimeout(timer.current);
      setPhase("idle");
    }
    setGuarding(false);
  }, [count]);

  const seenGuard = useRef(guard);
  useEffect(() => {
    if (guard === seenGuard.current) return;
    seenGuard.current = guard;
    if (!live.current.count && live.current.phase !== "saving") return;
    setGuarding(true);
    if (bar.current && !reducedMotion()) animateOnce(bar.current, "shake", SHAKE, { duration: duration("--dur-slow"), easing: easing("--ease-out") });
  }, [guard]);

  // Always claimed while mounted (so the browser's save dialog never opens); save() does nothing without changes.
  useEffect(() => {
    if (!shortcut) return;
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && isKey(e, "s")) {
        e.preventDefault();
        save();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [shortcut, save]);

  useEffect(() => {
    if (!warnOnUnload || !count) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", ask);
    return () => removeEventListener("beforeunload", ask);
  }, [warnOnUnload, count]);

  // Toasts rise above a docked bar: toast.css reads its top edge (layout, not the slide) as --savebar-space on :root.
  // Every shown docked bar files its own height and the root takes the tallest, so two bars never overwrite (or clear)
  // each other. A bar's entry goes once it has slid away, so the toasts never drop onto it on the way out.
  const clearSpace = useRef(0);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!docked || !shown || !el) return;
    clearTimeout(clearSpace.current);
    const set = () => fileSpace(bar, el.offsetHeight + (parseFloat(getComputedStyle(el).bottom) || 0));
    set();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(set) : null;
    ro?.observe(el);
    addEventListener("resize", set);
    return () => {
      ro?.disconnect();
      removeEventListener("resize", set);
      clearSpace.current = window.setTimeout(() => fileSpace(bar, null), reducedMotion() ? 0 : duration("--dur"));
    };
  }, [docked, shown]);
  useEffect(() => () => {
    // Unmounted while it slid away: drop its entry now rather than leave the timer to a gone bar.
    clearTimeout(clearSpace.current);
    fileSpace(bar, null);
  }, []);

  // Hand focus back before the bar goes inert, so it never falls to <body>.
  useLayoutEffect(() => {
    const a = document.activeElement;
    if (!shown && (bar.current?.contains(a) || a === document.body) && returnTo.current?.isConnected) returnTo.current.focus({ preventScroll: true });
  }, [shown]);

  const revert = () => {
    const names = onRevert();
    setGuarding(false);
    if (!names) return;
    const root: ParentNode = formEl() ?? document;
    names.forEach((name, i) => {
      const el = [...document.getElementsByName(name)].find((x) => root.contains(x));
      const box = (el?.closest(".field-control") ?? el?.closest(".field")?.querySelector(".field-control")) as HTMLElement | null | undefined;
      if (!box) return;
      box.style.animationDelay = `${(reducedMotion() ? 0 : 40) * i}ms`;
      replayClass(box, "field-flash");
    });
  };

  const n = <Roll value={view.count} />;
  const text =
    lineKey === "guard" ? m.guard(n) : lineKey === "saving" ? m.saving : lineKey === "saved" ? m.saved : lineKey === "error" ? m.error(n, failure) : m.dirty(n);
  const saving = state === "saving";
  return (
    <div
      role="region"
      aria-label={m.region}
      {...rest}
      ref={barRef}
      className={cx("savebar", className)}
      data-state={state}
      data-was={shown ? undefined : view.state}
      data-docked={docked || undefined}
      inert={!shown}
      onFocus={(e) => {
        onFocus?.(e);
        const from = e.relatedTarget as HTMLElement | null;
        if (from && !e.currentTarget.contains(from)) returnTo.current = from;
      }}
    >
      <span className="savebar-icon" aria-hidden>
        <span className="savebar-dot" />
        <svg className="savebar-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 12a9 9 0 1 1-6.22-8.56" /></svg>
        <svg className="savebar-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path pathLength={1} d="M20 6 9 17l-5-5" /></svg>
        <svg className="savebar-bad" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></svg>
      </span>
      <span className="savebar-text" aria-live="polite" aria-atomic="true">
        <span key={lineKey} className="savebar-line" data-swap={line.current.swap || undefined}>{text}</span>
      </span>
      <span className="savebar-actions">
        {lineKey === "guard" && onDiscard && (
          <Button variant="transparent" size="sm" className="savebar-discard" onClick={() => { setGuarding(false); onDiscard(); }}>{m.discard}</Button>
        )}
        <Button variant="secondary" size="sm" onClick={revert} disabled={saving}>{m.revert}</Button>
        <Button
          size="sm"
          aria-busy={saving || undefined}
          aria-keyshortcuts={shortcut ? "Meta+S Control+S" : undefined}
          icon={saving ? <span className="btn-spinner" aria-hidden /> : undefined}
          onClick={save}
        >
          <span key={state === "error" ? "retry" : "save"} className="savebar-line" data-swap={state === "error" || undefined}>{state === "error" ? m.retry : m.save}</span>
          {shortcut && <kbd aria-hidden>{mac ? "⌘S" : "Ctrl S"}</kbd>}
        </Button>
      </span>
    </div>
  );
}

/**
 * Tracks a flat set of form values against the last saved ones (compared with Object.is, so keep values primitive or
 * replace objects when they change). `revert` restores and returns the changed names, ready for SaveBar's onRevert.
 */
export function useFormDirty<T extends Record<string, unknown>>(initial: T) {
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(initial);
  const dirty = (Object.keys(values) as (keyof T & string)[]).filter((k) => !Object.is(values[k], saved[k]));
  const set = useCallback(<K extends keyof T>(key: K, value: T[K]) => setValues((v) => ({ ...v, [key]: value })), []);
  return {
    values,
    saved,
    set,
    setValues,
    dirty,
    count: dirty.length,
    isDirty: (key: keyof T) => dirty.includes(key as keyof T & string),
    revert: () => {
      setValues(saved);
      return dirty;
    },
    /** Makes these values (default: the current ones) the new saved baseline. */
    commit: (next: T = values) => setSaved(next),
  };
}
