import {
  useEffect, useId, useLayoutEffect, useRef, useState,
  type ComponentProps, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { setNativeValue, shake, useFieldContext, useFieldControl } from "../form/Field.js";
import { useMessages } from "../locale/LocaleProvider.js";
import {
  drawStrokes, penWidth, signatureToPNGDataURL, signatureToSVGDataURL,
  type PenOptions, type SignatureStroke,
} from "./strokes.js";
import { signaturePadMessages } from "./messages.js";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface SignaturePadProps extends Omit<ComponentProps<"div">, "onChange" | "defaultValue" | "children"> {
  /** The strokes (controlled); points are in units of the pad's width, so they survive a resize. */
  strokes?: SignatureStroke[];
  defaultStrokes?: SignatureStroke[];
  onStrokesChange?: (strokes: SignatureStroke[]) => void;
  /** The signature as a data URL after each stroke, undo or clear; null when empty. */
  onChange?: (dataUrl: string | null) => void;
  /** The data URL's format: a PNG (twice the size, transparent) or an SVG. Default "png". */
  format?: "png" | "svg";
  /** A hidden input with this name carries the data URL, so a plain form submits it. */
  name?: string;
  required?: boolean;
  disabled?: boolean;
  /** Height in px; the width follows the parent. Default 180. */
  height?: number;
  /** The pen's thinnest and thickest line in px (pressure from a pen, otherwise speed). Default 1 and 3.5. */
  minWidth?: number;
  maxWidth?: number;
  /**
   * The ink in the exported image. The pad itself draws in the text colour (light in dark mode); the export defaults to
   * black so it reads on paper and on white documents.
   */
  exportColor?: string;
  /** The text across an empty pad. Default "여기에 서명하세요" / "Sign here". */
  placeholder?: ReactNode;
  /** The accessible name outside a Field. Default "서명" / "Signature". */
  label?: string;
  /**
   * Another way to sign for people who can't draw with a pointer: a typed name, a checkbox, an upload. Shown under the
   * pad, inside the same group.
   */
  alternative?: ReactNode;
}

const sameStrokes = (a: SignatureStroke[], b: SignatureStroke[]) => a === b || (a.length === 0 && b.length === 0);

/**
 * A pad to sign on with a mouse, a finger or a pen. The line thins with speed (or follows a pen's pressure) and runs in
 * smooth curves; it is drawn at the device's pixel ratio and kept through resizes. Undo and clear (also Ctrl+Z and
 * Delete), a hidden input that carries a PNG or SVG data URL (with `name`, `required`, a form reset and Field), and a slot
 * for a keyboard alternative.
 */
export function SignaturePad(props: SignaturePadProps) {
  const m = useMessages(signaturePadMessages);
  const {
    strokes: strokesProp, defaultStrokes, onStrokesChange, onChange, format = "png", name, required, disabled, height = 180,
    minWidth = 1, maxWidth = 3.5, exportColor = "black", placeholder, label, alternative,
    id, className, style, ref, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby,
    "aria-invalid": ariaInvalid, ...rest
  } = props;
  const field = useFieldControl({ id, "aria-describedby": ariaDescribedby, "aria-invalid": ariaInvalid, required, disabled });
  const fieldLabel = useFieldContext()?.labelId;
  const uid = useId();
  const [initial] = useState(() => defaultStrokes ?? strokesProp ?? []);
  const [strokes, setStrokesState] = useControllable(strokesProp, initial, onStrokesChange);
  const pen: PenOptions = { minWidth, maxWidth };
  const off = !!field.disabled;

  const root = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(root, ref);
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const padEl = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  const live = useRef<SignatureStroke | null>(null);
  const latest = useRef(strokes);
  latest.current = strokes;

  // ——— Drawing ———
  const redraw = () => {
    const c = canvas.current;
    if (!c || !size) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    const ink = getComputedStyle(c).color;
    drawStrokes(ctx, live.current ? [...latest.current, live.current] : latest.current, size.w, ink);
  };
  // The latest redraw (it reads this render's size): listeners set up once call through the ref, not a stale copy.
  const redrawRef = useRef(redraw);
  redrawRef.current = redraw;
  const frame = useRef(0);
  const schedule = () => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      redrawRef.current();
    });
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // Size and pixel ratio: measured in the browser only (the server draws an empty pad of the same box).
  useIsoLayoutEffect(() => {
    const el = surface.current;
    if (!el) return;
    const read = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w > 0 && h > 0) setSize((s) => (s && s.w === w && s.h === h && s.dpr === devicePixelRatio ? s : { w, h, dpr: devicePixelRatio || 1 }));
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    // A move to a screen with another pixel ratio (or a zoom) doesn't resize the box.
    const mq = typeof matchMedia === "function" ? matchMedia(`(resolution: ${devicePixelRatio || 1}dppx)`) : null;
    mq?.addEventListener?.("change", read);
    return () => { ro.disconnect(); mq?.removeEventListener?.("change", read); };
  }, []);
  useIsoLayoutEffect(() => {
    const c = canvas.current;
    if (!c || !size) return;
    c.width = Math.round(size.w * size.dpr);
    c.height = Math.round(size.h * size.dpr);
    redraw();
  });
  // The ink is the text colour: follow a theme switch.
  useEffect(() => {
    if (typeof MutationObserver === "undefined") return;
    const mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
    const mq = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
    mq?.addEventListener?.("change", schedule);
    return () => { mo.disconnect(); mq?.removeEventListener?.("change", schedule); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ——— Value ———
  const dataUrl = (list: SignatureStroke[]) => {
    if (!list.length) return null;
    const w = size?.w ?? surface.current?.clientWidth ?? 0, h = size?.h ?? height;
    if (!w) return null;
    return format === "svg" ? signatureToSVGDataURL(list, { width: w, height: h, color: exportColor }) : signatureToPNGDataURL(list, { width: w, height: h, color: exportColor });
  };
  const commit = (next: SignatureStroke[]) => {
    latest.current = next;
    setStrokesState(next);
    const url = dataUrl(next);
    if (input.current) setNativeValue(input.current, url ?? "");
    onChange?.(url);
    schedule();
  };
  const undo = () => strokes.length && commit(strokes.slice(0, -1));
  const clear = () => strokes.length && commit([]);
  // Strokes given up front: once the pad has a size, the input carries their image (and a reset goes back to it).
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !size || !input.current) return;
    seeded.current = true;
    if (!initial.length) return;
    input.current.defaultValue = dataUrl(initial) ?? "";
    if (latest.current !== initial) input.current.value = dataUrl(latest.current) ?? "";
  }); // eslint-disable-line react-hooks/exhaustive-deps
  // A form reset: back to the strokes it started with.
  useFormReset(input, () => {
    if (!sameStrokes(latest.current, initial)) commit(initial);
  });

  // ——— Pointer ———
  const last = useRef<{ x: number; y: number; t: number; w: number | null } | null>(null);
  const offNow = () => off || !!input.current?.matches(":disabled");
  const pointAt = (e: { clientX: number; clientY: number; pressure: number; pointerType: string; timeStamp: number }) => {
    const b = surface.current!.getBoundingClientRect();
    const x = e.clientX - b.left, y = e.clientY - b.top;
    const prev = last.current;
    const dt = prev ? Math.max(1, e.timeStamp - prev.t) : 16;
    const speed = prev ? Math.hypot(x - prev.x, y - prev.y) / dt : 0;
    const w = penWidth(prev?.w ?? null, { pressure: e.pressure, pointerType: e.pointerType, speed }, pen);
    last.current = { x, y, t: e.timeStamp, w };
    return { x: x / b.width, y: y / b.width, w: w / b.width };
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (offNow() || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    padEl.current?.focus({ preventScroll: true });
    last.current = null;
    live.current = [pointAt(e.nativeEvent)];
    schedule();
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!live.current) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const p = pointAt(ev);
      const prev = live.current.at(-1)!;
      // Skip points under half a pixel apart: they add weight, not shape.
      if (Math.hypot(p.x - prev.x, p.y - prev.y) * (size?.w ?? 1) >= 0.5) live.current.push(p);
    }
    schedule();
  };
  const onPointerUp = () => {
    const s = live.current;
    live.current = null;
    last.current = null;
    if (s) commit([...latest.current, s]);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (offNow()) return;
    if ((e.key === "z" || e.key === "Z") && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      clear();
    }
  };

  const empty = strokes.length === 0;
  const statusId = `${uid}-status`, hintId = `${uid}-hint`, requiredId = `${uid}-required`;
  const status = empty ? m.empty : m.signed(strokes.length);

  return (
    <div ref={merged} className={cx("signature", className)} data-empty={empty ? "" : undefined} data-disabled={off ? "" : undefined} style={style} {...rest}>
      <div ref={surface} className="signature-surface" style={{ height } as CSSProperties}>
        <canvas ref={canvas} className="signature-canvas" aria-hidden="true" />
        <div
          ref={padEl}
          id={field.id}
          className="signature-pad"
          role="img"
          tabIndex={off ? -1 : 0}
          aria-label={fieldLabel || ariaLabelledby ? undefined : ariaLabel ?? label ?? m.label}
          aria-labelledby={ariaLabelledby ?? fieldLabel}
          aria-describedby={cx(statusId, field.required && requiredId, hintId, field["aria-describedby"]) || undefined}
          aria-invalid={field["aria-invalid"]}
          aria-disabled={off || undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          {empty && <span className="signature-placeholder" aria-hidden="true">{placeholder ?? m.placeholder}</span>}
          <span className="signature-line" aria-hidden="true" />
        </div>
      </div>
      <div className="signature-bar">
        <span id={statusId} className="signature-status" aria-live="polite">{status}</span>
        <div className="signature-actions">
          <button type="button" className="btn btn-transparent btn-sm" disabled={off || empty} onClick={undo}>{m.undo}</button>
          <button type="button" className="btn btn-transparent btn-sm" disabled={off || empty} onClick={clear}>{m.clear}</button>
        </div>
      </div>
      {alternative && <div className="signature-alt">{alternative}</div>}
      <p id={hintId} className="signature-sr">{m.hint}</p>
      {field.required && <span id={requiredId} className="signature-sr">{m.required}</span>}
      <input
        ref={input}
        className="signature-input"
        type="text"
        name={name}
        required={field.required}
        disabled={off}
        defaultValue={initial.length ? undefined : ""}
        tabIndex={-1}
        aria-hidden="true"
        onInvalid={() => shake(surface.current)}
      />
    </div>
  );
}
