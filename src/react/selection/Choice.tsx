import { useCallback, useEffect, useId, useRef, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { hasContent } from "../internal/content.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";

/** Props shared by Checkbox, Radio and Switch. `className` and `style` go to the row (<label>); everything else to the <input>. */
export interface ChoiceProps extends Omit<ComponentProps<"input">, "type" | "children" | "size"> {
  label?: ReactNode;
  /** Secondary line under the label, linked with aria-describedby. */
  description?: ReactNode;
  /** Error message under the label; implies `invalid`. Appearing (or a native `invalid` event) shakes the row once. */
  error?: ReactNode;
  invalid?: boolean;
}

export { hasContent } from "../internal/content.js";

const SHAKE = [0, -4, 4, -3, 2, 0].map((x) => ({ translate: `${x}px 0` }));

/** One horizontal shake on `ref`'s element, played when `invalid` turns on and whenever the returned function is called. */
export function useShake<T extends HTMLElement>(invalid: boolean) {
  const ref = useRef<T>(null);
  const shake = useCallback(() => {
    if (ref.current && !reducedMotion()) animateOnce(ref.current, "shake", SHAKE, { duration: duration("--dur-slow"), easing: easing("--ease-out") });
  }, []);
  const was = useRef(invalid);
  useEffect(() => {
    if (invalid && !was.current) shake();
    was.current = invalid;
  }, [invalid, shake]);
  return [ref, shake] as const;
}

/** The small pop a box or ring gives when it turns on; `delay` (ms) for a box that follows a cascade. */
export const pop = (el: Element | null, delay = 0) =>
  el && animateOnce(el, "pop", [{ scale: 0.86 }, { scale: 1 }], { duration: duration("--dur-slow"), easing: easing("--ease-spring"), delay });

// Kept here under their old names: form imports them from this module.
export { useControllable } from "../internal/controllable.js";

interface FrameProps extends ChoiceProps {
  kind: string;
  type: "checkbox" | "radio";
  visual: ReactNode;
  rowClass?: string;
  rowAttrs?: Record<`data-${string}`, string | undefined>;
  /** Rendered after the text column (e.g. a count). */
  after?: ReactNode;
  /** Replaces the row's own shake on a native `invalid` event (a radio shakes its whole group). */
  onShake?: () => void;
  className?: string;
  style?: CSSProperties;
}

/** The row every choice control renders: invisible native input, drawn visual, label/description/error column. */
export function ChoiceRow({ kind, visual, rowClass, rowAttrs, after, onShake, className, style, label, description, error, invalid, ...input }: FrameProps) {
  const id = useId();
  const showError = hasContent(error);
  const bad = !!invalid || showError;
  const [row, shake] = useShake<HTMLLabelElement>(bad && !onShake);
  return (
    <label ref={row} className={cx(kind, rowClass, className)} style={style} {...rowAttrs}>
      <input
        {...input}
        className="choice-input"
        aria-labelledby={input["aria-labelledby"] ?? (hasContent(label) ? `${id}l` : undefined)}
        aria-describedby={cx(input["aria-describedby"], hasContent(description) && `${id}d`, showError && `${id}e`) || undefined}
        aria-invalid={bad || undefined}
        onInvalid={(e) => { (onShake ?? shake)(); input.onInvalid?.(e); }}
      />
      {visual}
      {(hasContent(label) || hasContent(description) || showError) && (
        <span className="choice-text">
          {hasContent(label) && <span id={`${id}l`} className="choice-label">{label}</span>}
          {hasContent(description) && <span id={`${id}d`} className="field-hint">{description}</span>}
          {showError && <span id={`${id}e`} className="field-error" role="alert">{error}</span>}
        </span>
      )}
      {after}
    </label>
  );
}

/** Legend, description and error for a fieldset group; returns the ids to put on the fieldset. */
export function useGroupText(label: ReactNode, description: ReactNode, error: ReactNode) {
  const id = useId();
  const legend = hasContent(label) ? <legend id={`${id}l`} className="field-label">{label}</legend> : null;
  const hint = hasContent(description) ? <p id={`${id}d`} className="field-hint">{description}</p> : null;
  const err = hasContent(error) ? <p id={`${id}e`} className="field-error" role="alert">{error}</p> : null;
  return {
    legend,
    footer: <>{hint}{err}</>,
    labelledBy: legend ? `${id}l` : undefined,
    describedBy: cx(hint && `${id}d`, err && `${id}e`) || undefined,
  };
}
