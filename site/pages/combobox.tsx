import { useEffect, useState } from "react";
import { Button, Combobox, Field, Switch, type ComboboxOption } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const cities: ComboboxOption[] = ["서울", "부산", "인천", "대구", "대전", "광주", "울산", "세종", "수원", "춘천", "강릉", "전주", "제주"].map((c) => ({ value: c, label: c }));
const plans: ComboboxOption[] = [
  { value: "free", label: "Free", description: "팀원 3명, 프로젝트 2개" },
  { value: "team", label: "Team", description: "좌석당 월 ₩12,000" },
  { value: "business", label: "Business", description: "SSO · 감사 로그 포함" },
  { value: "enterprise", label: "Enterprise", description: "영업팀 문의", disabled: true },
];
const people = ["김민지", "이도윤", "박서연", "최하준", "정지우", "강서준", "조하은", "윤시우", "장예린", "임주원", "한지호", "오수아"];
const categories: ComboboxOption[] = ["회의", "출장", "교육", "휴가", "개인 일정"].map((c) => ({ value: c, label: c }));
const regions: ComboboxOption[] = [
  ...["서울", "인천", "수원", "성남"].map((c) => ({ value: c, label: c, group: "수도권" })),
  ...["부산", "대구", "울산", "창원"].map((c) => ({ value: c, label: c, group: "영남" })),
  ...["광주", "전주", "목포"].map((c) => ({ value: c, label: c, group: "호남" })),
  ...["대전", "세종", "청주"].map((c) => ({ value: c, label: c, group: "충청" })),
];
const skills: ComboboxOption[] = [
  ...["React", "Vue", "Svelte", "Angular"].map((c) => ({ value: c.toLowerCase(), label: c, group: "프런트엔드" })),
  ...["Node.js", "Go", "Kotlin", "Python"].map((c) => ({ value: c.toLowerCase(), label: c, group: "서버" })),
  ...["Figma", "Framer"].map((c) => ({ value: c.toLowerCase(), label: c, group: "디자인" })),
];

const controls = {
  data: ctl.radio("옵션", [{ value: "cities", label: "도시" }, { value: "groups", label: "지역 그룹" }, { value: "plans", label: "설명 있는 요금제" }], "cities"),
  multiple: ctl.bool("multiple", false, { description: "여러 개를 칩으로 고릅니다. 고른 뒤에도 목록이 열려 있습니다." }),
  size: ctl.radio("size", ["md", "sm"], "md"),
  placeholder: ctl.text("placeholder", "도시 이름"),
  allowCustom: ctl.bool("allowCustom", false, { description: "목록에 없는 글자도 값이 됩니다.", when: (v) => !v.multiple }),
  loading: ctl.bool("loading", false, { description: "스피너 행을 보여 줍니다." }),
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
    <Field label="담당자" description={who ? `선택: ${who}` : "서버 검색을 흉내 냅니다(0.6초)."} className="w-full max-w-sm">
      <Combobox
        options={search.hits}
        filter={false}
        loading={search.loading}
        emptyLabel={text.trim() ? "찾는 사람이 없습니다" : "이름을 입력하세요"}
        inputValue={text}
        onInputChange={setText}
        value={who}
        onValueChange={setWho}
        placeholder="이름 검색"
      />
    </Field>
  );
}

function MultipleExample() {
  const [picked, setPicked] = useState<string[]>(["react"]);
  const names = picked.map((v) => skills.find((o) => o.value === v)?.label).join(", ");
  return (
    <Field label="기술 스택" description={picked.length ? `값: ${names}` : "여러 개 고를 수 있습니다."} required className="w-full max-w-sm">
      <Combobox multiple options={skills} value={picked} onValueChange={setPicked} name="skills" placeholder="기술 검색" />
    </Field>
  );
}

function CustomExample() {
  const [cat, setCat] = useState<string | null>(null);
  return (
    <Field label="일정 분류" description={cat ? `값: ${cat}` : "목록에 없으면 입력한 그대로 씁니다."} className="w-full max-w-sm">
      <Combobox options={categories} value={cat} onValueChange={setCat} allowCustom placeholder="분류" />
    </Field>
  );
}

function OpenExample() {
  const [open, setOpen] = useState(false);
  const [lock, setLock] = useState(false);
  const [venue, setVenue] = useState<string | null>(null);
  return (
    <div className="grid w-full max-w-sm gap-3">
      <Field label="워크숍 장소">
        <Combobox options={cities} value={venue} onValueChange={setVenue} open={open} onOpenChange={(o) => { if (!lock) setOpen(o); }} placeholder="도시 이름" />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>목록 열기</Button>
        <Switch size="sm" label="닫기 거절" checked={lock} onCheckedChange={setLock} />
      </div>
    </div>
  );
}

export default function ComboboxPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        render={(v) => {
          const options = v.data === "cities" ? cities : v.data === "groups" ? regions : plans;
          const label = v.data === "plans" ? "요금제" : v.multiple ? "방문 도시" : "출발 도시";
          const common = { options, size: v.size, placeholder: v.placeholder, loading: v.loading, readOnly: v.readOnly, disabled: v.disabled };
          const first = v.data === "plans" ? "team" : "서울";
          return (
            <Field label={label} description="초성만 쳐도 찾습니다(ㅈㅈ → 전주, 제주)." className="w-full max-w-sm">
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
            ? `["서울", "부산", "인천", "대구"].map((c) => ({ value: c, label: c }));`
            : v.data === "groups"
              ? `[
  { value: "서울", label: "서울", group: "수도권" },
  { value: "인천", label: "인천", group: "수도권" },
  { value: "부산", label: "부산", group: "영남" },
  { value: "광주", label: "광주", group: "호남" },
];`
              : `[
  { value: "free", label: "Free", description: "팀원 3명, 프로젝트 2개" },
  { value: "team", label: "Team", description: "좌석당 월 ₩12,000" },
  { value: "enterprise", label: "Enterprise", description: "영업팀 문의", disabled: true },
];`}
${v.multiple ? `const [value, setValue] = useState<string[]>([]);` : `const [value, setValue] = useState<string | null>(null);`}

${jsx("Field", { label: v.data === "plans" ? "요금제" : v.multiple ? "방문 도시" : "출발 도시" }, jsx("Combobox", {
            multiple: v.multiple, options: raw("options"), value: raw("value"), onValueChange: raw("setValue"), size: unless(v.size, "md"), placeholder: v.placeholder || undefined,
            allowCustom: !v.multiple && v.allowCustom, loading: v.loading, readOnly: v.readOnly, disabled: v.disabled,
          }))}`)
        }
      />

      <Examples>
        <Example
          title="여러 개 고르기"
          description="multiple이면 값이 string[]이고, 고른 것은 입력란 안의 칩이 됩니다. 고른 뒤에도 목록이 열려 있어 이어서 고르고, 같은 옵션을 다시 고르면 빠집니다. 빈 입력에서 Backspace는 마지막 칩을, ←/→는 칩 사이를 오갑니다. name이 있으면 값마다 숨은 input으로 제출됩니다."
          stage="start"
          code={`const [picked, setPicked] = useState<string[]>(["react"]);

<Field label="기술 스택" description="여러 개 고를 수 있습니다." required>
  <Combobox
    multiple
    options={skills} // { value, label, group }
    value={picked}
    onValueChange={setPicked}
    name="skills"
    placeholder="기술 검색"
  />
</Field>`}
        >
          <MultipleExample />
        </Example>

        <Example
          title="옵션 그룹"
          description="옵션에 group을 주면 그 머리글 아래에 모입니다(role=&quot;group&quot;). 그룹은 처음 나온 순서대로, 걸러서 남은 것이 없는 그룹은 숨습니다."
          stage="start"
          code={`const regions = [
  { value: "서울", label: "서울", group: "수도권" },
  { value: "인천", label: "인천", group: "수도권" },
  { value: "부산", label: "부산", group: "영남" },
  { value: "대구", label: "대구", group: "영남" },
  { value: "광주", label: "광주", group: "호남" },
];

<Field label="지점">
  <Combobox options={regions} placeholder="도시 이름" />
</Field>`}
        >
          <Field label="지점" description="'주'를 쳐 보세요. 남은 옵션이 없는 그룹은 사라집니다." className="w-full max-w-sm">
            <Combobox options={regions} placeholder="도시 이름" />
          </Field>
        </Example>

        <Example
          title="서버에서 찾기"
          description="입력 글자를 제어하고(inputValue·onInputChange) 받은 결과를 그대로 보여 줍니다(filter={false}). 기다리는 동안 loading."
          stage="start"
          code={`const [text, setText] = useState("");
const [who, setWho] = useState<string | null>(null);
const { loading, hits } = useMemberSearch(text); // 서버 검색

<Field label="담당자">
  <Combobox
    options={hits}
    filter={false}
    loading={loading}
    emptyLabel={text.trim() ? "찾는 사람이 없습니다" : "이름을 입력하세요"}
    inputValue={text}
    onInputChange={setText}
    value={who}
    onValueChange={setWho}
    placeholder="이름 검색"
  />
</Field>`}
        >
          <AsyncExample />
        </Example>

        <Example
          title="자유 입력"
          description="allowCustom이면 Enter나 다른 곳으로 옮길 때 입력한 글자가 값이 됩니다."
          stage="start"
          code={`<Field label="일정 분류" description="목록에 없으면 입력한 그대로 씁니다.">
  <Combobox options={categories} value={cat} onValueChange={setCat} allowCustom placeholder="분류" />
</Field>`}
        >
          <CustomExample />
        </Example>

        <Example
          title="열림을 부모가 제어"
          description="open·onOpenChange로 목록 열림을 쥡니다. 부모가 열면 입력란으로 포커스가 가고, 거절하면 닫힌 채로 남습니다."
          stage="start"
          code={`const [open, setOpen] = useState(false);

<Field label="워크숍 장소">
  <Combobox options={cities} value={venue} onValueChange={setVenue} open={open} onOpenChange={setOpen} />
</Field>
<Button variant="secondary" size="sm" onClick={() => setOpen(true)}>목록 열기</Button>`}
        >
          <OpenExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Combobox (공통)"
          note="ComboboxProps는 ComboboxSingleProps | ComboboxMultipleProps 유니언입니다. 아래는 둘이 함께 받는 것(ComboboxBaseProps)이고, 네이티브 <input>의 속성(placeholder, name, required, readOnly, disabled …)도 받습니다. name이 있으면 숨은 input으로 값이 제출됩니다."
          rows={[
            { name: "options", type: "ComboboxOption[]", required: true, description: "{ value, label, textValue?, description?, disabled?, group? } 목록. group이 같은 옵션은 그 머리글 아래에 모입니다." },
            { name: "inputValue / defaultInputValue", type: "string", description: "입력란의 글자. 비동기 검색에서 제어합니다." },
            { name: "onInputChange", type: "(text: string) => void", description: "입력할 때마다." },
            { name: "filter", type: "((option, query) => boolean) | false", default: "부분 일치 + 초성", description: "어떤 옵션이 남을지. false면 options를 그대로 보여 줍니다." },
            { name: "loading", type: "boolean", description: "스피너 행을 보이고 목록을 busy로 표시합니다." },
            { name: "loadingLabel", type: "ReactNode", default: '"불러오는 중…"', description: "로딩 행 문구." },
            { name: "emptyLabel", type: "ReactNode", default: '"결과가 없습니다"', description: "결과가 없을 때 문구." },
            { name: "statusLabel", type: "(count: number) => string", default: '"결과 N개"', description: "결과 수를 읽어 주는 polite 알림." },
            { name: "openLabel", type: "string", default: '"목록 열기"', description: "꺾쇠 버튼의 이름." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "컨트롤 높이." },
            { name: "open / defaultOpen", type: "boolean", description: "목록 열림(제어·비제어). disabled·readOnly 동안은 보이지 않습니다." },
            { name: "onOpenChange", type: "(open: boolean) => void", description: "사용자가 열고 닫을 때 한 번씩." },
          ]}
        />
        <PropsTable
          title="ComboboxSingleProps"
          note="multiple이 없을 때(기본)."
          rows={[
            { name: "multiple", type: "false", description: "생략하거나 false." },
            { name: "value / defaultValue", type: "string | null", default: "null", description: "고른 값(allowCustom이면 입력한 글자). 비어 있으면 null." },
            { name: "onValueChange", type: "(value: string | null) => void", description: "값이 바뀔 때." },
            { name: "allowCustom", type: "boolean", description: "목록에 없는 글자도 Enter·blur로 값이 됩니다." },
          ]}
        />
        <PropsTable
          title="ComboboxMultipleProps"
          note="multiple일 때. 자유 입력은 TagInput의 일이라 allowCustom은 받지 않습니다."
          rows={[
            { name: "multiple", type: "true", required: true, description: "여러 개 선택. 고른 것은 지울 수 있는 칩이 되고 목록은 열린 채 남습니다." },
            { name: "value / defaultValue", type: "string[]", default: "[]", description: "고른 값들, 고른 순서대로. 폼 reset은 defaultValue로 돌아갑니다." },
            { name: "onValueChange", type: "(value: string[]) => void", description: "값이 바뀔 때." },
            { name: "removeLabel", type: "(label: string) => string", default: '"{label} 선택 해제"', description: "칩마다 붙는 지우기 버튼의 이름." },
            { name: "addedMessage / removedMessage", type: "(label: string) => string", default: '"{label} 선택함" / "{label} 선택 해제함"', description: "고르고 뺄 때 읽어 주는 polite 알림." },
            { name: "listLabel", type: "string", default: '"선택한 항목"', description: "칩 목록의 이름." },
            { name: "requiredMessage", type: "string", default: '"하나 이상 선택하세요."', description: "required인데 고른 것이 없을 때의 검사 문구." },
          ]}
        />
      </Props>
    </>
  );
}
