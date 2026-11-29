import { useState } from "react";
import { Badge, Button, Field, Select, Switch, toast, type SelectOption } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const ROLES: SelectOption[] = [
  { value: "owner", label: "소유자" },
  { value: "admin", label: "관리자" },
  { value: "editor", label: "편집자" },
  { value: "viewer", label: "보기 전용" },
  { value: "billing", label: "결제 담당 (Team 요금제 필요)", disabled: true },
];

// Groups, a second line and an icon per option (the icon also shows on the trigger once chosen).
const ROLES_RICH: SelectOption[] = [
  { value: "owner", label: "소유자", description: "결제와 삭제를 포함한 모든 권한", icon: I.settings, group: "관리" },
  { value: "admin", label: "관리자", description: "팀원 초대와 권한 변경", icon: I.users, group: "관리" },
  { value: "editor", label: "편집자", description: "프로젝트를 만들고 고침", icon: I.edit, group: "참여" },
  { value: "viewer", label: "보기 전용", description: "읽고 댓글만", icon: I.user, group: "참여" },
  { value: "billing", label: "결제 담당", description: "Team 요금제 필요", icon: I.file, group: "참여", disabled: true },
];

const controls = {
  options: ctl.radio("options", [{ value: "plain", label: "기본" }, { value: "rich", label: "그룹·설명·아이콘" }], "plain"),
  label: ctl.text("label", "역할"),
  description: ctl.text("description", "편집자는 프로젝트를 만들고 고칠 수 있습니다."),
  placeholder: ctl.text("placeholder", "선택하세요"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  defaultValue: ctl.select("defaultValue", [{ value: "", label: "(없음)" }, "owner", "admin", "editor", "viewer"], ""),
  error: ctl.text("error", ""),
  required: ctl.bool("required"),
  disabled: ctl.bool("disabled"),
  fitContent: ctl.bool("fitContent", false, { description: "트리거가 필드 폭이 아니라 가장 긴 옵션의 폭." }),
  matchTriggerWidth: ctl.bool("matchTriggerWidth", true, { description: "끄면 목록이 내용 폭(트리거보다 좁을 수 있음)." }),
};

function InviteExample() {
  return (
    <form
      className="grid w-full max-w-sm gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        toast(`팀원을 ${ROLES.find((r) => r.value === d.get("role"))?.label}(으)로, 알림은 ${d.get("digest")}로 초대했습니다`, { tone: "success" });
      }}
    >
      <Field label="역할" required>
        <Select name="role" options={ROLES} requiredMessage="초대할 역할을 고르세요." />
      </Field>
      <Field label="알림 묶음">
        <Select name="digest" defaultValue="daily" options={[{ value: "instant", label: "바로" }, { value: "daily", label: "하루에 한 번" }, { value: "weekly", label: "매주 월요일" }]} />
      </Field>
      <Button type="submit" className="justify-self-start">초대 보내기</Button>
    </form>
  );
}

function ControlledOpenExample() {
  const [open, setOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  return (
    <div className="grid w-full max-w-sm gap-3">
      <Field label="결제 주기">
        <Select
          open={open}
          onOpenChange={(next) => {
            setLog((l) => [`onOpenChange(${next})${locked && next ? " → 거절" : ""}`, ...l].slice(0, 4));
            if (!(locked && next)) setOpen(next);
          }}
          defaultValue="monthly"
          options={[{ value: "monthly", label: "매월" }, { value: "yearly", label: "매년 (2개월 무료)" }]}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)} disabled={locked}>목록 열기</Button>
        <Switch size="sm" label="열기 막기" checked={locked} onCheckedChange={setLocked} />
      </div>
      <ul className="grid list-none gap-0.5 p-0 font-mono text-xs text-text-hint" aria-label="열림 기록">
        {log.length ? log.map((l, i) => <li key={log.length - i}>{l}</li>) : <li>아직 기록이 없습니다</li>}
      </ul>
    </div>
  );
}

const STATUS: SelectOption[] = [
  { value: "todo", textValue: "할 일", label: <span className="flex items-center gap-2"><Badge dot>할 일</Badge></span> },
  { value: "doing", textValue: "진행 중", label: <span className="flex items-center gap-2"><Badge dot tone="accent">진행 중</Badge></span> },
  { value: "review", textValue: "검토", label: <span className="flex items-center gap-2"><Badge dot tone="warning">검토</Badge></span> },
  { value: "done", textValue: "완료", label: <span className="flex items-center gap-2"><Badge dot tone="success">완료</Badge></span> },
];

const PLAIN_CODE = `const roles = [
  { value: "owner", label: "소유자" },
  { value: "admin", label: "관리자" },
  { value: "editor", label: "편집자" },
  { value: "viewer", label: "보기 전용" },
  { value: "billing", label: "결제 담당 (Team 요금제 필요)", disabled: true },
];`;
const RICH_CODE = `const roles = [
  { value: "owner", label: "소유자", description: "결제와 삭제를 포함한 모든 권한", icon: <SettingsIcon />, group: "관리" },
  { value: "admin", label: "관리자", description: "팀원 초대와 권한 변경", icon: <UsersIcon />, group: "관리" },
  { value: "editor", label: "편집자", description: "프로젝트를 만들고 고침", icon: <EditIcon />, group: "참여" },
  { value: "viewer", label: "보기 전용", description: "읽고 댓글만", icon: <UserIcon />, group: "참여" },
  { value: "billing", label: "결제 담당", description: "Team 요금제 필요", icon: <FileIcon />, group: "참여", disabled: true },
];`;

const TIMEZONES: SelectOption[] = [
  { value: "Asia/Seoul", label: "서울", group: "아시아" },
  { value: "Asia/Tokyo", label: "도쿄", group: "아시아" },
  { value: "Asia/Singapore", label: "싱가포르", group: "아시아" },
  { value: "Europe/London", label: "런던", group: "유럽" },
  { value: "Europe/Berlin", label: "베를린", group: "유럽" },
  { value: "America/New_York", label: "뉴욕", group: "아메리카" },
  { value: "America/Los_Angeles", label: "로스앤젤레스", group: "아메리카" },
];
const PAGE_SIZES: SelectOption[] = [10, 25, 50, 100].map((n) => ({ value: String(n), label: `${n}개씩` }));

export default function SelectPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="버튼에 포커스를 두고 ↑/↓로 열고, 글자를 치면 맞는 항목으로 갑니다(ㄱ처럼 초성 하나도 됩니다). 닫힌 채로 글자를 치면 값이 바로 바뀝니다."
        render={(v) => (
          <Field
            key={`${v.defaultValue}${v.options}`}
            label={v.label || undefined}
            description={v.description || undefined}
            error={v.error || undefined}
            required={v.required}
            disabled={v.disabled}
            className="w-full max-w-xs"
          >
            <Select
              options={v.options === "rich" ? ROLES_RICH : ROLES}
              defaultValue={v.defaultValue}
              placeholder={v.placeholder}
              size={v.size}
              fitContent={v.fitContent}
              matchTriggerWidth={v.matchTriggerWidth}
            />
          </Field>
        )}
        code={(v) =>
          snippet(["Field", "Select"], `${v.options === "rich" ? RICH_CODE : PLAIN_CODE}\n\n${jsx("Field", {
            label: v.label || undefined, description: v.description || undefined, error: v.error || undefined, required: v.required, disabled: v.disabled,
          }, jsx("Select", {
            options: raw("roles"), defaultValue: v.defaultValue || undefined, placeholder: unless(v.placeholder, "선택하세요"), size: unless(v.size, "md"),
            fitContent: v.fitContent, matchTriggerWidth: v.matchTriggerWidth ? undefined : false,
          }))}`)
        }
      />

      <Examples>
        <Example
          title="초대 폼: 필수 선택과 폼 제출"
          description="name을 주면 숨은 input이 값을 폼에 실어 보냅니다. 역할을 고르지 않고 제출하면 requiredMessage가 보이고 Select로 포커스가 갑니다."
          code={`<form onSubmit={(e) => { e.preventDefault(); invite(new FormData(e.currentTarget)); }}>
  <Field label="역할" required>
    <Select name="role" options={roles} requiredMessage="초대할 역할을 고르세요." />
  </Field>
  <Field label="알림 묶음">
    <Select
      name="digest"
      defaultValue="daily"
      options={[
        { value: "instant", label: "바로" },
        { value: "daily", label: "하루에 한 번" },
        { value: "weekly", label: "매주 월요일" },
      ]}
    />
  </Field>
  <Button type="submit">초대 보내기</Button>
</form>`}
        >
          <InviteExample />
        </Example>

        <Example
          title="열림을 부모가 쥐기"
          description="open·onOpenChange로 제어하면 클릭·키·Esc·바깥 클릭·선택 후 닫힘이 모두 onOpenChange로 한 번씩 옵니다. 부모가 받아 주지 않으면 닫힌 채로 있습니다."
          code={`const [open, setOpen] = useState(false);
const [locked, setLocked] = useState(false);

<Field label="결제 주기">
  <Select
    open={open}
    onOpenChange={(next) => { if (!(locked && next)) setOpen(next); }}
    defaultValue="monthly"
    options={[{ value: "monthly", label: "매월" }, { value: "yearly", label: "매년 (2개월 무료)" }]}
  />
</Field>
<Button size="sm" variant="secondary" onClick={() => setOpen(true)}>목록 열기</Button>
<Switch size="sm" label="열기 막기" checked={locked} onCheckedChange={setLocked} />`}
        >
          <ControlledOpenExample />
        </Example>

        <Example
          title="꾸민 항목"
          description="label은 ReactNode라 배지나 아이콘을 넣을 수 있습니다. 그때는 글자 찾기에 쓸 textValue를 함께 줍니다."
          code={`const status = [
  { value: "todo", textValue: "할 일", label: <Badge dot>할 일</Badge> },
  { value: "doing", textValue: "진행 중", label: <Badge dot tone="accent">진행 중</Badge> },
  { value: "review", textValue: "검토", label: <Badge dot tone="warning">검토</Badge> },
  { value: "done", textValue: "완료", label: <Badge dot tone="success">완료</Badge> },
];

<Field label="작업 상태">
  <Select options={status} defaultValue="doing" size="sm" />
</Field>`}
        >
          <Field label="작업 상태" className="w-full max-w-xs">
            <Select options={STATUS} defaultValue="doing" size="sm" />
          </Field>
        </Example>

        <Example
          title="그룹, 설명, 아이콘"
          description={<>group이 같은 옵션은 머리글 아래 함께 놓입니다(role=&quot;group&quot;, 그룹은 처음 나온 순서, 그룹 없는 옵션이 먼저). 목록을 스크롤해도 머리글이 위에 붙어 있고, 키·글자 찾기는 보이는 순서를 따릅니다. description은 이름이 아니라 설명으로 읽히는 둘째 줄이고, icon은 목록과 고른 값의 트리거에 함께 보입니다.</>}
          code={`const timezones = [
  { value: "Asia/Seoul", label: "서울", group: "아시아" },
  { value: "Asia/Tokyo", label: "도쿄", group: "아시아" },
  { value: "Europe/London", label: "런던", group: "유럽" },
  { value: "America/New_York", label: "뉴욕", group: "아메리카" },
];

<Field label="시간대">
  <Select options={timezones} defaultValue="Asia/Seoul" />
</Field>
<Field label="기본 역할">
  <Select options={roles} defaultValue="editor" /> {/* 위 플레이그라운드의 그룹·설명·아이콘 옵션 */}
</Field>`}
        >
          <div className="grid w-full max-w-xs gap-4">
            <Field label="시간대"><Select options={TIMEZONES} defaultValue="Asia/Seoul" /></Field>
            <Field label="기본 역할"><Select options={ROLES_RICH} defaultValue="editor" /></Field>
          </div>
        </Example>

        <Example
          title="내용 폭: fitContent와 matchTriggerWidth"
          description="fitContent면 트리거가 필드 폭을 채우지 않고 가장 긴 옵션의 폭이 됩니다(네이티브 select처럼, 고를 때마다 폭이 바뀌지 않음). 표 바닥의 '쪽당 개수' 같은 자리에 맞습니다. matchTriggerWidth={false}면 목록이 트리거보다 좁아질 수 있습니다. 어느 쪽이든 패널은 트리거 폭을 --anchor-width로 받습니다."
          code={`<div className="flex items-center gap-2">
  <span id="per-page">쪽당</span>
  <Select aria-labelledby="per-page" size="sm" fitContent options={pageSizes} defaultValue="25" />
</div>

<Field label="정렬">
  <Select matchTriggerWidth={false} options={[{ value: "new", label: "최신" }, { value: "old", label: "오래된" }]} defaultValue="new" />
</Field>`}
        >
          <div className="grid w-full max-w-xs gap-4">
            <div className="flex items-center gap-2 text-sm">
              <span id="sel-per-page" className="text-text-hint">쪽당</span>
              <Select aria-labelledby="sel-per-page" size="sm" fitContent options={PAGE_SIZES} defaultValue="25" />
            </div>
            <Field label="정렬">
              <Select matchTriggerWidth={false} options={[{ value: "new", label: "최신" }, { value: "old", label: "오래된" }]} defaultValue="new" />
            </Field>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Select"
          note="버튼(<button>)의 속성을 받습니다. Field 안에 두면 레이블·힌트·오류가 이어집니다."
          rows={[
            { name: "options", type: "SelectOption[]", required: true, description: "옵션 목록(아래 SelectOption 표)." },
            { name: "value", type: "string", description: "제어 값. 아무것도 고르지 않은 상태는 \"\"." },
            { name: "defaultValue", type: "string", default: '""', description: "비제어 첫 값." },
            { name: "onValueChange", type: "(value: string) => void", description: "고를 때마다." },
            { name: "name", type: "string", description: "폼에 이 이름으로 값을 보냅니다(숨은 input)." },
            { name: "form", type: "string", description: "폼 밖에 둘 때 그 폼의 id." },
            { name: "required", type: "boolean", description: "고르지 않으면 제약 오류." },
            { name: "requiredMessage", type: "string", default: '"항목을 선택하세요."', description: "required일 때의 제약 메시지." },
            { name: "placeholder", type: "ReactNode", default: '"선택하세요"', description: "값이 없을 때 보이는 글." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "높이." },
            { name: "open", type: "boolean", description: "제어 열림. disabled 동안은 열리지 않습니다." },
            { name: "defaultOpen", type: "boolean", default: "false", description: "비제어: 처음부터 열림." },
            { name: "onOpenChange", type: "(open: boolean) => void", description: "사용자가(또는 브라우저가) 열고 닫을 때마다 한 번. open prop으로 바꾼 것은 알리지 않습니다." },
            { name: "matchTriggerWidth", type: "boolean", default: "true", description: "목록이 적어도 트리거만큼 넓습니다. false면 내용 폭. 어느 쪽이든 패널에 --anchor-width." },
            { name: "fitContent", type: "boolean", default: "false", description: "트리거가 필드 폭 대신 가장 긴 옵션의 폭(모든 이름을 보이지 않게 한 칸에 겹쳐 잽니다)." },
          ]}
        />
        <PropsTable
          title="SelectOption"
          rows={[
            { name: "value", type: "string", required: true, description: "값." },
            { name: "label", type: "ReactNode", required: true, description: "보이는 이름." },
            { name: "textValue", type: "string", default: "글자인 label", description: "글자 찾기가 맞춰 보는 글자." },
            { name: "disabled", type: "boolean", description: "고를 수 없음." },
            { name: "group", type: "string", description: "이 머리글 아래 함께 놓입니다(Combobox와 같은 모양). 그룹 없는 옵션이 먼저." },
            { name: "description", type: "ReactNode", description: "목록에서만 보이는 둘째 줄(설명으로 읽힘). 트리거는 label만." },
            { name: "icon", type: "ReactNode", description: "앞쪽 아이콘(<svg>). 목록과, 고른 뒤 트리거에." },
          ]}
        />
      </Props>
    </>
  );
}
