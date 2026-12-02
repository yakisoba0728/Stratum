import { useState, type FormEvent } from "react";
import { Button, Field, IconButton, Listbox, type ListboxOption } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { F } from "../lib/format-icons";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const people: ListboxOption[] = tr([
  { value: "haneul", label: "김하늘", description: "디자이너 · 서울" },
  { value: "jun", label: "이준", description: "개발자 · 부산" },
  { value: "seoyeon", label: "박서연", description: "휴가 중 (12월 2일까지)", disabled: true },
  { value: "min", label: "최민", description: "기획자 · 원격" },
  { value: "daeun", label: "정다은", description: "마케터 · 서울" },
], [
  { value: "avery", label: "Avery Chen", description: "Designer · New York" },
  { value: "jordan", label: "Jordan Lee", description: "Developer · Austin" },
  { value: "sam", label: "Sam Patel", description: "On leave (until Dec 2)", disabled: true },
  { value: "maya", label: "Maya Brooks", description: "Product manager · Remote" },
  { value: "nina", label: "Nina Park", description: "Marketer · London" },
]);

const MAIL = tr("메일", "Email");
const PUSH = tr("푸시 알림", "Push");
const MENTION = tr("멘션", "Mentions");

const channels: ListboxOption[] = [
  { value: "mail-mention", label: MENTION, group: MAIL, icon: I.mail },
  { value: "mail-digest", label: tr("하루 요약", "Daily digest"), group: MAIL, icon: I.mail },
  { value: "push-mention", label: MENTION, group: PUSH, icon: I.bell },
  { value: "push-deadline", label: tr("마감 하루 전", "A day before due"), group: PUSH, icon: I.bell },
  { value: "push-file", label: tr("파일 공유", "File shares"), group: PUSH, icon: I.bell },
  { value: "sms-login", label: tr("새 기기 로그인", "New device sign-in"), group: tr("문자", "SMS"), icon: I.lock, description: tr("보안 알림은 끌 수 없습니다", "Security alerts can't be turned off"), disabled: true },
  { value: "chat-standup", label: tr("아침 회의 알림", "Morning standup"), group: tr("메신저", "Chat"), icon: I.message },
  { value: "chat-release", label: tr("배포 소식", "Release news"), group: tr("메신저", "Chat"), icon: I.message },
];

const sizes: ListboxOption[] = [
  { value: "s", label: tr("작게", "Small") },
  { value: "m", label: tr("보통", "Medium") },
  { value: "l", label: tr("크게", "Large") },
  { value: "xl", label: tr("아주 크게", "Extra large") },
];

const DATA = { people, channels } as const;
const TEXT_SIZE = tr("글자 크기", "Text size");
const ASSIGNEE = tr("담당자", "Assignee");
const NOTIFY = tr("알림 받을 곳", "Notify me by");

const controls = {
  orientation: ctl.radio("orientation", ["vertical", "horizontal"], "vertical"),
  data: ctl.radio(tr("옵션", "Options"), [{ value: "people", label: tr("설명 있는 사람", "People with details") }, { value: "channels", label: tr("그룹·아이콘", "Groups and icons") }], "people", { when: (v) => v.orientation === "vertical" }),
  selectionMode: ctl.radio("selectionMode", ["single", "multiple"], "single"),
  field: ctl.bool(tr("Field 안에", "Inside a Field"), true, { description: tr("Field의 label이 이름이 됩니다. 끄면 label prop으로.", "The Field's label names it. Off: the label prop does.") }),
  empty: ctl.bool(tr("옵션 없음", "No options"), false, { description: tr("emptyLabel을 봅니다.", "Shows emptyLabel.") }),
  disabled: ctl.bool("disabled"),
  rtl: { ...rtlControl, when: (v: Record<string, unknown>) => v.orientation === "horizontal" },
};

const COLUMNS = tr(
  ["이름", "담당자", "상태", "마감일", "우선순위", "태그", "만든 날", "수정한 날", "첨부 파일"],
  ["Name", "Assignee", "Status", "Due date", "Priority", "Tags", "Created", "Updated", "Attachments"],
);
const SHOWN = [COLUMNS[0]!, COLUMNS[2]!, COLUMNS[3]!];

/** Two lists and the buttons between them. */
function Transfer() {
  const [shown, setShown] = useState(SHOWN);
  const [pickL, setPickL] = useState<string[]>([]);
  const [pickR, setPickR] = useState<string[]>([]);
  const hidden = COLUMNS.filter((c) => !shown.includes(c));
  const opts = (xs: string[]) => xs.map((c) => ({ value: c, label: c }));
  return (
    <div className="grid w-full max-w-lg items-center gap-2" style={{ gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)" }}>
      <Listbox label={tr("숨긴 열", "Hidden columns")} selectionMode="multiple" options={opts(hidden)} value={pickL} onValueChange={setPickL} style={{ height: 220 }} emptyLabel={tr("모두 보입니다", "All columns shown")} />
      <div className="grid gap-2">
        <IconButton
          label={tr("고른 열 보이기", "Show selected columns")}
          icon={F.chevronRight}
          disabled={!pickL.length}
          onClick={() => { setShown(COLUMNS.filter((c) => shown.includes(c) || pickL.includes(c))); setPickL([]); }}
        />
        <IconButton
          label={tr("고른 열 숨기기", "Hide selected columns")}
          icon={F.chevronLeft}
          disabled={!pickR.length}
          onClick={() => { setShown(shown.filter((c) => !pickR.includes(c))); setPickR([]); }}
        />
      </div>
      <Listbox label={tr("보이는 열", "Visible columns")} selectionMode="multiple" options={opts(shown)} value={pickR} onValueChange={setPickR} style={{ height: 220 }} emptyLabel={tr("보이는 열이 없습니다", "No visible columns")} />
    </div>
  );
}

function FormExample() {
  const [sent, setSent] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new FormData(e.currentTarget).getAll("notify").join(", ") || tr("없음", "none"));
  };
  return (
    <form className="grid w-full max-w-sm gap-3" onSubmit={submit} onReset={() => setSent("")}>
      <Field label={NOTIFY} description={tr("Space로 켜고 끄고, Ctrl/⌘+A로 모두 고릅니다.", "Space toggles; Ctrl/⌘+A selects all.")}>
        <Listbox selectionMode="multiple" name="notify" options={channels} defaultValue={["mail-mention", "push-deadline"]} style={{ maxHeight: 260 }} />
      </Field>
      <div className="flex gap-2">
        <Button size="sm" type="submit">{tr("저장", "Save")}</Button>
        <Button size="sm" type="reset" variant="secondary">{tr("되돌리기", "Reset")}</Button>
      </div>
      <p className="text-sm text-text-hint">{tr("보낸 값", "Submitted")}: {sent || "—"}</p>
    </form>
  );
}

export default function ListboxPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("Tab으로 들어가 ㅈ을 쳐 보세요. 초성으로 찾습니다.", "Tab in and type “m” to jump to Maya. Korean labels also match by initial consonant.")}
        render={(v) => {
          const horizontal = v.orientation === "horizontal";
          const options = v.empty ? [] : horizontal ? sizes : DATA[v.data];
          const box = (
            <Listbox
              key={`${v.selectionMode}-${v.data}-${v.orientation}`}
              options={options}
              selectionMode={v.selectionMode}
              orientation={v.orientation}
              label={v.field ? undefined : horizontal ? TEXT_SIZE : ASSIGNEE}
              defaultValue={horizontal ? ["m"] : v.data === "people" ? [tr("jun", "jordan")] : ["mail-mention"]}
              disabled={v.disabled}
              style={horizontal ? undefined : { maxHeight: 280 }}
            />
          );
          return (
            <Dir rtl={v.rtl}>
              <div className={horizontal ? "w-full max-w-md" : "w-full max-w-sm"}>
                {v.field ? <Field label={horizontal ? TEXT_SIZE : v.data === "people" ? ASSIGNEE : NOTIFY}>{box}</Field> : box}
              </div>
            </Dir>
          );
        }}
        code={(v) => {
          const horizontal = v.orientation === "horizontal";
          const name = horizontal ? TEXT_SIZE : v.data === "people" ? ASSIGNEE : NOTIFY;
          const data = horizontal
            ? tr(`[
  { value: "s", label: "작게" },
  { value: "m", label: "보통" },
  { value: "l", label: "크게" },
];`, `[
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
];`)
            : v.data === "people"
              ? tr(`[
  { value: "haneul", label: "김하늘", description: "디자이너 · 서울" },
  { value: "jun", label: "이준", description: "개발자 · 부산" },
  { value: "seoyeon", label: "박서연", description: "휴가 중", disabled: true },
];`, `[
  { value: "avery", label: "Avery Chen", description: "Designer · New York" },
  { value: "jordan", label: "Jordan Lee", description: "Developer · Austin" },
  { value: "sam", label: "Sam Patel", description: "On leave", disabled: true },
];`)
              : tr(`[
  { value: "mail-mention", label: "멘션", group: "메일", icon: <MailIcon /> },
  { value: "push-mention", label: "멘션", group: "푸시 알림", icon: <BellIcon /> },
  { value: "push-deadline", label: "마감 하루 전", group: "푸시 알림", icon: <BellIcon /> },
];`, `[
  { value: "mail-mention", label: "Mentions", group: "Email", icon: <MailIcon /> },
  { value: "push-mention", label: "Mentions", group: "Push", icon: <BellIcon /> },
  { value: "push-deadline", label: "A day before due", group: "Push", icon: <BellIcon /> },
];`);
          const box = jsx("Listbox", {
            options: raw("options"),
            selectionMode: unless(v.selectionMode, "single"),
            orientation: unless(v.orientation, "vertical"),
            label: v.field ? undefined : name,
            value: raw("value"),
            onValueChange: raw("setValue"),
            emptyLabel: v.empty ? tr("항목이 없습니다", "No items") : undefined,
            disabled: v.disabled,
          });
          const body = v.field ? jsx("Field", { label: name }, box) : box;
          return snippet(v.field ? ["Listbox", "Field"] : ["Listbox"], `const options = ${data}
const [value, setValue] = useState<string[]>([]);

${dirCode(v.rtl, body)}`);
        }}
      />

      <Examples>
        <Example
          title={tr("옮기기 목록", "Transfer list")}
          description={tr("Shift+↑/↓로 선택을 넓혀 보세요.", "Extend the selection with Shift+↑/↓.")}
          stage="start"
          code={tr(`const [shown, setShown] = useState(["이름", "상태", "마감일"]);
const [pickL, setPickL] = useState<string[]>([]);
const [pickR, setPickR] = useState<string[]>([]);
const hidden = COLUMNS.filter((c) => !shown.includes(c));

<div className="grid items-center gap-2" style={{ gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)" }}>
  <Listbox label="숨긴 열" selectionMode="multiple" options={opts(hidden)} value={pickL} onValueChange={setPickL} style={{ height: 220 }} />
  <div className="grid gap-2">
    <IconButton label="고른 열 보이기" icon={<ChevronRightIcon />} disabled={!pickL.length}
      onClick={() => { setShown(COLUMNS.filter((c) => shown.includes(c) || pickL.includes(c))); setPickL([]); }} />
    <IconButton label="고른 열 숨기기" icon={<ChevronLeftIcon />} disabled={!pickR.length}
      onClick={() => { setShown(shown.filter((c) => !pickR.includes(c))); setPickR([]); }} />
  </div>
  <Listbox label="보이는 열" selectionMode="multiple" options={opts(shown)} value={pickR} onValueChange={setPickR} style={{ height: 220 }} />
</div>`, `const [shown, setShown] = useState(["Name", "Status", "Due date"]);
const [pickL, setPickL] = useState<string[]>([]);
const [pickR, setPickR] = useState<string[]>([]);
const hidden = COLUMNS.filter((c) => !shown.includes(c));

<div className="grid items-center gap-2" style={{ gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)" }}>
  <Listbox label="Hidden columns" selectionMode="multiple" options={opts(hidden)} value={pickL} onValueChange={setPickL} style={{ height: 220 }} />
  <div className="grid gap-2">
    <IconButton label="Show selected columns" icon={<ChevronRightIcon />} disabled={!pickL.length}
      onClick={() => { setShown(COLUMNS.filter((c) => shown.includes(c) || pickL.includes(c))); setPickL([]); }} />
    <IconButton label="Hide selected columns" icon={<ChevronLeftIcon />} disabled={!pickR.length}
      onClick={() => { setShown(shown.filter((c) => !pickR.includes(c))); setPickR([]); }} />
  </div>
  <Listbox label="Visible columns" selectionMode="multiple" options={opts(shown)} value={pickR} onValueChange={setPickR} style={{ height: 220 }} />
</div>`)}
        >
          <Transfer />
        </Example>

        <Example
          title={tr("폼으로 보내기", "Submitting with a form")}
          description={tr("name이 있으면 고른 값마다 숨은 input으로 제출됩니다.", "With a name, each selected value submits as a hidden input.")}
          stage="start"
          code={`<form onSubmit={save}>
  <Field label="${NOTIFY}">
    <Listbox
      selectionMode="multiple"
      name="notify"
      options={channels}
      defaultValue={["mail-mention", "push-deadline"]}
      style={{ maxHeight: 260 }}
    />
  </Field>
  <Button size="sm" type="submit">${tr("저장", "Save")}</Button>
  <Button size="sm" type="reset" variant="secondary">${tr("되돌리기", "Reset")}</Button>
</form>`}
        >
          <FormExample />
        </Example>

        <Example
          title={tr("가로 목록", "Horizontal list")}
          description={tr("←/→로 옮깁니다. 넘치면 옆으로 스크롤합니다.", "Move with ←/→. Scrolls sideways when it overflows.")}
          stage="start"
          code={`<Listbox label="${TEXT_SIZE}" orientation="horizontal" defaultValue={["m"]} options={sizes} />`}
        >
          <Listbox label={TEXT_SIZE} orientation="horizontal" defaultValue={["m"]} options={sizes} />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Listbox"
          note={tr("role=\"listbox\" <div>의 속성을 받습니다. 길면 style의 maxHeight로 스크롤하게 합니다.", "Takes the attributes of its role=\"listbox\" <div>. For long lists, set a maxHeight in style to scroll.")}
          rows={[
            { name: "options", type: "ListboxOption[]", required: true, description: tr("Select와 같은 모양: { value, label, textValue?, disabled?, group?, description?, icon? }. 그룹 없는 옵션이 먼저 옵니다.", "Same shape as Select: { value, label, textValue?, disabled?, group?, description?, icon? }. Ungrouped options come first.") },
            { name: "selectionMode", type: '"single" | "multiple"', default: '"single"', description: tr("single은 화살표를 따라 선택, multiple은 Space로 켜고 끕니다.", "single selects as the arrows move; multiple toggles with Space.") },
            { name: "value / defaultValue", type: "string[]", default: "[]", description: tr("고른 값(single도 많아야 하나인 배열). 목록 순서대로.", "Selected values (an array of at most one in single mode), in list order.") },
            { name: "onValueChange", type: "(value: string[]) => void", description: tr("선택이 바뀔 때.", "Called when the selection changes.") },
            { name: "label", type: "string", description: tr("접근 가능한 이름. aria-labelledby가 있거나 Field 안이면 쓰지 않습니다.", "The accessible name. Not needed with aria-labelledby or inside a Field.") },
            { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: tr("↑/↓ 또는 ←/→(RTL에서 반대).", "↑/↓ or ←/→ (reversed in RTL).") },
            { name: "name", type: "string", description: tr("고른 값마다 숨은 input으로 폼에 제출합니다. 폼 reset은 처음 값으로.", "Submits each selected value as a hidden input. A form reset restores the initial values.") },
            { name: "form", type: "string", description: tr("폼 밖에 있을 때 연결할 폼의 id.", "The id of the form to join, when outside it.") },
            { name: "disabled", type: "boolean", description: tr("목록 전체를 끕니다.", "Disables the whole list.") },
            { name: "emptyLabel", type: "ReactNode", default: tr('"항목이 없습니다"', '"No items"'), description: tr("옵션이 없을 때의 문구.", "Shown when there are no options.") },
          ]}
        />
      </Props>
    </>
  );
}
