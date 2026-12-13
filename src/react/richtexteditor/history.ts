// The editor's own undo history (the browser's can't be used: every change here is made through the DOM, which the
// browser's undo stack doesn't see, and it would mix them up with its own). A state is the root's HTML (already in the
// schema) and the selection as offsets. Typing in a row merges into one step until a pause, another kind of change or
// a caret move; commands, rules and pastes are steps of their own.
import type { SavedSelection } from "./editing.js";

export interface HistoryState {
  html: string;
  selection: SavedSelection | null;
}
export type ChangeKind = "insert" | "delete" | "other";

/** How long a pause in typing ends a step (ms). */
const MERGE_WITHIN = 1000;
const LIMIT = 300;

export class History {
  private stack: HistoryState[] = [];
  private index = -1;
  private last: { kind: ChangeKind | null; at: number } = { kind: null, at: 0 };

  /** Starts over from this state (a new value from outside, a form reset). */
  reset(state: HistoryState) {
    this.stack = [state];
    this.index = 0;
    this.breakRun();
  }
  /** The state after a change. Typing (or deleting) in a row replaces the last step instead of adding one. */
  record(state: HistoryState, kind: ChangeKind, now = Date.now()) {
    const top = this.stack[this.index];
    if (top && top.html === state.html) {
      // Nothing changed but the caret: the step keeps it, so undoing back here puts it where it was.
      top.selection = state.selection;
      return;
    }
    const merge = kind !== "other" && kind === this.last.kind && now - this.last.at < MERGE_WITHIN && this.index > 0 && this.index === this.stack.length - 1;
    this.stack.length = this.index + 1;
    if (merge) this.stack[this.index] = state;
    else {
      this.stack.push(state);
      if (this.stack.length > LIMIT) this.stack.shift();
      this.index = this.stack.length - 1;
    }
    this.last = { kind, at: now };
  }
  /** The next change starts a step of its own (the caret moved, a command ran). */
  breakRun() {
    this.last = { kind: null, at: 0 };
  }
  get canUndo() {
    return this.index > 0;
  }
  get canRedo() {
    return this.index < this.stack.length - 1;
  }
  undo(): HistoryState | null {
    if (!this.canUndo) return null;
    this.breakRun();
    return this.stack[--this.index]!;
  }
  redo(): HistoryState | null {
    if (!this.canRedo) return null;
    this.breakRun();
    return this.stack[++this.index]!;
  }
}
