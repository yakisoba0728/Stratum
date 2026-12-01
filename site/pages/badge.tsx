import { Badge, Button } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  tone: ctl.select("tone", ["neutral", "accent", "success", "warning", "danger"], "neutral"),
  dot: ctl.bool("dot"),
  count: ctl.bool("count"),
  label: ctl.text("내용", "검토 대기", { when: (v) => !v.count }),
  n: ctl.number("숫자 (children)", 128, { min: 0, max: 9999, step: 1, when: (v) => !!v.count }),
  max: ctl.number("max", 99, { min: 0, max: 999, step: 1, when: (v) => !!v.count, description: "숫자가 이보다 크면 \"{max}+\"." }),
};

const invoices = [
  { month: "2026년 11월", amount: "₩432,000", status: <Badge tone="success" dot>결제됨</Badge> },
  { month: "2026년 10월", amount: "₩414,000", status: <Badge tone="danger" dot>실패</Badge> },
  { month: "2026년 9월", amount: "₩414,000", status: <Badge tone="warning" dot>재시도 중</Badge> },
];

export default function BadgePage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => (v.count
          ? <Badge tone={v.tone} dot={v.dot} count max={v.max}>{v.n}</Badge>
          : <Badge tone={v.tone} dot={v.dot}>{v.label}</Badge>)}
        code={(v) => snippet(["Badge"], v.count
          ? jsx("Badge", { tone: unless(v.tone, "neutral"), dot: v.dot, count: true, max: v.max }, `{${v.n}}`)
          : jsx("Badge", { tone: unless(v.tone, "neutral"), dot: v.dot }, v.label))}
      />

      <Examples>
        <Example
          title="청구서 상태"
          description="dot은 색 말고 모양으로도 상태를 알립니다."
          code={`<ul className="grid w-full max-w-md divide-y rounded-lg bg-surface ring">
  {invoices.map((it) => (
    <li key={it.month} className="flex items-center gap-3 px-4 py-3">
      <span className="flex-1 truncate text-sm font-medium">{it.month}</span>
      <span className="font-mono text-sm text-text-hint">{it.amount}</span>
      {it.status /* <Badge tone="success" dot>결제됨</Badge> */}
    </li>
  ))}
</ul>`}
        >
          <ul className="grid w-full max-w-md divide-y rounded-lg bg-surface ring">
            {invoices.map((it) => (
              <li key={it.month} className="flex items-center gap-3 px-4 py-3">
                <span className="flex-1 truncate text-sm font-medium">{it.month}</span>
                <span className="font-mono text-sm text-text-hint max-sm:hidden">{it.amount}</span>
                {it.status}
              </li>
            ))}
          </ul>
        </Example>

        <Example
          title="개수 배지"
          description="max를 넘는 숫자는 &quot;99+&quot;처럼 줄입니다."
          code={`<div className="flex flex-wrap items-center gap-3">
  <Button variant="secondary" icon={<InboxIcon />}>
    받은 편지함 <Badge tone="accent" count>12</Badge>
  </Button>
  <Button variant="secondary" icon={<BellIcon />}>
    알림 <Badge count max={99}>{unread}</Badge> {/* 128 → "99+" */}
  </Button>
</div>`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" icon={I.inbox}>받은 편지함 <Badge tone="accent" count>12</Badge></Button>
            <Button variant="secondary" icon={I.bell}>알림 <Badge count max={99}>{128}</Badge></Button>
          </div>
        </Example>

        <Example
          title="역할 표시"
          description="강조할 필요 없는 정보는 tone 없이 neutral로."
          code={`<p className="flex flex-wrap items-center gap-2">
  <span className="font-medium">김하늘</span>
  <Badge>관리자</Badge>
  <Badge tone="accent">소유자</Badge>
</p>`}
        >
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-medium">김하늘</span>
            <Badge>관리자</Badge>
            <Badge tone="accent">소유자</Badge>
          </p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Badge"
          note="네이티브 <span>의 속성을 받습니다. 넘치는 글자는 말줄임으로 자릅니다."
          rows={[
            { name: "tone", type: '"neutral" | "accent" | "success" | "warning" | "danger"', default: '"neutral"', description: "neutral은 회색 채움, 나머지는 옅은 바탕에 같은 색 글자." },
            { name: "dot", type: "boolean", description: "앞에 tone 색 점(상태 표시)." },
            { name: "count", type: "boolean", description: "숫자용 둥근 알약(고정폭 숫자)." },
            { name: "max", type: "number", description: "숫자 children이 이보다 크면 \"{max}+\". 글자 children에는 무시됩니다." },
          ]}
        />
      </Props>
    </>
  );
}
