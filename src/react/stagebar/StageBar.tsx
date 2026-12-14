import {
  Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type ComponentProps, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from "react";
import { cx } from "../internal/cx.js";
import { inlineStep } from "../internal/direction.js";
import { useMergedRefs } from "../internal/refs.js";
import { useIntlLocale, useMessages } from "../locale/LocaleProvider.js";
import { durationTicks, formatDuration, numberFormat } from "../chart/units.js";
import { chartMessages } from "../chart/messages.js";
import { stageBarMessages } from "./messages.js";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface StageBarStage {
  key: string;
  label: string;
  /** The stage's usual worst case (95th percentile), in ms: a mark on every bar, and the bar is flagged past it. */
  p95?: number;
  /** A palette slot (1–8) or a CSS colour. Default: the stage's place in `stages`. */
  color?: number | string;
}

export interface StageBarRun {
  id: string;
  label: string;
  /**
   * The stages this run went through: `start` is ms from the run's start (default: right after the previous stage
   * ended, so a plain sequence needs only durations); `duration` in ms, or null for a stage that didn't run.
   */
  stages: { key: string; start?: number; duration: number | null }[];
}

export interface StageBarSegment {
  run: StageBarRun;
  stage: StageBarStage;
  runIndex: number;
  /** ms from the run's start. */
  start: number;
  duration: number;
  /** ms past the stage's p95, or null when within it (or it has none). */
  over: number | null;
  /** Share of the run's summed stage time, 0–1. */
  share: number;
}

export interface StageBarProps extends Omit<ComponentProps<"div">, "children"> {
  stages: StageBarStage[];
  runs: StageBarRun[];
  /**
   * "waterfall" (default): each stage at its start and length on one time axis, runs stacked. "ratio": each run as one
   * full-width line split by each stage's share, no axis (a summary for a table cell or a card).
   */
  variant?: "waterfall" | "ratio";
  /** The axis' end in ms. Default: the longest run (or p95 mark), rounded up. */
  domain?: number;
  label?: string;
  description?: string;
  /** The key of stage colours and p95s. Default true. */
  legend?: boolean;
  /** The "Show as table" button. Default true. */
  table?: boolean;
  /** Each run's total at the end of its name. Default true. */
  totals?: boolean;
  /** Duration text everywhere (axis ticks keep one unit). Default: ms, s or min, in the locale. */
  formatDuration?: (ms: number) => string;
  locale?: string;
  onSegmentClick?: (segment: StageBarSegment) => void;
  onActiveSegmentChange?: (segment: StageBarSegment | null) => void;
  renderTooltip?: (segment: StageBarSegment) => ReactNode;
}

const colorOf = (s: StageBarStage, i: number) => {
  if (typeof s.color === "string") return s.color;
  const slot = s.color ?? i + 1;
  return slot >= 1 && slot <= 8 ? `var(--chart-${slot})` : "var(--chart-other)";
};

const AlertIcon = () => (
  <svg className="stagebar-alert" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M8 1.8 15 14H1z" fill="var(--color-danger)" stroke="var(--color-surface)" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M8 6v3.6M8 11.6v.2" stroke="var(--color-surface)" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * Where a run's time went, stage by stage: each stage a bar at its start and length (a waterfall), several runs
 * stacked on one axis, with each stage's p95 marked. A stage past its p95 is flagged three ways: the overrun hatched in
 * the danger tone, a warning icon, and its name says "over p95 by +320ms". Arrow keys walk the stages, up and down to
 * the same stage in another run; a table view lists every number.
 */
export function StageBar(props: StageBarProps) {
  const {
    stages, runs, variant = "waterfall", domain, label, description, legend = true, table = true, totals = true,
    formatDuration: fmtProp, locale: localeProp, onSegmentClick, onActiveSegmentChange, renderTooltip,
    className, ref, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby, ...rest
  } = props;
  const sm = useMessages(stageBarMessages), chart = useMessages(chartMessages);
  const locale = useIntlLocale(localeProp);
  const uid = useId();
  const fmt = fmtProp ?? ((ms: number) => formatDuration(ms, { locale }));
  const pctFmt = (v: number) => numberFormat(locale, { style: "percent", maximumFractionDigits: v < 0.1 ? 1 : 0 }).format(v);
  const ratio = variant === "ratio";

  // ——— Layout: each run's segments in time order, with starts filled in ———
  const stageIndex = useMemo(() => new Map(stages.map((s, i) => [s.key, i])), [stages]);
  const laid = useMemo(() => runs.map((run, runIndex) => {
    let cursor = 0;
    const segs: StageBarSegment[] = [];
    for (const st of run.stages) {
      const i = stageIndex.get(st.key);
      if (i === undefined || st.duration == null || !Number.isFinite(st.duration)) continue;
      const stage = stages[i]!;
      const start = st.start ?? cursor;
      const duration = Math.max(0, st.duration);
      cursor = start + duration;
      const over = stage.p95 != null && duration > stage.p95 ? duration - stage.p95 : null;
      segs.push({ run, stage, runIndex, start, duration, over, share: 0 });
    }
    const sum = segs.reduce((a, s) => a + s.duration, 0);
    for (const s of segs) s.share = sum > 0 ? s.duration / sum : 0;
    segs.sort((a, b) => a.start - b.start || (stageIndex.get(a.stage.key)! - stageIndex.get(b.stage.key)!));
    const end = segs.reduce((a, s) => Math.max(a, s.start + s.duration), 0);
    return { run, segs, end, sum };
  }), [runs, stages, stageIndex]);

  const longest = Math.max(1, ...laid.map((r) => Math.max(r.end, ...r.segs.map((s) => (s.stage.p95 != null ? s.start + s.stage.p95 : 0)))));
  const axis = useMemo(() => durationTicks(domain ?? longest, 6, { locale }), [domain, longest, locale]);
  const max = domain ?? axis.max;
  const pos = (ms: number) => `${Math.min(100, (ms / max) * 100)}%`;

  // ——— Roving focus over segments ———
  const [active, setActive] = useState<{ r: number; s: number } | null>(null);
  const [tip, setTip] = useState<{ r: number; s: number; by: "pointer" | "keyboard" } | null>(null);
  const firstRun = laid.findIndex((r) => r.segs.length);
  const tab = active && laid[active.r]?.segs[active.s] ? active : firstRun >= 0 ? { r: firstRun, s: 0 } : null;
  const els = useRef(new Map<string, HTMLElement>());
  const keyOf = (r: number, s: number) => `${r}:${s}`;
  const focusAfter = useRef<string | null>(null);
  useIsoLayoutEffect(() => {
    if (!focusAfter.current) return;
    els.current.get(focusAfter.current)?.focus();
    focusAfter.current = null;
  });
  const segAt = (p: { r: number; s: number } | null) => (p ? laid[p.r]?.segs[p.s] : undefined);
  const go = (r: number, s: number) => {
    setActive({ r, s });
    setTip({ r, s, by: "keyboard" });
    focusAfter.current = keyOf(r, s);
    onActiveSegmentChange?.(laid[r]!.segs[s]!);
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const cur = tab;
    if (!cur) return;
    const k = e.key;
    if (k === "Escape") {
      if (tip) { e.preventDefault(); setTip(null); }
      return;
    }
    const row = laid[cur.r]!.segs;
    const step = inlineStep(k, e.currentTarget);
    let next: { r: number; s: number } | null = null;
    if (step) next = row[cur.s + step] ? { r: cur.r, s: cur.s + step } : null;
    else if (k === "Home") next = e.ctrlKey || e.metaKey ? (firstRun >= 0 ? { r: firstRun, s: 0 } : null) : { r: cur.r, s: 0 };
    else if (k === "End") {
      if (e.ctrlKey || e.metaKey) {
        const r = laid.findLastIndex((x) => x.segs.length);
        next = r >= 0 ? { r, s: laid[r]!.segs.length - 1 } : null;
      } else next = { r: cur.r, s: row.length - 1 };
    } else if (k === "ArrowDown" || k === "ArrowUp") {
      const dir = k === "ArrowDown" ? 1 : -1;
      const key = row[cur.s]!.stage.key;
      for (let r = cur.r + dir; r >= 0 && r < laid.length; r += dir) {
        const segs = laid[r]!.segs;
        if (!segs.length) continue;
        const same = segs.findIndex((x) => x.stage.key === key);
        next = { r, s: same >= 0 ? same : Math.min(cur.s, segs.length - 1) };
        break;
      }
    } else return;
    e.preventDefault();
    if (next) go(next.r, next.s);
  };

  // ——— Tooltip position ———
  const rootEl = useRef<HTMLDivElement>(null);
  const merged = useMergedRefs(rootEl, ref);
  const [tipPos, setTipPos] = useState<{ left: number; top: number; side: "start" | "end" } | null>(null);
  const tipSeg = segAt(tip);
  useIsoLayoutEffect(() => {
    const el = tip && els.current.get(keyOf(tip.r, tip.s));
    if (!el || !rootEl.current) return setTipPos(null);
    const root = rootEl.current.getBoundingClientRect(), b = el.getBoundingClientRect();
    const left = b.left + b.width / 2 - root.left;
    setTipPos({ left, top: b.bottom - root.top + 6, side: left > root.width * 0.65 ? "start" : "end" });
  }, [tip, variant]);

  // ——— Text ———
  const segName = (s: StageBarSegment) => [
    `${s.stage.label}: ${fmt(s.duration)}`,
    ratio ? pctFmt(s.share) : `${sm.start} +${fmt(s.start)}`,
    s.over != null ? sm.overP95(formatDuration(s.over, { locale, signed: true })) : s.stage.p95 != null ? sm.ofP95(pctFmt(s.duration / s.stage.p95)) : null,
  ].filter(Boolean).join(", ");
  const [tableOpen, setTableOpen] = useState(false);
  const name = ariaLabelledby ? undefined : ariaLabel ?? label;
  const hintId = `${uid}-hint`, descId = `${uid}-desc`;
  const empty = laid.every((r) => r.segs.length === 0);

  return (
    <div ref={merged} className={cx("stagebar", className)} data-variant={variant} {...rest}>
      {legend && stages.length > 0 && (
        <ul className="stagebar-legend" aria-label={chart.legend}>
          {stages.map((s, i) => (
            <li key={s.key} className="stagebar-key">
              <span className="chart-swatch" style={{ "--series": colorOf(s, i) } as CSSProperties} aria-hidden="true" />
              <span>{s.label}</span>
              {s.p95 != null && <span className="stagebar-key-p95"><span className="stagebar-key-mark" aria-hidden="true" />{sm.p95} {fmt(s.p95)}</span>}
            </li>
          ))}
        </ul>
      )}

      <div
        className="stagebar-plot"
        role="group"
        aria-roledescription={sm.roledescription}
        aria-label={name}
        aria-labelledby={ariaLabelledby}
        aria-describedby={cx(description ? descId : undefined, empty ? undefined : hintId, ariaDescribedby) || undefined}
        tabIndex={empty ? 0 : undefined}
        onKeyDown={onKeyDown}
      >
        {!ratio && (
          <div className="stagebar-axis" aria-hidden="true">
            <span />
            <div className="stagebar-ticks">
              {axis.ticks.filter((t) => t <= max).map((t) => (
                <span key={t} className="stagebar-tick" data-edge={t === 0 ? "start" : t >= max ? "end" : undefined} style={{ insetInlineStart: pos(t) }}>{axis.format(t)}</span>
              ))}
            </div>
          </div>
        )}
        <div className="stagebar-rows">
          {!ratio && (
            <div className="stagebar-grid" aria-hidden="true">
              {axis.ticks.filter((t) => t <= max).map((t) => <span key={t} style={{ insetInlineStart: pos(t) }} />)}
            </div>
          )}
          {laid.map((r, ri) => (
            <div key={r.run.id} className="stagebar-run" role="group" aria-label={totals ? `${r.run.label}, ${sm.total} ${fmt(r.end)}` : r.run.label}>
              <div className="stagebar-run-head" aria-hidden="true">
                <span className="stagebar-run-label">{r.run.label}</span>
                {totals && <span className="stagebar-run-total">{fmt(r.end)}</span>}
              </div>
              <div className="stagebar-track">
                {(() => {
                  let acc = 0;
                  return r.segs.map((s, si) => {
                    const i = stageIndex.get(s.stage.key)!;
                    const left = ratio ? `${acc * 100}%` : pos(s.start);
                    const width = ratio ? `${s.share * 100}%` : `${Math.min(100, (s.duration / max) * 100)}%`;
                    acc += s.share;
                    const isTab = tab?.r === ri && tab.s === si;
                    const common = {
                      ref: (el: HTMLElement | null) => { if (el) els.current.set(keyOf(ri, si), el); else els.current.delete(keyOf(ri, si)); },
                      className: "stagebar-seg",
                      "data-stage": s.stage.key,
                      "data-over": s.over != null ? "" : undefined,
                      "data-active": active?.r === ri && active.s === si ? "" : undefined,
                      tabIndex: isTab ? 0 : -1,
                      "aria-label": segName(s),
                      style: { insetInlineStart: left, width, "--series": colorOf(s.stage, i), "--p95": s.over != null ? `${(s.stage.p95! / s.duration) * 100}%` : undefined } as CSSProperties,
                      onFocus: () => { setActive({ r: ri, s: si }); setTip((t) => (t?.r === ri && t.s === si ? t : { r: ri, s: si, by: "keyboard" })); },
                      onBlur: () => setTip((t) => (t?.by === "keyboard" ? null : t)),
                      onPointerEnter: (e: ReactPointerEvent) => e.pointerType !== "touch" && setTip({ r: ri, s: si, by: "pointer" }),
                      onPointerLeave: () => setTip((t) => (t?.by === "pointer" && t.r === ri && t.s === si ? null : t)),
                    };
                    const inner = (
                      <>
                        {s.over != null && <span className="stagebar-overrun" aria-hidden="true" />}
                        <span className="stagebar-seg-label" aria-hidden="true">{ratio ? pctFmt(s.share) : fmt(s.duration)}</span>
                        {s.over != null && <AlertIcon />}
                      </>
                    );
                    return (
                      <Fragment key={s.stage.key + si}>
                        {onSegmentClick
                          ? <button type="button" {...common} onClick={() => onSegmentClick(s)}>{inner}</button>
                          : <span role="img" {...common}>{inner}</span>}
                        {!ratio && s.stage.p95 != null && <span className="stagebar-p95" aria-hidden="true" style={{ insetInlineStart: pos(s.start + s.stage.p95) }} />}
                      </Fragment>
                    );
                  });
                })()}
              </div>
            </div>
          ))}
          {empty && <p className="stagebar-empty">{sm.empty}</p>}
        </div>
      </div>

      {tipSeg && tipPos && (
        <div className="chart-tooltip stagebar-tooltip" aria-hidden="true" data-side={tipPos.side} style={{ left: tipPos.left, top: tipPos.top }}>
          {renderTooltip ? renderTooltip(tipSeg) : (
            <>
              <div className="chart-tooltip-title">{tipSeg.run.label}</div>
              <div className="chart-tooltip-row">
                <span className="chart-swatch" style={{ "--series": colorOf(tipSeg.stage, stageIndex.get(tipSeg.stage.key)!) } as CSSProperties} />
                <span className="chart-tooltip-label">{tipSeg.stage.label}</span>
                <span className="chart-tooltip-value">{fmt(tipSeg.duration)}</span>
              </div>
              <div className="chart-tooltip-note">{ratio ? `${sm.share} ${pctFmt(tipSeg.share)}` : `${sm.start} +${fmt(tipSeg.start)}`}</div>
              {tipSeg.stage.p95 != null && (
                <div className="chart-tooltip-note" data-tone={tipSeg.over != null ? "danger" : undefined}>
                  {sm.ofP95(pctFmt(tipSeg.duration / tipSeg.stage.p95))}
                  {tipSeg.over != null && ` · ${sm.overP95(formatDuration(tipSeg.over, { locale, signed: true }))}`}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {table && !empty && (
        <>
          <div className="chart-footer">
            <button type="button" className="chart-table-toggle" aria-expanded={tableOpen} aria-controls={tableOpen ? `${uid}-table` : undefined} onClick={() => setTableOpen((o) => !o)}>
              {tableOpen ? chart.hideTable : chart.showTable}
            </button>
          </div>
          {tableOpen && (
            <div className="chart-table-wrap" id={`${uid}-table`}>
              <table className="chart-table">
                {name && <caption>{name}</caption>}
                <thead>
                  <tr>
                    <th scope="col">{sm.run}</th>
                    {stages.map((s) => <th key={s.key} scope="col">{s.label}</th>)}
                    <th scope="col">{sm.total}</th>
                  </tr>
                </thead>
                <tbody>
                  {laid.map((r) => (
                    <tr key={r.run.id}>
                      <th scope="row">{r.run.label}</th>
                      {stages.map((st) => {
                        const s = r.segs.find((x) => x.stage.key === st.key);
                        return (
                          <td key={st.key} data-over={s?.over != null ? "" : undefined}>
                            {s ? fmt(s.duration) : "–"}
                            {s?.over != null && <span className="stagebar-table-over"> ({sm.overP95(formatDuration(s.over, { locale, signed: true }))})</span>}
                          </td>
                        );
                      })}
                      <td>{fmt(r.end)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {description && <p id={descId} className="chart-sr">{description}</p>}
      <p id={hintId} className="chart-sr">{sm.hint}</p>
    </div>
  );
}
