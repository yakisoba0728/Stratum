import { useRef, type CSSProperties } from "react";
import { Button, Reveal, useReveal } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";

const controls = {
  stagger: ctl.bool("stagger", true, { description: tr("자식마다 차례로(reveal-group). 끄면 블록 하나로(reveal).", "One child after another (reveal-group). Off: one block (reveal).") }),
  count: ctl.number(tr("카드 수", "Cards"), 4, { min: 1, max: 8 }),
  gap: ctl.number("--reveal-stagger (ms)", 64, { min: 0, max: 400, step: 16, description: tr("자식 사이 시차. 기본 64ms(동작 줄이기에서는 0).", "Delay between children. 64ms by default (0 with reduced motion).") }),
};

const cards = [
  [I.calendar, tr("일정 자동 정리", "Auto-organized schedule")], [I.file, tr("파일 한곳에", "Files in one place")], [I.bell, tr("필요한 알림만", "Only the alerts you need")], [I.card, tr("결제와 영수증", "Billing and receipts")],
  [I.users, tr("팀원 초대", "Team invites")], [I.lock, tr("안전한 보관", "Secure storage")], [I.zap, tr("빠른 검색", "Fast search")], [I.chart, tr("주간 보고", "Weekly reports")],
] as const;

/** Plays the entrance again on the element Reveal armed: the same attribute and CSS the scroll would trigger. */
function replay(el: HTMLElement | null) {
  if (!el) return;
  el.setAttribute("data-reveal", "hidden");
  void el.offsetWidth;
  el.setAttribute("data-reveal", "shown");
}

function PlaygroundDemo({ stagger, count, gap }: { stagger: boolean; count: number; gap: number }) {
  const ref = useRef<HTMLUListElement>(null);
  return (
    <div className="grid w-full gap-4">
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" icon={I.refresh} onClick={() => replay(ref.current)}>{tr("다시 재생", "Replay")}</Button>
      </div>
      <Reveal
        ref={ref}
        as="ul"
        stagger={stagger}
        className="feature-grid"
        style={{ "--reveal-stagger": `${gap}ms`, gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))" } as CSSProperties}
      >
        {cards.slice(0, count).map(([icon, t]) => (
          <li key={t} className="feature feature-card">
            <span className="icon-tile icon-tile-sm">{icon}</span>
            <h3 className="feature-title text-base">{t}</h3>
          </li>
        ))}
      </Reveal>
    </div>
  );
}

function HookExample() {
  const ref = useReveal<HTMLDivElement>({ threshold: 0.5 });
  return (
    <div ref={ref} className="reveal grid w-full gap-2 rounded-lg border bg-surface p-6">
      <h3 className="text-title font-semibold">{tr("절반이 보이면 떠오릅니다", "Rises once half of it is visible")}</h3>
      <p className="text-text-hint">{tr("useReveal이 돌려주는 ref를 아무 요소에나 붙이고, 그 요소에 reveal(또는 reveal-group) 클래스를 줍니다.", "Attach the ref useReveal returns to any element, and give that element the reveal (or reveal-group) class.")}</p>
    </div>
  );
}

const STEPS = tr(["가볍게", "차례로", "한 번만"], ["Lightly", "In order", "Only once"]);

export default function RevealPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("처음에 화면 아래에 있던 것만 숨깁니다. '다시 재생'을 눌러 보세요.", "Only what starts below the screen is hidden. Press “Replay”.")}
        render={(v) => <PlaygroundDemo key={`${v.stagger}-${v.count}`} stagger={v.stagger} count={v.count} gap={v.gap} />}
        code={(v) => snippet(["Reveal"], jsx("Reveal", {
          as: "ul", stagger: v.stagger, className: "feature-grid feature-grid-3",
          style: v.gap === 64 ? undefined : raw(`{{ "--reveal-stagger": "${v.gap}ms" }}`),
        }, `<li className="feature">…</li>\n<li className="feature">…</li>`))}
      />

      <Examples>
        <Example
          title={tr("스크롤해서 보기", "Scroll to see it")}
          description={tr("이 예시는 실제로 숨었다가 떠오릅니다. 동작 줄이기에서는 그냥 보입니다.", "This example really hides and rises into view. With reduced motion, it's just there.")}
          stage="fill"
          code={`<Reveal stagger as="ul" className="feature-grid feature-grid-3">
  <li className="feature feature-card">…</li>
  <li className="feature feature-card">…</li>
  <li className="feature feature-card">…</li>
</Reveal>`}
        >
          <Reveal stagger as="ul" className="feature-grid feature-grid-3">
            {cards.slice(0, 3).map(([icon, t]) => (
              <li key={t} className="feature feature-card">
                <span className="icon-tile">{icon}</span>
                <h3 className="feature-title">{t}</h3>
                <p className="feature-description">{tr("opacity와 작은 이동만, --reveal-stagger 간격으로.", "Just opacity and a small move, --reveal-stagger apart.")}</p>
              </li>
            ))}
          </Reveal>
        </Example>

        <Example
          title={tr("훅으로 아무 요소에나", "Any element, with the hook")}
          description={tr("useReveal은 ref 콜백을 돌려줍니다.", "useReveal returns a ref callback.")}
          stage="fill"
          code={`function Callout() {
  const ref = useReveal<HTMLDivElement>({ threshold: 0.5 });
  return <div ref={ref} className="reveal">…</div>;
}`}
        >
          <HookExample />
        </Example>

        <Example
          title={tr("따로 떨어진 블록의 순서", "Ordering separate blocks")}
          description={tr("떨어진 블록끼리는 --reveal-i로 순서를 줍니다(0부터).", "Give separate blocks their order with --reveal-i (from 0).")}
          stage="fill"
          code={`<div className="grid gap-4 md:grid-cols-3">
  {[${STEPS.map((s) => `"${s}"`).join(", ")}].map((t, i) => (
    <Reveal key={t} className="feature feature-card" style={{ "--reveal-i": i }}>…</Reveal>
  ))}
</div>`}
        >
          <div className="grid gap-4 md:grid-cols-3">
            {STEPS.map((t, i) => (
              <Reveal key={t} className="feature feature-card" style={{ "--reveal-i": i } as CSSProperties}>
                <h3 className="feature-title">{t}</h3>
                <p className="feature-description">{tr(`${i + 1}번째로 떠오릅니다.`, `Rises ${["first", "second", "third"][i]}.`)}</p>
              </Reveal>
            ))}
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Reveal"
          note={tr("<div>의 속성(ref 포함)을 받습니다. 숨김과 입장은 data-reveal 속성과 CSS가 맡습니다.", "Takes <div> attributes (ref included). The data-reveal attribute and CSS handle hiding and the entrance.")}
          rows={[
            { name: "stagger", type: "boolean", description: tr("직접 자식마다 차례로(reveal-group). 순서는 처음 12개만.", "Each direct child in turn (reveal-group). Only the first 12 are ordered.") },
            { name: "as", type: '"div" | "section" | "article" | "header" | "footer" | "ul" | "ol" | "li" | "figure"', default: '"div"', description: tr("그릴 요소.", "The element to render.") },
            { name: "threshold", type: "number", default: "0.15", description: tr("얼마나 보여야 시작할지(0–1). 화면보다 큰 요소는 화면의 그만큼이 차면.", "How much must be visible to start (0–1). For elements taller than the screen, that share of the screen.") },
            { name: "rootMargin", type: "string", default: '"0px 0px -8% 0px"', description: tr("IntersectionObserver 여백. 기본은 아래 가장자리보다 조금 먼저.", "The IntersectionObserver margin. By default, a little before the bottom edge.") },
          ]}
        />
        <PropsTable
          title="useReveal"
          note="useReveal<T extends Element = HTMLElement>(options?: RevealOptions): (el: T | null) => (() => void) | undefined"
          rows={[
            { name: "options.threshold", type: "number", default: "0.15", description: tr("Reveal과 같습니다.", "Same as Reveal.") },
            { name: "options.rootMargin", type: "string", default: '"0px 0px -8% 0px"', description: tr("Reveal과 같습니다.", "Same as Reveal.") },
            { name: tr("반환값", "Returns"), type: tr("ref 콜백", "ref callback"), description: tr("요소에 붙입니다. 요소에는 reveal이나 reveal-group 클래스를 줍니다.", "Attach it to an element, and give that element the reveal or reveal-group class.") },
          ]}
        />
        <PropsTable
          title={tr("CSS 변수", "CSS variables")}
          rows={[
            { name: "--reveal-stagger", type: "<time>", default: "64ms", description: tr("자식 사이 시차(동작 줄이기에서는 0ms).", "Delay between children (0ms with reduced motion).") },
            { name: "--reveal-i", type: "<integer>", description: tr("순서 직접 정하기. reveal-group의 자식은 자동으로 0–11.", "Sets the order by hand. reveal-group children get 0–11 automatically.") },
            { name: "--drop", type: "<length>", default: "12px", description: tr("떠오르는 거리(모션 토큰, 동작 줄이기에서는 0).", "How far it rises (a motion token; 0 with reduced motion).") },
          ]}
        />
      </Props>
    </>
  );
}
