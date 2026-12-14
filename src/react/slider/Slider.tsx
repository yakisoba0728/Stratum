import { Fragment, useId, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { isRtl } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useControllable } from "../internal/controllable.js";
import { useFormReset } from "../internal/reset.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { sliderMessages } from "./messages.js";

export type SliderValue = number | [number, number];
export interface SliderMark { value: number; label?: ReactNode }

export interface SliderProps<T extends SliderValue = number> extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  /** A number, or `[low, high]` for a range with two thumbs. */
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** The value once a gesture ends: on pointer release (if it moved) and on each keyboard or assistive-technology step. */
  onValueCommit?: (value: T) => void;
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
  /** Vertical: min at the bottom, the bubble beside the thumb. Give it a height (default 160px). */
  orientation?: "horizontal" | "vertical";
}

const decimals = (n: number) => (String(n).split(".")[1] ?? "").length;

/**
 * A slider on native `<input type="range">`s (one, or two for a range): they keep the role, keyboard, assistive-technology
 * adjusting and form data native, while the track, fill and thumbs are drawn. Pointer and touch are handled on the whole
 * control: pressing the track glides the nearest thumb there, then it follows the pointer exactly. A form reset puts back
 * the first value (`defaultValue`, or the value it mounted with); a controlled slider gets it through `onValueChange`.
 * In right-to-left text a horizontal slider is mirrored: min on the right, and ←/→ move the thumb the way they point
 * (→ lowers the value), as a native range input does.
 */
export function Slider<T extends SliderValue = number>(props: SliderProps<T>) {
  const m = useMessages(sliderMessages);
  const {
    value: valueProp, defaultValue, onValueChange, onValueCommit, orientation = "horizontal", min = 0, max = 100, step = 1, pageStep, name, disabled, format, bubble = true, marks,
    thumbLabels = [m.min, m.max], id, "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy,
    "aria-invalid": ariaInvalid, className, style, ref, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture, ...rest
  } = props;
  const field = useFieldControl({ id, "aria-describedby": describedBy, "aria-invalid": ariaInvalid, disabled });
  const fieldLabel = useFieldContext()?.labelId;
  const labelId = labelledBy ?? fieldLabel;
  const uid = useId();
  const [value, setValue] = useControllable<T>(valueProp, defaultValue ?? (min as T), onValueChange);
  const [initial] = useState(() => defaultValue ?? valueProp ?? (min as T));
  // The last value sent: what a commit reports, even before (or without) the re-render that shows it.
  const sent = useRef(value);
  sent.current = value;
  const vertical = orientation === "vertical";
  const range = Array.isArray(value);
  const vals: number[] = range ? value : [value as number];
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; offset: number; undecided: boolean; from: string } | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  // Focus moved by a press reads as :focus-visible in every engine; this keeps the ring and bubble for the keyboard.
  const [pointer, setPointer] = useState(false);
  const off = !!field.disabled;
  /** Disabled by its prop or Field, or by a `<fieldset disabled>` around it (which the inputs know, not React). */
  const offNow = () => off || !!root.current?.querySelector(".slider-input")?.matches(":disabled");

  const pct = (v: number) => (max > min ? ((v - min) / (max - min)) * 100 : 0);
  const snap = (v: number) => {
    // The grid is min + k·step, so it carries the decimals of both (min 0.5, step 1: 1.5, not 2). Rounded before it is
    // compared with max, so float noise (0.1 × 7 = 0.7000000000000001) doesn't count as past it.
    const at = (k: number) => Number((min + k * step).toFixed(Math.max(decimals(step), decimals(min))));
    const k = Math.round((v - min) / step);
    return Math.max(min, at(k) > max ? at(k - 1) : at(k)); // max off the step grid: the last step under it, as the native input does
  };
  /** Moves thumb `i` to `v` (snapped, and kept on its side of the other thumb). */
  const set = (i: number, v: number) => {
    // Against the last value sent, not the rendered one: two moves can land before a render (50 → 60 → 50), and the
    // second must still be sent.
    const cur: number[] = Array.isArray(sent.current) ? sent.current : [sent.current as number];
    const lo = range && i === 1 ? cur[0] : min;
    const hi = range && i === 0 ? cur[1] : max;
    const n = Math.min(hi, Math.max(lo, snap(v)));
    if (n === cur[i]) return false;
    const next = [...cur];
    next[i] = n;
    sent.current = (range ? [next[0], next[1]] : n) as T;
    setValue(sent.current);
    return true;
  };
  const commit = () => onValueCommit?.(sent.current);
  const inputs = () => root.current?.querySelectorAll<HTMLInputElement>(".slider-input");
  /** Horizontal and right to left: min on the right. */
  const mirrored = () => !vertical && isRtl(root.current);
  /** The value under a pointer: x across from the start (the left; the right in RTL), or y up from the bottom. */
  const valueAt = (e: { clientX: number; clientY: number }, offset = 0) => {
    const r = root.current!.getBoundingClientRect();
    const x = e.clientX - offset;
    const f = vertical ? (r.bottom - (e.clientY - offset)) / (r.height || 1) : (mirrored() ? r.right - x : x - r.left) / (r.width || 1);
    return min + f * (max - min);
  };
  // Runs for pointerup and again for the lostpointercapture after it: only the first ends the drag.
  const end = (e: ReactPointerEvent<HTMLDivElement>, own?: (e: ReactPointerEvent<HTMLDivElement>) => void) => {
    own?.(e);
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (String(sent.current) !== d.from) commit();
    setDragging(false);
    setActive(null);
  };

  const bigStep = pageStep ?? Math.max(step, Math.round((max - min) / 10 / step) * step);
  const markList = (marks === true ? Array.from({ length: Math.floor((max - min) / step + 1e-9) + 1 }, (_, k) => snap(min + k * step)) : marks || [])
    .map((m) => (typeof m === "number" ? { value: m } : m));
  const [lo, hi] = range ? vals : [min, vals[0]];

  // Form reset: the native inputs would go back to their value attribute, which React keeps equal to the current value.
  useFormReset(root, () => String(sent.current) !== String(initial) && setValue(initial));
  const rootRef = useMergedRefs(root, ref);

  return (
    <div
      ref={rootRef}
      className={cx("slider", className)}
      style={{ ...style, "--lo": `${pct(lo)}%`, "--hi": `${pct(hi)}%` } as CSSProperties}
      data-range={range || undefined}
      data-disabled={off || undefined}
      data-dragging={dragging || undefined}
      data-pointer={pointer || undefined}
      data-orientation={vertical ? "vertical" : undefined}
      data-marks={markList.some((m) => m.label != null) ? "labels" : markList.length ? "" : undefined}
      {...rest}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        if (e.button !== 0 || e.defaultPrevented || offNow()) return;
        const thumb = (e.target as Element).closest<HTMLElement>(".slider-thumb");
        let i = 0;
        let offset = 0;
        if (thumb) {
          // Grabbing a thumb keeps it where it is under the pointer instead of jumping its centre there.
          i = Number(thumb.dataset.index);
          const b = thumb.getBoundingClientRect();
          offset = vertical ? e.clientY - (b.top + b.height / 2) : e.clientX - (b.left + b.width / 2);
        } else {
          const v = valueAt(e);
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
        drag.current = { i, offset, undecided: !!thumb && range && vals[0] === vals[1], from: String(value) };
        setActive(i);
        setPointer(true);
      }}
      onPointerMove={(e) => {
        onPointerMove?.(e);
        const d = drag.current;
        if (!d) return;
        const v = valueAt(e, d.offset);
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
      onPointerUp={(e) => end(e, onPointerUp)}
      onPointerCancel={(e) => end(e, onPointerCancel)}
      onLostPointerCapture={(e) => end(e, onLostPointerCapture)}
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
            // Each thumb's range ends at the other (APG multi-thumb slider), so it reports where it can actually go.
            min={range && i === 1 ? vals[0] : min}
            max={range && i === 0 ? vals[1] : max}
            step={step}
            value={v}
            disabled={off}
            aria-label={ariaLabel && range && !labelId ? `${ariaLabel} ${thumbLabels[i]}` : ariaLabel}
            aria-labelledby={range ? cx(labelId, ariaLabel ? undefined : `${uid}t${i}`) || undefined : labelledBy}
            aria-describedby={field["aria-describedby"]}
            aria-invalid={field["aria-invalid"]}
            aria-valuetext={format?.(v)}
            aria-orientation={vertical ? "vertical" : undefined}
            onChange={(e) => set(i, Number(e.target.value)) && commit()}
            onBlur={() => setPointer(false)}
            onKeyDown={(e) => {
              setPointer(false);
              const k = e.key;
              // ←/→ move the thumb the way they point: in a mirrored slider → lowers the value.
              const side = (k === "ArrowRight" ? 1 : k === "ArrowLeft" ? -1 : 0) * (mirrored() ? -1 : 1);
              const dir = side || (k === "ArrowUp" || k === "PageUp" ? 1 : k === "ArrowDown" || k === "PageDown" ? -1 : 0);
              if (!dir && k !== "Home" && k !== "End") return;
              e.preventDefault(); // the same steps in every engine (they disagree on PageUp/PageDown)
              if (set(i, k === "Home" ? min : k === "End" ? max : v + dir * (k.startsWith("Page") || e.shiftKey ? bigStep : step))) commit();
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
