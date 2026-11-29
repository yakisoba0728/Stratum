import { useRef, type CSSProperties } from "react";
import { Button, Reveal, useReveal } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  stagger: ctl.bool("stagger", true, { description: "자식마다 차례로(reveal-group). 끄면 블록 하나로(reveal)." }),
  count: ctl.number("카드 수", 4, { min: 1, max: 8 }),
  gap: ctl.number("--reveal-stagger (ms)", 64, { min: 0, max: 400, step: 16, description: "자식 사이 시차. 기본 64ms(동작 줄이기에서는 0)." }),
};

const cards = [
  [I.calendar, "일정 자동 정리"], [I.file, "파일 한곳에"], [I.bell, "필요한 알림만"], [I.card, "결제와 영수증"],
  [I.users, "팀원 초대"], [I.lock, "안전한 보관"], [I.zap, "빠른 검색"], [I.chart, "주간 보고"],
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
        <Button size="sm" variant="secondary" icon={I.refresh} onClick={() => replay(ref.current)}>다시 재생</Button>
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
      <h3 className="text-title font-semibold">절반이 보이면 떠오릅니다</h3>
      <p className="text-text-hint">useReveal이 돌려주는 ref를 아무 요소에나 붙이고, 그 요소에 reveal(또는 reveal-group) 클래스를 줍니다.</p>
    </div>
  );
}

export default function RevealPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description="Reveal은 처음 그릴 때 화면 아래에 있던 것만 숨겼다가, 스크롤해 들어오면 한 번 떠오르게 합니다. 이 미리보기는 처음부터 화면 안이라 숨지 않으니, '다시 재생'으로 같은 입장을 다시 봅니다."
        render={(v) => <PlaygroundDemo key={`${v.stagger}-${v.count}`} stagger={v.stagger} count={v.count} gap={v.gap} />}
        code={(v) => snippet(["Reveal"], jsx("Reveal", {
          as: "ul", stagger: v.stagger, className: "feature-grid feature-grid-3",
          style: v.gap === 64 ? undefined : raw(`{{ "--reveal-stagger": "${v.gap}ms" }}`),
        }, `<li className="feature">…</li>\n<li className="feature">…</li>`))}
      />

      <Examples>
        <Example
          title="스크롤해서 보기"
          description="이 예시는 페이지를 처음 열 때 화면 아래에 있으므로 실제로 숨었다가, 스크롤해 들어오면 카드가 차례로 떠오릅니다. 이미 화면 안에 있거나 위에 있던 것, 스크립트 없이·동작 줄이기에서는 그냥 보입니다."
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
                <p className="feature-description">opacity와 작은 이동만, --reveal-stagger 간격으로.</p>
              </li>
            ))}
          </Reveal>
        </Example>

        <Example
          title="훅으로 아무 요소에나"
          description="useReveal(options)은 ref 콜백을 돌려줍니다. threshold는 요소가 얼마나 보여야 시작할지(0–1), rootMargin은 IntersectionObserver의 여백입니다."
          stage="fill"
          code={`function Callout() {
  const ref = useReveal<HTMLDivElement>({ threshold: 0.5 });
  return <div ref={ref} className="reveal">…</div>;
}`}
        >
          <HookExample />
        </Example>

        <Example
          title="따로 떨어진 블록의 순서"
          description="자식이 아닌 블록끼리 차례를 정하려면 각 요소에 --reveal-i를 줍니다(0부터, --reveal-stagger를 곱한 만큼 늦게 시작)."
          stage="fill"
          code={`<div className="grid gap-4 md:grid-cols-3">
  {["가볍게", "차례로", "한 번만"].map((t, i) => (
    <Reveal key={t} className="feature feature-card" style={{ "--reveal-i": i }}>…</Reveal>
  ))}
</div>`}
        >
          <div className="grid gap-4 md:grid-cols-3">
            {["가볍게", "차례로", "한 번만"].map((t, i) => (
              <Reveal key={t} className="feature feature-card" style={{ "--reveal-i": i } as CSSProperties}>
                <h3 className="feature-title">{t}</h3>
                <p className="feature-description">{i + 1}번째로 떠오릅니다.</p>
              </Reveal>
            ))}
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Reveal"
          note="<div>의 속성(ref 포함)도 받습니다. 붙이는 클래스는 reveal 또는 reveal-group이고, 숨김·입장은 data-reveal=&quot;hidden&quot; | &quot;shown&quot; 속성과 CSS가 맡습니다. 입장이 끝나면 속성을 지웁니다."
          rows={[
            { name: "stagger", type: "boolean", description: "직접 자식마다 차례로(reveal-group, --reveal-stagger 간격). 처음 12개까지 순서가 매겨집니다." },
            { name: "as", type: '"div" | "section" | "article" | "header" | "footer" | "ul" | "ol" | "li" | "figure"', default: '"div"', description: "그릴 요소." },
            { name: "threshold", type: "number", default: "0.15", description: "얼마나 보여야 시작할지(0–1). 화면보다 큰 요소는 화면의 그만큼이 차면." },
            { name: "rootMargin", type: "string", default: '"0px 0px -8% 0px"', description: "IntersectionObserver 여백. 기본은 아래 가장자리보다 조금 먼저." },
          ]}
        />
        <PropsTable
          title="useReveal"
          note="useReveal<T extends Element = HTMLElement>(options?: RevealOptions): (el: T | null) => (() => void) | undefined"
          rows={[
            { name: "options.threshold", type: "number", default: "0.15", description: "Reveal과 같습니다." },
            { name: "options.rootMargin", type: "string", default: '"0px 0px -8% 0px"', description: "Reveal과 같습니다." },
            { name: "반환값", type: "ref 콜백", description: "요소에 붙이면 그 자리에서 준비하고, 떼면 되돌립니다. 요소에는 reveal 또는 reveal-group 클래스를 줍니다." },
          ]}
        />
        <PropsTable
          title="CSS 변수"
          rows={[
            { name: "--reveal-stagger", type: "<time>", default: "64ms", description: "자식 사이 시차(동작 줄이기에서는 0ms)." },
            { name: "--reveal-i", type: "<integer>", description: "순서 직접 정하기. reveal-group의 자식은 자동으로 0–11." },
            { name: "--drop", type: "<length>", default: "12px", description: "떠오르는 거리(모션 토큰, 동작 줄이기에서는 0)." },
          ]}
        />
      </Props>
    </>
  );
}
