import {
  useEffect, useId, useLayoutEffect, useRef, useState,
  type ComponentProps, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode,
} from "react";
import { IconButton } from "../button/index.js";
import { shake, useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { editableMessages } from "./messages.js";

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const CHECK = icon("M20 6 9 17l-5-5");
const CROSS = icon("M18 6 6 18M6 6l12 12");

type TextInputProps = Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "size" | "ref"> &
  Omit<ComponentProps<"textarea">, "value" | "defaultValue" | "onChange" | "ref">;

export interface EditableProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "onSubmit"> {
  /** The saved text (controlled). */
  value?: string;
  defaultValue?: string;
  /** When the saved text changes: after a confirm, or after `onSubmit`'s promise resolves. */
  onValueChange?: (value: string) => void;
  /**
   * Runs on confirm with the new text (not when nothing changed). Return a promise to save on a server: meanwhile the
   * new text shows with a spinner and can't be edited; if it rejects, the old text comes back, the box shakes and the
   * failure is announced. `onValueChange` waits for it.
   */
  onSubmit?: (value: string) => void | Promise<unknown>;
  /** When a save's promise rejects (to show your own message: a toast, a Field error). */
  onSubmitError?: (error: unknown, value: string) => void;
  /** After Escape, the cancel button, or a blur with `submitOnBlur={false}`. */
  onCancel?: () => void;
  /** Whether the input is showing (controlled). */
  editing?: boolean;
  defaultEditing?: boolean;
  onEditingChange?: (editing: boolean) => void;
  /** What shows while the text is empty (default "비어 있음" / "Empty"); a string is also the input's placeholder. */
  placeholder?: ReactNode;
  /** A textarea: Enter starts a new line, ⌘/Ctrl+Enter confirms. */
  multiline?: boolean;
  /** Leaving the input confirms (default). With false it cancels. */
  submitOnBlur?: boolean;
  /** Selects the text when the input opens (default true); otherwise the caret goes to the end. */
  selectOnFocus?: boolean;
  /** click (default): a click, Enter or Space opens the input. dblclick: a double-click, Enter or Space (a single click
   * is left to a row that selects on click). */
  activationMode?: "click" | "dblclick";
  /** Confirm (✓) and cancel (✕) buttons beside the input (for touch, where Enter and Escape are far). */
  showControls?: boolean;
  size?: "md" | "sm";
  disabled?: boolean;
  /** Shows the text without a way to edit it. */
  readOnly?: boolean;
  required?: boolean;
  /** Submits the saved text with a form under this name (the text being edited while the input is open). */
  name?: string;
  /** The control's id (inside a Field, the Field's). */
  id?: string;
  /** Native props for the input (maxLength, pattern, autoComplete, inputMode, spellCheck…). */
  inputProps?: TextInputProps;
  /** Draws the saved text in the preview (a link, a badge); the plain text by default. */
  renderPreview?: (value: string) => ReactNode;
  submitLabel?: string;
  cancelLabel?: string;
}

/**
 * Text that turns into an input where it stands (a title, a name, a note): press it (or Enter on it) to edit, Enter to
 * confirm, Escape to cancel, and leaving the input confirms by default. The preview is a button named by the label and
 * the text ("제목 Q4 로드맵"); focus goes into the input when it opens and back to the preview after a confirm or a
 * cancel by key or button. Inside a Field it takes the label, hint and error, and checks the text like any other control
 * before it is saved: native constraints (required, maxLength, pattern) and the Field's `validate`. An invalid text keeps
 * the input open with the message under it.
 *
 * Native props go to the outer box; aria-label and aria-labelledby name the preview and the input.
 */
export function Editable({
  value: valueProp, defaultValue = "", onValueChange, onSubmit, onSubmitError, onCancel, editing: editingProp, defaultEditing = false,
  onEditingChange, placeholder, multiline, submitOnBlur = true, selectOnFocus = true, activationMode = "click", showControls,
  size = "md", disabled: disabledProp, readOnly, required: requiredProp, name, id: idProp, inputProps, renderPreview, submitLabel, cancelLabel,
  className, ref, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby, ...rest
}: EditableProps) {
  const m = useMessages(editableMessages);
  const uid = useId();
  const fieldCtx = useFieldContext();
  const field = useFieldControl({ id: idProp, required: requiredProp, disabled: disabledProp, "aria-describedby": ariaDescribedby });
  const disabled = !!field.disabled;
  const controlId = field.id ?? `${uid}c`;
  const hintId = `${uid}h`, statusId = `${uid}s`, nameId = `${uid}n`, textId = `${uid}t`;

  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [editing, setEditing] = useControllable(editingProp, defaultEditing, onEditingChange);
  const [draft, setDraft] = useState(value);
  // A save in flight: its text shows meanwhile.
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const preview = useRef<HTMLButtonElement>(null);
  // Focus goes back to the preview once the input closes (a confirm or cancel by key or button, not a blur).
  const focusBack = useRef(false);
  // A form submit found the text invalid while the input was closed: show the browser's message once it opens.
  const report = useRef(false);
  // The input is closing on purpose: the blur its removal may cause is not a "leave".
  const closing = useRef(false);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  // Opening (from here or from a controlled parent) starts the draft from the saved text.
  const [was, setWas] = useState(editing);
  if (was !== editing) {
    setWas(editing);
    if (editing) {
      setDraft(value);
      setFailed(false);
    }
  }

  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (!mounted.current) return void (mounted.current = true);
    if (editing) {
      closing.current = false;
      const el = input.current;
      if (!el) return;
      el.focus();
      if (selectOnFocus) el.select();
      else el.setSelectionRange(el.value.length, el.value.length);
      if (report.current) {
        report.current = false;
        el.reportValidity();
      }
    } else if (focusBack.current) {
      focusBack.current = false;
      preview.current?.focus();
    }
  }, [editing]);

  // A form reset puts the saved text back to the one it started with (uncontrolled) and closes the input.
  useFormReset(root, () => {
    if (valueProp === undefined) setValue(defaultValue);
    setEditing(false);
  });

  const busy = pending !== null;
  const open = () => {
    if (disabled || readOnly || busy) return;
    setEditing(true);
  };
  const close = (back: boolean) => {
    closing.current = true;
    focusBack.current = back;
    setEditing(false);
  };
  /** The text passes the input's own constraints and the Field's check; `loud` reports it (message, shake, focus). */
  const valid = (loud: boolean) => {
    const el = input.current;
    if (!el) return true;
    // The Field's `validate` and a server's error sit on its carrier input (Field.tsx), already synced to the draft.
    const carrier = el.closest(".field")?.querySelector<HTMLInputElement>(":scope > .field-validity");
    if (!loud) return el.validity.valid && (!carrier || carrier.validity.valid);
    return el.reportValidity() && (!carrier || carrier.reportValidity());
  };
  const confirm = (back: boolean) => {
    if (!valid(back)) return;
    const next = draft;
    close(back);
    if (next === value) return;
    const result = onSubmit?.(next);
    if (!result || typeof (result as Promise<unknown>).then !== "function") return setValue(next);
    setPending(next);
    (result as Promise<unknown>).then(
      () => {
        if (!alive.current) return;
        setPending(null);
        setValue(next);
      },
      (error: unknown) => {
        if (!alive.current) return;
        setPending(null);
        setFailed(true);
        shake(preview.current);
        onSubmitError?.(error, next);
      },
    );
  };
  const cancel = (back: boolean) => {
    close(back);
    setDraft(value);
    onCancel?.();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement & HTMLTextAreaElement>) => {
    inputProps?.onKeyDown?.(e);
    // A Hangul (IME) composition's Enter and Escape belong to the composition.
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // a Dialog or Drawer around it stays open
      cancel(true);
    } else if (e.key === "Enter" && (!multiline || e.metaKey || e.ctrlKey)) {
      e.preventDefault(); // no form submit
      confirm(true);
    }
  };
  const onBlur = (e: FocusEvent<HTMLInputElement & HTMLTextAreaElement>) => {
    inputProps?.onBlur?.(e);
    if (closing.current || !editing) return;
    // Its own buttons keep the input open (they keep focus anyway; this is for a script that focuses them).
    if (root.current?.contains(e.relatedTarget as Node | null)) return;
    if (submitOnBlur) confirm(false);
    else cancel(false);
  };
  // The buttons beside the input don't take focus, so the input never blurs before they act.
  const keepFocus = (e: MouseEvent) => e.preventDefault();

  const shown = pending ?? value;
  const empty = shown === "";
  const placeholderText = placeholder ?? m.placeholder;
  // Named by the label (the Field's, aria-labelledby, or aria-label through a hidden copy), then its own text.
  const labelSource = ariaLabelledby ?? fieldCtx?.labelId ?? (ariaLabel !== undefined ? nameId : undefined);
  const previewId = editing ? `${uid}p` : controlId;
  const describedBy = cx(hintId, field["aria-describedby"], failed && statusId) || undefined;

  const Tag = multiline ? "textarea" : "input";
  const lines = draft.split("\n").length;
  return (
    <div
      ref={rootRef}
      className={cx("editable", size === "sm" && "editable-sm", multiline && "editable-multiline", className)}
      data-state={editing ? "editing" : busy ? "saving" : "preview"}
      data-empty={empty ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      {...rest}
    >
      {ariaLabel !== undefined && ariaLabelledby === undefined && <span id={nameId} hidden>{ariaLabel}</span>}
      <span id={hintId} hidden>{m.hint}</span>
      {editing ? (
        <div className="editable-edit">
          <Tag
            {...inputProps}
            ref={input}
            id={controlId}
            name={name}
            className={cx("field-control editable-input", size === "sm" && "control-sm", inputProps?.className)}
            value={draft}
            rows={multiline ? Math.max(2, lines) : undefined}
            placeholder={typeof placeholderText === "string" ? placeholderText : undefined}
            required={field.required}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledby}
            aria-describedby={field["aria-describedby"]}
            aria-invalid={field["aria-invalid"]}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            onBlur={onBlur}
          />
          {showControls && (
            <div className="editable-controls">
              <IconButton size="xs" label={submitLabel ?? m.submit} icon={CHECK} onMouseDown={keepFocus} onClick={() => confirm(true)} />
              <IconButton size="xs" label={cancelLabel ?? m.cancel} icon={CROSS} onMouseDown={keepFocus} onClick={() => cancel(true)} />
            </div>
          )}
        </div>
      ) : readOnly ? (
        <span id={previewId} className="editable-preview" aria-labelledby={labelSource ? `${labelSource} ${textId}` : undefined}>
          <span id={textId} className="editable-text">{empty ? placeholderText : renderPreview ? renderPreview(shown) : shown}</span>
        </span>
      ) : (
        <button
          ref={preview}
          type="button"
          id={previewId}
          className="editable-preview"
          // The label first, then the text (its span: inside a Field the button's own name would be the <label for>).
          aria-labelledby={labelSource ? `${labelSource} ${textId}` : undefined}
          aria-describedby={describedBy}
          aria-invalid={field["aria-invalid"]}
          aria-busy={busy || undefined}
          aria-disabled={busy || undefined}
          disabled={disabled}
          onClick={(e) => {
            // dblclick mode: only a keyboard press (Enter, Space: no click count) opens it on click.
            if (activationMode === "click" || e.detail === 0) open();
          }}
          onDoubleClick={activationMode === "dblclick" ? open : undefined}
        >
          <span id={textId} className="editable-text">{empty ? placeholderText : renderPreview ? renderPreview(shown) : shown}</span>
          {busy && <span className="btn-spinner editable-spinner" aria-hidden />}
        </button>
      )}
      {/* The saved text for a form, and for its `required` check while the input is closed. */}
      {!editing && (name !== undefined || field.required) && (
        <input
          className="editable-value"
          name={name}
          value={shown}
          onChange={() => {}}
          required={field.required}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden
          // Outside a Field nobody shows the message: open the input, where the browser can.
          onInvalid={(e) => {
            if (fieldCtx || readOnly) return;
            e.preventDefault();
            report.current = true;
            open();
          }}
        />
      )}
      <span id={statusId} role="status" className="editable-status">{busy ? m.saving : failed ? m.failed : ""}</span>
    </div>
  );
}
