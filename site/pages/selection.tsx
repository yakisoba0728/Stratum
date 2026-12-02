import { useState } from "react";
import { Badge, Button, Checkbox, CheckboxGroup, Radio, RadioGroup, Switch, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  kind: ctl.select(tr("컴포넌트", "Component"), [
    { value: "checkbox", label: "Checkbox" },
    { value: "switch", label: "Switch" },
    { value: "checkboxgroup", label: "CheckboxGroup" },
    { value: "radiogroup", label: "RadioGroup" },
  ], "checkbox"),
  label: ctl.text("label", tr("주간 요약 메일 받기", "Get the weekly digest"), { when: (v) => v.kind === "checkbox" || v.kind === "switch" }),
  groupLabel: ctl.text("label", tr("내보낼 파일", "Files to export"), { when: (v) => v.kind === "checkboxgroup" || v.kind === "radiogroup" }),
  description: ctl.text("description", tr("매주 월요일 오전 9시에 보냅니다.", "Sent every Monday at 9 AM.")),
  error: ctl.text("error", ""),
  indeterminate: ctl.bool("indeterminate", false, { when: (v) => v.kind === "checkbox" }),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind === "switch" }),
  labelPosition: ctl.radio("labelPosition", ["end", "start"], "end", { when: (v) => v.kind === "switch" }),
  selectAll: ctl.bool("selectAll", true, { when: (v) => v.kind === "checkboxgroup" }),
  showCount: ctl.bool("showCount", true, { when: (v) => v.kind === "checkboxgroup" }),
  orientation: ctl.radio("orientation", ["vertical", "horizontal"], "vertical", { when: (v) => v.kind === "checkboxgroup" || v.kind === "radiogroup" }),
  required: ctl.bool("required", false, { when: (v) => v.kind === "radiogroup" }),
  disabled: ctl.bool("disabled"),
};
type V = { [K in keyof typeof controls]: (typeof controls)[K]["default"] };

const FILES = [["report", tr("월간 보고서.pdf", "Monthly report.pdf")], ["invoices", tr("청구서 묶음.zip", "Invoices.zip")], ["members", tr("팀원 목록.csv", "Members.csv")], ["audit", tr("감사 기록.json", "Audit log.json")]] as const;
const PLANS = [["free", "Free"], ["team", "Team"], ["business", "Business"]] as const;

function render(v: V) {
  const text = { description: v.description || undefined, error: v.error || undefined };
  switch (v.kind) {
    case "switch":
      return <Switch label={v.label} {...text} size={v.size} labelPosition={v.labelPosition} disabled={v.disabled} defaultChecked />;
    case "checkboxgroup":
      return (
        <CheckboxGroup label={v.groupLabel} {...text} selectAll={v.selectAll} showCount={v.showCount} orientation={v.orientation} defaultValue={["report"]}>
          {FILES.map(([value, label]) => <Checkbox key={value} value={value} label={label} disabled={v.disabled && value === "audit"} />)}
        </CheckboxGroup>
      );
    case "radiogroup":
      return (
        <RadioGroup label={v.groupLabel} {...text} orientation={v.orientation} required={v.required}>
          {PLANS.map(([value, label]) => <Radio key={value} value={value} label={label} disabled={v.disabled && value === "business"} />)}
        </RadioGroup>
      );
    default:
      return <Checkbox label={v.label} {...text} indeterminate={v.indeterminate} disabled={v.disabled} />;
  }
}

function code(v: V) {
  const text = { description: v.description || undefined, error: v.error || undefined };
  switch (v.kind) {
    case "switch":
      return snippet(["Switch"], jsx("Switch", { label: v.label, ...text, size: unless(v.size, "md"), labelPosition: unless(v.labelPosition, "end"), disabled: v.disabled, defaultChecked: true }));
    case "checkboxgroup":
      return snippet(["Checkbox", "CheckboxGroup"], jsx("CheckboxGroup", {
        label: v.groupLabel, ...text, selectAll: v.selectAll, showCount: v.showCount ? undefined : { raw: "false" }, orientation: unless(v.orientation, "vertical"), defaultValue: { raw: '["report"]' },
      }, FILES.map(([value, label]) => jsx("Checkbox", { value, label, disabled: v.disabled && value === "audit" }))));
    case "radiogroup":
      return snippet(["Radio", "RadioGroup"], jsx("RadioGroup", { label: v.groupLabel, ...text, orientation: unless(v.orientation, "vertical"), required: v.required },
        PLANS.map(([value, label]) => jsx("Radio", { value, label, disabled: v.disabled && value === "business" }))));
    default:
      return snippet(["Checkbox"], jsx("Checkbox", { label: v.label, ...text, indeterminate: v.indeterminate, disabled: v.disabled }));
  }
}

const NOTIFY = [
  ["comment", tr("새 댓글", "New comments"), tr("내가 참여한 작업에 댓글이 달리면", "When someone comments on your tasks")],
  ["schedule", tr("일정 변경", "Schedule changes"), tr("회의나 마감이 옮겨지면", "When a meeting or deadline moves")],
  ["billing", tr("결제 알림", "Billing alerts"), tr("청구서가 나오거나 결제에 실패하면", "When an invoice is issued or a payment fails")],
] as const;

function NotifyExample() {
  const [on, setOn] = useState<Record<string, boolean>>({ comment: true, schedule: false, billing: true });
  return (
    <div className="grid w-full max-w-md divide-y rounded-lg bg-surface ring">
      {NOTIFY.map(([key, label, hint]) => (
        <Switch
          key={key}
          className="px-4 py-3"
          label={label}
          description={hint}
          labelPosition="start"
          checked={on[key]}
          onCheckedChange={(c) => {
            setOn((s) => ({ ...s, [key]: c }));
            toast(tr(`${label} 알림을 ${c ? "켰습니다" : "껐습니다"}`, `${label}: ${c ? "on" : "off"}`));
          }}
        />
      ))}
    </div>
  );
}

function PermissionsExample() {
  const [value, setValue] = useState<string[]>(["read", "comment"]);
  return (
    <div className="grid w-full max-w-sm gap-2">
      <CheckboxGroup label={tr("편집자 권한", "Editor permissions")} selectAll={tr("모든 권한", "All permissions")} value={value} onValueChange={setValue}>
        <Checkbox value="read" label={tr("프로젝트 보기", "View projects")} />
        <Checkbox value="comment" label={tr("댓글 달기", "Comment")} />
        <Checkbox value="edit" label={tr("작업 편집", "Edit tasks")} />
        <Checkbox value="invite" label={tr("팀원 초대", "Invite members")} after={<Badge tone="accent">Team</Badge>} />
        <Checkbox value="billing" label={tr("결제 관리", "Manage billing")} description={tr("소유자만 바꿀 수 있습니다.", "Only the owner can change this.")} disabled />
      </CheckboxGroup>
      <p className="font-mono text-xs text-text-hint">value: {JSON.stringify(value)}</p>
    </div>
  );
}

function PlanExample() {
  return (
    <form
      className="grid w-full max-w-md gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        toast(tr(`${d.get("plan")} 요금제로 바꿨습니다`, `Switched to the ${d.get("plan")} plan`), { tone: "success" });
      }}
    >
      <RadioGroup name="plan" label={tr("요금제", "Plan")} description={tr("언제든 바꿀 수 있습니다.", "Change anytime.")} required>
        <Radio value="Free" label="Free" description={tr("팀원 3명, 프로젝트 2개", "3 members, 2 projects")} />
        <Radio value="Team" label={tr("Team · 월 ₩12,000/석", "Team · $9/seat per month")} description={tr("무제한 프로젝트, 권한 관리", "Unlimited projects, permissions")} />
        <Radio value="Business" label={tr("Business · 문의", "Business · Contact us")} description={tr("SSO, 감사 기록, 전담 지원", "SSO, audit log, dedicated support")} />
      </RadioGroup>
      <Checkbox name="terms" required label={tr("이용 약관에 동의합니다", "I agree to the Terms of Service")} />
      <Button type="submit" className="justify-self-start">{tr("요금제 바꾸기", "Change plan")}</Button>
    </form>
  );
}

export default function SelectionPage() {
  return (
    <>
      <Playground controls={controls} stage="center" render={(v) => <div key={v.kind} className="w-full max-w-sm">{render(v)}</div>} code={code} />

      <Examples>
        <Example
          title={tr("알림 설정 행", "Notification settings rows")}
          description={tr("labelPosition=\"start\"면 스위치가 줄 끝으로 갑니다.", "With labelPosition=\"start\", the switch moves to the end of the row.")}
          code={tr(`<div className="grid divide-y rounded-lg bg-surface ring">
  <Switch className="px-4 py-3" label="새 댓글" description="내가 참여한 작업에 댓글이 달리면" labelPosition="start" checked={on.comment} onCheckedChange={(c) => set("comment", c)} />
  <Switch className="px-4 py-3" label="일정 변경" description="회의나 마감이 옮겨지면" labelPosition="start" checked={on.schedule} onCheckedChange={(c) => set("schedule", c)} />
  <Switch className="px-4 py-3" label="결제 알림" description="청구서가 나오거나 결제에 실패하면" labelPosition="start" checked={on.billing} onCheckedChange={(c) => set("billing", c)} />
</div>`, `<div className="grid divide-y rounded-lg bg-surface ring">
  <Switch className="px-4 py-3" label="New comments" description="When someone comments on your tasks" labelPosition="start" checked={on.comment} onCheckedChange={(c) => set("comment", c)} />
  <Switch className="px-4 py-3" label="Schedule changes" description="When a meeting or deadline moves" labelPosition="start" checked={on.schedule} onCheckedChange={(c) => set("schedule", c)} />
  <Switch className="px-4 py-3" label="Billing alerts" description="When an invoice is issued or a payment fails" labelPosition="start" checked={on.billing} onCheckedChange={(c) => set("billing", c)} />
</div>`)}
        >
          <NotifyExample />
        </Example>

        <Example
          title={tr("모두 선택과 개수", "Select all and count")}
          description={tr("일부만 고르면 모두 선택이 mixed가 됩니다. 비활성 항목은 건드리지 않습니다.", "Picking only some makes Select all mixed. Disabled items are left alone.")}
          code={tr(`const [value, setValue] = useState(["read", "comment"]);

<CheckboxGroup label="편집자 권한" selectAll="모든 권한" value={value} onValueChange={setValue}>
  <Checkbox value="read" label="프로젝트 보기" />
  <Checkbox value="comment" label="댓글 달기" />
  <Checkbox value="edit" label="작업 편집" />
  <Checkbox value="invite" label="팀원 초대" after={<Badge tone="accent">Team</Badge>} />
  <Checkbox value="billing" label="결제 관리" description="소유자만 바꿀 수 있습니다." disabled />
</CheckboxGroup>`, `const [value, setValue] = useState(["read", "comment"]);

<CheckboxGroup label="Editor permissions" selectAll="All permissions" value={value} onValueChange={setValue}>
  <Checkbox value="read" label="View projects" />
  <Checkbox value="comment" label="Comment" />
  <Checkbox value="edit" label="Edit tasks" />
  <Checkbox value="invite" label="Invite members" after={<Badge tone="accent">Team</Badge>} />
  <Checkbox value="billing" label="Manage billing" description="Only the owner can change this." disabled />
</CheckboxGroup>`)}
        >
          <PermissionsExample />
        </Example>

        <Example
          title={tr("요금제 고르기: 필수 라디오와 약관 동의", "Choosing a plan: required radios and terms")}
          description={tr("고르지 않고 제출해 보세요. 선택은 화살표 키로 옮깁니다.", "Try submitting without choosing. Arrow keys move the selection.")}
          code={tr(`<form onSubmit={changePlan}>
  <RadioGroup name="plan" label="요금제" description="언제든 바꿀 수 있습니다." required>
    <Radio value="Free" label="Free" description="팀원 3명, 프로젝트 2개" />
    <Radio value="Team" label="Team · 월 ₩12,000/석" description="무제한 프로젝트, 권한 관리" />
    <Radio value="Business" label="Business · 문의" description="SSO, 감사 기록, 전담 지원" />
  </RadioGroup>
  <Checkbox name="terms" required label="이용 약관에 동의합니다" />
  <Button type="submit">요금제 바꾸기</Button>
</form>`, `<form onSubmit={changePlan}>
  <RadioGroup name="plan" label="Plan" description="Change anytime." required>
    <Radio value="Free" label="Free" description="3 members, 2 projects" />
    <Radio value="Team" label="Team · $9/seat per month" description="Unlimited projects, permissions" />
    <Radio value="Business" label="Business · Contact us" description="SSO, audit log, dedicated support" />
  </RadioGroup>
  <Checkbox name="terms" required label="I agree to the Terms of Service" />
  <Button type="submit">Change plan</Button>
</form>`)}
        >
          <PlanExample />
        </Example>
      </Examples>

      <Props
        description={tr("Checkbox·Radio·Switch는 같은 ChoiceProps를 받습니다. className과 style은 <label>에, 나머지는 <input>에 붙습니다.", "Checkbox, Radio and Switch share ChoiceProps. className and style go on the <label>, everything else on the <input>.")}
      >
        <PropsTable
          title={tr("공통 (ChoiceProps)", "Shared (ChoiceProps)")}
          rows={[
            { name: "label", type: "ReactNode", description: tr("레이블.", "The label.") },
            { name: "description", type: "ReactNode", description: tr("레이블 아래 보조 줄(aria-describedby).", "A helper line under the label (aria-describedby).") },
            { name: "error", type: "ReactNode", description: tr("오류 문구. 있으면 invalid입니다.", "Error message. Marks it invalid when set.") },
            { name: "invalid", type: "boolean", description: tr("문구 없이 invalid로 표시.", "Marks it invalid without a message.") },
            { name: "checked / defaultChecked / disabled / name / value / required", type: tr("네이티브", "native"), description: tr("<input>에 그대로.", "Passed straight to the <input>.") },
          ]}
        />
        <PropsTable
          title="Checkbox"
          rows={[
            { name: "indeterminate", type: "boolean", default: "false", description: tr("일부 선택 막대. mixed로 읽힙니다.", "The partial-selection bar. Announced as mixed.") },
            { name: "onCheckedChange", type: "(checked: boolean) => void", description: tr("바뀔 때마다.", "Called on every change.") },
            { name: "after", type: "ReactNode", description: tr("줄 끝의 내용(개수, 배지).", "Content at the end of the row (a count, a badge).") },
          ]}
        />
        <PropsTable
          title="CheckboxGroup"
          note={tr("<fieldset>의 속성을 받습니다. 안의 Checkbox는 value로 묶입니다.", "Accepts <fieldset> props. Checkboxes inside are grouped by value.")}
          rows={[
            { name: "label", type: "ReactNode", description: tr("그룹 이름(legend).", "The group name (legend).") },
            { name: "description", type: "ReactNode", description: tr("그룹 아래 힌트.", "A hint under the group.") },
            { name: "error", type: "ReactNode", description: tr("그룹 오류.", "The group's error.") },
            { name: "value", type: "string[]", description: tr("켜진 자식들의 value(제어).", "The values of the checked children (controlled).") },
            { name: "defaultValue", type: "string[]", default: "[]", description: tr("비제어 첫 값.", "Uncontrolled initial value.") },
            { name: "onValueChange", type: "(value: string[]) => void", description: tr("바뀔 때마다.", "Called on every change.") },
            { name: "name", type: "string", description: tr("이름 없는 자식 체크박스에 줍니다.", "Given to child checkboxes that have no name.") },
            { name: "selectAll", type: "boolean | ReactNode", description: tr("위에 모두 선택 체크박스. true면 레이블 \"모두 선택\".", "A Select all checkbox on top. true uses the label \"Select all\".") },
            { name: "showCount", type: "boolean", default: "true", description: tr("모두 선택 줄에 \"켜진 수 / 전체\".", "Shows \"checked / total\" on the Select all row.") },
            { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: tr("배치.", "Layout.") },
          ]}
        />
        <PropsTable
          title="RadioGroup"
          note={tr("<fieldset role=\"radiogroup\">. Tab은 고른 항목으로 들어오고 화살표가 선택을 옮깁니다.", "<fieldset role=\"radiogroup\">. Tab enters on the chosen item and arrow keys move the selection.")}
          rows={[
            { name: "label / description / error", type: "ReactNode", description: tr("CheckboxGroup과 같습니다.", "Same as CheckboxGroup.") },
            { name: "name", type: "string", default: tr("자동 생성", "generated"), description: tr("라디오들이 나눠 쓰는 이름. 직접 줘야 제출됩니다.", "The name the radios share. Pass one for the value to be submitted.") },
            { name: "value", type: "string", description: tr("고른 값(제어).", "The chosen value (controlled).") },
            { name: "defaultValue", type: "string", description: tr("비제어 첫 값.", "Uncontrolled initial value.") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("고를 때마다.", "Called on every selection.") },
            { name: "required", type: "boolean", description: tr("고르지 않으면 제약 오류.", "A constraint error when nothing is chosen.") },
            { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: tr("배치만 바꿉니다. 화살표는 두 방향 모두 동작.", "Changes layout only. Arrow keys work in both directions.") },
          ]}
        />
        <PropsTable
          title="Radio"
          rows={[
            { name: "value", type: "string", required: true, description: tr("이 항목의 값. RadioGroup 밖에서는 일반 라디오입니다.", "This item's value. Outside a RadioGroup it's a plain radio.") },
          ]}
        />
        <PropsTable
          title="Switch"
          note={tr("role=\"switch\"인 네이티브 체크박스.", "A native checkbox with role=\"switch\".")}
          rows={[
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("크기.", "Size.") },
            { name: "labelPosition", type: '"start" | "end"', default: '"end"', description: tr("레이블 위치. \"start\"는 설정 행 모양.", "Label position. \"start\" gives a settings-row layout.") },
            { name: "onCheckedChange", type: "(checked: boolean) => void", description: tr("바뀔 때마다.", "Called on every change.") },
          ]}
        />
      </Props>
    </>
  );
}
