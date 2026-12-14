import { useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { cx } from "../internal/cx.js";
import { isRtl } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { formatHex, hsvToRgb, type HSVA } from "./color.js";
import { usePartColor } from "./state.js";
import { colorAreaMessages } from "./messages.js";

export interface ColorAreaProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  /** The colour as hex ("#336791"; "#rrggbbaa" keeps its alpha, which the area doesn't change). Inside a ColorPicker,
   * the picker's. */
  value?: string;
  defaultValue?: string;
  /** Called with the new hex on every move. */
  onValueChange?: (value: string) => void;
  /** The value once a gesture ends: on pointer release (if it moved) and on each key step. */
  onValueCommit?: (value: string) => void;
  /** Submits the hex with a form (a hidden input). */
  name?: string;
  disabled?: boolean;
  /** Accessible names of the two sliders (saturation across, brightness up). */
  xLabel?: string;
  yLabel?: string;
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));
const KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);

/**
 * A two-dimensional picker for saturation (across) and brightness (up) at the current hue: a group of two sliders
 * (native range inputs, so assistive technology adjusts them like any slider) under one thumb, which is one tab stop.
 * ←/→ move across and ↑/↓ up and down (focus goes to the slider they move), 1 step each, 10 with Shift; PageUp/PageDown
 * step brightness by 10, Home/End set saturation to its ends. Pointer and touch press anywhere and drag. Right to left the
 * horizontal axis is mirrored (full saturation on the left) and ←/→ still move the way they point, as in React Aria.
 */
export function ColorArea(props: ColorAreaProps) {
  const m = useMessages(colorAreaMessages);
  const {
    value, defaultValue, onValueChange, onValueCommit, name, disabled, xLabel = m.saturation, yLabel = m.brightness,
    id, "aria-label": ariaLabel, "aria-labelledby": labelledBy, "aria-describedby": describedBy, className, style, ref,
    onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onLostPointerCapture, ...rest
  } = props;
  const field = useFieldControl({ id, "aria-describedby": describedBy, disabled });
  const fieldLabel = useFieldContext()?.labelId;
  const root = useRef<HTMLDivElement>(null);
  const rootRef = useMergedRefs(root, ref);
  const color = usePartColor(value, defaultValue, onValueChange, onValueCommit, root);
  const { hsva } = color;
  const [dragging, setDragging] = useState(false);
  const [pointer, setPointer] = useState(false);
  const drag = useRef<{ from: string } | null>(null);
  const off = !!field.disabled;
  const offNow = () => off || !!root.current?.querySelector(".color-area-input")?.matches(":disabled");
  const inputs = () => root.current?.querySelectorAll<HTMLInputElement>(".color-area-input");

  const move = (next: Partial<HSVA>) => color.set({ ...color.live.current, ...next });
  const at = (e: { clientX: number; clientY: number }) => {
    const r = root.current!.getBoundingClientRect();
    const fx = (e.clientX - r.left) / (r.width || 1);
    return { s: clamp((isRtl(root.current) ? 1 - fx : fx) * 100), v: clamp((1 - (e.clientY - r.top) / (r.height || 1)) * 100) };
  };
  const end = (e: ReactPointerEvent<HTMLDivElement>, own?: (e: ReactPointerEvent<HTMLDivElement>) => void) => {
    own?.(e);
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setDragging(false);
    if (color.sent.current !== d.from) color.commit();
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    setPointer(false);
    if (!KEYS.has(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); // the same steps in every engine, and the two axes from either input
    const c = color.live.current;
    const big = e.shiftKey ? 10 : 1;
    const rtl = isRtl(root.current);
    let next: Partial<HSVA>;
    let axis = 0;
    switch (e.key) {
      case "ArrowRight": next = { s: clamp(c.s + (rtl ? -big : big)) }; break;
      case "ArrowLeft": next = { s: clamp(c.s + (rtl ? big : -big)) }; break;
      case "ArrowUp": next = { v: clamp(c.v + big) }; axis = 1; break;
      case "ArrowDown": next = { v: clamp(c.v - big) }; axis = 1; break;
      case "PageUp": next = { v: clamp(c.v + 10) }; axis = 1; break;
      case "PageDown": next = { v: clamp(c.v - 10) }; axis = 1; break;
      case "Home": next = { s: 0 }; break;
      default: next = { s: 100 };
    }
    // Focus follows the axis that moved, so the slider that is read out is the one that changed.
    const target = inputs()?.[axis];
    if (target && document.activeElement !== target) target.focus({ preventScroll: true });
    const before = color.sent.current;
    move(next);
    if (color.sent.current !== before) color.commit();
  };

  const opaque = formatHex(hsvToRgb({ ...hsva, a: 1 }));
  const s = Math.round(hsva.s), v = Math.round(hsva.v);
  const label = ariaLabel ?? (labelledBy || fieldLabel ? undefined : m.label);
  const shared = {
    type: "range" as const,
    className: "color-area-input",
    min: 0,
    max: 100,
    step: 1,
    disabled: off,
    "aria-describedby": field["aria-describedby"],
    "aria-roledescription": m.roleDescription,
    onKeyDown: onKey,
    onBlur: () => setPointer(false),
  };

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={label}
      aria-labelledby={ariaLabel ? undefined : labelledBy ?? fieldLabel}
      className={cx("color-area", className)}
      style={{ ...style, "--area-hue": `hsl(${Math.round(hsva.h * 10) / 10} 100% 50%)`, "--area-x": `${hsva.s}%`, "--area-y": `${hsva.v}%`, "--area-color": opaque } as CSSProperties}
      data-disabled={off || undefined}
      data-dragging={dragging || undefined}
      data-pointer={pointer || undefined}
      {...rest}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        if (e.button !== 0 || e.defaultPrevented || offNow()) return;
        e.preventDefault(); // no text selection; focus is moved by hand
        drag.current = { from: color.sent.current };
        move(at(e));
        inputs()?.[0]?.focus({ preventScroll: true });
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
      <span className="color-area-thumb" aria-hidden />
      <input
        {...shared}
        id={field.id}
        aria-label={xLabel}
        value={s}
        aria-valuetext={m.valueText(xLabel, s, opaque)}
        data-autofocus={color.inPicker ? "" : undefined}
        // A native step (assistive technology's increment) lands here; keys are handled above.
        onChange={(e) => {
          move({ s: Number(e.target.value) });
          color.commit();
        }}
      />
      <input
        {...shared}
        tabIndex={-1}
        aria-label={yLabel}
        aria-orientation="vertical"
        value={v}
        aria-valuetext={m.valueText(yLabel, v, opaque)}
        onChange={(e) => {
          move({ v: Number(e.target.value) });
          color.commit();
        }}
      />
      {name && <input type="hidden" name={name} value={color.hex} disabled={off} />}
    </div>
  );
}
