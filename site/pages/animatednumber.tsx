import { useState } from "react";
import { AnimatedNumber, Button, Stat } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { tr } from "../lib/i18n";

// The currency demo is won in Korean and dollars in English.
const CUR = tr("KRW", "USD");
const FORMATS = {
  plain: { label: tr("숫자", "Number"), format: undefined, code: undefined },
  currency: { label: tr("원화", "Currency (USD)"), format: { style: "currency", currency: CUR }, code: `{ style: "currency", currency: "${CUR}" }` },
  percent: { label: tr("퍼센트", "Percent"), format: { style: "percent", maximumFractionDigits: 1 }, code: `{ style: "percent", maximumFractionDigits: 1 }` },
  compact: { label: tr("줄임(만·억)", "Compact (K, M)"), format: { notation: "compact" }, code: `{ notation: "compact" }` },
} satisfies Record<string, { label: string; format?: Intl.NumberFormatOptions; code?: string }>;
type FormatKey = keyof typeof FORMATS;

const controls = {
  animation: ctl.radio("animation", ["roll", "count"], "roll"),
  format: ctl.select("format", (Object.keys(FORMATS) as FormatKey[]).map((k) => ({ value: k, label: FORMATS[k].label })), "plain"),
  locale: ctl.select("locale", ["ko-KR", "en-US", "de-DE", "ar-EG"], tr("ko-KR", "en-US"), { description: tr("ar-EG는 아랍 숫자(٠–٩)로 굴러갑니다.", "ar-EG rolls in Arabic-Indic digits (٠–٩).") }),
};

const START: Record<FormatKey, number> = { plain: 1280, currency: tr(12500000, 12500), percent: 0.237, compact: 48200 };
const STEPS: Record<FormatKey, [string, number][]> = {
  plain: [["+1", 1], ["+873", 873], ["−500", -500]],
  currency: tr<[string, number][]>([["+₩9,900", 9900], ["+₩1,250,000", 1250000], ["−₩3,000,000", -3000000]], [["+$9.90", 9.9], ["+$1,250", 1250], ["−$3,000", -3000]]),
  percent: [[tr("+0.1%p", "+0.1 pt"), 0.001], [tr("+12%p", "+12 pt"), 0.12], [tr("−20%p", "−20 pt"), -0.2]],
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
      <p className="text-display font-semibold"><AnimatedNumber animation="count" value={score} /><span className="text-base text-text-hint">{tr(" 점", " pts")}</span></p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => setScore(98)}>{tr("98점으로", "Set to 98")}</Button>
        <Button size="sm" variant="secondary" onClick={() => setScore(12)}>{tr("12점으로", "Set to 12")}</Button>
      </div>
    </div>
  );
}

const PRICE = tr(18900, 18.9);

function CartExample() {
  const [qty, setQty] = useState(2);
  return (
    <div className="flex w-full max-w-sm flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-4 ring">
      <Stat>
        <Stat.Label>{tr(`합계 (${qty}개)`, `Total (${qty} items)`)}</Stat.Label>
        <Stat.Value className="text-title"><AnimatedNumber value={qty * PRICE} format={{ style: "currency", currency: CUR }} /></Stat.Value>
      </Stat>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)} aria-label={tr("하나 빼기", "Remove one")}>−</Button>
        <Button size="sm" variant="secondary" onClick={() => setQty((q) => q + 1)} aria-label={tr("하나 더하기", "Add one")}>+</Button>
      </div>
    </div>
  );
}

export default function AnimatedNumberPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("스크린 리더와 복사에는 최종값만 갑니다. 동작 줄이기에서는 바로 바뀝니다.", "Screen readers and copying get only the final value. With reduced motion it changes instantly.")}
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
          title={tr("세어 올라가는 점수 (count)", "Counting score (count)")}
          description={tr("자릿수가 크게 바뀌거나 단위가 붙은 값에 어울립니다.", "Suits values with a unit or a big change in digits.")}
          code={`const [score, setScore] = useState(72);

<p className="text-display font-semibold">
  <AnimatedNumber animation="count" value={score} />
  <span className="text-base text-text-hint">${tr(" 점", " pts")}</span>
</p>`}
        >
          <ScoreExample />
        </Example>

        <Example
          title={tr("장바구니 합계", "Cart total")}
          description={tr("자릿수가 늘면 새 자리는 0에서 굴러 들어옵니다.", "When a digit is added, it rolls in from 0.")}
          code={`<Stat>
  <Stat.Label>${tr("합계 ({qty}개)", "Total ({qty} items)")}</Stat.Label>
  <Stat.Value className="text-title">
    <AnimatedNumber value={qty * ${PRICE}} format={{ style: "currency", currency: "${CUR}" }} />
  </Stat.Value>
</Stat>`}
        >
          <CartExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="AnimatedNumber"
          note={tr("네이티브 <span> 속성을 받습니다(children 제외). 첫 렌더는 최종값만 그려 하이드레이션이 맞습니다.", "Takes native <span> attributes (except children). The first render draws only the final value, so hydration matches.")}
          rows={[
            { name: "value", type: "number", required: true, description: tr("보여 줄 값. 바뀌면 움직입니다.", "The value to show. Animates when it changes.") },
            { name: "locale", type: "string", default: tr('LocaleProvider, 없으면 "ko-KR"', 'LocaleProvider, else "ko-KR"'), description: tr("Intl.NumberFormat 로캘. 고정값이라 서버와 브라우저 출력이 같습니다.", "Intl.NumberFormat locale. Fixed, so server and browser output match.") },
            { name: "format", type: "Intl.NumberFormatOptions", description: tr("Intl.NumberFormat 옵션(통화, 퍼센트 등).", "Intl.NumberFormat options (currency, percent, and so on).") },
            { name: "animation", type: '"roll" | "count"', default: '"roll"', description: tr("roll은 자리마다 0–9가 굴러가고, count는 숫자 전체를 세어 갑니다.", "roll spins 0–9 in each digit; count counts the whole number up or down.") },
          ]}
        />
      </Props>
    </>
  );
}
