import { useEffect, useId, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { inlineStep } from "../internal/direction.js";
import { animateOnce, duration, easing } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { ratingMessages } from "./messages.js";

export interface RatingProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Controlled value: 0 means none chosen. */
  value?: number;
  /** Uncontrolled starting value (default 0: none). */
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** How many stars (default 5). */
  count?: number;
  /** Half stars: the inline-start half of each star picks x.5. */
  allowHalf?: boolean;
  /** Pressing the chosen value again clears it to 0, and ← past the first star does too (default true). */
  clearable?: boolean;
  /** Shows the value without inputs: an image named "5점 만점에 3.5점", fractions drawn as they are. */
  readOnly?: boolean;
  disabled?: boolean;
  required?: boolean;
  /** Submitted with the form under this name (the chosen value; nothing when none). */
  name?: string;
  /** The id of a form elsewhere on the page to submit with. */
  form?: string;
  /** The filled symbol (an `<svg>` using currentColor). Default a star. */
  icon?: ReactNode;
  /** The empty symbol. Default the same as `icon`. */
  emptyIcon?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** The group's accessible name, unless aria-label or aria-labelledby is given or a Field labels it. Default "평점" /
   * "Rating". */
  label?: string;
  /** Each choice's accessible name ("3점", "3.5점"). */
  getValueLabel?: (value: number) => string;
  /** Called as the pointer moves over the stars with the value it would choose, and with null when it leaves. */
  onHoverChange?: (value: number | null) => void;
}

const STAR = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 2.6a1 1 0 0 1 .9.56l2.43 4.93 5.44.79a1 1 0 0 1 .55 1.7l-3.93 3.84.93 5.42a1 1 0 0 1-1.45 1.05L12 18.33l-4.87 2.56a1 1 0 0 1-1.45-1.05l.93-5.42-3.93-3.84a1 1 0 0 1 .55-1.7l5.44-.79 2.43-4.93A1 1 0 0 1 12 2.6Z" />
  </svg>
);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * A star rating that is a radio group: one native radio per choice (each half star too with `allowHalf`), so it is
 * named, submitted with a form (`name`), reset with it, required and validated like any radio, and read as "3점, 5 중
 * 3번째" by a screen reader. Tab enters at the chosen star; ←/→ (mirrored right to left) and ↑/↓ step by one choice,
 * Home/End go to the ends. Pressing the chosen value again clears it. The pointer previews the value it would choose.
 * Inside a Field the label names it. `readOnly` draws any value (fractions too) as an image with a name.
 */
export function Rating(props: RatingProps) {
  const m = useMessages(ratingMessages);
  const {
    value: valueProp, defaultValue = 0, onValueChange, count: countProp = 5, allowHalf = false, clearable = true, readOnly = false,
    disabled, required, name, form, icon = STAR, emptyIcon, size = "md", label, getValueLabel = m.value, onHoverChange,
    className, ref, onKeyDown, onPointerMove, onPointerLeave, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby,
    id, "aria-describedby": ariaDescribedby, "aria-invalid": ariaInvalid, ...rest
  } = props;
  const count = Math.max(1, Math.round(countProp));
  const step = allowHalf ? 0.5 : 1;
  const ctx = useFieldContext();
  const field = useFieldControl({ id, "aria-describedby": ariaDescribedby, "aria-invalid": ariaInvalid, required, disabled });
  const [rawValue, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [initial] = useState(() => valueProp ?? defaultValue);
  const value = readOnly ? clamp(Number.isFinite(rawValue) ? rawValue : 0, 0, count) : clamp(Math.round((rawValue || 0) / step) * step, 0, count);
  const [hover, setHover] = useState<number | null>(null);
  const auto = useId();
  const group = name ?? auto;
  const root = useRef<HTMLDivElement | null>(null);
  const setRoot = useMergedRefs(root, ref);
  const off = !!field.disabled;

  const latest = useRef(value);
  latest.current = value;
  const owner = useMemo(() => ({ get current() { return (form && root.current?.ownerDocument.getElementById(form)) || root.current; } }), [form]);
  useFormReset(owner, () => latest.current !== initial && setValue(initial));
  // The generated name only groups the radios (Tab stop, one checked); the form data doesn't get it.
  useEffect(() => {
    const el = root.current?.querySelector("input");
    const f = name || !el ? null : el.form;
    if (!f) return;
    const drop = (e: Event) => (e as FormDataEvent).formData.delete(auto);
    f.addEventListener("formdata", drop);
    return () => f.removeEventListener("formdata", drop);
  });

  const hovered = (v: number | null) => {
    if (v === hover) return;
    setHover(v);
    onHoverChange?.(v);
  };
  const pop = (v: number) => {
    const star = root.current?.querySelectorAll<HTMLElement>(".rating-star")[Math.ceil(v) - 1];
    // Only the peak is given: it starts and ends at the star's own size (1.12 under the pointer, 1 otherwise), so a
    // hovered star doesn't drop to 1 and jump back when it ends.
    if (star) animateOnce(star, "pop", [{ scale: 1.18, offset: 0.5 }], { duration: duration("--dur-slow"), easing: easing("--ease-spring") });
  };
  const choose = (v: number) => {
    if (v === value) return;
    setValue(v);
    if (v > 0) pop(v);
  };
  const focusOn = (v: number) => {
    const inputs = root.current?.querySelectorAll<HTMLInputElement>("input[type=radio]");
    const target = [...(inputs ?? [])].find((i) => Number(i.value) === v) ?? inputs?.[0];
    target?.focus();
  };

  if (readOnly) {
    return (
      <div
        ref={setRoot}
        role="img"
        className={cx("rating", className)}
        data-size={size === "md" ? undefined : size}
        data-readonly=""
        aria-label={ariaLabelledby ? undefined : ariaLabel ?? m.readOnly(Math.round(value * 100) / 100, count)}
        aria-labelledby={ariaLabelledby}
        aria-describedby={ariaDescribedby}
        id={id}
        {...rest}
      >
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className="rating-star" style={{ "--rating-fill": clamp(value - i, 0, 1) } as CSSProperties}>
            <span className="rating-icon rating-empty" aria-hidden="true">{emptyIcon ?? icon}</span>
            <span className="rating-icon rating-fill" aria-hidden="true">{icon}</span>
          </span>
        ))}
      </div>
    );
  }

  const display = hover ?? value;
  const keyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || off || e.altKey || e.ctrlKey || e.metaKey) return;
    const dir = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : inlineStep(e.key, e.currentTarget);
    const lowest = clearable ? 0 : step;
    let next: number | null = null;
    if (dir) next = clamp(value + dir * step, lowest, count);
    else if (e.key === "Home") next = step;
    else if (e.key === "End") next = count;
    if (next === null) return;
    // Our own stepping, not the browser's: native radios wrap from the last to the first, and ignore half steps' order.
    e.preventDefault();
    choose(next);
    focusOn(next);
  };
  const pointerMove = (e: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(e);
    if (off || e.pointerType === "touch") return;
    const input = (e.target as Element).closest(".rating-hit")?.querySelector("input");
    hovered(input ? Number(input.value) : null);
  };
  const pointerLeave = (e: PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(e);
    hovered(null);
  };
  // A press on the chosen value clears it (a radio that is already checked fires no change of its own). Not by
  // preventDefault: a cancelled click makes the browser put the radio's old checkedness back after the event, and React
  // has already rendered the cleared state by then (its update runs in a microtask between the listener and that
  // restore), so the radio would stay checked under a value of 0. Uncontrolled by the click, React unchecks it.
  const click = (v: number) => () => {
    if (clearable && v === latest.current) setValue(0);
  };

  const radio = (v: number, half: boolean) => (
    <label key={v} className="rating-hit" data-half={half || undefined}>
      <input
        type="radio"
        className="rating-input"
        name={group}
        form={form}
        value={v}
        checked={value === v}
        disabled={off}
        required={field.required}
        aria-label={getValueLabel(v)}
        onChange={() => choose(v)}
        onClick={click(v)}
      />
    </label>
  );

  return (
    <div
      ref={setRoot}
      role="radiogroup"
      id={field.id}
      className={cx("rating", className)}
      data-size={size === "md" ? undefined : size}
      data-disabled={off || undefined}
      data-hovering={hover !== null || undefined}
      aria-label={ariaLabelledby || ctx?.labelId ? undefined : ariaLabel ?? label ?? m.label}
      aria-labelledby={ariaLabelledby ?? ctx?.labelId}
      aria-describedby={field["aria-describedby"]}
      aria-invalid={field["aria-invalid"]}
      aria-required={field.required || undefined}
      aria-disabled={off || undefined}
      onKeyDown={keyDown}
      onPointerMove={pointerMove}
      onPointerLeave={pointerLeave}
      {...rest}
    >
      {Array.from({ length: count }, (_, i) => {
        const fill = clamp(display - i, 0, 1);
        return (
          <span key={i} className="rating-star" data-hover={hover !== null && Math.ceil(hover) === i + 1 ? "" : undefined} style={{ "--rating-fill": fill } as CSSProperties}>
            <span className="rating-icon rating-empty" aria-hidden="true">{emptyIcon ?? icon}</span>
            <span className="rating-icon rating-fill" aria-hidden="true">{icon}</span>
            {allowHalf && radio(i + 0.5, true)}
            {radio(i + 1, false)}
          </span>
        );
      })}
    </div>
  );
}
