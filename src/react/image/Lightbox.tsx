import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { IconButton } from "../button/index.js";
import { Dialog, type DialogProps } from "../dialog/index.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { inlineStep, isRtl } from "../internal/direction.js";
import { animateOnce, duration, easing, ms, reducedMotion } from "../internal/motion.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { lightboxMessages } from "./messages.js";

export interface LightboxImage {
  src: string;
  alt: string;
  /** Shown under the image. */
  caption?: ReactNode;
  /** The image's own size, if known: the viewer then sizes it before it loads (and grows it from its thumbnail at once). */
  width?: number;
  height?: number;
}

export interface LightboxProps extends Omit<DialogProps, "size" | "children"> {
  images: LightboxImage[];
  /** Controlled: the image shown. */
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  /** ← past the first image goes to the last, and → past the last to the first. */
  loop?: boolean;
  /** The largest zoom (default 4, that is 400%). */
  maxZoom?: number;
  /**
   * The thumbnail the image grows from when the viewer opens (for the image it opens on). An element, or a function of
   * the index. Without one, or under reduced motion, the viewer fades in.
   */
  origin?: Element | null | ((index: number) => Element | null | undefined);
}

const ZOOM_STEP = 1.5;
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const ICONS = {
  close: "M18 6 6 18M6 6l12 12",
  prev: "m15 18-6-6 6-6",
  next: "m9 18 6-6-6-6",
  zoomIn: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm10 17-5-5M11 8v6M8 11h6",
  zoomOut: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm10 17-5-5M8 11h6",
  reset: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
};

interface View { scale: number; x: number; y: number }
const REST: View = { scale: 1, x: 0, y: 0 };

/** An element's content box (its client size less its padding). */
function inner(el: HTMLElement) {
  const cs = getComputedStyle(el);
  return {
    w: Math.max(0, el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)),
    h: Math.max(0, el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)),
  };
}

/** Where the middle of an element's content box is on screen: the fitted image's centre. */
function centreOf(el: HTMLElement) {
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
  const l = parseFloat(cs.paddingLeft), t = parseFloat(cs.paddingTop);
  return { x: r.left + l + (r.width - l - parseFloat(cs.paddingRight)) / 2, y: r.top + t + (r.height - t - parseFloat(cs.paddingBottom)) / 2 };
}

/** The largest box of the image's shape that fits the stage. */
function fit(stage: { w: number; h: number }, ratio: number | undefined) {
  if (!ratio || !stage.w || !stage.h) return null;
  const w = Math.min(stage.w, stage.h * ratio);
  return { w, h: w / ratio };
}

/**
 * A full-screen image viewer on Dialog (native `<dialog>`, the modal stack, scroll lock, Escape, focus trap and return).
 * Several images go with ←/→ (mirrored right to left), the buttons, or a swipe; zoom with the buttons, +/−/0, the wheel,
 * a double click or two fingers, and drag a zoomed image to move it. It opens by growing the image out of its thumbnail
 * (`origin`), or with a fade under reduced motion. `Image` with `preview` (or inside an `ImageGroup`) opens one for you.
 */
export function Lightbox(props: LightboxProps) {
  const m = useMessages(lightboxMessages);
  const {
    images, index: indexProp, defaultIndex = 0, onIndexChange, loop = false, maxZoom = 4, origin,
    open: openProp, defaultOpen = false, onOpenChange, className, "aria-label": ariaLabel, onKeyDown, ...rest
  } = props;
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const [rawIndex, setIndex] = useControllable(indexProp, defaultIndex, onIndexChange);
  const total = images.length;
  const index = total ? Math.min(Math.max(0, Math.round(rawIndex)), total - 1) : 0;
  const image = images[index];
  const [view, setView] = useState<View>(REST);
  const [animated, setAnimated] = useState(true);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [natural, setNatural] = useState<Record<string, number>>({});
  const [failed, setFailed] = useState<string>();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const figure = useRef<HTMLDivElement | null>(null);
  const panel = useRef<HTMLDialogElement | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  const ratio = image ? (image.width && image.height ? image.width / image.height : natural[image.src]) : undefined;
  const box = fit(stage, ratio);
  const zoomable = !!image && failed !== image.src;
  const max = Math.max(1, maxZoom);

  // Bounds: a zoomed image can move until its edge meets the stage's edge, no further.
  const clampView = (v: View): View => {
    const s = Math.min(max, Math.max(1, v.scale));
    if (s === 1) return REST;
    const w = (box?.w ?? stage.w) * s, h = (box?.h ?? stage.h) * s;
    const mx = Math.max(0, (w - stage.w) / 2), my = Math.max(0, (h - stage.h) / 2);
    return { scale: s, x: Math.min(mx, Math.max(-mx, v.x)), y: Math.min(my, Math.max(-my, v.y)) };
  };
  /** Zoom to `scale` keeping the stage point (px from its centre) under the pointer where it is. */
  const zoomTo = (scale: number, at = { x: 0, y: 0 }, smooth = true) => {
    const v = viewRef.current;
    const s = Math.min(max, Math.max(1, scale));
    const k = s / v.scale;
    setAnimated(smooth);
    setView(clampView({ scale: s, x: at.x - (at.x - v.x) * k, y: at.y - (at.y - v.y) * k }));
  };

  // Set once the user moves to another image: from then on a new image fades in (the first one grows or fades on open).
  const [navigated, setNavigated] = useState(false);
  if (!open && navigated) setNavigated(false);
  const go = (to: number) => {
    if (total < 2) return;
    const next = loop ? (to + total) % total : Math.min(Math.max(0, to), total - 1);
    if (next === index) return;
    setNavigated(true);
    setIndex(next);
  };
  // A new image starts unzoomed.
  useLayoutEffect(() => {
    setAnimated(false);
    setView(REST);
  }, [index]);

  // The stage's size (inside its padding), for the fitted box and the bounds. Measured before the opening below reads it.
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!open || !el) return;
    const measure = () => setStage(inner(el));
    measure();
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  // The opening: the image grows out of its thumbnail (cropped as the thumbnail crops it), or the viewer fades in.
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (!open) return void (opened.current = false);
    if (opened.current) return;
    opened.current = true;
    const el = panel.current, fig = figure.current, st = stageRef.current;
    if (!el || !fig || !st) return;
    if (reducedMotion()) {
      // Reduced motion: a plain fade, still taking its time (the global rule zeroes CSS transitions, not this).
      el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: ms("--dur"), easing: easing("--ease-out") });
      return;
    }
    const from = typeof origin === "function" ? origin(index) : origin;
    const o = from?.getBoundingClientRect();
    const img = from instanceof HTMLImageElement ? from : from?.querySelector("img");
    const shape = ratio ?? (img?.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : undefined);
    const target = fit(inner(st), shape);
    if (!o || !o.width || !o.height || !target) {
      animateOnce(fig, "grow", [{ opacity: 0, scale: "0.96" }, { opacity: 1, scale: "1" }], { duration: duration("--dur"), easing: easing("--ease-out") });
      return;
    }
    if (!ratio && shape && image) setNatural((n) => ({ ...n, [image.src]: shape }));
    // The fitted box sits in the middle of the stage's content box.
    const { x: cx, y: cy } = centreOf(st);
    const s = Math.max(o.width / target.w, o.height / target.h);
    const ix = Math.max(0, (target.w - o.width / s) / 2), iy = Math.max(0, (target.h - o.height / s) / 2);
    const radius = parseFloat(getComputedStyle(from as Element).borderTopLeftRadius) || 0;
    animateOnce(fig, "grow", [
      { translate: `${o.left + o.width / 2 - cx}px ${o.top + o.height / 2 - cy}px`, scale: `${s}`, clipPath: `inset(${iy}px ${ix}px round ${radius / s}px)` },
      { translate: "0px 0px", scale: "1", clipPath: "inset(0px 0px round 0px)" },
    ], { duration: duration("--dur-slow"), easing: easing("--ease-out") });
  });

  // The wheel zooms toward the pointer (a listener that may cancel the page's scroll).
  useEffect(() => {
    const st = stageRef.current;
    if (!open || !st) return;
    const wheel = (e: WheelEvent) => {
      if (!zoomable) return;
      e.preventDefault();
      const c = centreOf(st);
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomTo(viewRef.current.scale * Math.exp(-dy * 0.002), { x: e.clientX - c.x, y: e.clientY - c.y }, false);
    };
    st.addEventListener("wheel", wheel, { passive: false });
    return () => st.removeEventListener("wheel", wheel);
  });

  // Pointers: one drags a zoomed image (or swipes to the next one at rest), two pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ start: View; pinch?: { d: number; mx: number; my: number }; x: number; y: number; t: number; swipe: number } | null>(null);
  const local = (e: { clientX: number; clientY: number }) => {
    const c = centreOf(stageRef.current!);
    return { x: e.clientX - c.x, y: e.clientY - c.y };
  };
  const begin = () => {
    const pts = [...pointers.current.values()];
    const [a, b] = pts;
    gesture.current = {
      start: viewRef.current,
      pinch: a && b ? { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 } : undefined,
      x: a?.x ?? 0, y: a?.y ?? 0, t: performance.now(), swipe: 0,
    };
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !zoomable || (e.target as Element).closest("button")) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    begin();
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, local(e));
    const pts = [...pointers.current.values()];
    setAnimated(false);
    if (g.pinch && pts.length >= 2) {
      const [a, b] = pts as [{ x: number; y: number }, { x: number; y: number }];
      const k = Math.hypot(b.x - a.x, b.y - a.y) / g.pinch.d;
      const s = Math.min(max, Math.max(1, g.start.scale * k)), f = s / g.start.scale;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      setView(clampView({ scale: s, x: mx - (g.pinch.mx - g.start.x) * f, y: my - (g.pinch.my - g.start.y) * f }));
      return;
    }
    const p = pts[0]!;
    if (g.start.scale > 1) setView(clampView({ scale: g.start.scale, x: g.start.x + p.x - g.x, y: g.start.y + p.y - g.y }));
    else if (total > 1) {
      g.swipe = p.x - g.x;
      figure.current?.style.setProperty("translate", `${g.swipe}px 0px`);
    }
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (pointers.current.size) return begin();
    gesture.current = null;
    const fig = figure.current;
    if (!g || !fig || !g.swipe) return;
    const fast = Math.abs(g.swipe) / Math.max(1, performance.now() - g.t) > 0.5;
    fig.style.removeProperty("translate");
    if (Math.abs(g.swipe) > Math.min(80, stage.w / 5) || (fast && Math.abs(g.swipe) > 20)) {
      // A swipe toward the start brings the next image (the start is the right edge right to left).
      const ahead = (g.swipe < 0) !== isRtl(fig);
      go(index + (ahead ? 1 : -1));
    } else {
      animateOnce(fig, "settle", [{ translate: `${g.swipe}px 0px` }, { translate: "0px 0px" }], { duration: duration("--dur"), easing: easing("--ease-out") });
    }
  };
  const doubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!zoomable || (e.target as Element).closest("button")) return;
    if (viewRef.current.scale > 1) zoomTo(1);
    else zoomTo(Math.min(max, 2), local(e));
  };

  const keyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const step = inlineStep(e.key, e.currentTarget);
    if (step && viewRef.current.scale === 1) {
      e.preventDefault();
      return go(index + step);
    }
    if (!zoomable) return;
    if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomTo(viewRef.current.scale * ZOOM_STEP); }
    else if (e.key === "-" || e.key === "_") { e.preventDefault(); zoomTo(viewRef.current.scale / ZOOM_STEP); }
    else if (e.key === "0") { e.preventDefault(); zoomTo(1); }
    else if (step || e.key === "ArrowUp" || e.key === "ArrowDown") {
      // Zoomed in, the arrows move the image (a screen's tenth at a time) instead of changing it.
      e.preventDefault();
      const d = 0.1 * stage.w, dir = e.key === "ArrowUp" ? [0, 1] : e.key === "ArrowDown" ? [0, -1] : [-step, 0];
      setAnimated(true);
      setView((v) => clampView({ ...v, x: v.x + dir[0]! * d, y: v.y + dir[1]! * d }));
    }
  };

  const percent = Math.round(view.scale * 100);
  const atStart = !loop && index === 0, atEnd = !loop && index === total - 1;
  /** A button that is off at a limit: aria-disabled and a click that does nothing, but still focusable. */
  const until = (off: boolean, action: () => void) => ({ "aria-disabled": off || undefined, onClick: () => { if (!off) action(); } });

  return (
    <Dialog
      {...rest}
      ref={panel}
      open={open}
      onOpenChange={setOpen}
      className={cx("lightbox", className)}
      aria-label={ariaLabel ?? m.label}
      onKeyDown={keyDown}
    >
      <div className="lightbox-backdrop" aria-hidden="true" />
      <div className="lightbox-bar">
        <p className="lightbox-position" aria-live="polite" aria-atomic="true">{total > 1 ? m.position(index + 1, total) : ""}</p>
        <div className="lightbox-tools">
          {/* aria-disabled, not disabled: a button that reaches its limit under focus (zoom out to fit, reset, the last
              zoom step) keeps the focus, so the keys still work; native disabled would drop it to <body>. */}
          <IconButton label={m.zoomOut} icon={<Icon d={ICONS.zoomOut} />} disabled={!zoomable} {...until(view.scale <= 1, () => zoomTo(view.scale / ZOOM_STEP))} />
          <span className="lightbox-zoom" aria-hidden="true">{m.zoom(percent)}</span>
          <IconButton label={m.zoomIn} icon={<Icon d={ICONS.zoomIn} />} disabled={!zoomable} {...until(view.scale >= max, () => zoomTo(view.scale * ZOOM_STEP))} />
          <IconButton label={m.reset} icon={<Icon d={ICONS.reset} />} {...until(view.scale === 1, () => zoomTo(1))} />
          <Dialog.Close><IconButton label={m.close} icon={<Icon d={ICONS.close} />} data-autofocus /></Dialog.Close>
        </div>
      </div>
      <div
        ref={stageRef}
        className="lightbox-stage"
        data-zoomed={view.scale > 1 || undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={doubleClick}
      >
        {image && (
          <div
            key={index}
            ref={figure}
            className="lightbox-figure"
            data-nav={navigated || undefined}
            style={box ? ({ width: box.w, height: box.h } as CSSProperties) : undefined}
          >
            {failed === image.src ? (
              <div className="lightbox-error" role="img" aria-label={image.alt || undefined}>{m.label}</div>
            ) : (
              <img
                className="lightbox-image"
                src={image.src}
                alt={image.alt}
                draggable={false}
                data-animated={animated || undefined}
                style={{ translate: `${view.x}px ${view.y}px`, scale: `${view.scale}` }}
                onLoad={(e) => {
                  const i = e.currentTarget;
                  if (i.naturalWidth && i.naturalHeight && !natural[image.src]) setNatural((n) => ({ ...n, [image.src]: i.naturalWidth / i.naturalHeight }));
                }}
                onError={() => setFailed(image.src)}
              />
            )}
          </div>
        )}
      </div>
      {total > 1 && (
        <>
          <IconButton className="lightbox-nav" data-dir="prev" label={m.prev} icon={<Icon d={ICONS.prev} />} size="md" {...until(atStart, () => go(index - 1))} />
          <IconButton className="lightbox-nav" data-dir="next" label={m.next} icon={<Icon d={ICONS.next} />} size="md" {...until(atEnd, () => go(index + 1))} />
        </>
      )}
      {image?.caption != null && <p className="lightbox-caption">{image.caption}</p>}
    </Dialog>
  );
}
