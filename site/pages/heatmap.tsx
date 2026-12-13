import { useState } from "react";
import { Heatmap, type HeatmapCell } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const T0 = Date.UTC(2026, 11, 14, 0, 0);
const hosts = ["web-1", "web-2", "web-3", "api-1", "api-2", "worker-1", "worker-2", "db-primary", "db-replica", "cache-1"];
// 10 hosts × 96 fifteen-minute buckets (a day).
const columns = Array.from({ length: 96 }, (_, i) => T0 + i * 15 * 6e4);
const values = hosts.map((h, r) => columns.map((_, c) => {
  if (h === "worker-2" && c >= 46 && c < 52) return null; // a gap in the metrics
  const wave = 40 + 30 * Math.sin((c / 96) * Math.PI * 2 - 1.2 + r * 0.4);
  const spike = h === "db-primary" && c > 66 && c < 72 ? 45 : 0;
  return Math.max(0, Math.min(100, Math.round(wave + spike + ((r * 7 + c * 13) % 11))));
}));
const days = tr(["월", "화", "수", "목", "금", "토", "일"], ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
const slots = tr(["0–6시", "6–12시", "12–18시", "18–24시"], ["0–6h", "6–12h", "12–18h", "18–24h"]);
const orders = days.map((_, d) => slots.map((_, s) => (d === 2 && s === 0 ? null : Math.round(20 + 80 * Math.sin(((s + 1) * Math.PI) / 5) * (d >= 5 ? 1.4 : 1)))));

const LABEL = tr("호스트별 CPU 사용률", "CPU by host");

const controls = {
  legend: ctl.bool("legend", true),
  cellHeight: ctl.number("cellHeight", 24, { min: 12, max: 40, step: 2 }),
  maxHeight: ctl.bool(tr("maxHeight 200", "maxHeight 200"), false, { description: tr("넘치면 세로로 스크롤하고, 시간 머리글은 위에 고정됩니다.", "Scrolls when taller; the time header stays put.") }),
};

function PickExample() {
  const [picked, setPicked] = useState<HeatmapCell | null>(null);
  return (
    <div className="grid w-full min-w-0 gap-3">
      <Heatmap label={tr("요일과 시간대별 주문 수", "Orders by day and time")} rows={days} columns={slots} values={orders} unit={tr("건", "orders")} cellHeight={32} onCellClick={setPicked} />
      <p className="text-sm text-text-hint" aria-live="polite">
        {picked ? `${picked.row.label} · ${picked.column} · ${picked.value ?? tr("값 없음", "No value")}` : tr("칸을 누르거나 Enter를 눌러 보세요.", "Click a cell or press Enter on it.")}
      </p>
    </div>
  );
}

export default function HeatmapPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr(
          "행(호스트) × 열(시간 구간) 격자. 값이 클수록 짙어지고(다크에서는 밝아지고), 값이 없는 칸은 빗금입니다. 격자에 초점을 두고 화살표 키로 칸을 옮기면 값을 읽어 줍니다. 칸 수천 개도 DOM에는 초점 칸 하나만 둡니다.",
          "Rows (hosts) × columns (time buckets). Higher values are darker (lighter in dark mode); cells without a value are hatched. Focus the grid and move with the arrow keys to hear each value. Even thousands of cells keep only the focused one in the DOM.",
        )}
        render={(v) => (
          <div className="w-full min-w-0">
            <Heatmap label={LABEL} rows={hosts} columns={columns} values={values} unit="percent" utc legend={v.legend} cellHeight={v.cellHeight} maxHeight={v.maxHeight ? 200 : undefined} />
          </div>
        )}
        code={(v) => snippet(["Heatmap"], jsx("Heatmap", {
          label: LABEL,
          rows: raw("hosts"),
          columns: raw("times"),
          values: raw("cpu"),
          unit: "percent",
          legend: v.legend ? undefined : raw("false"),
          cellHeight: unless(v.cellHeight, 24),
          maxHeight: v.maxHeight ? 200 : undefined,
        }))}
      />

      <Examples>
        <Example
          title={tr("범주 열, 칸 고르기", "Category columns, picking a cell")}
          description={tr("열은 시간(columnType=\"time\", 숫자·Date 열의 기본)이나 범주 글자입니다. onCellClick은 누르기와 Enter·Space 모두에서 불립니다.", "Columns are times (columnType=\"time\", the default for numbers and Dates) or category text. onCellClick fires on click and on Enter or Space.")}
          stage="fill"
          code={`<Heatmap
  label="${tr("요일과 시간대별 주문 수", "Orders by day and time")}"
  rows={${tr(`["월", "화", …]`, `["Mon", "Tue", …]`)}}
  columns={${tr(`["0–6시", "6–12시", "12–18시", "18–24시"]`, `["0–6h", "6–12h", "12–18h", "18–24h"]`)}}
  values={orders}
  unit="${tr("건", "orders")}"
  onCellClick={(cell) => setPicked(cell)}
/>`}
        >
          <PickExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Heatmap"
          note={tr("네이티브 속성은 바깥 <div>로 갑니다. 격자는 role=\"grid\"이고 탭 정지점은 하나입니다. 키: 화살표, Home/End, Ctrl+Home/End, PageUp/PageDown, Enter·Space, Esc.", "Native attributes go to the outer <div>. The grid is role=\"grid\" with one tab stop. Keys: arrows, Home/End, Ctrl+Home/End, PageUp/PageDown, Enter or Space, Esc.")}
          rows={[
            { name: "rows", type: "(string | { key, label })[]", required: true, description: tr("행 머리글.", "Row headers.") },
            { name: "columns", type: "(number | Date | string)[]", required: true, description: tr("열(시간 또는 범주).", "Columns (times or categories).") },
            { name: "values", type: "(number | null)[][]", required: true, description: tr("values[행][열]. null은 값 없음(빗금).", "values[row][column]; null is no value (hatched).") },
            { name: "columnType", type: '"time" | "band"', default: tr("열에서 추측", "guessed from columns"), description: tr("시간 열은 locale 눈금으로 씁니다.", "Time columns get locale ticks.") },
            { name: "domain", type: "[number, number]", default: tr("값의 최소·최대", "the values' min and max"), description: tr("색 척도의 범위.", "The colour scale's range.") },
            { name: "unit / formatValue", type: "ChartUnit / (v) => string", description: tr("툴팁·범례·알림의 값 글자.", "Value text in the tooltip, legend and announcements.") },
            { name: "formatColumn", type: "(column) => string", description: tr("열 이름 글자.", "Column name text.") },
            { name: "label / description", type: "string", description: tr("격자의 이름과 설명.", "The grid's name and description.") },
            { name: "cellHeight / minCellWidth", type: "number", default: "24 / 8", description: tr("칸 높이, 칸의 최소 너비(넘치면 가로 스크롤).", "Cell height; the narrowest a cell gets (then it scrolls sideways).") },
            { name: "maxHeight", type: "number", description: tr("넘치면 세로 스크롤, 머리글 고정.", "Scrolls vertically past it, headers stay.") },
            { name: "legend", type: "boolean", default: "true", description: tr("색 범례.", "The colour legend.") },
            { name: "utc / locale", type: "boolean / string", description: tr("시간 열의 표기.", "How time columns are written.") },
            { name: "onCellClick / onActiveCellChange", type: "(cell: HeatmapCell) => void", description: tr("칸을 고를 때, 초점 칸이 바뀔 때.", "When a cell is picked; when the focused cell moves.") },
          ]}
        />
      </Props>
    </>
  );
}
