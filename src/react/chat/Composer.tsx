import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { IconButton } from "../button/Button.js";
import { Textarea, type TextareaProps } from "../form/Input.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { chatMessages } from "./messages.js";

export interface ComposerProps extends Omit<TextareaProps, "value" | "defaultValue" | "onSubmit" | "limit" | "limitMessage"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Sends the text (Enter, or the send button). The field empties after, unless it returns false; a promise keeps the
   * text until it resolves (and the send button busy meanwhile), and keeps it if it rejects.
   */
  onSend: (text: string) => void | boolean | Promise<unknown>;
  /** enter (default): Enter sends, Shift+Enter is a new line. mod-enter: ⌘/Ctrl+Enter sends, Enter is a new line. */
  sendOn?: "enter" | "mod-enter";
  /** Whether there is something to send. Default: text other than spaces. (Attachments alone: pass true.) */
  canSend?: boolean;
  /** The send button's name. Default "보내기" / "Send". */
  sendLabel?: string;
  /** Above the text: attachments waiting to go (MessageAttachment with onRemove). */
  attachments?: ReactNode;
  /** Before the text (an attach button). */
  leading?: ReactNode;
  /** After the text, before send (emoji, a voice button). */
  actions?: ReactNode;
  /** Classes and style for the Composer's box (the rest go to the textarea). */
  containerClassName?: string;
  containerStyle?: CSSProperties;
}

const SEND = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 19V5m-6 6 6-6 6 6" />
  </svg>
);

/**
 * A message field that grows with its text: Enter sends and Shift+Enter adds a line (or ⌘/Ctrl+Enter sends), and
 * Enter that confirms a Korean, Japanese or Chinese composition never sends. Slots for attachments, an attach button
 * and more actions. A `name` sends the text with a form; a form reset empties it.
 */
export function Composer(props: ComposerProps) {
  const m = useMessages(chatMessages);
  const {
    value: valueProp, defaultValue = "", onValueChange, onSend, sendOn = "enter", canSend, sendLabel = m.send, attachments, leading, actions,
    containerClassName, containerStyle, minRows = 1, maxRows = 6, placeholder = m.placeholder, disabled, readOnly, onKeyDown, ref,
    "aria-label": ariaLabel, "aria-describedby": describedBy, className, ...rest
  } = props;
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [pending, setPending] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const refs = useMergedRefs(field, ref);
  const hintId = useId();
  const can = !disabled && !readOnly && !pending && (canSend ?? value.trim() !== "");

  useFormReset(field, () => setValue(defaultValue));

  const send = () => {
    if (!can) return;
    const out = onSend(value);
    if (out === false) return;
    if (out instanceof Promise) {
      setPending(true);
      out.then(
        () => {
          setPending(false);
          setValue("");
        },
        () => setPending(false),
      );
      return;
    }
    setValue("");
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.key !== "Enter") return;
    // The Enter that confirms an IME composition (Korean, Japanese, Chinese) is the composition's, not a send.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const mod = e.metaKey || e.ctrlKey;
    if (sendOn === "enter" ? e.shiftKey || e.altKey : !mod) return;
    e.preventDefault();
    send();
  };

  return (
    <div className={cx("composer", containerClassName)} style={containerStyle} data-disabled={disabled ? "" : undefined}>
      {attachments ? <div className="composer-attachments">{attachments}</div> : null}
      <div className="composer-row">
        {leading}
        <Textarea
          {...rest}
          ref={refs}
          className={cx("composer-input", className)}
          minRows={minRows}
          maxRows={maxRows}
          placeholder={placeholder}
          aria-label={ariaLabel ?? (rest["aria-labelledby"] ? undefined : m.composer)}
          aria-describedby={cx(describedBy, hintId)}
          enterKeyHint="send"
          disabled={disabled}
          readOnly={readOnly}
          value={value}
          onChange={(e) => {
            rest.onChange?.(e);
            setValue(e.target.value);
          }}
          onKeyDown={onKey}
        />
        <span id={hintId} className="chat-sr">{sendOn === "enter" ? m.composerHint : m.composerHintMod}</span>
        {actions}
        <IconButton className="composer-send" icon={SEND} label={sendLabel} size="sm" disabled={disabled || (!can && !pending)} loading={pending} onClick={send} />
      </div>
    </div>
  );
}
