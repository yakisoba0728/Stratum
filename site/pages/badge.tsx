import { Badge, Button } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";

const controls = {
  tone: ctl.select("tone", ["neutral", "accent", "success", "warning", "danger"], "neutral"),
  dot: ctl.bool("dot"),
  count: ctl.bool("count"),
  label: ctl.text(tr("내용", "Content"), tr("검토 대기", "In review"), { when: (v) => !v.count }),
  n: ctl.number(tr("숫자 (children)", "Number (children)"), 128, { min: 0, max: 9999, step: 1, when: (v) => !!v.count }),
  max: ctl.number("max", 99, { min: 0, max: 999, step: 1, when: (v) => !!v.count, description: tr("숫자가 이보다 크면 \"{max}+\".", "Above this, shows \"{max}+\".") }),
};

const invoices = [
  { month: tr("2026년 11월", "November 2026"), amount: tr("₩432,000", "$432.00"), status: <Badge tone="success" dot>{tr("결제됨", "Paid")}</Badge> },
  { month: tr("2026년 10월", "October 2026"), amount: tr("₩414,000", "$414.00"), status: <Badge tone="danger" dot>{tr("실패", "Failed")}</Badge> },
  { month: tr("2026년 9월", "September 2026"), amount: tr("₩414,000", "$414.00"), status: <Badge tone="warning" dot>{tr("재시도 중", "Retrying")}</Badge> },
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
          title={tr("청구서 상태", "Invoice status")}
          description={tr("dot은 색 말고 모양으로도 상태를 알립니다.", "The dot signals status by shape, not just color.")}
          code={`<ul className="grid w-full max-w-md divide-y rounded-lg bg-surface ring">
  {invoices.map((it) => (
    <li key={it.month} className="flex items-center gap-3 px-4 py-3">
      <span className="flex-1 truncate text-sm font-medium">{it.month}</span>
      <span className="font-mono text-sm text-text-hint">{it.amount}</span>
      {it.status /* <Badge tone="success" dot>${tr("결제됨", "Paid")}</Badge> */}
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
          title={tr("개수 배지", "Count badges")}
          description={tr("max를 넘는 숫자는 \"99+\"처럼 줄입니다.", "Numbers past max shorten to \"99+\".")}
          code={`<div className="flex flex-wrap items-center gap-3">
  <Button variant="secondary" icon={<InboxIcon />}>
    ${tr("받은 편지함", "Inbox")} <Badge tone="accent" count>12</Badge>
  </Button>
  <Button variant="secondary" icon={<BellIcon />}>
    ${tr("알림", "Notifications")} <Badge count max={99}>{unread}</Badge> {/* 128 → "99+" */}
  </Button>
</div>`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" icon={I.inbox}>{tr("받은 편지함", "Inbox")} <Badge tone="accent" count>12</Badge></Button>
            <Button variant="secondary" icon={I.bell}>{tr("알림", "Notifications")} <Badge count max={99}>{128}</Badge></Button>
          </div>
        </Example>

        <Example
          title={tr("역할 표시", "Roles")}
          description={tr("강조할 필요 없는 정보는 tone 없이 neutral로.", "Information that needs no emphasis stays neutral, with no tone.")}
          code={`<p className="flex flex-wrap items-center gap-2">
  <span className="font-medium">${tr("김하늘", "Olivia Chen")}</span>
  <Badge>${tr("관리자", "Admin")}</Badge>
  <Badge tone="accent">${tr("소유자", "Owner")}</Badge>
</p>`}
        >
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{tr("김하늘", "Olivia Chen")}</span>
            <Badge>{tr("관리자", "Admin")}</Badge>
            <Badge tone="accent">{tr("소유자", "Owner")}</Badge>
          </p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Badge"
          note={tr("네이티브 <span>의 속성을 받습니다. 넘치는 글자는 말줄임으로 자릅니다.", "Takes native <span> attributes. Overflowing text is truncated with an ellipsis.")}
          rows={[
            { name: "tone", type: '"neutral" | "accent" | "success" | "warning" | "danger"', default: '"neutral"', description: tr("neutral은 회색 채움, 나머지는 옅은 바탕에 같은 색 글자.", "neutral is a gray fill; the others are a pale tint with matching text.") },
            { name: "dot", type: "boolean", description: tr("앞에 tone 색 점(상태 표시).", "A leading dot in the tone color (status).") },
            { name: "count", type: "boolean", description: tr("숫자용 둥근 알약(고정폭 숫자).", "A rounded pill for numbers (tabular digits).") },
            { name: "max", type: "number", description: tr("숫자 children이 이보다 크면 \"{max}+\". 글자 children에는 무시됩니다.", "Numeric children above this show \"{max}+\". Ignored for text children.") },
          ]}
        />
      </Props>
    </>
  );
}
