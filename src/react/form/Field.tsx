import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { hasContent } from "../internal/content.js";
import { useMergedRefs } from "../internal/refs.js";

export interface FieldContextValue {
  /** The control's id (the label points at it). */
  id: string;
  labelId?: string;
  describedBy?: string;
  invalid: boolean;
  required?: boolean;
  disabled?: boolean;
  /** A slot at the end of the label row (Textarea puts its counter there). */
  aside: HTMLElement | null;
}
const FieldContext = createContext<FieldContextValue | null>(null);
export const useFieldContext = () => useContext(FieldContext);

interface ControlProps { id?: string; "aria-describedby"?: string; "aria-invalid"?: ComponentProps<"input">["aria-invalid"]; required?: boolean; disabled?: boolean }
/** The id, description, invalid, required and disabled a control takes from its Field; its own props win. */
export function useFieldControl(props: ControlProps) {
  const f = useContext(FieldContext);
  return {
    id: props.id ?? f?.id,
    "aria-describedby": cx(props["aria-describedby"], f?.describedBy) || undefined,
    "aria-invalid": props["aria-invalid"] ?? (f?.invalid || undefined),
    required: props.required ?? f?.required,
    disabled: props.disabled ?? f?.disabled,
  };
}

const SHAKE = [0, -5, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` }));
/** One horizontal shake (on transform, so it never fights an entrance running on translate). */
export function shake(el: Element | null | undefined) {
  if (el && !reducedMotion()) animateOnce(el, "shake", SHAKE, { duration: duration("--dur-slow"), easing: easing("--ease-out") });
}

/** Sets a field's value the way typing would, so React's onChange and form-level `input` listeners both see it. */
export function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

export const focusAndScroll = (el: HTMLElement) => {
  el.focus({ preventScroll: true });
  el.scrollIntoView?.({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
};

/**
 * A row under the control that eases its height open and slides its text in; it keeps its last text while it closes.
 * `live` overrides the politeness its `role` implies (an alert row that should not interrupt for a small change).
 */
export function Reveal({ open, tone, id, role, live, children }: { open: boolean; tone?: "danger" | "warning"; id?: string; role?: string; live?: "polite" | "off"; children: ReactNode }) {
  const kept = useRef(children);
  if (open) kept.current = children;
  const p = useRef<HTMLParagraphElement>(null);
  const last = useRef<{ text: string | null; open: boolean }>({ text: null, open }); // null: not rendered yet, no swap on mount
  // A new message in a row that is already open replaces the old one with a small rise instead of closing and reopening.
  useLayoutEffect(() => {
    const el = p.current;
    if (!el) return;
    const text = el.textContent ?? "";
    if (open && last.current.open && last.current.text !== null && text !== last.current.text && !reducedMotion()) {
      el.classList.remove("field-swap");
      void el.offsetWidth;
      el.classList.add("field-swap");
    }
    last.current = { text, open };
  });
  return (
    <div className="field-reveal" data-open={open || undefined} data-tone={tone}>
      <div>
        <p ref={p} id={id} role={role} aria-live={live} className={tone === "danger" ? "field-error" : "field-hint"} onAnimationEnd={(e) => e.currentTarget.classList.remove("field-swap")}>
          {kept.current}
        </p>
      </div>
    </div>
  );
}

type Validatable = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const firstInvalid = (root: HTMLElement) =>
  [...root.querySelectorAll<Validatable>("input, textarea, select")].find((el) => el.willValidate && !el.validity.valid);
const FLAWS = ["valueMissing", "typeMismatch", "patternMismatch", "tooLong", "tooShort", "rangeUnderflow", "rangeOverflow", "stepMismatch", "badInput", "customError"] as const;
/** What is wrong, as one word: the message under it can change with every keystroke while this stays the same. */
const flawOf = (el: Validatable | null | undefined) => (el ? FLAWS.find((k) => el.validity[k]) ?? "" : "");
/** A control the user can be sent to; a hidden carrier (Select's value input) is not one: its Field's id is. */
const reachable = (el: HTMLElement) => el.tabIndex >= 0 && !el.closest("[aria-hidden=true], [hidden], [inert]");

// One submit attempt fires an `invalid` event per bad control; only the first in that pass takes focus. A task (not a
// microtask) ends the pass: the browser's own validation runs a microtask checkpoint between the events.
let focusedThisPass = false;

export interface FieldProps extends Omit<ComponentProps<"div">, "children"> {
  label?: ReactNode;
  /** A hint under the control; it gives way to the error while there is one. */
  description?: ReactNode;
  /** An error under the control. Without it, the Field shows the browser's constraint message (after a blur or submit). */
  error?: ReactNode;
  /** Marks the label and passes `required` to the control. */
  required?: boolean;
  disabled?: boolean;
  /** The control's id; generated when omitted. */
  htmlFor?: string;
  children: ReactNode;
}

/**
 * A label, a control and the hint/error rows under it, wired with ids and aria. Native constraint validation drives the
 * error: a submit attempt shows each message, shakes each bad box once and focuses (and scrolls to) the first; once
 * shown, a message follows the typing so it clears the moment the value is fixed.
 */
export function Field({ label, description, error, required, disabled, htmlFor, className, children, ref, ...rest }: FieldProps) {
  const uid = useId();
  const id = htmlFor ?? `${uid}c`;
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const [aside, setAside] = useState<HTMLElement | null>(null);
  const [native, setNative] = useState("");
  // How a changed native message is announced. A blur or a submit reveals it as an alert; after that it follows the
  // typing, and a new wording of the same flaw ("12자를 줄이세요" → "11자를…") changes quietly instead of interrupting
  // each keystroke; a different flaw (empty → wrong format) is said politely.
  const [live, setLive] = useState<"polite" | "off" | undefined>();
  const flaw = useRef("");
  const touched = useRef(false);
  const shownError = hasContent(error) ? error : native || null;
  const invalid = shownError != null;

  /** Re-reads the first bad control's message; `reveal` for a blur or a submit, which announce it as an alert. */
  const check = (reveal = false) => {
    const el = root.current && firstInvalid(root.current);
    const message = el ? el.validationMessage : "";
    const f = flawOf(el);
    if (reveal) setLive(undefined);
    else if (message && message !== nativeRef.current) setLive(f === flaw.current ? "off" : "polite");
    flaw.current = f;
    setNative(message);
  };
  const checkRef = useRef(check);
  checkRef.current = check;
  const nativeRef = useRef(native);
  nativeRef.current = native;

  // A shown native message follows the value, also when it changes from outside (a revert).
  useLayoutEffect(() => {
    if (native) check();
  });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // Validity is read after the whole event, so controls that set a custom message on input have done so. A task, not a
    // microtask: a microtask runs before React's own input handler, and re-rendering there resets a controlled value.
    const input = () => {
      touched.current = true;
      if (nativeRef.current) setTimeout(() => checkRef.current());
    };
    const out = (e: FocusEvent) => {
      if (touched.current && !el.contains(e.relatedTarget as Node | null)) checkRef.current(true);
    };
    const bad = (e: Event) => {
      e.preventDefault(); // no browser bubble: the message shows under the box
      const target = e.target as Validatable;
      setLive(undefined);
      flaw.current = flawOf(target);
      setNative(target.validationMessage);
      shake(el.querySelector(".field-control"));
      if (focusedThisPass) return;
      focusedThisPass = true;
      setTimeout(() => (focusedThisPass = false));
      // The control that failed (a range picker's end date, not its start); a hidden carrier sends focus to the Field's id.
      focusAndScroll(reachable(target) ? target : document.getElementById(id) ?? target);
    };
    el.addEventListener("input", input);
    el.addEventListener("focusout", out);
    el.addEventListener("invalid", bad, true);
    return () => {
      el.removeEventListener("input", input);
      el.removeEventListener("focusout", out);
      el.removeEventListener("invalid", bad, true);
    };
  }, [id]);

  const labelId = `${uid}l`;
  const hintId = hasContent(description) ? `${uid}h` : undefined;
  const errorId = `${uid}e`;
  const ctx: FieldContextValue = {
    id,
    labelId: hasContent(label) ? labelId : undefined,
    describedBy: cx(invalid && errorId, hintId) || undefined,
    invalid,
    required,
    disabled,
    aside,
  };

  return (
    <div ref={rootRef} className={cx("field", className)} {...rest}>
      {hasContent(label) && (
        <label
          id={labelId}
          className="field-label"
          htmlFor={id}
          // A label activates a button control; for a Select trigger it only focuses, like a native select.
          onClick={(e) => {
            const c = document.getElementById(id);
            if (c instanceof HTMLButtonElement) {
              e.preventDefault();
              c.focus();
            }
          }}
        >
          {label}
          {required && <span className="field-required" aria-hidden>*</span>}
          <span ref={setAside} className="field-aside" aria-hidden />
        </label>
      )}
      <FieldContext value={ctx}>{children}</FieldContext>
      {hasContent(description) && <Reveal open={!invalid} id={hintId}>{description}</Reveal>}
      <Reveal open={invalid} tone="danger" id={errorId} role="alert" live={hasContent(error) ? undefined : live}>{shownError}</Reveal>
    </div>
  );
}

export interface FieldsetProps extends ComponentProps<"fieldset"> {
  legend?: ReactNode;
  description?: ReactNode;
}

/** A group of fields under one legend; `disabled` disables every control inside (native). */
export function Fieldset({ legend, description, className, children, ...rest }: FieldsetProps) {
  const id = useId();
  return (
    <fieldset className={cx("fieldset", className)} aria-describedby={hasContent(description) ? id : undefined} {...rest}>
      {hasContent(legend) && <legend className="fieldset-legend">{legend}</legend>}
      {hasContent(description) && <p id={id} className="field-hint">{description}</p>}
      {children}
    </fieldset>
  );
}

export interface FormSectionProps extends Omit<ComponentProps<"section">, "title"> {
  title: ReactNode;
  description?: ReactNode;
  /** Heading level of the title. */
  level?: 2 | 3 | 4 | 5 | 6;
}

/** A form section: title and description beside (or above, when narrow) its fields. */
export function FormSection({ title, description, level = 3, className, children, ...rest }: FormSectionProps) {
  const id = useId();
  const H = `h${level}` as const;
  return (
    <section className={cx("form-section", className)} aria-labelledby={id} {...rest}>
      <header className="form-section-head">
        <H id={id} className="form-section-title">{title}</H>
        {hasContent(description) && <p className="form-section-description">{description}</p>}
      </header>
      <div className="form-section-body">{children}</div>
    </section>
  );
}
