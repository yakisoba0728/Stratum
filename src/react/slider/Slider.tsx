import { Fragment, useId, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { mergeRefs } from "../internal/refs.js";
import { useControllable } from "../internal/controllable.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";

export type SliderValue = number | [number, number];
export interface SliderMark { value: number; label?: ReactNode }

export interface SliderProps<T extends SliderValue = number> extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  /** A number, or `[low, high]` for a range with two thumbs. */
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  min?: number;
  max?: number;
  step?: number;
  /** PageUp/PageDown and Shift+arrow. Defaults to a tenth of the range, on the step grid. */
  pageStep?: number;
  /** Given to each native range input, so the value(s) go with the form (a range submits two entries under one name). */
  name?: string;
  disabled?: boolean;
  /** Text for the bubble and for `aria-valuetext` ("40%", "₩12,000"). */
  format?: (value: number) => string;
  /** The value bubble over the thumb while it is hovered, dragged or keyboard-focused. */
  bubble?: boolean;
  /** Ticks under the track: `true` puts one on every step; or a list of values (with optional labels). */
  marks?: boolean | (number | SliderMark)[];
  /** Accessible names of a range's two thumbs, added to the slider's own label. */
  thumbLabels?: [string, string];
}

const decimals = (n: number) => (String(n).split(".")[1] ?? "").length;

/**
 * A slider on native `<input type="range">`s (one, or two for a range): they keep the role, keyboard, assistive-technology
 * adjusting and form data native, while the track, fill and thumbs are drawn. Pointer and touch are handled on the whole
 * control: pressing the track glides the nearest thumb there, then it follows the pointer exactly.
 */
export function Slider<T extends SliderValue = number>({
  value: valueProp, defaultValue, onValueChange, min = 0, max = 100, step = 1, pageStep, name, disabled, format, bubble = true, marks,
  thumbLabels = ["최솟값", "최댓값"], id, "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid, className, style, ref, onPointerDown, ...rest
}: SliderProps<T>) {
  const field = useFieldControl({ id, "aria-describedby": describedBy, "aria-invalid": ariaInvalid, disabled });
  const fieldLabel = useFieldContext()?.labelId;
  const labelId = labelledBy ?? fieldLabel;
  const uid = useId();
  const [value, setValue] = useControllable<T>(valueProp, defaultValue ?? (min as T), onValueChange);
  const range = Array.isArray(value);
  const vals: number[] = range ? value : [value as number];
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; offset: number; undecided: boolean } | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  // Focus moved by a press reads as :focus-visible in every engine; this keeps the ring and bubble for the keyboard.
  const [pointer, setPointer] = useState(false);
  const off = !!field.disabled;

  const pct = (v: number) => (max > min ? ((v - min) / (max - min)) * 100 : 0);
  const snap = (v: number) => {
    let n = min + Math.round((v - min) / step) * step;
    if (n > max) n -= step; // max off the step grid: the last step under it, as the native input does
    return Number(Math.max(min, n).toFixed(decimals(step)));
  };
  /** Moves thumb `i` to `v` (snapped, and kept on its side of the other thumb). */
  const set = (i: number, v: number) => {
    const lo = range && i === 1 ? vals[0] : min;
    const hi = range && i === 0 ? vals[1] : max;
    const n = Math.min(hi, Math.max(lo, snap(v)));
    if (n === vals[i]) return;
    const next = [...vals];
    next[i] = n;
    setValue((range ? [next[0], next[1]] : n) as T);
  };
  const inputs = () => root.current?.querySelectorAll<HTMLInputElement>(".slider-input");
  const valueAt = (x: number) => {
    const r = root.current!.getBoundingClientRect();
    return min + ((x - r.left) / (r.width || 1)) * (max - min);
  };
  const end = () => {
    drag.current = null;
    setDragging(false);
    setActive(null);
  };

  const bigStep = pageStep ?? Math.max(step, Math.round((max - min) / 10 / step) * step);
  const markList = (marks === true ? Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, k) => snap(min + k * step)) : marks || [])
    .map((m) => (typeof m === "number" ? { value: m } : m));
  const [lo, hi] = range ? vals : [min, vals[0]];

  return (
    <div
      ref={mergeRefs(root, ref)}
      className={cx("slider", className)}
      style={{ ...style, "--lo": `${pct(lo)}%`, "--hi": `${pct(hi)}%` } as CSSProperties}
      data-range={range || undefined}
      data-disabled={off || undefined}
      data-dragging={dragging || undefined}
      data-pointer={pointer || undefined}
      data-marks={markList.some((m) => m.label != null) ? "labels" : markList.length ? "" : undefined}
      {...rest}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        if (off || e.button !== 0 || e.defaultPrevented) return;
        const thumb = (e.target as Element).closest<HTMLElement>(".slider-thumb");
        let i = 0;
        let offset = 0;
        if (thumb) {
          // Grabbing a thumb keeps it where it is under the pointer instead of jumping its centre there.
          i = Number(thumb.dataset.index);
          const b = thumb.getBoundingClientRect();
          offset = e.clientX - (b.left + b.width / 2);
        } else {
          const v = valueAt(e.clientX);
          if (range) {
            const d0 = Math.abs(v - vals[0]);
            const d1 = Math.abs(v - vals[1]);
            i = d0 < d1 ? 0 : d1 < d0 ? 1 : v < vals[0] ? 0 : 1;
          }
          set(i, v); // glides there: the thumb's transition is on until the pointer moves
        }
        e.preventDefault(); // no text selection; focus is moved by hand below
        inputs()?.[i]?.focus({ preventScroll: true });
        e.currentTarget.setPointerCapture?.(e.pointerId);
        // Two thumbs on one value: the first move decides which one comes along.
        drag.current = { i, offset, undecided: !!thumb && range && vals[0] === vals[1] };
        setActive(i);
        setPointer(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const v = valueAt(e.clientX - d.offset);
        if (d.undecided) {
          if (Math.abs(v - vals[0]) < step / 2) return;
          d.undecided = false;
          d.i = v > vals[0] ? 1 : 0;
          inputs()?.[d.i]?.focus({ preventScroll: true });
          setActive(d.i);
        }
        setDragging(true);
        set(d.i, v);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <span className="slider-track" aria-hidden><span className="slider-fill" /></span>
      {markList.length > 0 && (
        <span className="slider-marks" aria-hidden>
          {markList.map((m) => {
            const p = pct(m.value);
            return (
              <span key={m.value} className="slider-mark" style={{ "--p": `${p}%` } as CSSProperties} data-on={(m.value >= lo && m.value <= hi) || undefined} data-edge={p <= 0 ? "start" : p >= 100 ? "end" : undefined}>
                {m.label != null && <span className="slider-mark-label">{m.label}</span>}
              </span>
            );
          })}
        </span>
      )}
      {vals.map((v, i) => (
        <Fragment key={i}>
          {range && <span id={`${uid}t${i}`} hidden>{thumbLabels[i]}</span>}
          <input
            type="range"
            className="slider-input"
            id={i === 0 ? field.id : undefined}
            name={name}
            min={min}
            max={max}
            step={step}
            value={v}
            disabled={off}
            aria-label={ariaLabel && range && !labelId ? `${ariaLabel} ${thumbLabels[i]}` : ariaLabel}
            aria-labelledby={range ? cx(labelId, ariaLabel ? undefined : `${uid}t${i}`) || undefined : labelledBy}
            aria-describedby={field["aria-describedby"]}
            aria-invalid={field["aria-invalid"]}
            aria-valuetext={format?.(v)}
            onChange={(e) => set(i, Number(e.target.value))}
            onBlur={() => setPointer(false)}
            onKeyDown={(e) => {
              setPointer(false);
              const k = e.key;
              const dir = k === "ArrowRight" || k === "ArrowUp" || k === "PageUp" ? 1 : k === "ArrowLeft" || k === "ArrowDown" || k === "PageDown" ? -1 : 0;
              if (!dir && k !== "Home" && k !== "End") return;
              e.preventDefault(); // the same steps in every engine (they disagree on PageUp/PageDown)
              set(i, k === "Home" ? min : k === "End" ? max : v + dir * (k.startsWith("Page") || e.shiftKey ? bigStep : step));
            }}
          />
          <span className="slider-thumb" data-index={i} data-active={active === i || undefined} style={{ "--p": `${pct(v)}%` } as CSSProperties} aria-hidden>
            {bubble && <span className="slider-bubble">{format ? format(v) : v}</span>}
          </span>
        </Fragment>
      ))}
    </div>
  );
}
