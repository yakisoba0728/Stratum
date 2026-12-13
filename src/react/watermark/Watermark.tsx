import { useEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";

export interface WatermarkProps extends Omit<ComponentProps<"div">, "content"> {
  /** The text, repeated over the content; an array is one line each (["대외비", "김하늘 · 2026-12-14"]). */
  content?: string | readonly string[];
  /**
   * An image repeated instead of text (a logo), at `imageWidth` × `imageHeight`. It is drawn into a canvas in the
   * browser, so a cross-origin image needs CORS (else it repeats unturned and without the gap). Nothing on the server.
   */
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
  /** Degrees each repeat is turned (default -22). */
  rotate?: number;
  /** Space between repeats, [x, y] in px (default [80, 64]). */
  gap?: readonly [number, number];
  /** Text size in px (default 14). */
  fontSize?: number;
  /** The layer's opacity (default 0.1 for text, 0.15 for an image). The text's colour is --watermark-color (the text colour). */
  opacity?: number;
  /**
   * Puts the layer back when something removes or edits it (a MutationObserver). It only stops casual removal in the
   * page: anyone can still get the content (devtools, the network, another copy). Not real security.
   */
  protect?: boolean;
}

/** About how wide a line is in em: Hangul, CJK and full-width glyphs are 1em, the rest about 0.6em. */
const ems = (line: string) => [...line].reduce((w, ch) => w + (/[ᄀ-ᇿ⺀-꓏가-힯豈-﫿︰-﹏＀-￯]/.test(ch) ? 1 : 0.62), 0);
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The box a w × h rectangle turned by `deg` needs. */
function turned(w: number, h: number, deg: number) {
  const r = (deg * Math.PI) / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  return { w: w * c + h * s, h: w * s + h * c };
}

/** One tile of turned text, as an SVG mask (white where the text is): the layer's colour shows through it. */
function textTile(lines: readonly string[], fontSize: number, gap: readonly [number, number], deg: number) {
  const lh = Math.round(fontSize * 1.4);
  const box = turned(Math.max(...lines.map(ems), 1) * fontSize, lines.length * lh, deg);
  const w = Math.ceil(box.w + gap[0]), h = Math.ceil(box.h + gap[1]);
  // Lines centred on the tile's centre (the baseline sits about 0.35em below a line's middle).
  const text = lines.map((l, i) => `<text x="0" y="${((i - (lines.length - 1) / 2) * lh + fontSize * 0.35).toFixed(1)}">${escape(l)}</text>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g transform="translate(${w / 2} ${h / 2}) rotate(${deg})" fill="#fff" font-family="system-ui,-apple-system,'Segoe UI','Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif" font-size="${fontSize}" font-weight="500" text-anchor="middle">${text}</g></svg>`;
  return { url: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, size: `${w}px ${h}px` };
}

/**
 * Text (or an image) repeated over its content, turned and faint: "대외비 · 김하늘". The layer is decoration: hidden from
 * assistive technology, every click goes through it, and it prints. The text takes --watermark-color (the text colour,
 * so it follows light and dark). With `protect`, removing or editing the layer in the page puts it back; a deterrent,
 * not security.
 */
export function Watermark(props: WatermarkProps) {
  const {
    content, image, imageWidth = 120, imageHeight = 64, rotate = -22, gap = [80, 64], fontSize = 14, opacity, protect,
    className, children, ref, ...rest
  } = props;
  const lines = content === undefined ? [] : (typeof content === "string" ? [content] : [...content]).filter(Boolean);
  const tile = !image && lines.length ? textTile(lines, fontSize, gap, rotate) : null;

  // An image is turned and spaced in a canvas, once it has loaded.
  const [picture, setPicture] = useState<{ url: string; size: string; key: string } | null>(null);
  const imageKey = image ? `${image}|${imageWidth}|${imageHeight}|${rotate}|${gap[0]}|${gap[1]}` : "";
  useEffect(() => {
    if (!image) return;
    let live = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!live) return;
      const box = turned(imageWidth, imageHeight, rotate);
      const w = Math.ceil(box.w + gap[0]), h = Math.ceil(box.h + gap[1]);
      const ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
      try {
        const canvas = document.createElement("canvas");
        canvas.width = w * ratio;
        canvas.height = h * ratio;
        const g = canvas.getContext("2d");
        if (!g) throw new Error("no 2d context");
        g.scale(ratio, ratio);
        g.translate(w / 2, h / 2);
        g.rotate((rotate * Math.PI) / 180);
        g.drawImage(img, -imageWidth / 2, -imageHeight / 2, imageWidth, imageHeight);
        setPicture({ url: `url("${canvas.toDataURL()}")`, size: `${w}px ${h}px`, key: imageKey });
      } catch {
        // A cross-origin image without CORS taints the canvas: repeat it as it is.
        setPicture({ url: `url("${image.replace(/"/g, "%22")}")`, size: `${imageWidth}px ${imageHeight}px`, key: imageKey });
      }
    };
    img.src = image;
    return () => void (live = false);
  }, [imageKey]);

  const drawn = image ? (picture?.key === imageKey ? picture : null) : tile;
  const layerStyle: CSSProperties | null = !drawn
    ? null
    : image
      ? { backgroundImage: drawn.url, backgroundSize: drawn.size, opacity }
      : { maskImage: drawn.url, WebkitMaskImage: drawn.url, maskSize: drawn.size, WebkitMaskSize: drawn.size, opacity };

  // Protection: a layer that is removed is put back; one whose attributes change is remounted. `healing` keeps the
  // removal React itself does while remounting from counting as another attack.
  const root = useRef<HTMLDivElement | null>(null);
  const setRoot = useMergedRefs(root, ref);
  const [generation, setGeneration] = useState(0);
  const healing = useRef(false);
  const present = !!layerStyle;
  useEffect(() => {
    healing.current = false;
    const el = root.current;
    if (!protect || !present || !el || typeof MutationObserver !== "function") return;
    const layer = el.querySelector(":scope > .watermark-layer");
    if (!layer) return;
    const mo = new MutationObserver((records) => {
      if (healing.current) return;
      // Removed: put the same node back (React still owns it). Edited: remount it, which rebuilds its attributes.
      if (layer.parentNode !== el) return void el.appendChild(layer);
      if (!records.some((r) => r.type === "attributes" && r.target === layer)) return;
      healing.current = true;
      setGeneration((g) => g + 1);
    });
    mo.observe(el, { childList: true });
    mo.observe(layer, { attributes: true });
    return () => mo.disconnect();
  }, [protect, present, generation]);

  return (
    <div ref={setRoot} className={cx("watermark", className)} {...rest}>
      {children}
      {layerStyle && <div key={generation} className="watermark-layer" data-kind={image ? "image" : "text"} aria-hidden="true" style={layerStyle} />}
    </div>
  );
}
