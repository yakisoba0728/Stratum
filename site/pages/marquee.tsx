import type { CSSProperties } from "react";
import { Marquee } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const LOGOS = tr(["하늘페이", "도윤물류", "서연랩스", "민준푸드", "예린스튜디오", "지우모빌리티"], ["Northwind", "Contoso", "Fabrikam", "Tailspin", "Litware", "Adventure Works"]);
const Logo = ({ name }: { name: string }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border bg-surface px-3 py-2 text-sm font-medium">
    <span className="inline-block h-4 w-4 rounded bg-surface-2" aria-hidden />
    {name}
  </span>
);

const controls = {
  speed: ctl.number("speed", 40, { min: 10, max: 200, step: 10, description: tr("초당 px.", "Pixels per second.") }),
  gap: ctl.number("gap", 32, { min: 0, max: 96, step: 8 }),
  reverse: ctl.bool("reverse", false),
  fade: ctl.bool("fade", false),
  pauseOnHover: ctl.bool("pauseOnHover", true),
  controls: ctl.bool("controls", true),
  rtl: rtlControl,
};

export default function MarqueePage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("내용을 필요한 만큼 반복해 이음매 없이 흐릅니다. 복사본은 aria-hidden·inert라 내용은 한 번만 읽히고 탭으로도 한 번만 지나갑니다. 동작 줄이기에서는 멈추고 스크롤됩니다. 장식에 가까운 내용에만 쓰세요(제때 읽어야 하는 내용은 안 됩니다).", "The content repeats as often as needed and flows without a seam. Copies are aria-hidden and inert, so the content is read and tabbed through once. Under reduced motion it stands still and scrolls. Keep it for decoration-grade content, nothing that must be read in time.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full">
              <Marquee aria-label={tr("고객사", "Customers")} speed={v.speed} gap={v.gap} reverse={v.reverse} fade={v.fade} pauseOnHover={v.pauseOnHover} controls={v.controls}>
                {LOGOS.map((n) => <Logo key={n} name={n} />)}
              </Marquee>
            </div>
          </Dir>
        )}
        code={(v) => snippet(["Marquee"], dirCode(v.rtl, jsx("Marquee", {
          "aria-label": tr("고객사", "Customers"),
          speed: unless(v.speed, 40),
          gap: unless(v.gap, 32),
          reverse: v.reverse,
          fade: v.fade,
          pauseOnHover: v.pauseOnHover ? undefined : raw("false"),
          controls: v.controls ? undefined : raw("false"),
        }, "{logos.map((l) => <Logo key={l.id} {...l} />)}")))}
      />

      <Examples>
        <Example
          title={tr("세로", "Vertical")}
          description={tr("세로 띠는 --marquee-height(기본 160px) 높이입니다.", "A vertical band is --marquee-height tall (160px by default).")}
          code={`<Marquee orientation="vertical" gap={12} speed={24} style={{ "--marquee-height": "120px" }}>
  {events.map((e) => <span key={e}>{e}</span>)}
</Marquee>`}
        >
          <div className="w-full max-w-xs">
            <Marquee aria-label={tr("오늘 일정", "Today")} orientation="vertical" gap={12} speed={24} style={{ "--marquee-height": "120px" } as CSSProperties}>
              {tr(["09:30 주간 회의", "11:00 결제 리뷰", "14:00 인터뷰", "16:30 배포"], ["09:30 Weekly sync", "11:00 Payments review", "14:00 Interview", "16:30 Release"]).map((e) => <span key={e} className="text-sm">{e}</span>)}
            </Marquee>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Marquee"
          note={tr("네이티브 속성은 바깥 <div>로 갑니다. 무엇이 흐르는지 aria-label로 이름을 주세요.", "Native attributes go to the outer <div>. Name what runs past with aria-label.")}
          rows={[
            { name: "children", type: "ReactNode", description: tr("흐를 내용.", "The content.") },
            { name: "speed", type: "number", default: "40", description: tr("초당 px. 한 바퀴 시간은 내용 길이를 따릅니다.", "Pixels per second; a lap's time follows the content's length.") },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("흐르는 방향.", "Which way it runs.") },
            { name: "reverse", type: "boolean", default: "false", description: tr("반대로. RTL은 가로 띠를 이미 뒤집습니다.", "The other way. RTL already mirrors a horizontal band.") },
            { name: "gap", type: "number", default: "32", description: tr("반복 사이 간격(px).", "Space between repeats, in px.") },
            { name: "fade", type: "boolean", default: "false", description: tr("양 끝을 흐리게.", "Fades both edges.") },
            { name: "pauseOnHover", type: "boolean", default: "true", description: tr("포인터나 포커스가 있으면 멈춤.", "Pauses for the pointer and for focus.") },
            { name: "paused · defaultPaused · onPausedChange", type: "boolean", default: "false", description: tr("멈춤 상태.", "Whether it's stopped.") },
            { name: "controls", type: "boolean", default: "true", description: tr("멈춤 버튼(WCAG 2.2.2).", "The pause button (WCAG 2.2.2).") },
            { name: "pauseLabel · playLabel", type: "string", default: tr('"움직임 멈춤" · "움직임 재생"', '"Pause motion" · "Play motion"'), description: tr("버튼 이름.", "The button's names.") },
          ]}
        />
      </Props>
    </>
  );
}
