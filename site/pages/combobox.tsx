import { useEffect, useState } from "react";
import { Button, Combobox, Field, Switch, type ComboboxOption } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

// Korean cities (where typing initial consonants finds them) in Korean; world cities in English.
const cities: ComboboxOption[] = tr(
  ["서울", "부산", "인천", "대구", "대전", "광주", "울산", "세종", "수원", "춘천", "강릉", "전주", "제주"],
  ["Amsterdam", "Berlin", "Boston", "Chicago", "Lisbon", "London", "Madrid", "Paris", "Seattle", "Seoul", "Sydney", "Tokyo", "Toronto"],
).map((c) => ({ value: c, label: c }));
const plans: ComboboxOption[] = [
  { value: "free", label: "Free", description: tr("팀원 3명, 프로젝트 2개", "3 members, 2 projects") },
  { value: "team", label: "Team", description: tr("좌석당 월 ₩12,000", "$9 per seat / month") },
  { value: "business", label: "Business", description: tr("SSO · 감사 로그 포함", "Includes SSO and audit logs") },
  { value: "enterprise", label: "Enterprise", description: tr("영업팀 문의", "Contact sales"), disabled: true },
];
const people = tr(
  ["김민지", "이도윤", "박서연", "최하준", "정지우", "강서준", "조하은", "윤시우", "장예린", "임주원", "한지호", "오수아"],
  ["Olivia Chen", "Daniel Park", "Maya Patel", "Ethan Brooks", "Sofia Rossi", "Liam Carter", "Ava Nguyen", "Noah Kim", "Emma Wilson", "Lucas Silva", "Chloe Martin", "Owen Hughes"],
);
const categories: ComboboxOption[] = tr(["회의", "출장", "교육", "휴가", "개인 일정"], ["Meeting", "Business trip", "Training", "Vacation", "Personal"]).map((c) => ({ value: c, label: c }));
const groupOf = (group: string) => (c: string): ComboboxOption => ({ value: c, label: c, group });
const regions: ComboboxOption[] = tr(
  [
    ...["서울", "인천", "수원", "성남"].map(groupOf("수도권")),
    ...["부산", "대구", "울산", "창원"].map(groupOf("영남")),
    ...["광주", "전주", "목포"].map(groupOf("호남")),
    ...["대전", "세종", "청주"].map(groupOf("충청")),
  ],
  [
    ...["Amsterdam", "Berlin", "Lisbon", "Madrid"].map(groupOf("Europe")),
    ...["Boston", "Chicago", "Toronto", "Vancouver"].map(groupOf("North America")),
    ...["Seoul", "Singapore", "Tokyo"].map(groupOf("Asia")),
    ...["Auckland", "Melbourne", "Sydney"].map(groupOf("Oceania")),
  ],
);
const skills: ComboboxOption[] = [
  ...["React", "Vue", "Svelte", "Angular"].map((c) => ({ value: c.toLowerCase(), label: c, group: tr("프런트엔드", "Frontend") })),
  ...["Node.js", "Go", "Kotlin", "Python"].map((c) => ({ value: c.toLowerCase(), label: c, group: tr("서버", "Backend") })),
  ...["Figma", "Framer"].map((c) => ({ value: c.toLowerCase(), label: c, group: tr("디자인", "Design") })),
];
const CITY_PLACEHOLDER = tr("도시 이름", "City name");

const controls = {
  data: ctl.radio(tr("옵션", "Options"), [{ value: "cities", label: tr("도시", "Cities") }, { value: "groups", label: tr("지역 그룹", "Grouped by region") }, { value: "plans", label: tr("설명 있는 요금제", "Plans with descriptions") }], "cities"),
  multiple: ctl.bool("multiple", false, { description: tr("여러 개를 칩으로 고릅니다.", "Pick several, shown as chips.") }),
  size: ctl.radio("size", ["md", "sm"], "md"),
  placeholder: ctl.text("placeholder", CITY_PLACEHOLDER),
  allowCustom: ctl.bool("allowCustom", false, { description: tr("목록에 없는 글자도 값이 됩니다.", "Text not in the list can be the value too."), when: (v) => !v.multiple }),
  loading: ctl.bool("loading", false, { description: tr("스피너 행을 보여 줍니다.", "Shows a spinner row.") }),
  readOnly: ctl.bool("readOnly"),
  disabled: ctl.bool("disabled"),
};

/** A pretend server search: answers after a short wait. */
function useSearch(text: string) {
  const [state, setState] = useState<{ loading: boolean; hits: ComboboxOption[] }>({ loading: false, hits: [] });
  useEffect(() => {
    const q = text.trim();
    if (!q) return setState({ loading: false, hits: [] });
    setState((s) => ({ ...s, loading: true }));
    const t = setTimeout(() => setState({ loading: false, hits: people.filter((p) => p.includes(q)).map((p) => ({ value: p, label: p })) }), 600);
    return () => clearTimeout(t);
  }, [text]);
  return state;
}

function AsyncExample() {
  const [who, setWho] = useState<string | null>(null);
  const [text, setText] = useState("");
  const search = useSearch(text);
  return (
    <Field label={tr("담당자", "Assignee")} description={who ? tr(`선택: ${who}`, `Selected: ${who}`) : tr("서버 검색을 흉내 냅니다(0.6초).", "Simulates a server search (0.6s).")} className="w-full max-w-sm">
      <Combobox
        options={search.hits}
        filter={false}
        loading={search.loading}
        emptyLabel={text.trim() ? tr("찾는 사람이 없습니다", "No one found") : tr("이름을 입력하세요", "Type a name")}
        inputValue={text}
        onInputChange={setText}
        value={who}
        onValueChange={setWho}
        placeholder={tr("이름 검색", "Search by name")}
      />
    </Field>
  );
}

function MultipleExample() {
  const [picked, setPicked] = useState<string[]>(["react"]);
  const names = picked.map((v) => skills.find((o) => o.value === v)?.label).join(", ");
  return (
    <Field label={tr("기술 스택", "Tech stack")} description={picked.length ? tr(`값: ${names}`, `Value: ${names}`) : tr("여러 개 고를 수 있습니다.", "You can pick several.")} required className="w-full max-w-sm">
      <Combobox multiple options={skills} value={picked} onValueChange={setPicked} name="skills" placeholder={tr("기술 검색", "Search skills")} />
    </Field>
  );
}

function CustomExample() {
  const [cat, setCat] = useState<string | null>(null);
  return (
    <Field label={tr("일정 분류", "Event type")} description={cat ? tr(`값: ${cat}`, `Value: ${cat}`) : tr("목록에 없으면 입력한 그대로 씁니다.", "Anything not in the list is used as typed.")} className="w-full max-w-sm">
      <Combobox options={categories} value={cat} onValueChange={setCat} allowCustom placeholder={tr("분류", "Type")} />
    </Field>
  );
}

function OpenExample() {
  const [open, setOpen] = useState(false);
  const [lock, setLock] = useState(false);
  const [venue, setVenue] = useState<string | null>(null);
  return (
    <div className="grid w-full max-w-sm gap-3">
      <Field label={tr("워크숍 장소", "Workshop location")}>
        <Combobox options={cities} value={venue} onValueChange={setVenue} open={open} onOpenChange={(o) => { if (!lock) setOpen(o); }} placeholder={CITY_PLACEHOLDER} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{tr("목록 열기", "Open list")}</Button>
        <Switch size="sm" label={tr("닫기 거절", "Refuse to close")} checked={lock} onCheckedChange={setLock} />
      </div>
    </div>
  );
}

const fieldLabel = (data: string, multiple: boolean) =>
  data === "plans" ? tr("요금제", "Plan") : multiple ? tr("방문 도시", "Cities to visit") : tr("출발 도시", "Departure city");

export default function ComboboxPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        render={(v) => {
          const options = v.data === "cities" ? cities : v.data === "groups" ? regions : plans;
          const label = fieldLabel(v.data, v.multiple);
          const common = { options, size: v.size, placeholder: v.placeholder, loading: v.loading, readOnly: v.readOnly, disabled: v.disabled };
          const first = v.data === "plans" ? "team" : tr("서울", "Seoul");
          return (
            <Field label={label} description={tr("초성만 쳐도 찾습니다(ㅈㅈ → 전주, 제주).", "Matches anywhere in the name (type \"on\" → Boston, Lisbon, London, Toronto).")} className="w-full max-w-sm">
              {v.multiple ? (
                <Combobox key={`${v.data}-${v.readOnly}-m`} multiple {...common} defaultValue={v.readOnly ? [first] : []} />
              ) : (
                <Combobox key={`${v.data}-${v.readOnly}`} {...common} allowCustom={v.allowCustom} defaultValue={v.readOnly ? first : null} />
              )}
            </Field>
          );
        }}
        code={(v) =>
          snippet(["Combobox", "Field"], `const options = ${v.data === "cities"
            ? `${tr('["서울", "부산", "인천", "대구"]', '["Seoul", "Tokyo", "London", "Paris"]')}.map((c) => ({ value: c, label: c }));`
            : v.data === "groups"
              ? tr(`[
  { value: "서울", label: "서울", group: "수도권" },
  { value: "인천", label: "인천", group: "수도권" },
  { value: "부산", label: "부산", group: "영남" },
  { value: "광주", label: "광주", group: "호남" },
];`, `[
  { value: "Amsterdam", label: "Amsterdam", group: "Europe" },
  { value: "Berlin", label: "Berlin", group: "Europe" },
  { value: "Boston", label: "Boston", group: "North America" },
  { value: "Seoul", label: "Seoul", group: "Asia" },
];`)
              : `[
  { value: "free", label: "Free", description: "${tr("팀원 3명, 프로젝트 2개", "3 members, 2 projects")}" },
  { value: "team", label: "Team", description: "${tr("좌석당 월 ₩12,000", "$9 per seat / month")}" },
  { value: "enterprise", label: "Enterprise", description: "${tr("영업팀 문의", "Contact sales")}", disabled: true },
];`}
${v.multiple ? `const [value, setValue] = useState<string[]>([]);` : `const [value, setValue] = useState<string | null>(null);`}

${jsx("Field", { label: fieldLabel(v.data, v.multiple) }, jsx("Combobox", {
            multiple: v.multiple, options: raw("options"), value: raw("value"), onValueChange: raw("setValue"), size: unless(v.size, "md"), placeholder: v.placeholder || undefined,
            allowCustom: !v.multiple && v.allowCustom, loading: v.loading, readOnly: v.readOnly, disabled: v.disabled,
          }))}`)
        }
      />

      <Examples>
        <Example
          title={tr("여러 개 고르기", "Multiple selection")}
          description={tr("값은 string[]. 빈 입력에서 Backspace로 마지막 칩을 지워 보세요.", "The value is a string[]. Press Backspace in an empty input to remove the last chip.")}
          stage="start"
          code={`const [picked, setPicked] = useState<string[]>(["react"]);

<Field label="${tr("기술 스택", "Tech stack")}" description="${tr("여러 개 고를 수 있습니다.", "You can pick several.")}" required>
  <Combobox
    multiple
    options={skills} // { value, label, group }
    value={picked}
    onValueChange={setPicked}
    name="skills"
    placeholder="${tr("기술 검색", "Search skills")}"
  />
</Field>`}
        >
          <MultipleExample />
        </Example>

        <Example
          title={tr("옵션 그룹", "Option groups")}
          description={tr("옵션에 group을 주면 그 머리글 아래로 모입니다.", "Options with a group gather under that heading.")}
          stage="start"
          code={`const regions = ${tr(`[
  { value: "서울", label: "서울", group: "수도권" },
  { value: "인천", label: "인천", group: "수도권" },
  { value: "부산", label: "부산", group: "영남" },
  { value: "대구", label: "대구", group: "영남" },
  { value: "광주", label: "광주", group: "호남" },
]`, `[
  { value: "Amsterdam", label: "Amsterdam", group: "Europe" },
  { value: "Berlin", label: "Berlin", group: "Europe" },
  { value: "Boston", label: "Boston", group: "North America" },
  { value: "Toronto", label: "Toronto", group: "North America" },
  { value: "Seoul", label: "Seoul", group: "Asia" },
]`)};

<Field label="${tr("지점", "Office")}">
  <Combobox options={regions} placeholder="${CITY_PLACEHOLDER}" />
</Field>`}
        >
          <Field label={tr("지점", "Office")} description={tr("'주'를 쳐 보세요. 남은 옵션이 없는 그룹은 사라집니다.", "Type \"on\". Groups with no options left disappear.")} className="w-full max-w-sm">
            <Combobox options={regions} placeholder={CITY_PLACEHOLDER} />
          </Field>
        </Example>

        <Example
          title={tr("서버에서 찾기", "Server-side search")}
          description={tr("inputValue를 제어하고 filter={false}로 결과를 그대로 보여 줍니다.", "Control inputValue and pass filter={false} to show results as they come.")}
          stage="start"
          code={`const [text, setText] = useState("");
const [who, setWho] = useState<string | null>(null);
const { loading, hits } = useMemberSearch(text); // ${tr("서버 검색", "server search")}

<Field label="${tr("담당자", "Assignee")}">
  <Combobox
    options={hits}
    filter={false}
    loading={loading}
    emptyLabel={text.trim() ? "${tr("찾는 사람이 없습니다", "No one found")}" : "${tr("이름을 입력하세요", "Type a name")}"}
    inputValue={text}
    onInputChange={setText}
    value={who}
    onValueChange={setWho}
    placeholder="${tr("이름 검색", "Search by name")}"
  />
</Field>`}
        >
          <AsyncExample />
        </Example>

        <Example
          title={tr("자유 입력", "Free text")}
          description={tr("Enter를 누르거나 포커스를 옮기면 입력한 글자가 값이 됩니다.", "Press Enter or move focus away, and the typed text becomes the value.")}
          stage="start"
          code={`<Field label="${tr("일정 분류", "Event type")}" description="${tr("목록에 없으면 입력한 그대로 씁니다.", "Anything not in the list is used as typed.")}">
  <Combobox options={categories} value={cat} onValueChange={setCat} allowCustom placeholder="${tr("분류", "Type")}" />
</Field>`}
        >
          <CustomExample />
        </Example>

        <Example
          title={tr("열림을 부모가 제어", "Parent-controlled open state")}
          description={tr("부모가 열면 입력란으로 포커스가 갑니다.", "When the parent opens it, focus moves to the input.")}
          stage="start"
          code={`const [open, setOpen] = useState(false);

<Field label="${tr("워크숍 장소", "Workshop location")}">
  <Combobox options={cities} value={venue} onValueChange={setVenue} open={open} onOpenChange={setOpen} />
</Field>
<Button variant="secondary" size="sm" onClick={() => setOpen(true)}>${tr("목록 열기", "Open list")}</Button>`}
        >
          <OpenExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title={tr("Combobox (공통)", "Combobox (shared)")}
          note={tr("ComboboxSingleProps | ComboboxMultipleProps 유니언의 공통 prop입니다. 네이티브 <input> 속성도 받고, name이 있으면 값이 제출됩니다.", "Props shared by the ComboboxSingleProps | ComboboxMultipleProps union. Also takes native <input> attributes; with name, the value is submitted.")}
          rows={[
            { name: "options", type: "ComboboxOption[]", required: true, description: tr("{ value, label, textValue?, description?, disabled?, group? } 목록.", "A list of { value, label, textValue?, description?, disabled?, group? }.") },
            { name: "inputValue / defaultInputValue", type: "string", description: tr("입력란의 글자. 비동기 검색에서 제어합니다.", "The input's text. Control it for async search.") },
            { name: "onInputChange", type: "(text: string) => void", description: tr("입력할 때마다.", "Called on every keystroke.") },
            { name: "filter", type: "((option, query) => boolean) | false", default: tr("부분 일치 + 초성", "Substring + Korean initials"), description: tr("어떤 옵션이 남을지. false면 options를 그대로 보여 줍니다.", "Which options stay. false shows options as given.") },
            { name: "loading", type: "boolean", description: tr("스피너 행을 보이고 목록을 busy로 표시합니다.", "Shows a spinner row and marks the list busy.") },
            { name: "loadingLabel", type: "ReactNode", default: tr('"불러오는 중…"', '"Loading…"'), description: tr("로딩 행 문구.", "Text of the loading row.") },
            { name: "emptyLabel", type: "ReactNode", default: tr('"결과가 없습니다"', '"No results"'), description: tr("결과가 없을 때 문구.", "Text when nothing matches.") },
            { name: "statusLabel", type: "(count: number) => string", default: tr('"결과 N개"', '"N results"'), description: tr("결과 수를 읽어 주는 polite 알림.", "Polite announcement of the result count.") },
            { name: "openLabel", type: "string", default: tr('"목록 열기"', '"Show options"'), description: tr("꺾쇠 버튼의 이름.", "Accessible name of the chevron button.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("컨트롤 높이.", "Control height.") },
            { name: "open / defaultOpen", type: "boolean", description: tr("목록 열림(제어·비제어). disabled·readOnly면 열리지 않습니다.", "Whether the list is open (controlled or not). Never opens when disabled or readOnly.") },
            { name: "onOpenChange", type: "(open: boolean) => void", description: tr("사용자가 열고 닫을 때.", "Called when the user opens or closes it.") },
          ]}
        />
        <PropsTable
          title="ComboboxSingleProps"
          note={tr("multiple이 없을 때(기본).", "Without multiple (the default).")}
          rows={[
            { name: "multiple", type: "false", description: tr("생략하거나 false.", "Omitted or false.") },
            { name: "value / defaultValue", type: "string | null", default: "null", description: tr("고른 값(allowCustom이면 입력한 글자). 비어 있으면 null.", "The chosen value (the typed text with allowCustom). null when empty.") },
            { name: "onValueChange", type: "(value: string | null) => void", description: tr("값이 바뀔 때.", "Called when the value changes.") },
            { name: "allowCustom", type: "boolean", description: tr("목록에 없는 글자도 Enter·blur로 값이 됩니다.", "Text not in the list becomes the value on Enter or blur.") },
          ]}
        />
        <PropsTable
          title="ComboboxMultipleProps"
          note={tr("multiple일 때. 자유 입력은 TagInput으로 하므로 allowCustom이 없습니다.", "With multiple. There's no allowCustom; use TagInput for free entry.")}
          rows={[
            { name: "multiple", type: "true", required: true, description: tr("여러 개 선택. 고른 뒤에도 목록이 열려 있습니다.", "Multiple selection. The list stays open after each pick.") },
            { name: "value / defaultValue", type: "string[]", default: "[]", description: tr("고른 순서대로. 폼 reset은 처음 값으로(제어면 onValueChange로).", "In the order picked. A form reset restores the initial value (via onValueChange when controlled).") },
            { name: "onValueChange", type: "(value: string[]) => void", description: tr("값이 바뀔 때.", "Called when the value changes.") },
            { name: "removeLabel", type: "(label: string) => string", default: tr('"{label} 선택 해제"', '"Remove {label}"'), description: tr("칩마다 붙는 지우기 버튼의 이름.", "Accessible name of each chip's remove button.") },
            { name: "addedMessage / removedMessage", type: "(label: string) => string", default: tr('"{label} 선택함" / "{label} 선택 해제함"', '"{label} selected" / "{label} removed"'), description: tr("고르고 뺄 때 읽어 주는 polite 알림.", "Polite announcements on adding and removing.") },
            { name: "listLabel", type: "string", default: tr('"선택한 항목"', '"Selected items"'), description: tr("칩 목록의 이름.", "Accessible name of the chip list.") },
            { name: "requiredMessage", type: "string", default: tr('"하나 이상 선택하세요."', '"Select at least one."'), description: tr("required인데 고른 것이 없을 때의 검사 문구.", "Validation message when required and nothing is picked.") },
          ]}
        />
      </Props>
    </>
  );
}
