import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { Lightbox, type LightboxImage, type LightboxProps } from "./Lightbox.js";
import { imageMessages } from "./messages.js";

// ImageGroup: its images open one Lightbox together and step through each other in page order.
interface Entry extends LightboxImage { el: () => HTMLElement | null }
interface GroupValue {
  register: (id: string, entry: Entry) => () => void;
  open: (id: string) => void;
}
const GroupContext = createContext<GroupValue | null>(null);

export interface ImageProps extends Omit<ComponentProps<"img">, "src" | "alt" | "placeholder"> {
  src?: string;
  /** What the image shows (its accessible name; also the preview's). "" for a decorative image. */
  alt: string;
  /** The frame's shape, kept before the image loads: a number (16 / 9), or a CSS ratio ("4 / 3"). */
  ratio?: number | string;
  /** How the image fills a frame of another shape: cover (crops, default) or contain (fits whole). */
  fit?: "cover" | "contain";
  /**
   * Shown when the image fails: another image's address (tried once), or any node. Default an image icon over
   * "이미지를 불러오지 못했습니다" / "Couldn't load the image"; it keeps the image's name for assistive technology.
   */
  fallback?: ReactNode;
  /** A placeholder in the Skeleton's tone while it loads (default true). */
  placeholder?: boolean;
  /** Opens a full-screen Lightbox when pressed (the image becomes a button). Inside an ImageGroup, on by default. */
  preview?: boolean;
  /** A larger image for the preview (default `src`). */
  previewSrc?: string;
  /** Shown under the image in the preview. */
  caption?: ReactNode;
  /** The preview button's accessible name (default "<alt> 크게 보기" / "View <alt> larger"). */
  previewLabel?: string;
  /** Props for the frame around the image (`className` and `style` above go there too). */
  frameProps?: ComponentProps<"span">;
}

const BROKEN = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" /><path d="m3 3 18 18" />
  </svg>
);

const ratioOf = (r: ImageProps["ratio"]) => (typeof r === "number" ? (Number.isFinite(r) && r > 0 ? String(r) : undefined) : r);

/**
 * An `<img>` in a frame that keeps its shape (`ratio`) while it loads: a placeholder in the Skeleton's tone until it
 * arrives (then the image fades in), and a fallback when it fails. Lazy by default (`loading="lazy"`). With `preview`,
 * or inside an `ImageGroup`, pressing it opens a full-screen Lightbox that grows out of the thumbnail. Native `<img>`
 * props and `ref` go to the image; `className` and `style` to the frame.
 */
function ImageRoot(props: ImageProps) {
  const m = useMessages(imageMessages);
  const {
    src, alt, ratio, fit = "cover", fallback, placeholder = true, preview: previewProp, previewSrc, caption, previewLabel, frameProps,
    className, style, loading = "lazy", decoding = "async", onLoad, onError, ref, width, height, ...rest
  } = props;
  const group = useContext(GroupContext);
  const preview = previewProp ?? !!group;
  // Keyed by address, so a new src starts over without an effect.
  const [loaded, setLoaded] = useState<string>();
  const [failed, setFailed] = useState<string[]>([]);
  const backup = typeof fallback === "string" ? fallback : undefined;
  const current = src !== undefined && !failed.includes(src) ? src : backup !== undefined && src !== undefined && !failed.includes(backup) ? backup : undefined;
  const state = current === undefined ? "error" : loaded === current ? "loaded" : "loading";
  const img = useRef<HTMLImageElement | null>(null);
  const setImg = useMergedRefs(img, ref);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const big = previewSrc ?? src;
  const canPreview = preview && state !== "error" && !!big;

  const entry: LightboxImage = { src: big ?? "", alt, caption, width: typeof width === "number" ? width : undefined, height: typeof height === "number" ? height : undefined };
  const latest = useRef(entry);
  latest.current = entry;
  // Registered once; the group reads the latest address, text and size when it opens.
  useLayoutEffect(() => {
    if (!group || !canPreview) return;
    return group.register(id, {
      get src() { return latest.current.src; },
      get alt() { return latest.current.alt; },
      get caption() { return latest.current.caption; },
      get width() { return latest.current.width; },
      get height() { return latest.current.height; },
      el: () => img.current,
    });
  }, [group, id, canPreview]);

  const settle = (el: HTMLImageElement | null) => {
    // An image that settled before React listened (cache, hydration) gets no event: ask it.
    if (el?.complete && current !== undefined && loaded !== current) {
      const at = current;
      if (el.naturalWidth > 0) setLoaded(at);
      else el.decode?.().then(() => setLoaded(at), () => setFailed((f) => (f.includes(at) ? f : [...f, at])));
    }
  };

  const picture = current !== undefined && (
    <img
      key={current}
      {...rest}
      ref={(el) => { setImg(el); settle(el); }}
      className="image-img"
      src={current}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding={decoding}
      draggable={preview ? false : rest.draggable}
      onLoad={(e) => { setLoaded(current); onLoad?.(e); }}
      onError={(e) => { setFailed((f) => (f.includes(current) ? f : [...f, current])); onError?.(e); }}
    />
  );
  const failure = state === "error" && (
    fallback != null && typeof fallback !== "string" ? (
      <span className="image-fallback" role={alt ? "img" : undefined} aria-label={alt || undefined}>{fallback}</span>
    ) : (
      <span className="image-fallback" role={alt ? "img" : undefined} aria-label={alt || undefined}>
        {BROKEN}
        <span className="image-fallback-text">{m.error}</span>
      </span>
    )
  );

  const openPreview = () => {
    if (group) return group.open(id);
    setMounted(true);
    setOpen(true);
  };

  return (
    <>
      <span
        {...frameProps}
        className={cx("image", className, frameProps?.className)}
        data-state={state}
        data-fit={fit === "contain" ? "contain" : undefined}
        data-placeholder={placeholder || undefined}
        data-ratio={ratioOf(ratio) ? "" : undefined}
        // A numeric width sizes the frame (the image fills it), up to the width of its container.
        style={{ aspectRatio: ratioOf(ratio), width: typeof width === "number" ? width : undefined, ...frameProps?.style, ...style } as CSSProperties}
      >
        {placeholder && <span className="image-placeholder skeleton skeleton-rect" aria-hidden="true" />}
        {canPreview ? (
          <button type="button" className="image-trigger" aria-label={previewLabel ?? m.preview(alt)} onClick={openPreview}>
            {picture}
          </button>
        ) : (
          picture
        )}
        {failure}
      </span>
      {!group && mounted && canPreview && <Lightbox images={[entry]} open={open} onOpenChange={setOpen} origin={() => img.current} />}
    </>
  );
}

export interface ImageGroupProps extends Omit<LightboxProps, "images" | "index" | "defaultIndex" | "open" | "defaultOpen" | "origin" | "trigger"> {
  children?: ReactNode;
}

/**
 * Groups the `Image`s inside it (at any depth) into one preview: pressing any of them opens a Lightbox that steps
 * through all of them in page order (←/→, swipe). It renders no element of its own. Lightbox props other than the
 * images, index and open state (`loop`, `maxZoom`, `onIndexChange`, `onOpenChange`, `aria-label`) pass through.
 */
function ImageGroup({ children, onOpenChange, onIndexChange, ...rest }: ImageGroupProps) {
  const entries = useRef(new Map<string, Entry>());
  const opened = useRef(onOpenChange);
  opened.current = onOpenChange;
  const [shown, setShown] = useState<{ images: Entry[]; index: number; open: boolean }>({ images: [], index: 0, open: false });
  const [value] = useState<GroupValue>(() => ({
    register: (id, entry) => {
      entries.current.set(id, entry);
      return () => void entries.current.delete(id);
    },
    open: (id) => {
      // In page order: an element before another in the document comes first.
      const all = [...entries.current.entries()].sort(([, a], [, b]) => {
        const x = a.el(), y = b.el();
        return x && y ? (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1) : 0;
      });
      const index = Math.max(0, all.findIndex(([k]) => k === id));
      setShown({ images: all.map(([, e]) => ({ src: e.src, alt: e.alt, caption: e.caption, width: e.width, height: e.height, el: e.el })), index, open: true });
      opened.current?.(true);
    },
  }));
  return (
    <GroupContext value={value}>
      {children}
      {shown.images.length > 0 && (
        <Lightbox
          {...rest}
          images={shown.images}
          index={shown.index}
          onIndexChange={(i) => { setShown((s) => ({ ...s, index: i })); onIndexChange?.(i); }}
          open={shown.open}
          onOpenChange={(o) => { setShown((s) => ({ ...s, open: o })); onOpenChange?.(o); }}
          origin={(i) => shown.images[i]?.el()}
        />
      )}
    </GroupContext>
  );
}

export const Image = Object.assign(ImageRoot, { Group: ImageGroup });
export { ImageGroup };
