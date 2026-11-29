import { useState } from "react";
import { Badge, Button, Checkbox, CheckboxGroup, Radio, RadioGroup, Switch, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  kind: ctl.select("컴포넌트", [
    { value: "checkbox", label: "Checkbox" },
    { value: "switch", label: "Switch" },
    { value: "checkboxgroup", label: "CheckboxGroup" },
    { value: "radiogroup", label: "RadioGroup" },
  ], "checkbox"),
  label: ctl.text("label", "주간 요약 메일 받기", { when: (v) => v.kind === "checkbox" || v.kind === "switch" }),
  groupLabel: ctl.text("label", "내보낼 파일", { when: (v) => v.kind === "checkboxgroup" || v.kind === "radiogroup" }),
  description: ctl.text("description", "매주 월요일 오전 9시에 보냅니다."),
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

const FILES = [["report", "월간 보고서.pdf"], ["invoices", "청구서 묶음.zip"], ["members", "팀원 목록.csv"], ["audit", "감사 기록.json"]] as const;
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
  ["comment", "새 댓글", "내가 참여한 작업에 댓글이 달리면"],
  ["schedule", "일정 변경", "회의나 마감이 옮겨지면"],
  ["billing", "결제 알림", "청구서가 나오거나 결제에 실패하면"],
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
            toast(`${label} 알림을 ${c ? "켰습니다" : "껐습니다"}`);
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
      <CheckboxGroup label="편집자 권한" selectAll="모든 권한" value={value} onValueChange={setValue}>
        <Checkbox value="read" label="프로젝트 보기" />
        <Checkbox value="comment" label="댓글 달기" />
        <Checkbox value="edit" label="작업 편집" />
        <Checkbox value="invite" label="팀원 초대" after={<Badge tone="accent">Team</Badge>} />
        <Checkbox value="billing" label="결제 관리" description="소유자만 바꿀 수 있습니다." disabled />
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
        toast(`${d.get("plan")} 요금제로 바꿨습니다`, { tone: "success" });
      }}
    >
      <RadioGroup name="plan" label="요금제" description="언제든 바꿀 수 있습니다." required>
        <Radio value="Free" label="Free" description="팀원 3명, 프로젝트 2개" />
        <Radio value="Team" label="Team · 월 ₩12,000/석" description="무제한 프로젝트, 권한 관리" />
        <Radio value="Business" label="Business · 문의" description="SSO, 감사 기록, 전담 지원" />
      </RadioGroup>
      <Checkbox name="terms" required label="이용 약관에 동의합니다" />
      <Button type="submit" className="justify-self-start">요금제 바꾸기</Button>
    </form>
  );
}

export default function SelectionPage() {
  return (
    <>
      <Playground controls={controls} stage="center" render={(v) => <div key={v.kind} className="w-full max-w-sm">{render(v)}</div>} code={code} />

      <Examples>
        <Example
          title="알림 설정 행"
          description="labelPosition=&quot;start&quot;는 레이블을 앞에, 스위치를 줄 끝에 둡니다. 설정 화면의 한 줄 모양입니다."
          code={`<div className="grid divide-y rounded-lg bg-surface ring">
  <Switch className="px-4 py-3" label="새 댓글" description="내가 참여한 작업에 댓글이 달리면" labelPosition="start" checked={on.comment} onCheckedChange={(c) => set("comment", c)} />
  <Switch className="px-4 py-3" label="일정 변경" description="회의나 마감이 옮겨지면" labelPosition="start" checked={on.schedule} onCheckedChange={(c) => set("schedule", c)} />
  <Switch className="px-4 py-3" label="결제 알림" description="청구서가 나오거나 결제에 실패하면" labelPosition="start" checked={on.billing} onCheckedChange={(c) => set("billing", c)} />
</div>`}
        >
          <NotifyExample />
        </Example>

        <Example
          title="모두 선택과 개수"
          description="selectAll은 위에 부모 체크박스를 둡니다. 일부만 고르면 3상태(mixed)가 되고, 누르면 사용할 수 있는 항목을 모두 켜거나 끕니다. after로 줄 끝에 배지를 둡니다."
          code={`const [value, setValue] = useState(["read", "comment"]);

<CheckboxGroup label="편집자 권한" selectAll="모든 권한" value={value} onValueChange={setValue}>
  <Checkbox value="read" label="프로젝트 보기" />
  <Checkbox value="comment" label="댓글 달기" />
  <Checkbox value="edit" label="작업 편집" />
  <Checkbox value="invite" label="팀원 초대" after={<Badge tone="accent">Team</Badge>} />
  <Checkbox value="billing" label="결제 관리" description="소유자만 바꿀 수 있습니다." disabled />
</CheckboxGroup>`}
        >
          <PermissionsExample />
        </Example>

        <Example
          title="요금제 고르기: 필수 라디오와 약관 동의"
          description="고르지 않고 제출하면 그룹이 흔들리고 브라우저 메시지가 뜹니다. 화살표 키로 선택을 옮깁니다."
          code={`<form onSubmit={changePlan}>
  <RadioGroup name="plan" label="요금제" description="언제든 바꿀 수 있습니다." required>
    <Radio value="Free" label="Free" description="팀원 3명, 프로젝트 2개" />
    <Radio value="Team" label="Team · 월 ₩12,000/석" description="무제한 프로젝트, 권한 관리" />
    <Radio value="Business" label="Business · 문의" description="SSO, 감사 기록, 전담 지원" />
  </RadioGroup>
  <Checkbox name="terms" required label="이용 약관에 동의합니다" />
  <Button type="submit">요금제 바꾸기</Button>
</form>`}
        >
          <PlanExample />
        </Example>
      </Examples>

      <Props
        description="Checkbox·Radio·Switch는 같은 ChoiceProps를 받습니다: 네이티브 <input>의 속성(type·size·children 제외)에 아래 공통 props. className과 style은 줄(<label>)에, 나머지는 <input>에 붙습니다."
      >
        <PropsTable
          title="공통 (ChoiceProps)"
          rows={[
            { name: "label", type: "ReactNode", description: "레이블." },
            { name: "description", type: "ReactNode", description: "레이블 아래 보조 줄(aria-describedby)." },
            { name: "error", type: "ReactNode", description: "오류 문구. invalid를 뜻하고, 나타날 때 줄이 한 번 흔들립니다." },
            { name: "invalid", type: "boolean", description: "문구 없이 invalid로 표시." },
            { name: "checked / defaultChecked / disabled / name / value / required", type: "네이티브", description: "<input>에 그대로." },
          ]}
        />
        <PropsTable
          title="Checkbox"
          rows={[
            { name: "indeterminate", type: "boolean", default: "false", description: "체크 대신 막대(일부 선택). 입력은 mixed로 읽힙니다." },
            { name: "onCheckedChange", type: "(checked: boolean) => void", description: "바뀔 때마다." },
            { name: "after", type: "ReactNode", description: "줄 끝의 내용(개수, 배지)." },
          ]}
        />
        <PropsTable
          title="CheckboxGroup"
          note="<fieldset>의 속성을 받습니다. 안의 Checkbox는 value로 묶입니다."
          rows={[
            { name: "label", type: "ReactNode", description: "그룹 이름(legend)." },
            { name: "description", type: "ReactNode", description: "그룹 아래 힌트." },
            { name: "error", type: "ReactNode", description: "그룹 오류." },
            { name: "value", type: "string[]", description: "켜진 자식들의 value(제어)." },
            { name: "defaultValue", type: "string[]", default: "[]", description: "비제어 첫 값." },
            { name: "onValueChange", type: "(value: string[]) => void", description: "바뀔 때마다." },
            { name: "name", type: "string", description: "이름 없는 자식 체크박스에 줍니다." },
            { name: "selectAll", type: "boolean | ReactNode", description: "위에 모두 선택 체크박스. true면 레이블 \"모두 선택\"." },
            { name: "showCount", type: "boolean", default: "true", description: "모두 선택 줄에 \"켜진 수 / 전체\"." },
            { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: "배치." },
          ]}
        />
        <PropsTable
          title="RadioGroup"
          note="<fieldset role=&quot;radiogroup&quot;>. Tab은 고른 항목으로 들어오고 화살표가 선택을 옮깁니다(비활성은 건너뜀)."
          rows={[
            { name: "label / description / error", type: "ReactNode", description: "CheckboxGroup과 같습니다." },
            { name: "name", type: "string", default: "자동 생성", description: "라디오들이 나눠 쓰는 이름." },
            { name: "value", type: "string", description: "고른 값(제어)." },
            { name: "defaultValue", type: "string", description: "비제어 첫 값." },
            { name: "onValueChange", type: "(value: string) => void", description: "고를 때마다." },
            { name: "required", type: "boolean", description: "고르지 않으면 제약 오류(그룹이 흔들림)." },
            { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: "배치만 바꿉니다(화살표는 두 방향 모두 동작)." },
          ]}
        />
        <PropsTable
          title="Radio"
          rows={[
            { name: "value", type: "string", required: true, description: "이 항목의 값. RadioGroup 밖에서는 일반 라디오입니다." },
          ]}
        />
        <PropsTable
          title="Switch"
          note="role=&quot;switch&quot;인 네이티브 체크박스."
          rows={[
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "크기." },
            { name: "labelPosition", type: '"start" | "end"', default: '"end"', description: "레이블 위치. \"start\"는 설정 행 모양." },
            { name: "onCheckedChange", type: "(checked: boolean) => void", description: "바뀔 때마다." },
          ]}
        />
      </Props>
    </>
  );
}
