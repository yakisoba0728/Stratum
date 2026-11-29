import type { ReactNode } from "react";

// Module-level toast store, ported from design/prototypes/toast.html. Every toast keeps its own clock: one that runs
// out leaves on its own; when the newest runs out, the rest that have a clock go with it (a loading toast, or one
// with `duration: Infinity`, stays until it is dismissed or updated). No React and no DOM here, so it is testable
// with fake timers and safe to import on the server.

/**
 * - `neutral` (default): a plain message, no icon. Say "success" only when something actually succeeded.
 * - `success`, `info`, `warning`, `danger`: the same marks and colours as Alert's tones.
 * - `loading`: a spinner and no clock, until it is updated into its result (see `toast.promise`).
 * Only `danger` is read out assertively; the rest, `warning` included, wait their turn politely.
 */
export type ToastTone = "neutral" | "success" | "info" | "warning" | "danger" | "loading";
export interface ToastAction {
  label: string;
  onClick: () => void;
}
export interface ToastOptions {
  /** Default "neutral" for a new toast; an update without one keeps the toast's current tone, except that a `loading`
   *  toast becomes `neutral` (a result, with its clock running, instead of a spinner that never stops). */
  tone?: ToastTone;
  /** A button on the card (실행 취소, 다시 시도…). Clicking it runs `onClick` and closes the toast. */
  action?: ToastAction;
  /** Time on screen in ms. Default 5000, or 8000 with an action. `Infinity` keeps it until dismissed. */
  duration?: number;
}
export interface ToastHandle {
  /** The toast this handle controls. An update after it has gone shows a new toast, and the handle moves to it. */
  id: number;
  /** Changes the toast in place (a loading toast turning into its result); its clock starts over. Without a `tone` it
   *  keeps the one it has, but a loading one turns neutral (a toast already gone comes back as a new, neutral one). */
  update: (message: ReactNode, options?: ToastOptions) => void;
  dismiss: () => void;
}
export interface ToastItem {
  id: number;
  message: ReactNode;
  tone: ToastTone;
  action?: ToastAction;
  duration?: number;
  /** Bumps on every update, so the card replays its icon pop and text rise. */
  rev: number;
  /** Set when the toast starts leaving: the delay (dismiss-all goes back to front, a beat apart). */
  leaving?: { delay: number };
  /** Last `rev` the host animated in; lives here so a host that remounts (modal opened) does not replay it. */
  shown?: number;
  life?: number;
  left?: number;
  since?: number;
  timer?: ReturnType<typeof setTimeout>;
}

/** Leaving cards are removed after their exit animation; this covers it (and a hidden tab that never animates). */
const LEAVE_MS = 400;
const BEAT_MS = 28;

let items: ToastItem[] = [];
let paused = false;
/** Why the clocks are paused: "pointer" (over the stack, or focus in it) and "hidden" (the tab is in the background). */
const reasons = new Set<string>();
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => {
  items = [...items];
  listeners.forEach((l) => l());
};
const live = () => items.filter((it) => !it.leaving);
const find = (id: number) => items.find((it) => it.id === id && !it.leaving);

export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
/** Live and leaving toasts, oldest first. */
export const getItems = () => items;
export const isPaused = () => paused;
/** Time left on a toast's clock in ms, or undefined while it has none (loading, or `duration: Infinity`). */
export const remaining = (it: ToastItem) => (it.left === undefined ? undefined : it.timer ? Math.max(0, it.left - (Date.now() - it.since!)) : it.left);

function start(it: ToastItem) {
  stop(it);
  const life = it.duration ?? (it.action ? 8000 : 5000);
  if (it.tone === "loading" || !Number.isFinite(life)) {
    it.life = it.left = undefined;
    return;
  }
  it.life = it.left = life;
  if (!paused) tick(it);
}
function tick(it: ToastItem) {
  it.since = Date.now();
  it.timer = setTimeout(() => expire(it), it.left);
}
function stop(it: ToastItem) {
  if (!it.timer) return;
  clearTimeout(it.timer);
  it.timer = undefined;
  it.left! -= Date.now() - it.since!;
}
function expire(it: ToastItem) {
  it.timer = undefined;
  if (it === live().at(-1)) leaveAll(live().filter((x) => x.life !== undefined));
  else dismiss(it.id);
}
function leave(it: ToastItem, delay: number) {
  stop(it);
  it.leaving = { delay };
  setTimeout(() => remove(it.id), delay + LEAVE_MS);
}
function remove(id: number) {
  const before = items.length;
  items = items.filter((it) => it.id !== id);
  if (items.length !== before) emit();
}
function settle() {
  // Nothing left to hover: the next toast starts with its clock running (a hidden tab still holds it).
  if (!live().length) {
    reasons.delete("pointer");
    paused = reasons.size > 0;
  }
  emit();
}

/**
 * Pauses every clock while any reason holds: "pointer" (the default: pointer over the stack, focus inside it) or
 * "hidden" (the tab is in the background, so a toast never runs out unseen). Resuming continues from the time each had
 * left.
 */
export function setPaused(on: boolean, reason: "pointer" | "hidden" = "pointer") {
  if (on) reasons.add(reason);
  else reasons.delete(reason);
  const now = reasons.size > 0;
  if (paused === now) return;
  paused = now;
  for (const it of live()) if (it.left !== undefined) now ? stop(it) : tick(it);
  emit();
}

/** `flung`: a swipe already carried the card away, so it goes at once without an exit animation. */
export function dismiss(id: number, flung = false) {
  const it = items.find((x) => x.id === id);
  if (!it) return;
  if (flung) {
    stop(it);
    items = items.filter((x) => x !== it);
  } else if (!it.leaving) leave(it, 0);
  else return;
  settle();
}

/** These go together, back to front, a beat apart. */
function leaveAll(list: ToastItem[]) {
  list.forEach((it, i) => leave(it, BEAT_MS * i));
  settle();
}

/** Everything goes together, back to front, a beat apart. */
export function dismissAll() {
  leaveAll(live());
}

/** Returns the id the toast now has: a new one when the old toast was already gone or leaving. */
function update(id: number, message: ReactNode, options: ToastOptions = {}): number {
  const it = find(id);
  // Already gone (dismissed while loading): the result still deserves to be seen.
  if (!it) return add(message, options);
  // No tone: the same one, except that an update is the result of a loading toast, so it stops spinning (and its clock runs).
  const tone = options.tone ?? (it.tone === "loading" ? "neutral" : it.tone);
  Object.assign(it, { message, tone, action: options.action, duration: options.duration, rev: it.rev + 1 });
  start(it);
  emit();
  return id;
}

function add(message: ReactNode, options: ToastOptions): number {
  const it: ToastItem = { id: ++seq, message, tone: options.tone ?? "neutral", action: options.action, duration: options.duration, rev: 0 };
  items = [...items, it];
  start(it);
  emit();
  return it.id;
}

/** Shows a toast. Returns a handle to update or dismiss it. Needs a `<Toaster />` mounted somewhere to be seen. */
export function toast(message: ReactNode, options: ToastOptions = {}): ToastHandle {
  // The handle follows its toast: an update that had to show a new one moves the handle (and later calls) there.
  const handle: ToastHandle = {
    id: add(message, options),
    update: (m, o) => void (handle.id = update(handle.id, m, o)),
    dismiss: () => dismiss(handle.id),
  };
  return handle;
}

type Result<T> = ReactNode | ((value: T) => ReactNode);
/** A loading toast that turns into the promise's result in place. */
toast.promise = <T,>(promise: Promise<T>, messages: { loading: ReactNode; success: Result<T>; error: Result<unknown> }): ToastHandle => {
  const handle = toast(messages.loading, { tone: "loading" });
  const text = <V,>(r: Result<V>, v: V) => (typeof r === "function" ? r(v) : r);
  promise.then(
    (v) => handle.update(text(messages.success, v), { tone: "success" }),
    (e) => handle.update(text(messages.error, e), { tone: "danger" }),
  );
  return handle;
};
/** Dismisses one toast by id, or every toast. */
toast.dismiss = (id?: number) => (id === undefined ? dismissAll() : dismiss(id));
