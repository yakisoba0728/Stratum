import { useState } from "react";
import { AnimatedNumber, Button, Stat } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";

const FORMATS = {
  plain: { label: "숫자", format: undefined, code: undefined },
  currency: { label: "원화", format: { style: "currency", currency: "KRW" }, code: `{ style: "currency", currency: "KRW" }` },
  percent: { label: "퍼센트", format: { style: "percent", maximumFractionDigits: 1 }, code: `{ style: "percent", maximumFractionDigits: 1 }` },
  compact: { label: "줄임(만·억)", format: { notation: "compact" }, code: `{ notation: "compact" }` },
} satisfies Record<string, { label: string; format?: Intl.NumberFormatOptions; code?: string }>;
type FormatKey = keyof typeof FORMATS;

const controls = {
  animation: ctl.radio("animation", ["roll", "count"], "roll"),
  format: ctl.select("format", (Object.keys(FORMATS) as FormatKey[]).map((k) => ({ value: k, label: FORMATS[k].label })), "plain"),
  locale: ctl.select("locale", ["ko-KR", "en-US", "de-DE", "ar-EG"], "ko-KR", { description: "ar-EG는 아랍 숫자(٠–٩)로 굴러갑니다." }),
};

const START: Record<FormatKey, number> = { plain: 1280, currency: 12500000, percent: 0.237, compact: 48200 };
const STEPS: Record<FormatKey, [string, number][]> = {
  plain: [["+1", 1], ["+873", 873], ["−500", -500]],
  currency: [["+₩9,900", 9900], ["+₩1,250,000", 1250000], ["−₩3,000,000", -3000000]],
  percent: [["+0.1%p", 0.001], ["+12%p", 0.12], ["−20%p", -0.2]],
  compact: [["+800", 800], ["+125,000", 125000], ["−40,000", -40000]],
};

function PlayNumber({ v }: { v: Values<typeof controls> }) {
  const f = v.format as FormatKey;
  const [n, setN] = useState(START[f]);
  return (
    <div className="grid justify-items-center gap-4">
      <p className="text-display font-semibold">
        <AnimatedNumber value={n} animation={v.animation} format={FORMATS[f].format} locale={v.locale} />
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {STEPS[f].map(([label, d]) => (
          <Button key={label} size="sm" variant="secondary" onClick={() => setN((x) => Math.max(0, x + d))}>{label}</Button>
        ))}
      </div>
    </div>
  );
}

function ScoreExample() {
  const [score, setScore] = useState(72);
  return (
    <div className="grid justify-items-center gap-3">
      <p className="text-display font-semibold"><AnimatedNumber animation="count" value={score} /><span className="text-base text-text-hint"> 점</span></p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => setScore(98)}>98점으로</Button>
        <Button size="sm" variant="secondary" onClick={() => setScore(12)}>12점으로</Button>
      </div>
    </div>
  );
}

function CartExample() {
  const [qty, setQty] = useState(2);
  return (
    <div className="flex w-full max-w-sm flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-4 ring">
      <Stat>
        <Stat.Label>합계 ({qty}개)</Stat.Label>
        <Stat.Value className="text-title"><AnimatedNumber value={qty * 18900} format={{ style: "currency", currency: "KRW" }} /></Stat.Value>
      </Stat>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)} aria-label="하나 빼기">−</Button>
        <Button size="sm" variant="secondary" onClick={() => setQty((q) => q + 1)} aria-label="하나 더하기">+</Button>
      </div>
    </div>
  );
}

export default function AnimatedNumberPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="움직이는 숫자는 보조 기술과 복사에서 숨고, 화면 밖 사본이 최종값만 갖습니다. 동작 줄이기에서는 바로 바뀝니다."
        render={(v) => <PlayNumber key={v.format} v={v} />}
        code={(v) => {
          const f = FORMATS[v.format as FormatKey];
          return snippet(["AnimatedNumber"], `const [count, setCount] = useState(${START[v.format as FormatKey]});

${jsx("AnimatedNumber", {
            value: raw("count"), animation: unless(v.animation, "roll"), format: f.code ? raw(f.code) : undefined, locale: unless(v.locale, "ko-KR"),
          })}`);
        }}
      />

      <Examples>
        <Example
          title="세어 올라가는 점수 (count)"
          description="count는 숫자 전체가 이전 값에서 새 값까지 세어 가며 매 단계를 형식대로 씁니다. 자릿수가 크게 바뀌거나 단위가 붙은 값에 어울립니다."
          code={`const [score, setScore] = useState(72);

<p className="text-display font-semibold">
  <AnimatedNumber animation="count" value={score} />
  <span className="text-base text-text-hint"> 점</span>
</p>`}
        >
          <ScoreExample />
        </Example>

        <Example
          title="장바구니 합계"
          description="Stat.Value 안에 두면 지표가 바뀔 때 움직입니다. 자릿수가 늘면 새 자리는 0에서 굴러 들어옵니다."
          code={`<Stat>
  <Stat.Label>합계 ({qty}개)</Stat.Label>
  <Stat.Value className="text-title">
    <AnimatedNumber value={qty * 18900} format={{ style: "currency", currency: "KRW" }} />
  </Stat.Value>
</Stat>`}
        >
          <CartExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="AnimatedNumber"
          note="네이티브 <span>의 속성을 받습니다(children 제외). 서버 렌더와 첫 렌더는 최종값만 그려 하이드레이션이 일치합니다."
          rows={[
            { name: "value", type: "number", required: true, description: "보여 줄 값. 바뀌면 새 값으로 움직입니다." },
            { name: "locale", type: "string", default: '"ko-KR"', description: "Intl.NumberFormat의 로캘. 브라우저 로캘이 아니라 고정값이라 서버와 브라우저가 같은 글자를 씁니다." },
            { name: "format", type: "Intl.NumberFormatOptions", description: "통화·퍼센트·단위·줄임·소수 자릿수 등." },
            { name: "animation", type: '"roll" | "count"', default: '"roll"', description: "roll은 자리마다 0–9 바퀴가 굴러가고(일의 자리부터 차례로), count는 숫자 전체가 세어 갑니다." },
          ]}
        />
      </Props>
    </>
  );
}
