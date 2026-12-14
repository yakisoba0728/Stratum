import { useEffect, useMemo, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { encodeQR, type QRErrorLevel, type QRMatrix } from "./encode.js";
import { qrCodeMessages } from "./messages.js";

export interface QRCodeProps extends Omit<ComponentProps<"div">, "children"> {
  /** What the code holds: a URL, a payment string, a Wi-Fi config… */
  value: string;
  /** Error correction: L ~7%, M ~15% (default), Q ~25%, H ~30% of the symbol may be lost. Use H under a logo. */
  level?: QRErrorLevel;
  /** Width and height in px (the drawing scales: it stays sharp at any size). Default 160. */
  size?: number;
  /** The quiet zone around the symbol, in modules. Scanners want 4 (the default); 2 is often enough on a plain page. */
  margin?: number;
  /** Module colour. Default: the text colour, kept dark on light in both themes so every scanner reads it. */
  color?: string;
  /** Background colour (with the quiet zone). */
  background?: string;
  /**
   * Something in the middle: an <img>, an icon. The modules under it are left out (up to about a fifth of the width),
   * so give `level="H"`: a lower level warns in development.
   */
  logo?: ReactNode;
  /** Width of the logo's hole as a share of the symbol, 0.1–0.3. Default 0.22. */
  logoSize?: number;
  /**
   * "loading": a spinner over a faded code; "expired": the code blurred, a note and a refresh button (with
   * `onRefresh`). Default "active".
   */
  status?: "active" | "loading" | "expired";
  onRefresh?: () => void;
  /** The accessible name. Default "QR 코드" / "QR code" followed by the value. */
  label?: string;
}

/** The dark modules as one path, one rectangle per horizontal run, offset by `margin`. */
export function qrPath(qr: Pick<QRMatrix, "size" | "modules">, margin = 0, skip?: (x: number, y: number) => boolean): string {
  const { size, modules } = qr;
  let d = "";
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (!modules[y * size + x] || skip?.(x, y)) { x++; continue; }
      const start = x;
      while (x < size && modules[y * size + x] && !skip?.(x, y)) x++;
      d += `M${start + margin} ${y + margin}h${x - start}v1h${start - x}z`;
    }
  }
  return d;
}

const warned = new Set<string>();

/**
 * A QR Code drawn as SVG, from Stratum's own encoder (numeric, alphanumeric and UTF-8 byte modes, levels L–H, the
 * smallest version that fits, the best mask). Dark modules on a light ground in both themes; a logo may sit in the
 * middle; "loading" and "expired" states cover it with a spinner or a refresh button. It is an image named by its value.
 */
export function QRCode(props: QRCodeProps) {
  const {
    value, level = "M", size = 160, margin = 4, color, background, logo, logoSize = 0.22, status = "active", onRefresh, label,
    className, style, "aria-label": ariaLabel, ...rest
  } = props;
  const m = useMessages(qrCodeMessages);
  const { qr, error } = useMemo(() => {
    try {
      return { qr: encodeQR(value, { level }), error: null };
    } catch (e) {
      return { qr: null, error: e as Error };
    }
  }, [value, level]);

  useEffect(() => {
    // Bundlers replace process.env.NODE_ENV in an app's build; without one (a plain browser) there is no warning.
    if (typeof process === "undefined" || process.env.NODE_ENV === "production" || !logo || level === "H") return;
    const key = `${level}`;
    if (warned.has(key)) return;
    warned.add(key);
    console.warn(`QRCode: a logo hides modules; use level="H" (it is "${level}") so the code still scans.`);
  }, [logo, level]);

  const name = ariaLabel ?? label ?? `${m.label}: ${value}`;
  const full = qr ? qr.size + margin * 2 : 1;
  // The logo's hole: whole modules, centred, odd so it sits on the middle module.
  const hole = qr && logo ? Math.max(3, Math.round((qr.size * Math.min(0.3, Math.max(0.1, logoSize))) / 2) * 2 + 1) : 0;
  const lo = qr ? (qr.size - hole) / 2 : 0;
  const skip = hole ? (x: number, y: number) => x >= lo - 1 && x < lo + hole + 1 && y >= lo - 1 && y < lo + hole + 1 : undefined;
  const d = useMemo(() => (qr ? qrPath(qr, margin, skip) : ""), [qr, margin, hole]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className={cx("qrcode", className)}
      data-status={status}
      aria-busy={status === "loading" || undefined}
      style={{ "--qr-size": `${size}px`, ...(color ? { "--qr-fg": color } : {}), ...(background ? { "--qr-bg": background } : {}), ...style } as CSSProperties}
      {...rest}
    >
      <svg
        className="qrcode-svg"
        role="img"
        aria-label={error ? m.tooLong : name}
        viewBox={`0 0 ${full} ${full}`}
        width={size}
        height={size}
        shapeRendering="crispEdges"
        data-version={qr?.version}
      >
        <rect className="qrcode-bg" width={full} height={full} />
        {d && <path className="qrcode-modules" d={d} />}
      </svg>
      {qr && logo && (
        <div className="qrcode-logo" style={{ "--qr-hole": `${(hole / full) * 100}%` } as CSSProperties}>{logo}</div>
      )}
      {error && <p className="qrcode-error">{m.tooLong}</p>}
      {status === "loading" && (
        <div className="qrcode-cover">
          <span className="spinner" role="progressbar" aria-label={m.loading} />
        </div>
      )}
      {status === "expired" && (
        <div className="qrcode-cover">
          <p className="qrcode-note">{m.expired}</p>
          {onRefresh && <button type="button" className="btn btn-secondary btn-sm" onClick={onRefresh}>{m.refresh}</button>}
        </div>
      )}
    </div>
  );
}
