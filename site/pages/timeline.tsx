import { useState } from "react";
import { Button, RelativeTime, Timeline } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const STEPS = tr(
  [["주문 접수", "결제를 확인했습니다."], ["상품 준비", "물류 센터에서 포장 중입니다."], ["배송 시작", "송파 터미널을 떠났습니다."], ["배송 완료", "문 앞에 두고 사진을 보내 드립니다."]],
  [["Order placed", "Payment confirmed."], ["Packing", "Being packed at the warehouse."], ["Shipped", "Left the Oakland hub."], ["Delivered", "Left at the door, with a photo."]],
);
const AGO = [180, 95, 12];
const ago = (min: number) => new Date(Date.now() - min * 60_000);

const controls = {
  active: ctl.number("active", 2, { min: 0, max: 4, step: 1, description: tr("현재 항목. 4는 모두 완료.", "The current item. 4 means all done.") }),
  align: ctl.radio("align", ["start", "alternate"], "start"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  pending: ctl.bool(tr("마지막 항목 pending", "last item pending"), false),
  rtl: rtlControl,
};

const Truck = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" /></svg>;

function Stepping() {
  const [step, setStep] = useState(1);
  return (
    <div className="grid w-full max-w-md gap-4">
      <Timeline active={step} aria-label={tr("배송 현황", "Delivery")}>
        {STEPS.map(([title, body], i) => <Timeline.Item key={title} title={title} time={i < 3 ? <RelativeTime date={ago(AGO[i]!)} /> : undefined}>{body}</Timeline.Item>)}
      </Timeline>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>{tr("이전 단계", "Back")}</Button>
        <Button size="sm" variant="secondary" disabled={step === 4} onClick={() => setStep((s) => s + 1)}>{tr("다음 단계", "Next")}</Button>
        <Button size="sm" variant="secondary" onClick={() => setStep(4)}>{tr("모두 완료", "All done")}</Button>
      </div>
    </div>
  );
}

export default function TimelinePage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("active까지 선이 차오르고(여러 칸은 차례로), 뒤로 가면 더 빨리 비웁니다.", "The line fills up to active (several segments one after another) and empties faster going back.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full max-w-lg">
              <Timeline active={v.active} align={v.align} size={v.size} aria-label={tr("배송 현황", "Delivery")}>
                {STEPS.map(([title, body], i) => (
                  <Timeline.Item key={title} title={title} time={i < 3 ? <RelativeTime date={ago(AGO[i]!)} /> : undefined} icon={i === 2 ? <Truck /> : undefined} pending={v.pending && i === 3}>{body}</Timeline.Item>
                ))}
              </Timeline>
            </div>
          </Dir>
        )}
        code={(v) => snippet(["Timeline", "RelativeTime"], dirCode(v.rtl, jsx("Timeline", {
          active: v.active, align: unless(v.align, "start"), size: unless(v.size, "md"), "aria-label": tr("배송 현황", "Delivery"),
        }, [
          jsx("Timeline.Item", { title: STEPS[0]![0], time: raw("<RelativeTime date={placedAt} />") }, STEPS[0]![1]),
          jsx("Timeline.Item", { title: STEPS[1]![0], time: raw("<RelativeTime date={packedAt} />") }, STEPS[1]![1]),
          jsx("Timeline.Item", { title: STEPS[2]![0], time: raw("<RelativeTime date={shippedAt} />"), icon: raw("<TruckIcon />") }, STEPS[2]![1]),
          jsx("Timeline.Item", { title: STEPS[3]![0], pending: v.pending }, STEPS[3]![1]),
        ])))}
      />

      <Examples>
        <Example
          title={tr("단계 옮기기", "Moving along")}
          description={tr("active를 바꾸면 선이 그 자리까지 차오르거나 비워집니다. 현재 항목은 aria-current입니다.", "Change active and the line fills or empties up to it. The current item has aria-current.")}
          code={`const [step, setStep] = useState(1);

<Timeline active={step} aria-label="${tr("배송 현황", "Delivery")}">
  <Timeline.Item title="${STEPS[0]![0]}" time={<RelativeTime date={placedAt} />}>${STEPS[0]![1]}</Timeline.Item>
  …
</Timeline>`}
        >
          <Stepping />
        </Example>

        <Example
          title={tr("활동 기록 (톤)", "Activity log (tones)")}
          description={tr("active가 없으면 모두 지난 일입니다. tone으로 점 색을 고릅니다.", "Without active, every item is a past event. tone picks the dot's colour.")}
          code={`<Timeline size="sm" aria-label="${tr("계정 활동", "Account activity")}">
  <Timeline.Item title="${tr("비밀번호를 바꿨습니다", "Password changed")}" time="09:12" tone="warning" />
  <Timeline.Item title="${tr("새 기기에서 로그인", "New sign-in")}" time="${tr("어제 22:40", "Yesterday 22:40")}" tone="danger">iPhone</Timeline.Item>
  <Timeline.Item title="${tr("계정을 만들었습니다", "Account created")}" time="${tr("2025년 3월 2일", "Mar 2, 2025")}" tone="neutral" />
</Timeline>`}
        >
          <div className="w-full max-w-sm">
            <Timeline size="sm" aria-label={tr("계정 활동", "Account activity")}>
              <Timeline.Item title={tr("비밀번호를 바꿨습니다", "Password changed")} time="09:12" tone="warning" />
              <Timeline.Item title={tr("새 기기에서 로그인", "New sign-in")} time={tr("어제 22:40", "Yesterday 22:40")} tone="danger">iPhone</Timeline.Item>
              <Timeline.Item title={tr("계정을 만들었습니다", "Account created")} time={tr("2025년 3월 2일", "Mar 2, 2025")} tone="neutral" />
            </Timeline>
          </div>
        </Example>

        <Example
          title={tr("양쪽 교대", "Alternating sides")}
          description={tr("align=\"alternate\"는 선을 가운데에 두고 항목을 번갈아 놓습니다. 시간은 맞은편에 옵니다. 560px보다 좁으면 한쪽으로 모입니다.", "align=\"alternate\" puts the line in the middle and alternates items, the time across from each. Narrower than 560px it falls back to one side.")}
          stage="fill"
          code={`<Timeline align="alternate" active={2}>
  <Timeline.Item title="${tr("기획 확정", "Scope agreed")}" time="${tr("3월 4일", "Mar 4")}" />
  <Timeline.Item title="${tr("디자인 시안", "Design drafts")}" time="${tr("3월 18일", "Mar 18")}" />
  <Timeline.Item title="${tr("개발", "Build")}" time="${tr("4월 1일", "Apr 1")}" />
  <Timeline.Item title="${tr("출시", "Launch")}" pending />
</Timeline>`}
        >
          <div className="w-full">
            <Timeline align="alternate" active={2}>
              <Timeline.Item title={tr("기획 확정", "Scope agreed")} time={tr("3월 4일", "Mar 4")} />
              <Timeline.Item title={tr("디자인 시안", "Design drafts")} time={tr("3월 18일", "Mar 18")} />
              <Timeline.Item title={tr("개발", "Build")} time={tr("4월 1일", "Apr 1")} />
              <Timeline.Item title={tr("출시", "Launch")} pending />
            </Timeline>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Timeline"
          note={tr("네이티브 속성은 <ol>로 갑니다.", "Native attributes go to the <ol>.")}
          rows={[
            { name: "active", type: "number", description: tr("현재 항목. 앞은 완료, 뒤는 예정, 선은 여기까지 찹니다. 없으면 모두 지난 일.", "The current item: done before it, upcoming after, the line filled up to it. Without it, all past.") },
            { name: "align", type: '"start" | "alternate"', default: '"start"', description: tr("선을 시작 쪽에, 또는 가운데에 두고 양쪽 교대(560px 미만은 start).", "The line at the start, or in the middle with alternating sides (start under 560px).") },
            { name: "size", type: '"sm" | "md"', default: '"md"', description: tr("점과 글자 크기.", "Dot and text size.") },
          ]}
        />
        <PropsTable
          title="Timeline.Item"
          note={tr("네이티브 속성은 <li>로 갑니다.", "Native attributes go to the <li>.")}
          rows={[
            { name: "title", type: "ReactNode", description: tr("무슨 일인지.", "What happened.") },
            { name: "time", type: "ReactNode", description: tr("언제. 글자, <time>, RelativeTime.", "When: text, a <time>, or RelativeTime.") },
            { name: "children", type: "ReactNode", description: tr("제목 아래 설명.", "The description under the title.") },
            { name: "icon", type: "ReactNode", description: tr("점 대신 아이콘(24px 고리 안).", "An icon in place of the dot (in a 24px ring).") },
            { name: "tone", type: '"accent" | "success" | "warning" | "danger" | "neutral"', default: '"accent"', description: tr("점 색.", "The dot's colour.") },
            { name: "pending", type: "boolean", default: "false", description: tr("아직 정해지지 않은 항목: 점선 점과 선, 제목 뒤에 \"대기 중\"을 읽음.", "Not scheduled yet: a dashed dot and line, \"Pending\" read after the title.") },
            { name: "pendingLabel", type: "string", default: tr('"대기 중"', '"Pending"'), description: tr("pending일 때 읽는 낱말.", "The word read for a pending item.") },
          ]}
        />
      </Props>
    </>
  );
}
