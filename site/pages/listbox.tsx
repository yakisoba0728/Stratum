import { useState, type FormEvent } from "react";
import { Button, Field, IconButton, Listbox, type ListboxOption } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { F } from "../lib/format-icons";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const people: ListboxOption[] = [
  { value: "haneul", label: "김하늘", description: "디자이너 · 서울" },
  { value: "jun", label: "이준", description: "개발자 · 부산" },
  { value: "seoyeon", label: "박서연", description: "휴가 중 (12월 2일까지)", disabled: true },
  { value: "min", label: "최민", description: "기획자 · 원격" },
  { value: "daeun", label: "정다은", description: "마케터 · 서울" },
];

const channels: ListboxOption[] = [
  { value: "mail-mention", label: "멘션", group: "메일", icon: I.mail },
  { value: "mail-digest", label: "하루 요약", group: "메일", icon: I.mail },
  { value: "push-mention", label: "멘션", group: "푸시 알림", icon: I.bell },
  { value: "push-deadline", label: "마감 하루 전", group: "푸시 알림", icon: I.bell },
  { value: "push-file", label: "파일 공유", group: "푸시 알림", icon: I.bell },
  { value: "sms-login", label: "새 기기 로그인", group: "문자", icon: I.lock, description: "보안 알림은 끌 수 없습니다", disabled: true },
  { value: "chat-standup", label: "아침 회의 알림", group: "메신저", icon: I.message },
  { value: "chat-release", label: "배포 소식", group: "메신저", icon: I.message },
];

const sizes: ListboxOption[] = [
  { value: "s", label: "작게" },
  { value: "m", label: "보통" },
  { value: "l", label: "크게" },
  { value: "xl", label: "아주 크게" },
];

const DATA = { people, channels } as const;

const controls = {
  orientation: ctl.radio("orientation", ["vertical", "horizontal"], "vertical"),
  data: ctl.radio("옵션", [{ value: "people", label: "설명 있는 사람" }, { value: "channels", label: "그룹·아이콘" }], "people", { when: (v) => v.orientation === "vertical" }),
  selectionMode: ctl.radio("selectionMode", ["single", "multiple"], "single"),
  field: ctl.bool("Field 안에", true, { description: "Field의 label이 이름이 됩니다. 끄면 label prop으로." }),
  empty: ctl.bool("옵션 없음", false, { description: "emptyLabel을 봅니다." }),
  disabled: ctl.bool("disabled"),
  rtl: { ...rtlControl, when: (v: Record<string, unknown>) => v.orientation === "horizontal" },
};

const COLUMNS = ["이름", "담당자", "상태", "마감일", "우선순위", "태그", "만든 날", "수정한 날", "첨부 파일"];

/** Two lists and the buttons between them. */
function Transfer() {
  const [shown, setShown] = useState(["이름", "상태", "마감일"]);
  const [pickL, setPickL] = useState<string[]>([]);
  const [pickR, setPickR] = useState<string[]>([]);
  const hidden = COLUMNS.filter((c) => !shown.includes(c));
  const opts = (xs: string[]) => xs.map((c) => ({ value: c, label: c }));
  return (
    <div className="grid w-full max-w-lg items-center gap-2" style={{ gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)" }}>
      <Listbox label="숨긴 열" selectionMode="multiple" options={opts(hidden)} value={pickL} onValueChange={setPickL} style={{ height: 220 }} emptyLabel="모두 보입니다" />
      <div className="grid gap-2">
        <IconButton
          label="고른 열 보이기"
          icon={F.chevronRight}
          disabled={!pickL.length}
          onClick={() => { setShown(COLUMNS.filter((c) => shown.includes(c) || pickL.includes(c))); setPickL([]); }}
        />
        <IconButton
          label="고른 열 숨기기"
          icon={F.chevronLeft}
          disabled={!pickR.length}
          onClick={() => { setShown(shown.filter((c) => !pickR.includes(c))); setPickR([]); }}
        />
      </div>
      <Listbox label="보이는 열" selectionMode="multiple" options={opts(shown)} value={pickR} onValueChange={setPickR} style={{ height: 220 }} emptyLabel="보이는 열이 없습니다" />
    </div>
  );
}

function FormExample() {
  const [sent, setSent] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new FormData(e.currentTarget).getAll("notify").join(", ") || "없음");
  };
  return (
    <form className="grid w-full max-w-sm gap-3" onSubmit={submit} onReset={() => setSent("")}>
      <Field label="알림 받을 곳" description="Space로 켜고 끄고, Ctrl/⌘+A로 모두 고릅니다.">
        <Listbox selectionMode="multiple" name="notify" options={channels} defaultValue={["mail-mention", "push-deadline"]} style={{ maxHeight: 260 }} />
      </Field>
      <div className="flex gap-2">
        <Button size="sm" type="submit">저장</Button>
        <Button size="sm" type="reset" variant="secondary">되돌리기</Button>
      </div>
      <p className="text-sm text-text-hint">보낸 값: {sent || "—"}</p>
    </form>
  );
}

export default function ListboxPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description="Tab으로 들어가 ↑/↓로 옮기고(하나 고르기는 옮기는 대로 선택), 글자를 치면 그 항목으로 갑니다. 초성도 됩니다(ㅈ → 정다은)."
        render={(v) => {
          const horizontal = v.orientation === "horizontal";
          const options = v.empty ? [] : horizontal ? sizes : DATA[v.data];
          const box = (
            <Listbox
              key={`${v.selectionMode}-${v.data}-${v.orientation}`}
              options={options}
              selectionMode={v.selectionMode}
              orientation={v.orientation}
              label={v.field ? undefined : horizontal ? "글자 크기" : "담당자"}
              defaultValue={horizontal ? ["m"] : v.data === "people" ? ["jun"] : ["mail-mention"]}
              disabled={v.disabled}
              style={horizontal ? undefined : { maxHeight: 280 }}
            />
          );
          return (
            <Dir rtl={v.rtl}>
              <div className={horizontal ? "w-full max-w-md" : "w-full max-w-sm"}>
                {v.field ? <Field label={horizontal ? "글자 크기" : v.data === "people" ? "담당자" : "알림 받을 곳"}>{box}</Field> : box}
              </div>
            </Dir>
          );
        }}
        code={(v) => {
          const horizontal = v.orientation === "horizontal";
          const name = horizontal ? "글자 크기" : v.data === "people" ? "담당자" : "알림 받을 곳";
          const data = horizontal
            ? `[
  { value: "s", label: "작게" },
  { value: "m", label: "보통" },
  { value: "l", label: "크게" },
];`
            : v.data === "people"
              ? `[
  { value: "haneul", label: "김하늘", description: "디자이너 · 서울" },
  { value: "jun", label: "이준", description: "개발자 · 부산" },
  { value: "seoyeon", label: "박서연", description: "휴가 중", disabled: true },
];`
              : `[
  { value: "mail-mention", label: "멘션", group: "메일", icon: <MailIcon /> },
  { value: "push-mention", label: "멘션", group: "푸시 알림", icon: <BellIcon /> },
  { value: "push-deadline", label: "마감 하루 전", group: "푸시 알림", icon: <BellIcon /> },
];`;
          const box = jsx("Listbox", {
            options: raw("options"),
            selectionMode: unless(v.selectionMode, "single"),
            orientation: unless(v.orientation, "vertical"),
            label: v.field ? undefined : name,
            value: raw("value"),
            onValueChange: raw("setValue"),
            emptyLabel: v.empty ? "항목이 없습니다" : undefined,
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
          title="옮기기 목록"
          description="여러 개 고르는 Listbox 둘과 그 사이 버튼: 보일 열 고르기, 초대할 사람 고르기의 바탕입니다. Shift+↑/↓로 넓히고 Shift+클릭으로 더합니다."
          stage="start"
          code={`const [shown, setShown] = useState(["이름", "상태", "마감일"]);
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
</div>`}
        >
          <Transfer />
        </Example>

        <Example
          title="폼으로 보내기"
          description="name이 있으면 고른 값마다 숨은 input이 생겨 제출되고, 폼 reset은 처음 값으로 돌립니다. 그룹 머리글은 목록을 스크롤하는 동안 위에 붙어 있습니다."
          stage="start"
          code={`<form onSubmit={save}>
  <Field label="알림 받을 곳">
    <Listbox
      selectionMode="multiple"
      name="notify"
      options={channels}
      defaultValue={["mail-mention", "push-deadline"]}
      style={{ maxHeight: 260 }}
    />
  </Field>
  <Button size="sm" type="submit">저장</Button>
  <Button size="sm" type="reset" variant="secondary">되돌리기</Button>
</form>`}
        >
          <FormExample />
        </Example>

        <Example
          title="가로 목록"
          description="orientation=&quot;horizontal&quot;이면 옵션이 한 줄에 놓이고 ←/→(RTL에서 반대)로 옮깁니다. 넘치면 옆으로 스크롤합니다."
          stage="start"
          code={`<Listbox label="글자 크기" orientation="horizontal" defaultValue={["m"]} options={sizes} />`}
        >
          <Listbox label="글자 크기" orientation="horizontal" defaultValue={["m"]} options={sizes} />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Listbox"
          note="role=&quot;listbox&quot; <div>의 속성도 받습니다. 길면 style의 maxHeight·height로 스크롤하게 합니다. Field 안에서는 Field의 레이블·설명과 이어지고 disabled를 물려받습니다."
          rows={[
            { name: "options", type: "ListboxOption[]", required: true, description: "Select와 같은 모양: { value, label, textValue?, disabled?, group?, description?, icon? }. 같은 group은 머리글 아래 모이고, 그룹 없는 옵션이 먼저." },
            { name: "selectionMode", type: '"single" | "multiple"', default: '"single"', description: "single: 화살표를 따라 선택. multiple: Space로 켜고 끄기, Shift+화살표로 넓히기, Ctrl/⌘+A로 모두." },
            { name: "value / defaultValue", type: "string[]", default: "[]", description: "고른 값(single도 많아야 하나인 배열). 목록 순서대로." },
            { name: "onValueChange", type: "(value: string[]) => void", description: "선택이 바뀔 때." },
            { name: "label", type: "string", description: "접근 가능한 이름. aria-labelledby가 있거나 Field 안이면 쓰지 않습니다." },
            { name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: "↑/↓ 또는 ←/→(RTL에서 반대). 가로는 한 줄로 놓입니다." },
            { name: "name", type: "string", description: "고른 값마다 숨은 input으로 폼에 제출합니다. 폼 reset은 처음 값으로." },
            { name: "form", type: "string", description: "폼 밖에 있을 때 연결할 폼의 id." },
            { name: "disabled", type: "boolean", description: "목록 전체를 끕니다." },
            { name: "emptyLabel", type: "ReactNode", default: '"항목이 없습니다"', description: "옵션이 없을 때의 문구." },
          ]}
        />
      </Props>
    </>
  );
}
