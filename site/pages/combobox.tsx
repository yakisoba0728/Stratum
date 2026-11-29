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

const controls = {
  data: ctl.radio("옵션", [{ value: "cities", label: "도시" }, { value: "plans", label: "설명 있는 요금제" }], "cities"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  placeholder: ctl.text("placeholder", "도시 이름"),
  allowCustom: ctl.bool("allowCustom", false, { description: "목록에 없는 글자도 값이 됩니다." }),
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
        render={(v) => (
          <Field label={v.data === "cities" ? "출발 도시" : "요금제"} description="초성만 쳐도 찾습니다(ㅈㅈ → 전주, 제주)." className="w-full max-w-sm">
            <Combobox
              key={`${v.data}-${v.readOnly}`}
              options={v.data === "cities" ? cities : plans}
              size={v.size}
              placeholder={v.placeholder}
              allowCustom={v.allowCustom}
              loading={v.loading}
              readOnly={v.readOnly}
              disabled={v.disabled}
              defaultValue={v.readOnly ? (v.data === "cities" ? "서울" : "team") : null}
            />
          </Field>
        )}
        code={(v) =>
          snippet(["Combobox", "Field"], `const options = ${v.data === "cities"
            ? `["서울", "부산", "인천", "대구"].map((c) => ({ value: c, label: c }));`
            : `[
  { value: "free", label: "Free", description: "팀원 3명, 프로젝트 2개" },
  { value: "team", label: "Team", description: "좌석당 월 ₩12,000" },
  { value: "enterprise", label: "Enterprise", description: "영업팀 문의", disabled: true },
];`}

${jsx("Field", { label: v.data === "cities" ? "출발 도시" : "요금제" }, jsx("Combobox", {
            options: raw("options"), value: raw("value"), onValueChange: raw("setValue"), size: unless(v.size, "md"), placeholder: v.placeholder || undefined,
            allowCustom: v.allowCustom, loading: v.loading, readOnly: v.readOnly, disabled: v.disabled,
          }))}`)
        }
      />

      <Examples>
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
          title="Combobox"
          note="네이티브 <input>의 속성(placeholder, name, required, readOnly, disabled …)도 받습니다. name이 있으면 숨은 input으로 값이 제출됩니다."
          rows={[
            { name: "options", type: "ComboboxOption[]", required: true, description: "{ value, label, textValue?, description?, disabled? } 목록." },
            { name: "value / defaultValue", type: "string | null", default: "null", description: "고른 값(allowCustom이면 입력한 글자). 비어 있으면 null." },
            { name: "onValueChange", type: "(value: string | null) => void", description: "값이 바뀔 때." },
            { name: "inputValue / defaultInputValue", type: "string", description: "입력란의 글자. 비동기 검색에서 제어합니다." },
            { name: "onInputChange", type: "(text: string) => void", description: "입력할 때마다." },
            { name: "filter", type: "((option, query) => boolean) | false", default: "부분 일치 + 초성", description: "어떤 옵션이 남을지. false면 options를 그대로 보여 줍니다." },
            { name: "loading", type: "boolean", description: "스피너 행을 보이고 목록을 busy로 표시합니다." },
            { name: "loadingLabel", type: "ReactNode", default: '"불러오는 중…"', description: "로딩 행 문구." },
            { name: "emptyLabel", type: "ReactNode", default: '"결과가 없습니다"', description: "결과가 없을 때 문구." },
            { name: "statusLabel", type: "(count: number) => string", default: '"결과 N개"', description: "결과 수를 읽어 주는 polite 알림." },
            { name: "allowCustom", type: "boolean", description: "목록에 없는 글자도 Enter·blur로 값이 됩니다." },
            { name: "openLabel", type: "string", default: '"목록 열기"', description: "꺾쇠 버튼의 이름." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "컨트롤 높이." },
            { name: "open / defaultOpen", type: "boolean", description: "목록 열림(제어·비제어). disabled·readOnly 동안은 보이지 않습니다." },
            { name: "onOpenChange", type: "(open: boolean) => void", description: "사용자가 열고 닫을 때 한 번씩." },
          ]}
        />
      </Props>
    </>
  );
}
