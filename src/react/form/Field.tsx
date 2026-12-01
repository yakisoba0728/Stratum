import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { hasContent } from "../internal/content.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { FormValidationContext, type ValidationErrors } from "./Form.js";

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
function focusFirst(el: HTMLElement) {
  if (focusedThisPass) return;
  focusedThisPass = true;
  setTimeout(() => (focusedThisPass = false));
  focusAndScroll(el);
}

const isValidatable = (el: Element | null | undefined): el is Validatable =>
  el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
const NOT_A_VALUE = /^(button|submit|reset|image)$/;
/** What a server error for `name` says: one message, or several joined. */
function serverMessage(errors: ValidationErrors | undefined, name: string | undefined) {
  const v = name ? errors?.[name] : undefined;
  return (typeof v === "string" ? v : v?.filter(Boolean).join(" ")) || "";
}

/** A Field's own message (from `validate`, or a server's), returned with the value it was given. */
export type FieldValidate = (value: string, values: string[]) => string | false | null | undefined;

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
  /**
   * Checks the value after the browser's own constraints pass (required, type, pattern, a control's own checks): return
   * a message to make the control invalid (`setCustomValidity`), or nothing. The message shows like a native one: after
   * a blur or a submit, then following the typing. `value` is the control's form value (the first, for controls that
   * submit several: TagInput, a multiple Combobox, which are all in `values`). Keep it quick: it runs on every change.
   */
  validate?: FieldValidate;
  /**
   * The name `validationErrors` (from a `Form`) are looked up by, and whose submitted values `validate` gets. Default:
   * the first `name` among the controls inside. Give it for a control that renders no named input while empty (TagInput,
   * a multiple Combobox).
   */
  name?: string;
  children: ReactNode;
}

/**
 * A label, a control and the hint/error rows under it, wired with ids and aria. Native constraint validation drives the
 * error: a submit attempt shows each message, shakes each bad box once and focuses (and scrolls to) the first; once
 * shown, a message follows the typing so it clears the moment the value is fixed. `validate` and a Form's
 * `validationErrors` join in through a hidden carrier input, so every control in a Field gets them.
 */
export function Field({ label, description, error, required, disabled, htmlFor, validate, name, className, children, ref, ...rest }: FieldProps) {
  const uid = useId();
  const id = htmlFor ?? `${uid}c`;
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  // validate's and the server's messages live on a carrier of their own (an unnamed input, after the controls): a
  // control's own custom validity (a date that doesn't parse, a required TagInput) is left to the control.
  const errors = useContext(FormValidationContext);
  const carrier = useRef<HTMLInputElement>(null);
  const hasCarrier = !!validate || errors !== undefined;
  const validateRef = useRef(validate);
  validateRef.current = validate;
  // The server's message for this Field, and whether it still stands (a change to the value dismisses it).
  const server = useRef({ message: "", active: false });
  const submitted = useRef(false);
  // A submit not yet followed by a change or a reset: the reset React makes after a form action belongs to it.
  const answering = useRef(false);
  const knownName = useRef(name);
  const controls = () => (root.current ? [...root.current.querySelectorAll<Validatable>("input, textarea, select")].filter((el) => el !== carrier.current) : []);
  const nameOf = () => (knownName.current = name ?? controls().find((el) => el.name)?.name ?? knownName.current);
  const valuesOf = () => {
    const all = controls().filter((el) => !NOT_A_VALUE.test(el.type));
    const n = nameOf();
    const own = document.getElementById(id);
    const picked = n ? all.filter((el) => el.name === n) : [isValidatable(own) ? own : all[0]].filter(isValidatable);
    return picked.filter((el) => !(el instanceof HTMLInputElement && /^(checkbox|radio)$/.test(el.type) && !el.checked)).map((el) => el.value);
  };
  /** Puts this Field's own message (the standing server error, else validate's once the controls pass) on the carrier. */
  const sync = () => {
    const c = carrier.current;
    if (!c) return;
    let message = "";
    if (server.current.active) message = server.current.message;
    else if (validateRef.current && controls().every((el) => !el.willValidate || el.validity.valid)) {
      const values = valuesOf();
      message = validateRef.current(values[0] ?? "", values) || "";
    }
    if (c.validationMessage !== message) c.setCustomValidity(message);
  };
  const syncRef = useRef(sync);
  syncRef.current = sync;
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
    sync();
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

  // The carrier follows each render (the controls have set their own validity by now: their layout effects ran first),
  // and a shown native message follows the value, also when it changes from outside (a revert).
  useLayoutEffect(() => {
    sync();
    if (native) check();
  });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // Validity is read after the whole event, so controls that set a custom message on input have done so. A task, not a
    // microtask: a microtask runs before React's own input handler, and re-rendering there resets a controlled value.
    const input = () => {
      touched.current = true;
      answering.current = false;
      server.current.active = false; // the value the server answered for is gone
      if (nativeRef.current || carrier.current) setTimeout(() => (nativeRef.current ? checkRef.current() : syncRef.current()));
    };
    const out = (e: FocusEvent) => {
      if (touched.current && !el.contains(e.relatedTarget as Node | null)) checkRef.current(true);
    };
    const bad = (e: Event) => {
      e.preventDefault(); // no browser bubble: the message shows under the box
      const target = e.target as Validatable;
      // The carrier fails along with a control only for a standing server error: the control's own message goes first.
      if (target === carrier.current && firstInvalid(el) !== target) return;
      setLive(undefined);
      flaw.current = flawOf(target);
      setNative(target.validationMessage);
      shake(el.querySelector(".field-control"));
      // The control that failed (a range picker's end date, not its start); a hidden carrier sends focus to the Field's id.
      focusFirst(reachable(target) ? target : document.getElementById(id) ?? target);
    };
    // Errors that arrive after a submit are an answer to it, even when they say what they said last time.
    const form = el.closest("form");
    const sent = () => void (submitted.current = answering.current = true);
    el.addEventListener("input", input);
    el.addEventListener("focusout", out);
    el.addEventListener("invalid", bad, true);
    form?.addEventListener("submit", sent);
    return () => {
      el.removeEventListener("input", input);
      el.removeEventListener("focusout", out);
      el.removeEventListener("invalid", bad, true);
      form?.removeEventListener("submit", sent);
    };
  }, [id]);

  // A form reset puts the values back without an `input` event, and the error shown was about the values it discarded:
  // the Field starts over (nothing shown, untouched, the server's message dismissed as a change would), and the carrier
  // is checked against the restored values. Controls that put their value back through React (a Select's hidden input)
  // do it in a render of their own, so the carrier is checked again a task later. The reset React makes after a form
  // action is not the user's: the server's answer to that submit stands, and only the values are followed.
  const [, redraw] = useState(0);
  useFormReset(root, () => {
    const follow = () => (nativeRef.current ? checkRef.current() : syncRef.current());
    if (answering.current) {
      answering.current = false;
      follow();
      return void setTimeout(follow);
    }
    touched.current = false;
    server.current.active = false;
    flaw.current = "";
    setNative("");
    setLive(undefined);
    redraw((n) => n + 1);
    syncRef.current();
    setTimeout(() => syncRef.current());
  });

  // validationErrors: a new message for this Field (or the same one again after a submit) shows as a submit's would,
  // under the box, announced, the box shaken, and the first such Field focused. Errors that only re-render (an inline
  // object) don't bring back one the user has since dismissed by changing the value.
  useEffect(() => {
    if (!hasCarrier) return;
    const message = serverMessage(errors, nameOf());
    const again = submitted.current;
    submitted.current = false;
    if (!message) {
      if (!server.current.message) return;
      server.current = { message: "", active: false };
      return nativeRef.current ? checkRef.current() : syncRef.current();
    }
    if (message === server.current.message && !again) return;
    server.current = { message, active: true };
    checkRef.current(true);
    const el = root.current;
    shake(el?.querySelector(".field-control"));
    const target = (el && firstInvalid(el)) || carrier.current;
    if (target) focusFirst(reachable(target) ? target : document.getElementById(id) ?? target);
  }, [errors]);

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
      {hasCarrier && (
        // Unnamed, so it is never submitted; not read-only, so the browser validates it; out of reach, so a failure sends
        // focus to the Field's control.
        <input
          ref={carrier}
          className="field-validity"
          tabIndex={-1}
          aria-hidden
          autoComplete="off"
          disabled={disabled}
          onFocus={() => document.getElementById(id)?.focus()}
        />
      )}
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
