import {
  useRef, useState,
  type ComponentProps, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { angleSliderMessages } from "./messages.js";

export interface AngleSliderMark { value: number; label?: ReactNode }

export interface AngleSliderProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  /** Degrees, 0 at the top, clockwise, 0 ≤ value < 360. */
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** The value once a gesture ends: on pointer release (if it moved) and on each key. */
  onValueCommit?: (value: number) => void;
  /** Arrow keys and dragging move by this. Default 1. */
  step?: number;
  /** Shift+arrow and PageUp/PageDown. Default 15. */
  shiftStep?: number;
  /** Ticks on the rim: `true` every 45°, or a list (with optional labels). Dragging near one snaps to it. */
  marks?: boolean | (number | AngleSliderMark)[];
  /** A hidden input with this name carries the value, so a plain form submits it. */
  name?: string;
  disabled?: boolean;
  /** Diameter in px. Default 96. */
  size?: number;
  /** Text for the middle and `aria-valuetext`. Default "45°" in the locale. */
  format?: (value: number) => string;
  /** The value in the middle of the dial. Default true. */
  showValue?: boolean;
  locale?: string;
}

const norm = (v: number) => ((v % 360) + 360) % 360;
const decimals = (n: number) => (String(n).split(".")[1] ?? "").length;

/**
 * A dial for an angle (a rotation, a wind or light direction, a gradient's angle): an APG slider on the thumb with
 * ←/↓ and →/↑ by `step` (1°), Shift or PageUp/PageDown by `shiftStep` (15°), Home and End, wrapping round past 0/360.
 * Drag anywhere on the dial; near a mark it snaps. A hidden input carries the value with `name`; a form reset puts back
 * the first value; inside a Field it takes the label, description and error.
 */
export function AngleSlider(props: AngleSliderProps) {
  const m = useMessages(angleSliderMessages);
  const {
    value: valueProp, defaultValue, onValueChange, onValueCommit, step = 1, shiftStep = 15, marks, name, disabled, size = 96,
    format: formatProp, showValue = true, locale: localeProp,
    id, className, style, ref, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby,
    "aria-invalid": ariaInvalid, ...rest
  } = props;
  const field = useFieldControl({ id, "aria-describedby": ariaDescribedby, "aria-invalid": ariaInvalid, disabled });
  const fieldLabel = useFieldContext()?.labelId;
  const locale = useIntlLocale(localeProp);
  const fmt = formatProp ?? ((v: number) => `${new Intl.NumberFormat(locale, { maximumFractionDigits: decimals(step) }).format(v)}°`);
  const [initial] = useState(() => norm(defaultValue ?? valueProp ?? 0));
  const [raw, setValue] = useControllable(valueProp, initial, onValueChange);
  const value = norm(raw);
  const sent = useRef(value);
  sent.current = value;
  const off = !!field.disabled;

  const root = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(root, ref);
  const dial = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const offNow = () => off || !!input.current?.matches(":disabled");

  // The drawn rotation turns the short way: 359° → 0° is one degree clockwise, not a full turn back.
  const turn = useRef(value);
  const shown = (() => {
    const delta = ((value - norm(turn.current) + 540) % 360) - 180;
    turn.current += delta;
    return turn.current;
  })();

  const snapStep = (v: number) => {
    const s = norm(Number((Math.round(norm(v) / step) * step).toFixed(decimals(step))));
    return s >= 360 - 1e-9 ? 0 : s;
  };
  const markList = (marks === true ? [0, 45, 90, 135, 180, 225, 270, 315] : marks || []).map((mk) => (typeof mk === "number" ? { value: mk } : mk));
  const set = (v: number) => {
    const n = snapStep(v);
    if (n === sent.current) return false;
    sent.current = n;
    setValue(n);
    return true;
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (offNow()) return;
    const big = e.shiftKey ? shiftStep : step;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = value + big;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = value - big;
    else if (e.key === "PageUp") next = value + shiftStep;
    else if (e.key === "PageDown") next = value - shiftStep;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 360 - step;
    if (next == null) return;
    e.preventDefault();
    if (set(next)) onValueCommit?.(sent.current);
  };

  // ——— Pointer ———
  const drag = useRef<{ from: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const angleAt = (e: { clientX: number; clientY: number }) => {
    const r = dial.current!.getBoundingClientRect();
    const deg = (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
    const a = norm(deg);
    // Within 4° of a mark: on it.
    const near = markList.find((mk) => Math.abs(((a - mk.value + 540) % 360) - 180) <= 4);
    return near ? near.value : a;
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (offNow() || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    thumb.current?.focus({ preventScroll: true });
    drag.current = { from: sent.current };
    setDragging(true);
    set(angleAt(e));
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current) set(angleAt(e));
  };
  const end = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    if (sent.current !== d.from) onValueCommit?.(sent.current);
  };

  useFormReset(input, () => sent.current !== initial && set(initial));

  const labelId = ariaLabelledby ?? fieldLabel;
  return (
    <div
      ref={merged}
      className={cx("angle", className)}
      data-disabled={off ? "" : undefined}
      data-dragging={dragging ? "" : undefined}
      style={{ "--angle-size": `${size}px`, "--angle": `${shown}deg`, ...style } as CSSProperties}
      {...rest}
    >
      <div
        ref={dial}
        className="angle-dial"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      >
        {markList.map((mk) => (
          <span key={mk.value} className="angle-mark" data-labelled={mk.label != null ? "" : undefined} style={{ "--at": `${mk.value}deg` } as CSSProperties} aria-hidden="true">
            {mk.label != null && <span className="angle-mark-label">{mk.label}</span>}
          </span>
        ))}
        <span className="angle-hand" aria-hidden="true" />
        <div
          ref={thumb}
          id={field.id}
          className="angle-thumb"
          role="slider"
          tabIndex={off ? -1 : 0}
          aria-label={labelId ? undefined : ariaLabel ?? m.label}
          aria-labelledby={labelId}
          aria-describedby={field["aria-describedby"]}
          aria-invalid={field["aria-invalid"]}
          aria-valuemin={0}
          aria-valuemax={360 - step}
          aria-valuenow={value}
          aria-valuetext={fmt(value)}
          aria-disabled={off || undefined}
          onKeyDown={onKeyDown}
        />
        {showValue && <span className="angle-value" aria-hidden="true">{fmt(value)}</span>}
      </div>
      <input ref={input} type="hidden" name={name} value={String(value)} disabled={off} />
    </div>
  );
}
