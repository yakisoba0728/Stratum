import { useState } from "react";
import { Badge, Button, Field, Select, Switch, toast, type SelectOption } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";

const ROLES: SelectOption[] = [
  { value: "owner", label: tr("소유자", "Owner") },
  { value: "admin", label: tr("관리자", "Admin") },
  { value: "editor", label: tr("편집자", "Editor") },
  { value: "viewer", label: tr("보기 전용", "Viewer") },
  { value: "billing", label: tr("결제 담당 (Team 요금제 필요)", "Billing (requires Team plan)"), disabled: true },
];

// Groups, a second line and an icon per option (the icon also shows on the trigger once chosen).
const ROLES_RICH: SelectOption[] = [
  { value: "owner", label: tr("소유자", "Owner"), description: tr("결제와 삭제를 포함한 모든 권한", "Full access, including billing and deletion"), icon: I.settings, group: tr("관리", "Manage") },
  { value: "admin", label: tr("관리자", "Admin"), description: tr("팀원 초대와 권한 변경", "Invite members and change roles"), icon: I.users, group: tr("관리", "Manage") },
  { value: "editor", label: tr("편집자", "Editor"), description: tr("프로젝트를 만들고 고침", "Create and edit projects"), icon: I.edit, group: tr("참여", "Contribute") },
  { value: "viewer", label: tr("보기 전용", "Viewer"), description: tr("읽고 댓글만", "Read and comment only"), icon: I.user, group: tr("참여", "Contribute") },
  { value: "billing", label: tr("결제 담당", "Billing"), description: tr("Team 요금제 필요", "Requires Team plan"), icon: I.file, group: tr("참여", "Contribute"), disabled: true },
];

const PLACEHOLDER = tr("선택하세요", "Select an option");

const controls = {
  options: ctl.radio("options", [{ value: "plain", label: tr("기본", "Plain") }, { value: "rich", label: tr("그룹·설명·아이콘", "Groups, descriptions, icons") }], "plain"),
  label: ctl.text("label", tr("역할", "Role")),
  description: ctl.text("description", tr("편집자는 프로젝트를 만들고 고칠 수 있습니다.", "Editors can create and edit projects.")),
  placeholder: ctl.text("placeholder", PLACEHOLDER),
  size: ctl.radio("size", ["md", "sm"], "md"),
  defaultValue: ctl.select("defaultValue", [{ value: "", label: tr("(없음)", "(none)") }, "owner", "admin", "editor", "viewer"], ""),
  error: ctl.text("error", ""),
  required: ctl.bool("required"),
  disabled: ctl.bool("disabled"),
  fitContent: ctl.bool("fitContent", false, { description: tr("트리거가 가장 긴 옵션의 폭이 됩니다.", "The trigger takes the width of the longest option.") }),
  matchTriggerWidth: ctl.bool("matchTriggerWidth", true, { description: tr("끄면 목록이 내용 폭(트리거보다 좁을 수 있음).", "Off: the list sizes to its content (may be narrower than the trigger).") }),
};

function InviteExample() {
  return (
    <form
      className="grid w-full max-w-sm gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const role = ROLES.find((r) => r.value === d.get("role"))?.label;
        toast(tr(`팀원을 ${role}(으)로, 알림은 ${d.get("digest")}로 초대했습니다`, `Invited as ${role}, digest: ${d.get("digest")}`), { tone: "success" });
      }}
    >
      <Field label={tr("역할", "Role")} required>
        <Select name="role" options={ROLES} requiredMessage={tr("초대할 역할을 고르세요.", "Choose a role to invite as.")} />
      </Field>
      <Field label={tr("알림 묶음", "Notification digest")}>
        <Select name="digest" defaultValue="daily" options={[{ value: "instant", label: tr("바로", "Instantly") }, { value: "daily", label: tr("하루에 한 번", "Once a day") }, { value: "weekly", label: tr("매주 월요일", "Mondays") }]} />
      </Field>
      <Button type="submit" className="justify-self-start">{tr("초대 보내기", "Send invite")}</Button>
    </form>
  );
}

function ControlledOpenExample() {
  const [open, setOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  return (
    <div className="grid w-full max-w-sm gap-3">
      <Field label={tr("결제 주기", "Billing cycle")}>
        <Select
          open={open}
          onOpenChange={(next) => {
            setLog((l) => [`onOpenChange(${next})${locked && next ? tr(" → 거절", " → refused") : ""}`, ...l].slice(0, 4));
            if (!(locked && next)) setOpen(next);
          }}
          defaultValue="monthly"
          options={[{ value: "monthly", label: tr("매월", "Monthly") }, { value: "yearly", label: tr("매년 (2개월 무료)", "Yearly (2 months free)") }]}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)} disabled={locked}>{tr("목록 열기", "Open list")}</Button>
        <Switch size="sm" label={tr("열기 막기", "Block opening")} checked={locked} onCheckedChange={setLocked} />
      </div>
      <ul className="grid list-none gap-0.5 p-0 font-mono text-xs text-text-hint" aria-label={tr("열림 기록", "Open log")}>
        {log.length ? log.map((l, i) => <li key={log.length - i}>{l}</li>) : <li>{tr("아직 기록이 없습니다", "Nothing logged yet")}</li>}
      </ul>
    </div>
  );
}

const S_TODO = tr("할 일", "To do");
const S_DOING = tr("진행 중", "In progress");
const S_REVIEW = tr("검토", "In review");
const S_DONE = tr("완료", "Done");
const STATUS: SelectOption[] = [
  { value: "todo", textValue: S_TODO, label: <span className="flex items-center gap-2"><Badge dot>{S_TODO}</Badge></span> },
  { value: "doing", textValue: S_DOING, label: <span className="flex items-center gap-2"><Badge dot tone="accent">{S_DOING}</Badge></span> },
  { value: "review", textValue: S_REVIEW, label: <span className="flex items-center gap-2"><Badge dot tone="warning">{S_REVIEW}</Badge></span> },
  { value: "done", textValue: S_DONE, label: <span className="flex items-center gap-2"><Badge dot tone="success">{S_DONE}</Badge></span> },
];

const PLAIN_CODE = tr(`const roles = [
  { value: "owner", label: "소유자" },
  { value: "admin", label: "관리자" },
  { value: "editor", label: "편집자" },
  { value: "viewer", label: "보기 전용" },
  { value: "billing", label: "결제 담당 (Team 요금제 필요)", disabled: true },
];`, `const roles = [
  { value: "owner", label: "Owner" },
  { value: "admin", label: "Admin" },
  { value: "editor", label: "Editor" },
  { value: "viewer", label: "Viewer" },
  { value: "billing", label: "Billing (requires Team plan)", disabled: true },
];`);
const RICH_CODE = tr(`const roles = [
  { value: "owner", label: "소유자", description: "결제와 삭제를 포함한 모든 권한", icon: <SettingsIcon />, group: "관리" },
  { value: "admin", label: "관리자", description: "팀원 초대와 권한 변경", icon: <UsersIcon />, group: "관리" },
  { value: "editor", label: "편집자", description: "프로젝트를 만들고 고침", icon: <EditIcon />, group: "참여" },
  { value: "viewer", label: "보기 전용", description: "읽고 댓글만", icon: <UserIcon />, group: "참여" },
  { value: "billing", label: "결제 담당", description: "Team 요금제 필요", icon: <FileIcon />, group: "참여", disabled: true },
];`, `const roles = [
  { value: "owner", label: "Owner", description: "Full access, including billing and deletion", icon: <SettingsIcon />, group: "Manage" },
  { value: "admin", label: "Admin", description: "Invite members and change roles", icon: <UsersIcon />, group: "Manage" },
  { value: "editor", label: "Editor", description: "Create and edit projects", icon: <EditIcon />, group: "Contribute" },
  { value: "viewer", label: "Viewer", description: "Read and comment only", icon: <UserIcon />, group: "Contribute" },
  { value: "billing", label: "Billing", description: "Requires Team plan", icon: <FileIcon />, group: "Contribute", disabled: true },
];`);

const TIMEZONES: SelectOption[] = [
  { value: "Asia/Seoul", label: tr("서울", "Seoul"), group: tr("아시아", "Asia") },
  { value: "Asia/Tokyo", label: tr("도쿄", "Tokyo"), group: tr("아시아", "Asia") },
  { value: "Asia/Singapore", label: tr("싱가포르", "Singapore"), group: tr("아시아", "Asia") },
  { value: "Europe/London", label: tr("런던", "London"), group: tr("유럽", "Europe") },
  { value: "Europe/Berlin", label: tr("베를린", "Berlin"), group: tr("유럽", "Europe") },
  { value: "America/New_York", label: tr("뉴욕", "New York"), group: tr("아메리카", "Americas") },
  { value: "America/Los_Angeles", label: tr("로스앤젤레스", "Los Angeles"), group: tr("아메리카", "Americas") },
];
const PAGE_SIZES: SelectOption[] = [10, 25, 50, 100].map((n) => ({ value: String(n), label: tr(`${n}개씩`, `${n}`) }));

export default function SelectPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("포커스를 두고 초성을 쳐 보세요. 닫힌 채로도 값이 바뀝니다.", "Focus it and type a letter. The value changes even while it's closed.")}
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
            options: raw("roles"), defaultValue: v.defaultValue || undefined, placeholder: unless(v.placeholder, PLACEHOLDER), size: unless(v.size, "md"),
            fitContent: v.fitContent, matchTriggerWidth: v.matchTriggerWidth ? undefined : false,
          }))}`)
        }
      />

      <Examples>
        <Example
          title={tr("필수 선택과 폼 제출", "Required choice and form submit")}
          description={tr("고르지 않고 제출해 보세요. requiredMessage가 뜹니다.", "Submit without choosing to see requiredMessage.")}
          code={tr(`<form onSubmit={(e) => { e.preventDefault(); invite(new FormData(e.currentTarget)); }}>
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
</form>`, `<form onSubmit={(e) => { e.preventDefault(); invite(new FormData(e.currentTarget)); }}>
  <Field label="Role" required>
    <Select name="role" options={roles} requiredMessage="Choose a role to invite as." />
  </Field>
  <Field label="Notification digest">
    <Select
      name="digest"
      defaultValue="daily"
      options={[
        { value: "instant", label: "Instantly" },
        { value: "daily", label: "Once a day" },
        { value: "weekly", label: "Mondays" },
      ]}
    />
  </Field>
  <Button type="submit">Send invite</Button>
</form>`)}
        >
          <InviteExample />
        </Example>

        <Example
          title={tr("열림을 부모가 쥐기", "Parent-controlled open state")}
          description={tr("부모가 onOpenChange를 받아 주지 않으면 닫힌 채로 있습니다.", "It stays closed unless the parent accepts onOpenChange.")}
          code={tr(`const [open, setOpen] = useState(false);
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
<Switch size="sm" label="열기 막기" checked={locked} onCheckedChange={setLocked} />`, `const [open, setOpen] = useState(false);
const [locked, setLocked] = useState(false);

<Field label="Billing cycle">
  <Select
    open={open}
    onOpenChange={(next) => { if (!(locked && next)) setOpen(next); }}
    defaultValue="monthly"
    options={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly (2 months free)" }]}
  />
</Field>
<Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Open list</Button>
<Switch size="sm" label="Block opening" checked={locked} onCheckedChange={setLocked} />`)}
        >
          <ControlledOpenExample />
        </Example>

        <Example
          title={tr("꾸민 항목", "Styled options")}
          description={tr("label이 글자가 아니면 textValue를 함께 줍니다.", "When label isn't plain text, pass textValue too.")}
          code={tr(`const status = [
  { value: "todo", textValue: "할 일", label: <Badge dot>할 일</Badge> },
  { value: "doing", textValue: "진행 중", label: <Badge dot tone="accent">진행 중</Badge> },
  { value: "review", textValue: "검토", label: <Badge dot tone="warning">검토</Badge> },
  { value: "done", textValue: "완료", label: <Badge dot tone="success">완료</Badge> },
];

<Field label="작업 상태">
  <Select options={status} defaultValue="doing" size="sm" />
</Field>`, `const status = [
  { value: "todo", textValue: "To do", label: <Badge dot>To do</Badge> },
  { value: "doing", textValue: "In progress", label: <Badge dot tone="accent">In progress</Badge> },
  { value: "review", textValue: "In review", label: <Badge dot tone="warning">In review</Badge> },
  { value: "done", textValue: "Done", label: <Badge dot tone="success">Done</Badge> },
];

<Field label="Task status">
  <Select options={status} defaultValue="doing" size="sm" />
</Field>`)}
        >
          <Field label={tr("작업 상태", "Task status")} className="w-full max-w-xs">
            <Select options={STATUS} defaultValue="doing" size="sm" />
          </Field>
        </Example>

        <Example
          title={tr("옵션 그룹", "Option groups")}
          description={tr("같은 group은 머리글 아래 모입니다. icon은 트리거에도 보입니다.", "Options with the same group gather under a header. The icon also shows on the trigger.")}
          code={tr(`const timezones = [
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
</Field>`, `const timezones = [
  { value: "Asia/Seoul", label: "Seoul", group: "Asia" },
  { value: "Asia/Tokyo", label: "Tokyo", group: "Asia" },
  { value: "Europe/London", label: "London", group: "Europe" },
  { value: "America/New_York", label: "New York", group: "Americas" },
];

<Field label="Time zone">
  <Select options={timezones} defaultValue="Asia/Seoul" />
</Field>
<Field label="Default role">
  <Select options={roles} defaultValue="editor" /> {/* the playground's options with groups, descriptions and icons */}
</Field>`)}
        >
          <div className="grid w-full max-w-xs gap-4">
            <Field label={tr("시간대", "Time zone")}><Select options={TIMEZONES} defaultValue="Asia/Seoul" /></Field>
            <Field label={tr("기본 역할", "Default role")}><Select options={ROLES_RICH} defaultValue="editor" /></Field>
          </div>
        </Example>

        <Example
          title={tr("내용 폭에 맞추기", "Fit to content")}
          description={tr("표 바닥의 '쪽당 개수' 같은 자리에는 fitContent를 씁니다.", "Use fitContent in spots like a table footer's rows-per-page picker.")}
          code={tr(`<div className="flex items-center gap-2">
  <span id="per-page">쪽당</span>
  <Select aria-labelledby="per-page" size="sm" fitContent options={pageSizes} defaultValue="25" />
</div>

<Field label="정렬">
  <Select matchTriggerWidth={false} options={[{ value: "new", label: "최신" }, { value: "old", label: "오래된" }]} defaultValue="new" />
</Field>`, `<div className="flex items-center gap-2">
  <span id="per-page">Rows per page</span>
  <Select aria-labelledby="per-page" size="sm" fitContent options={pageSizes} defaultValue="25" />
</div>

<Field label="Sort">
  <Select matchTriggerWidth={false} options={[{ value: "new", label: "Newest" }, { value: "old", label: "Oldest" }]} defaultValue="new" />
</Field>`)}
        >
          <div className="grid w-full max-w-xs gap-4">
            <div className="flex items-center gap-2 text-sm">
              <span id="sel-per-page" className="text-text-hint">{tr("쪽당", "Rows per page")}</span>
              <Select aria-labelledby="sel-per-page" size="sm" fitContent options={PAGE_SIZES} defaultValue="25" />
            </div>
            <Field label={tr("정렬", "Sort")}>
              <Select matchTriggerWidth={false} options={[{ value: "new", label: tr("최신", "Newest") }, { value: "old", label: tr("오래된", "Oldest") }]} defaultValue="new" />
            </Field>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Select"
          note={tr("버튼(<button>)의 속성을 받습니다. Field 안에 두면 레이블·힌트·오류가 이어집니다.", "Accepts <button> props. Inside a Field, it picks up the label, hint and error.")}
          rows={[
            { name: "options", type: "SelectOption[]", required: true, description: tr("옵션 목록(아래 SelectOption 표).", "The options (see SelectOption below).") },
            { name: "value", type: "string", description: tr("제어 값. 아무것도 고르지 않은 상태는 \"\".", "Controlled value. \"\" when nothing is selected.") },
            { name: "defaultValue", type: "string", default: '""', description: tr("비제어 첫 값.", "Uncontrolled initial value.") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("고를 때마다.", "Called on every selection.") },
            { name: "name", type: "string", description: tr("폼에 이 이름으로 값을 보냅니다(숨은 input).", "Submits the value under this name (via a hidden input).") },
            { name: "form", type: "string", description: tr("폼 밖에 둘 때 그 폼의 id.", "The form's id, when placed outside it.") },
            { name: "required", type: "boolean", description: tr("고르지 않으면 제약 오류.", "A constraint error when nothing is selected.") },
            { name: "requiredMessage", type: "string", default: tr('"항목을 선택하세요."', '"Select an option."'), description: tr("required일 때의 제약 메시지.", "The constraint message when required.") },
            { name: "placeholder", type: "ReactNode", default: `"${PLACEHOLDER}"`, description: tr("값이 없을 때 보이는 글.", "Shown when there is no value.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("높이.", "Height.") },
            { name: "open", type: "boolean", description: tr("제어 열림. disabled 동안은 열리지 않습니다.", "Controlled open state. Never opens while disabled.") },
            { name: "defaultOpen", type: "boolean", default: "false", description: tr("비제어: 처음부터 열림.", "Uncontrolled: open from the start.") },
            { name: "onOpenChange", type: "(open: boolean) => void", description: tr("사용자가(또는 브라우저가) 열고 닫을 때마다 한 번. open prop으로 바꾼 것은 알리지 않습니다.", "Called once each time the user (or the browser) opens or closes it. Changes through the open prop aren't reported.") },
            { name: "matchTriggerWidth", type: "boolean", default: "true", description: tr("목록이 적어도 트리거만큼 넓습니다. false면 내용 폭.", "The list is at least as wide as the trigger. false: content width.") },
            { name: "fitContent", type: "boolean", default: "false", description: tr("트리거가 필드 폭 대신 가장 긴 옵션의 폭.", "The trigger takes the longest option's width instead of the field's.") },
          ]}
        />
        <PropsTable
          title="SelectOption"
          rows={[
            { name: "value", type: "string", required: true, description: tr("값.", "The value.") },
            { name: "label", type: "ReactNode", required: true, description: tr("보이는 이름.", "The visible name.") },
            { name: "textValue", type: "string", default: tr("글자인 label", "label, if text"), description: tr("글자 찾기가 맞춰 보는 글자.", "The text that type-ahead matches against.") },
            { name: "disabled", type: "boolean", description: tr("고를 수 없음.", "Can't be selected.") },
            { name: "group", type: "string", description: tr("이 머리글 아래 모입니다. 그룹 없는 옵션이 먼저.", "Groups the option under this header. Ungrouped options come first.") },
            { name: "description", type: "ReactNode", description: tr("목록에서만 보이는 둘째 줄(설명으로 읽힘). 트리거는 label만.", "A second line shown only in the list (read as its description). The trigger shows only the label.") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 아이콘(<svg>). 목록과, 고른 뒤 트리거에.", "A leading icon (<svg>), in the list and on the trigger once chosen.") },
          ]}
        />
      </Props>
    </>
  );
}
