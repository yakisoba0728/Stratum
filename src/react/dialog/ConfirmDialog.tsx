import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "../button/index.js";
import { useControllable } from "../internal/controllable.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { animateOnce, duration, easing, replayClass } from "../internal/motion.js";
import { Dialog, type DialogProps } from "./Dialog.js";
import { confirmDialogMessages } from "./messages.js";

export interface ConfirmDialogProps extends Omit<DialogProps, "children" | "title"> {
  title: ReactNode;
  description?: ReactNode;
  /** Extra body content between the description and the actions (a list of what changes, a summary…). */
  children?: ReactNode;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  /** Confirm button label while onConfirm's promise runs (defaults to confirmLabel). */
  busyLabel?: ReactNode;
  /** `danger` and `warning` show a tone icon above the title; `danger` also makes the confirm button a danger one. */
  tone?: "default" | "danger" | "warning";
  /** Confirm stays disabled until exactly this phrase is typed (surrounding spaces ignored). */
  requireText?: string;
  requireTextLabel?: ReactNode;
  mismatchMessage?: ReactNode;
  /** Shown when onConfirm's promise rejects without an Error message of its own. */
  errorMessage?: ReactNode;
  /** Return a promise to keep the dialog open and busy until it settles; a rejection shows its message and re-enables. */
  onConfirm?: () => unknown;
  /** When set, a successful confirm swaps the content for this instead of closing. */
  success?: { title: ReactNode; description?: ReactNode; children?: ReactNode; closeLabel?: ReactNode };
}

const isThenable = (v: unknown): v is PromiseLike<unknown> => typeof (v as PromiseLike<unknown> | null)?.then === "function";

/** A Dialog that asks one question: title, description, cancel + confirm, optionally typed-phrase gated and async. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const m = useMessages(confirmDialogMessages);
  const {
    open: openProp, defaultOpen = false, onOpenChange: onOpenChangeProp, title, description, children, confirmLabel = m.confirm, cancelLabel = m.cancel, busyLabel, tone = "default",
    requireText, requireTextLabel, mismatchMessage = m.mismatch, errorMessage = m.error,
    onConfirm, success, dismissible = true, ...rest
  } = props;
  const [open, onOpenChange] = useControllable(openProp, defaultOpen, onOpenChangeProp);
  const [typed, setTyped] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ReactNode>(null);
  const [done, setDone] = useState(false);
  // Reset on open, never on close: the exit animation must play on unchanged content.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { setTyped(""); setInvalid(false); setBusy(false); setError(null); setDone(false); }
  }
  const body = useRef<HTMLDivElement>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);
  const doneBtn = useRef<HTMLButtonElement>(null);
  const fieldId = useId();
  const matches = requireText === undefined || typed.trim() === requireText;
  // Counts closes: an onConfirm still running from an earlier opening must not close, error or swap the next one.
  const opening = useRef(0);
  useLayoutEffect(() => { if (!open) opening.current++; }, [open]);

  useEffect(() => { if (done) doneBtn.current?.focus(); }, [done]);

  const confirm = async () => {
    if (busy || !matches) return;
    const at = opening.current, stale = () => at !== opening.current;
    setError(null);
    try {
      const result = onConfirm?.();
      if (isThenable(result)) { setBusy(true); await result; }
    } catch (e) {
      if (stale()) return;
      setBusy(false);
      setError(e instanceof Error && e.message ? e.message : errorMessage);
      // Enter in the phrase field (disabled while busy) dropped focus; give it to the button so the retry is one key away.
      if (document.activeElement === document.body) requestAnimationFrame(() => confirmBtn.current?.focus());
      return;
    }
    if (stale()) return;
    if (!success) { setBusy(false); onOpenChange(false); return; }
    setBusy(true); // stays busy through the fade so a second click or Escape can't land mid-swap
    // Swap: the old content fades out quickly, then the new content fills in while the panel morphs its height.
    const parts = body.current?.parentElement?.querySelectorAll(":scope > .dialog-body, :scope > .dialog-actions") ?? [];
    await Promise.all([...parts].map((p) => animateOnce(p, "swap", [{ opacity: 1 }, { opacity: 0 }], { duration: duration("--dur-fast"), easing: easing("--ease-in"), fill: "forwards" })?.finished.catch(() => {})));
    if (stale()) return;
    setBusy(false);
    setDone(true);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (matches) return void confirm();
    replayClass(e.currentTarget, "shake");
    setInvalid(true);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} role="alertdialog" dismissible={dismissible && !busy} aria-busy={busy || undefined} {...rest}>
      {done && success ? (
        <>
          <Dialog.Body key="done" ref={body}>
            <Dialog.Icon tone="success" />
            <Dialog.Title id={`${fieldId}-done`}>{success.title}</Dialog.Title>
            {success.description && <Dialog.Description id={`${fieldId}-done-desc`}>{success.description}</Dialog.Description>}
            {success.children}
          </Dialog.Body>
          <Dialog.Actions key="done-actions">
            {/* Focus lands here inside the same dialog, so its new name isn't read: the button carries it. */}
            <Button ref={doneBtn} aria-describedby={success.description ? `${fieldId}-done ${fieldId}-done-desc` : `${fieldId}-done`} onClick={() => onOpenChange(false)}>
              {success.closeLabel ?? m.done}
            </Button>
          </Dialog.Actions>
        </>
      ) : (
        <>
          <Dialog.Body ref={body}>
            {(tone === "danger" || tone === "warning") && <Dialog.Icon tone={tone} />}
            <Dialog.Title>{title}</Dialog.Title>
            {description && <Dialog.Description>{description}</Dialog.Description>}
            {children}
            {requireText !== undefined && (
              <div className="field">
                <label className="field-label" htmlFor={fieldId}>
                  {requireTextLabel ?? m.requireText(<b className="mono">{requireText}</b>)}
                </label>
                <input
                  id={fieldId} className="field-control mono" value={typed} disabled={busy}
                  autoComplete="off" autoCapitalize="off" spellCheck={false} data-autofocus
                  aria-invalid={invalid || undefined} aria-describedby={invalid ? `${fieldId}-error` : undefined}
                  data-match={typed.trim() === requireText || undefined}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v.trim() === requireText && !matches && confirmBtn.current) replayClass(confirmBtn.current, "unlocked");
                    setTyped(v);
                    setInvalid(false);
                  }}
                  onKeyDown={onKeyDown}
                />
                {invalid && <div className="field-error" id={`${fieldId}-error`} role="alert">{mismatchMessage}</div>}
              </div>
            )}
            {error && <p className="field-error" role="alert">{error}</p>}
          </Dialog.Body>
          <Dialog.Actions>
            <Button variant="secondary" disabled={busy} data-autofocus={requireText === undefined || undefined} onClick={() => onOpenChange(false)}>
              {cancelLabel}
            </Button>
            <Button ref={confirmBtn} variant={tone === "danger" ? "danger" : "primary"} loading={busy} disabled={!matches} onClick={confirm}>
              {busy ? (busyLabel ?? confirmLabel) : confirmLabel}
            </Button>
          </Dialog.Actions>
        </>
      )}
    </Dialog>
  );
}
