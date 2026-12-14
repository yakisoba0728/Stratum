import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { shake, useFieldContext, useFieldControl } from "../form/Field.js";
import { cleanOtp, type OtpInputType } from "./clean.js";
import { otpInputMessages } from "./messages.js";

export interface OtpInputProps extends Omit<ComponentProps<"input">, "type" | "value" | "defaultValue" | "size" | "maxLength" | "minLength" | "children"> {
  /** Number of characters (boxes). */
  length?: number;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Runs when the user fills the last box (typing, paste or SMS autofill), with the whole code. */
  onComplete?: (code: string) => void;
  /** Digits only (numeric keypad on phones), or letters and digits. */
  type?: OtpInputType;
  /** Draws each character as • (the value itself is unchanged). */
  mask?: boolean;
  /** Marks the boxes invalid (aria-invalid); inside a Field its error does this. */
  invalid?: boolean;
  size?: "md" | "sm";
  /** The constraint message while some boxes are still empty. */
  incompleteMessage?: (missing: number, length: number) => string;
}

/**
 * A one-time code field (SMS 본인인증, 2FA): one real `<input>` drawn as `length` boxes. Because it is a single native
 * input, paste, SMS autofill (`autocomplete="one-time-code"`), IME, screen readers and form submission behave as usual.
 * The box under the caret is active: typing over a filled box replaces it and moves on, Backspace deletes and moves
 * back, ←/→/Home/End move between boxes, a click puts the caret in the box under the pointer.
 */
export function OtpInput(props: OtpInputProps) {
  const m = useMessages(otpInputMessages);
  const {
    length = 6, value: valueProp, defaultValue = "", onValueChange, onComplete, type = "numeric", mask, invalid, size = "md",
    incompleteMessage = m.incomplete,
    className, style, ref, onChange, onKeyDown, onFocus, onBlur, onSelect, onPaste, onDrop, onMouseDown, onPointerDown, onClick,
    onCompositionStart, onCompositionEnd, onInvalid, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl({ ...rest, "aria-invalid": rest["aria-invalid"] ?? (invalid || undefined) });
  const [value, setOwn] = useControllable(valueProp, defaultValue, onValueChange);
  const shown = value.slice(0, length);
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const slots = useRef<HTMLDivElement>(null);
  /** The raw text while an IME composes (shown as is; cleaned when the composition ends). */
  const [draft, setDraft] = useState<string | null>(null);
  const composing = useRef(false);
  /** The value and caret when a composition started: one over a box that leaves nothing valid puts the box back. */
  const beforeIme = useRef<[string, number]>(["", 0]);
  /** The selection while focused (null when not), drawn as the active box(es). */
  const [sel, setSel] = useState<[number, number] | null>(null);
  const prev = useRef<[number, number] | null>(null);
  const lastKey = useRef("");
  const caretAfter = useRef<number | null>(null);
  const [, rerender] = useState(0);
  const touch = useRef(false);
  // A <label for>, a wrapping <label> or a Field label names the input; only without one does the default name apply.
  const [labelled, setLabelled] = useState(false);
  useLayoutEffect(() => setLabelled(!!input.current?.labels?.length), []);

  const missing = length - shown.length;
  useLayoutEffect(() => input.current?.setCustomValidity(shown && missing > 0 ? incompleteMessage(missing, length) : ""));

  /**
   * Keeps the caret on a box. A collapsed caret before a filled box selects that character, so typing replaces it; the
   * caret is only collapsed in the first empty box. Which neighbour it lands on follows the direction it moved.
   */
  const sync = () => {
    const el = input.current;
    if (!el || el.ownerDocument.activeElement !== el) return setSel(null);
    let s = el.selectionStart ?? 0, e = el.selectionEnd ?? s;
    const len = el.value.length;
    if (!composing.current && s === e && len > 0 && !(s === len && len < length)) {
      if (s >= length) s = length - 1;
      else if (s > 0 && prev.current) {
        const [ps, pe] = prev.current;
        // Moved back (←, Backspace) from a selected box: the box before. From the first empty box: the last filled one.
        if (s < pe && ps !== pe && lastKey.current !== "Delete") s -= 1;
      }
      e = s + 1;
      el.setSelectionRange(s, e);
    }
    prev.current = [s, e];
    setSel((old) => (old && old[0] === s && old[1] === e ? old : [s, e]));
  };

  /** Puts the caret in box `i` (or the first empty box, if `i` is past it). */
  const place = (i: number) => {
    const el = input.current;
    if (!el) return;
    const len = el.value.length, at = Math.min(i, len);
    if (at >= length) el.setSelectionRange(length - 1, length);
    else el.setSelectionRange(at, at < len ? at + 1 : at);
    prev.current = [el.selectionStart ?? 0, el.selectionEnd ?? 0];
    sync();
  };

  const slotAt = (x: number) => {
    const boxes = [...(slots.current?.children ?? [])].map((c) => c.getBoundingClientRect());
    let best = 0;
    boxes.forEach((r, i) => { if (Math.abs(x - (r.left + r.right) / 2) < Math.abs(x - (boxes[best]!.left + boxes[best]!.right) / 2)) best = i; });
    return best;
  };

  /**
   * Puts pasted or dropped text in, cleaned first: left to the browser, "123-456" would be cut to maxLength ("123-45")
   * before it is cleaned. A whole code replaces what is there; a piece goes in over a..b.
   */
  const insert = (el: HTMLInputElement, raw: string, a: number, b: number) => {
    const code = cleanOtp(raw, type);
    if (!code) return;
    const next = code.length >= length ? code.slice(0, length) : (el.value.slice(0, a) + code + el.value.slice(b)).slice(0, length);
    const caret = code.length >= length ? length : Math.min(a + code.length, length);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, next);
    el.setSelectionRange(caret, caret);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };

  /** Takes typed (or composed) text: cleaned, cut to length; the caret stays after the same characters. */
  const commit = (raw: string, caret: number | null, undo?: [string, number]) => {
    let next = cleanOtp(raw, type).slice(0, length);
    if (undo && next.length < undo[0].length) {
      [next, raw, caret] = [undo[0], undo[0], undo[1]];
      prev.current = [caret, caret]; // back where it was, not a move back
    }
    caretAfter.current = Math.min(caret == null ? next.length : cleanOtp(raw.slice(0, caret), type).length, length);
    setDraft(null);
    rerender((n) => n + 1); // even when nothing changed: a dropped character must leave the box
    if (next === shown) return;
    setOwn(next);
    // Once per code: an insertion can reach here twice before a re-render (Firefox: input, then compositionend).
    if (next.length === length && completed.current !== next) {
      completed.current = next;
      onComplete?.(next);
    }
  };
  /** The full code onComplete last saw; cleared once the value is incomplete again (typed or set from outside). */
  const completed = useRef<string | null>(null);
  if (shown.length < length) completed.current = null;

  // A native form reset puts back the code it mounted with (onValueChange says so when controlled).
  const [initial] = useState(() => valueProp ?? defaultValue);
  useFormReset(input, () => {
    setDraft(null);
    completed.current = null;
    if (value !== initial) setOwn(initial);
  });

  // After a change React writes the cleaned value back, which can throw the caret to the end: put it where it belongs.
  // A value set from outside (cleared after a wrong code) moves the drawn caret along with the input's.
  const synced = useRef(shown);
  useLayoutEffect(() => {
    const c = caretAfter.current, el = input.current, moved = synced.current !== shown;
    caretAfter.current = null;
    synced.current = shown;
    if (!el || el.ownerDocument.activeElement !== el) return;
    if (c != null) el.setSelectionRange(c, c);
    if (c != null || moved) sync();
  });

  // A typed character that is not allowed (a letter in a numeric code) is refused before it lands, so it never replaces
  // a box. IME text can't be refused this way; it is cleaned when the composition ends.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const before = (ev: InputEvent) => {
      if (!ev.isComposing && ev.data != null && ev.inputType.startsWith("insert") && ev.inputType !== "insertFromPaste" && !cleanOtp(ev.data, type)) ev.preventDefault();
    };
    el.addEventListener("beforeinput", before);
    return () => el.removeEventListener("beforeinput", before);
  }, [type]);

  const text = draft ?? shown;
  const [s, e] = sel ?? [-1, -1];
  const name = rest["aria-label"] ?? (rest["aria-labelledby"] || ctx?.labelId || labelled ? undefined : m.label);
  const readOnly = !!rest.readOnly;

  return (
    <div
      className={cx("otp", size === "sm" && "otp-sm", className)}
      style={{ "--otp-length": length, ...style } as CSSProperties}
      data-disabled={field.disabled || undefined}
      data-readonly={readOnly || undefined}
      data-invalid={field["aria-invalid"] === true || field["aria-invalid"] === "true" || undefined}
    >
      <input
        ref={inputRef}
        type="text"
        className="otp-input"
        inputMode={type === "numeric" ? "numeric" : "text"}
        autoComplete="one-time-code"
        autoCapitalize={type === "numeric" ? "off" : "characters"}
        autoCorrect="off"
        spellCheck={false}
        pattern={type === "numeric" ? `[0-9]{${length}}` : `[0-9A-Za-z]{${length}}`}
        maxLength={length}
        aria-label={name}
        {...rest}
        {...field}
        value={text}
        onChange={(ev) => {
          const el = ev.currentTarget;
          if (composing.current) setDraft(el.value);
          else commit(el.value, el.selectionStart);
          onChange?.(ev);
        }}
        onCompositionStart={(ev) => {
          composing.current = true;
          beforeIme.current = [shown, ev.currentTarget.selectionStart ?? shown.length];
          onCompositionStart?.(ev);
        }}
        onCompositionEnd={(ev) => {
          composing.current = false;
          commit(ev.currentTarget.value, ev.currentTarget.selectionStart, beforeIme.current);
          onCompositionEnd?.(ev);
        }}
        onPaste={(ev) => {
          onPaste?.(ev);
          const el = ev.currentTarget;
          if (ev.defaultPrevented || el.readOnly || el.disabled) return;
          ev.preventDefault();
          const a = el.selectionStart ?? el.value.length;
          insert(el, ev.clipboardData.getData("text"), a, el.selectionEnd ?? a);
        }}
        onDrop={(ev) => {
          onDrop?.(ev);
          const el = ev.currentTarget;
          const raw = ev.dataTransfer.getData("text");
          if (ev.defaultPrevented || el.readOnly || el.disabled || !raw) return;
          // Dropped text, like pasted: cleaned before the length cut. A piece goes in at the box it was dropped on.
          ev.preventDefault();
          el.focus();
          const a = Math.min(slotAt(ev.clientX), el.value.length);
          insert(el, raw, a, a);
        }}
        onKeyDown={(ev) => {
          lastKey.current = ev.key;
          onKeyDown?.(ev);
          // Home/End go to the first box and the first empty one on every platform (macOS doesn't move the caret).
          if (!ev.defaultPrevented && (ev.key === "Home" || ev.key === "End") && !ev.shiftKey && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
            ev.preventDefault();
            place(ev.key === "Home" ? 0 : length);
          }
        }}
        onSelect={(ev) => {
          sync();
          onSelect?.(ev);
        }}
        onFocus={(ev) => {
          // Tab selects the whole text in some browsers: start in the first empty box instead.
          place(length);
          onFocus?.(ev);
        }}
        onBlur={(ev) => {
          setSel(null);
          prev.current = null;
          onBlur?.(ev);
        }}
        onPointerDown={(ev) => {
          touch.current = ev.pointerType !== "mouse";
          lastKey.current = "";
          onPointerDown?.(ev);
        }}
        onMouseDown={(ev) => {
          onMouseDown?.(ev);
          if (ev.defaultPrevented || ev.button !== 0 || touch.current) return;
          // A mouse click goes straight to the box under it (no native caret placement in between).
          ev.preventDefault();
          ev.currentTarget.focus();
          place(slotAt(ev.clientX));
        }}
        onClick={(ev) => {
          onClick?.(ev);
          // A tap focuses natively (so the keyboard opens), then lands in the box under the finger.
          if (touch.current && !ev.defaultPrevented) place(slotAt(ev.clientX));
        }}
        onInvalid={(ev) => {
          shake(slots.current);
          onInvalid?.(ev);
        }}
      />
      <div ref={slots} className="otp-slots" aria-hidden>
        {Array.from({ length }, (_, i) => {
          const ch = text[i];
          const active = sel != null && (s === e ? i === Math.min(s, length - 1) : i >= s && i < e);
          return (
            <div key={i} className="otp-slot" data-active={active || undefined} data-filled={ch ? true : undefined}>
              {ch && <span key={ch} className="otp-char">{mask ? "•" : ch}</span>}
              {active && s === e && !ch && <span className="otp-caret" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
