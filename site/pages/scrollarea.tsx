import { ScrollArea } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const EVENTS = tr(
  ["김하나님이 보고서.pdf를 올렸습니다", "이도윤님이 디자인 리뷰를 옮겼습니다", "결제가 완료되었습니다", "박서연님이 팀에 합류했습니다", "배포 #482가 끝났습니다"],
  ["Hana uploaded report.pdf", "Doyun moved the design review", "Payment completed", "Seoyeon joined the team", "Deploy #482 finished"],
);
const items = (n: number) => Array.from({ length: n }, (_, i) => `${EVENTS[i % EVENTS.length]} · ${i + 1}`);

const controls = {
  type: ctl.radio("type", ["hover", "scroll", "auto", "always"], "hover"),
  edges: ctl.radio("edges", ["none", "fade", "shadow"], "none"),
  scrollbars: ctl.radio("scrollbars", ["vertical", "horizontal", "both"], "both"),
  rtl: rtlControl,
};

const COLUMNS = tr(["이름", "팀", "역할", "위치", "가입일", "최근 접속", "프로젝트", "상태"], ["Name", "Team", "Role", "Location", "Joined", "Last seen", "Project", "Status"]);

export default function ScrollAreaPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "스크롤은 브라우저 그대로(휠, 트랙패드, 터치 관성, 키보드, 찾기)이고, 막대만 내용 위에 얇게 그립니다. 나타나도 레이아웃이 밀리지 않습니다.",
          "Scrolling stays native (wheel, trackpad, touch momentum, keyboard, find in page); only thin bars are drawn over the content, so nothing shifts when they appear.",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <ScrollArea type={v.type} edges={v.edges} scrollbars={v.scrollbars} aria-label={tr("최근 활동", "Recent activity")} className="w-full max-w-md rounded-lg bg-surface ring" style={{ height: 240 }}>
              <ul className="grid" style={{ width: v.scrollbars === "vertical" ? undefined : 640 }}>
                {items(30).map((e) => <li key={e} className="border-b border-line px-4 py-2.5 text-sm whitespace-nowrap">{e}</li>)}
              </ul>
            </ScrollArea>
          </Dir>
        )}
        code={(v) => snippet(["ScrollArea"], dirCode(v.rtl, jsx("ScrollArea", {
          type: unless(v.type, "hover"), edges: unless(v.edges, "none"), scrollbars: unless(v.scrollbars, "both"),
          "aria-label": tr("최근 활동", "Recent activity"), style: raw("{ height: 240 }"),
        }, "…")))}
      />

      <Examples>
        <Example
          title={tr("최대 높이까지만", "Up to a max height")}
          description={tr("max-height만 주면 됩니다. 넘치지 않으면 막대도 Tab 자리도 없습니다.", "A max-height is enough. Without overflow there are no bars and no Tab stop.")}
          code={`<ScrollArea edges="fade" scrollbars="vertical" style={{ maxHeight: 200 }}>
  <ul>…</ul>
</ScrollArea>`}
        >
          <ScrollArea edges="fade" scrollbars="vertical" aria-label={tr("알림", "Notifications")} className="w-full max-w-sm rounded-lg bg-surface ring" style={{ maxHeight: 200 }}>
            <ul className="grid">{items(10).map((e) => <li key={e} className="px-4 py-2 text-sm">{e}</li>)}</ul>
          </ScrollArea>
        </Example>

        <Example
          title={tr("넓은 표", "A wide table")}
          description={tr("가로·세로로 넘치면 막대 둘이 모서리를 비켜 납니다. 가장자리 그림자는 더 있는 쪽에만 생깁니다.", "Overflowing both ways, the two bars leave the corner free. Edge shades show only where there is more.")}
          code={`<ScrollArea type="auto" edges="shadow" style={{ height: 220 }}>
  <table style={{ width: 1100 }}>…</table>
</ScrollArea>`}
        >
          <ScrollArea type="auto" edges="shadow" aria-label={tr("팀원", "Members")} className="w-full rounded-lg bg-surface ring" style={{ height: 220 }}>
            <table className="text-sm" style={{ width: 1100 }}>
              <thead><tr>{COLUMNS.map((c) => <th key={c} className="border-b border-line px-3 py-2 text-start font-semibold">{c}</th>)}</tr></thead>
              <tbody>{Array.from({ length: 12 }, (_, r) => <tr key={r}>{COLUMNS.map((c) => <td key={c} className="border-b border-line px-3 py-2 whitespace-nowrap">{c} {r + 1}</td>)}</tr>)}</tbody>
            </table>
          </ScrollArea>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="ScrollArea"
          note={tr("네이티브 속성은 바깥 <div>로, aria-label·aria-labelledby·tabIndex·onScroll은 스크롤하는 viewport로 갑니다. 이름을 주면 viewport가 region이 됩니다. 강제 색상 모드에서는 시스템 스크롤바가 돌아옵니다.", "Native attributes go to the outer <div>; aria-label, aria-labelledby, tabIndex and onScroll to the scrolling viewport, which becomes a region when named. Forced colours bring the system scrollbars back.")}
          rows={[
            { name: "type", type: '"hover" | "scroll" | "auto" | "always"', default: '"hover"', description: tr("막대가 보이는 때: 올려 둘 때·스크롤할 때 / 스크롤할 때만 / 넘칠 때 늘 / 언제나.", "When the bars show: on hover and scroll / only while scrolling / whenever it overflows / always.") },
            { name: "scrollbars", type: '"vertical" | "horizontal" | "both"', default: '"both"', description: tr("스크롤하는 방향. 다른 쪽은 잘립니다.", "Which ways it scrolls; the other is clipped.") },
            { name: "edges", type: '"none" | "fade" | "shadow"', default: '"none"', description: tr("더 있는 가장자리에 페이드 또는 그림자.", "A fade or a shade at edges with more beyond.") },
            { name: "scrollHideDelay", type: "number", default: "600", description: tr("멈춘 뒤 막대가 남는 시간(ms).", "How long the bars stay after scrolling stops (ms).") },
            { name: "viewportRef", type: "Ref<HTMLDivElement>", description: tr("스크롤하는 요소(위치 읽기·쓰기).", "The scrolling element (read or set the position).") },
          ]}
        />
      </Props>
    </>
  );
}
