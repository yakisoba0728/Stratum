import { useId, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { cx } from "../internal/cx.js";
import { isRtl } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { formatHex, hsvToRgb, type HSVA } from "./color.js";
import { usePartColor } from "./state.js";
import { colorSliderMessages } from "./messages.js";

export type ColorChannel = "hue" | "alpha";

export interface ColorSliderProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  /** Which channel it moves: the hue (0–360°) or the alpha (0–100%). */
  channel: ColorChannel;
  /** The colour as hex; the other channels are kept. Inside a ColorPicker, the picker's. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** The value once a gesture ends: on pointer release (if it moved) and on each key step. */
  onValueCommit?: (value: string) => void;
  /** Submits the hex with a form (a hidden input). */
  name?: string;
  disabled?: boolean;
  /** Vertical: the low end at the bottom. Give it a height (default 160px). */
  orientation?: "horizontal" | "vertical";
  /** A visible label above the track; with `showValue`, the channel's value beside it. */
  label?: ReactNode;
  /** Shows the channel's value ("210°", "80%") beside the label (default true when there is a label). */
  showValue?: boolean;
}

const RANGE = { hue: 360, alpha: 100 } as const;
const BIG = { hue: 15, alpha: 10 } as const;
const HUES = [0, 60, 120, 180, 240, 300, 360].map((h) => `hsl(${h} 100% 50%)`).join(", ");

/** The channel's number for a colour: hue in degrees, alpha in percent. */
const read = (c: HSVA, channel: ColorChannel) => (channel === "hue" ? c.h : c.a * 100);
const write = (c: HSVA, channel: ColorChannel, n: number): HSVA => (channel === "hue" ? { ...c, h: n } : { ...c, a: n / 100 });

/**
 * One channel of a colour on a track that shows it: the hues around the wheel, or the colour from clear (over a
 * checkerboard) to solid. A native range input under a drawn thumb, like Slider: arrows step 1, Shift or
 * PageUp/PageDown 15° (hue) or 10% (alpha), Home/End go to the ends; pointer and touch press anywhere and drag. Right to
 * left a horizontal slider is mirrored and ←/→ move the way they point.
 */
export function ColorSlider(props: ColorSliderProps) {
  const m = useMessages(colorSliderMessages);
  const {
    channel, value, defaultValue, onValueChange, onValueCommit, name, disabled, orientation = "horizontal", label, showValue,
    id, "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy, className, style, ref,
    onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture, ...rest
  } = props;
  const field = useFieldControl({ id, "aria-describedby": describedBy, disabled });
  const fieldLabel = useFieldContext()?.labelId;
  const labelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const color = usePartColor(value, defaultValue, onValueChange, onValueCommit, root);
  const drag = useRef<{ from: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pointer, setPointer] = useState(false);
  const vertical = orientation === "vertical";
  const max = RANGE[channel];
  const off = !!field.disabled;
  const input = () => root.current?.querySelector<HTMLInputElement>(".color-slider-input");
  const offNow = () => off || !!input()?.matches(":disabled");

  const n = Math.round(read(color.hsva, channel));
  const opaque = formatHex(hsvToRgb({ ...color.hsva, a: 1 }));
  const text = m.valueText(channel, n);
  const move = (v: number) => color.set(write(color.live.current, channel, Math.min(max, Math.max(0, Math.round(v)))));
  const at = (e: { clientX: number; clientY: number }) => {
    const r = track.current!.getBoundingClientRect();
    const f = vertical ? (r.bottom - e.clientY) / (r.height || 1) : (e.clientX - r.left) / (r.width || 1);
    return (!vertical && isRtl(root.current) ? 1 - f : f) * max;
  };
  const end = (e: ReactPointerEvent<HTMLDivElement>, own?: (e: ReactPointerEvent<HTMLDivElement>) => void) => {
    own?.(e);
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    if (color.sent.current !== d.from) color.commit();
  };
  const show = showValue ?? label != null;
  const name_ = ariaLabel ?? (labelledBy || fieldLabel || label != null ? undefined : m[channel]);

  return (
    <div
      ref={rootRef}
      className={cx("color-slider", className)}
      style={{
        ...style,
        "--p": `${(read(color.hsva, channel) / max) * 100}%`,
        "--thumb-color": channel === "hue" ? `hsl(${Math.round(color.hsva.h * 10) / 10} 100% 50%)` : formatHex(hsvToRgb(color.hsva)),
        "--track-colors": channel === "hue" ? HUES : `transparent, ${opaque}`,
      } as CSSProperties}
      data-channel={channel}
      data-orientation={vertical ? "vertical" : undefined}
      data-disabled={off || undefined}
      data-dragging={dragging || undefined}
      data-pointer={pointer || undefined}
      {...rest}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        if (e.button !== 0 || e.defaultPrevented || offNow() || !(e.target as Element).closest(".color-slider-track")) return;
        e.preventDefault();
        drag.current = { from: color.sent.current };
        move(at(e));
        input()?.focus({ preventScroll: true });
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setDragging(true);
        setPointer(true);
      }}
      onPointerMove={(e) => {
        onPointerMove?.(e);
        if (drag.current) move(at(e));
      }}
      onPointerUp={(e) => end(e, onPointerUp)}
      onPointerCancel={(e) => end(e, onPointerCancel)}
      onLostPointerCapture={(e) => end(e, onLostPointerCapture)}
    >
      {(label != null || show) && (
        <div className="color-slider-header">
          {label != null && <span className="color-slider-label" id={labelId}>{label}</span>}
          {show && <span className="color-slider-value" aria-hidden>{text}</span>}
        </div>
      )}
      <div ref={track} className="color-slider-track">
        <span className="color-slider-thumb" aria-hidden />
        <input
          type="range"
          className="color-slider-input"
          id={field.id}
          min={0}
          max={max}
          step={1}
          value={n}
          disabled={off}
          aria-label={name_}
          aria-labelledby={ariaLabel ? undefined : labelledBy ?? fieldLabel ?? (label != null ? labelId : undefined)}
          aria-describedby={field["aria-describedby"]}
          aria-valuetext={text}
          aria-orientation={vertical ? "vertical" : undefined}
          onBlur={() => setPointer(false)}
          onChange={(e) => {
            move(Number(e.target.value));
            color.commit();
          }}
          onKeyDown={(e) => {
            setPointer(false);
            const k = e.key;
            const side = (k === "ArrowRight" ? 1 : k === "ArrowLeft" ? -1 : 0) * (!vertical && isRtl(root.current) ? -1 : 1);
            const dir = side || (k === "ArrowUp" || k === "PageUp" ? 1 : k === "ArrowDown" || k === "PageDown" ? -1 : 0);
            if (!dir && k !== "Home" && k !== "End") return;
            e.preventDefault();
            const before = color.sent.current;
            const cur = read(color.live.current, channel);
            move(k === "Home" ? 0 : k === "End" ? max : cur + dir * (k.startsWith("Page") || e.shiftKey ? BIG[channel] : 1));
            if (color.sent.current !== before) color.commit();
          }}
        />
      </div>
      {name && <input type="hidden" name={name} value={color.hex} disabled={off} />}
    </div>
  );
}
