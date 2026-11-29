import { useState, type ComponentProps } from "react";
import { Button, Field, Input, PasswordInput, SearchInput, Textarea, toast, useFieldContext } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  kind: ctl.select("컨트롤", [
    { value: "input", label: "Input" },
    { value: "textarea", label: "Textarea" },
    { value: "search", label: "SearchInput" },
    { value: "password", label: "PasswordInput" },
  ], "input"),
  label: ctl.text("label", "프로젝트 이름"),
  description: ctl.text("description", "팀원과 공개 페이지에 보입니다."),
  error: ctl.text("error", "", { placeholder: "비우면 브라우저 메시지" }),
  placeholder: ctl.text("placeholder", "예: 봄 워크숍"),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind !== "textarea" }),
  prefix: ctl.text("prefix", "", { when: (v) => v.kind === "input" || v.kind === "password", placeholder: "https://" }),
  suffix: ctl.text("suffix", "", { when: (v) => v.kind === "input", placeholder: "개" }),
  limit: ctl.number("limit", 80, { min: 0, max: 500, step: 10, when: (v) => v.kind === "textarea", description: "0이면 글자 수 표시 없음" }),
  maxRows: ctl.number("maxRows", 6, { min: 3, max: 20, when: (v) => v.kind === "textarea" }),
  shortcut: ctl.bool("shortcut (⌘K, /)", false, { when: (v) => v.kind === "search" }),
  required: ctl.bool("required"),
  disabled: ctl.bool("disabled"),
  readOnly: ctl.bool("readOnly"),
};
type V = { [K in keyof typeof controls]: (typeof controls)[K]["default"] };

const TAG = { input: "Input", textarea: "Textarea", search: "SearchInput", password: "PasswordInput" } as const;

function control(v: V) {
  const common = { placeholder: v.placeholder || undefined, readOnly: v.readOnly };
  switch (v.kind) {
    case "textarea":
      return <Textarea {...common} limit={v.limit || undefined} maxRows={v.maxRows} />;
    case "search":
      return <SearchInput {...common} size={v.size} shortcut={v.shortcut} />;
    case "password":
      return <PasswordInput {...common} size={v.size} prefix={v.prefix || undefined} />;
    default:
      return <Input {...common} size={v.size} prefix={v.prefix || undefined} suffix={v.suffix || undefined} />;
  }
}

function controlCode(v: V) {
  const base = { placeholder: v.placeholder || undefined, readOnly: v.readOnly };
  switch (v.kind) {
    case "textarea":
      return jsx("Textarea", { ...base, limit: v.limit || undefined, maxRows: unless(v.maxRows, 10) });
    case "search":
      return jsx("SearchInput", { ...base, size: unless(v.size, "md"), shortcut: v.shortcut });
    case "password":
      return jsx("PasswordInput", { ...base, size: unless(v.size, "md"), prefix: v.prefix || undefined });
    default:
      return jsx("Input", { ...base, size: unless(v.size, "md"), prefix: v.prefix || undefined, suffix: v.suffix || undefined });
  }
}

/** A control of your own that joins a Field: it reads the id, description ids and invalid state from useFieldContext. */
function ColorInput(props: ComponentProps<"input">) {
  const field = useFieldContext();
  return (
    <div className="flex items-center gap-3">
      <input
        type="color"
        id={field?.id}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        disabled={field?.disabled}
        className="h-10 w-14 cursor-pointer rounded-md border bg-surface p-1"
        {...props}
      />
      <code className="font-mono text-sm text-text-hint">{String(props.value ?? "")}</code>
    </div>
  );
}

function SignupExample() {
  return (
    <form
      className="grid w-full max-w-md gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        toast(`${data.get("email")}로 초대 메일을 보냈습니다`, { tone: "success" });
        e.currentTarget.reset();
      }}
    >
      <Field label="이메일" required description="초대 메일을 받을 주소입니다.">
        <Input type="email" name="email" autoComplete="email" placeholder="name@company.com" />
      </Field>
      <Field label="비밀번호" required description="8자 이상으로 정하세요.">
        <PasswordInput name="password" minLength={8} autoComplete="new-password" />
      </Field>
      <Field label="자기소개">
        <Textarea name="bio" limit={60} minRows={2} placeholder="팀원에게 보일 한 줄 소개" />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="reset" variant="secondary">지우기</Button>
        <Button type="submit">가입하기</Button>
      </div>
    </form>
  );
}

const MEMBERS = ["김하늘 · 디자인", "이도윤 · 프론트엔드", "박서준 · 백엔드", "최유나 · 마케팅", "정민재 · 결제 운영", "한지우 · 고객 지원"];

function SearchExample() {
  const [q, setQ] = useState("");
  const hits = MEMBERS.filter((m) => m.includes(q.trim()));
  return (
    <div className="grid w-full max-w-sm gap-3">
      <SearchInput aria-label="팀원 검색" placeholder="이름이나 역할" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="grid list-none gap-1 p-0" aria-live="polite">
        {hits.length ? hits.map((m) => <li key={m} className="rounded-md bg-surface px-3 py-2 text-sm ring">{m}</li>) : <li className="text-sm text-text-hint">맞는 팀원이 없습니다</li>}
      </ul>
    </div>
  );
}

function ColorExample() {
  const [color, setColor] = useState("#336791");
  return (
    <Field label="브랜드 색" description="공개 페이지의 버튼과 링크에 씁니다.">
      <ColorInput value={color} onChange={(e) => setColor(e.target.value)} />
    </Field>
  );
}

export default function FieldPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="center"
        render={(v) => (
          <Field
            key={v.kind}
            label={v.label || undefined}
            description={v.description || undefined}
            error={v.error || undefined}
            required={v.required}
            disabled={v.disabled}
            className="w-full max-w-sm"
          >
            {control(v)}
          </Field>
        )}
        code={(v) =>
          snippet(["Field", TAG[v.kind]], jsx("Field", {
            label: v.label || undefined, description: v.description || undefined, error: v.error || undefined, required: v.required, disabled: v.disabled,
          }, controlCode(v)))
        }
      />

      <Examples>
        <Example
          title="가입 폼: 네이티브 검사"
          description="error를 주지 않으면 Field가 브라우저 제약(required, type, minLength)의 메시지를 칸 아래에 보여 줍니다. 비운 채로 '가입하기'를 누르면 첫 오류 칸으로 포커스가 가고 칸이 한 번 흔들립니다."
          code={`<form onSubmit={(e) => { e.preventDefault(); invite(new FormData(e.currentTarget)); }}>
  <Field label="이메일" required description="초대 메일을 받을 주소입니다.">
    <Input type="email" name="email" autoComplete="email" placeholder="name@company.com" />
  </Field>
  <Field label="비밀번호" required description="8자 이상으로 정하세요.">
    <PasswordInput name="password" minLength={8} autoComplete="new-password" />
  </Field>
  <Field label="자기소개">
    <Textarea name="bio" limit={60} minRows={2} placeholder="팀원에게 보일 한 줄 소개" />
  </Field>
  <Button type="reset" variant="secondary">지우기</Button>
  <Button type="submit">가입하기</Button>
</form>`}
        >
          <SignupExample />
        </Example>

        <Example
          title="앞뒤 표시가 있는 입력"
          description="prefix·suffix는 칸 안에 단위나 주소 앞부분을 둡니다. 값에는 들어가지 않습니다."
          code={`<Field label="공개 주소">
  <Input prefix="https://" defaultValue="acme.example/spring" />
</Field>
<Field label="월 예산">
  <Input prefix="₩" suffix="원" inputMode="numeric" defaultValue="1,200,000" />
</Field>
<Field label="첨부 한도">
  <Input size="sm" suffix="MB" defaultValue="25" />
</Field>`}
        >
          <div className="grid w-full max-w-sm gap-4">
            <Field label="공개 주소"><Input prefix="https://" defaultValue="acme.example/spring" /></Field>
            <Field label="월 예산"><Input prefix="₩" suffix="원" inputMode="numeric" defaultValue="1,200,000" /></Field>
            <Field label="첨부 한도"><Input size="sm" suffix="MB" defaultValue="25" /></Field>
          </div>
        </Example>

        <Example
          title="목록 거르기"
          description="SearchInput은 글자가 생기면 지우기 버튼이 나타나고, Esc로 지웁니다. 레이블이 없으니 aria-label을 줍니다."
          code={`const [q, setQ] = useState("");
const hits = members.filter((m) => m.includes(q.trim()));

<SearchInput aria-label="팀원 검색" placeholder="이름이나 역할" value={q} onChange={(e) => setQ(e.target.value)} />
<ul aria-live="polite">{hits.map((m) => <li key={m}>{m}</li>)}</ul>`}
        >
          <SearchExample />
        </Example>

        <Example
          title="직접 만든 컨트롤을 Field에 넣기"
          description="useFieldContext()는 Field 안에서 id, describedBy, invalid, disabled를 돌려줍니다. 이것을 자기 컨트롤에 붙이면 레이블·힌트·오류가 그대로 이어집니다."
          code={`function ColorInput(props) {
  const field = useFieldContext();
  return (
    <input
      type="color"
      id={field?.id}
      aria-describedby={field?.describedBy}
      aria-invalid={field?.invalid || undefined}
      disabled={field?.disabled}
      {...props}
    />
  );
}

<Field label="브랜드 색" description="공개 페이지의 버튼과 링크에 씁니다.">
  <ColorInput value={color} onChange={(e) => setColor(e.target.value)} />
</Field>`}
        >
          <ColorExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Field"
          note="<div>의 속성을 받습니다. 안에 든 컨트롤(Input, Select, Slider, OtpInput …)에 id·aria-describedby·aria-invalid·required·disabled를 넘깁니다. 컨트롤에 직접 준 값이 이깁니다."
          rows={[
            { name: "label", type: "ReactNode", description: "레이블. 컨트롤의 id를 가리키는 <label>로 그립니다." },
            { name: "description", type: "ReactNode", description: "컨트롤 아래 힌트. 오류가 보이는 동안은 자리를 비켜 줍니다." },
            { name: "error", type: "ReactNode", description: "오류 문구. 없으면 blur나 제출 뒤 브라우저 제약 메시지를 보여 줍니다." },
            { name: "required", type: "boolean", description: "레이블에 * 표시를 하고 컨트롤에 required를 넘깁니다." },
            { name: "disabled", type: "boolean", description: "컨트롤에 disabled를 넘깁니다." },
            { name: "htmlFor", type: "string", default: "자동 생성", description: "컨트롤의 id." },
            { name: "children", type: "ReactNode", required: true, description: "컨트롤 하나(또는 useFieldContext를 읽는 자기 컨트롤)." },
          ]}
        />
        <PropsTable
          title="Input"
          note="네이티브 <input>의 속성을 받습니다. prefix·suffix가 있으면 className과 style은 칸 상자에 붙습니다."
          rows={[
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "높이 40px 또는 34px." },
            { name: "prefix", type: "ReactNode", description: "칸 안 앞쪽 표시(\"https://\", \"₩\")." },
            { name: "suffix", type: "ReactNode", description: "칸 안 뒤쪽 표시(\"MB\", \"개\")." },
          ]}
        />
        <PropsTable
          title="Textarea"
          note="네이티브 <textarea>의 속성을 받습니다. 글자에 맞춰 높이가 늘어나고, Field 안에서는 글자 수가 레이블 줄 끝에 붙습니다."
          rows={[
            { name: "limit", type: "number", description: "\"n / limit\" 글자 수(80%부터 경고, 넘으면 위험 색). 넘으면 칸이 invalid가 되지만 입력을 자르지는 않습니다." },
            { name: "limitMessage", type: "(over: number, limit: number) => string", default: "\"…자를 넘었습니다. …자를 줄이세요.\"", description: "한도를 넘었을 때의 제약 메시지." },
            { name: "minRows", type: "number", default: "3", description: "가장 작은 줄 수." },
            { name: "maxRows", type: "number", default: "10", description: "이만큼 자란 뒤에는 스크롤합니다." },
          ]}
        />
        <PropsTable
          title="SearchInput"
          note="Input의 props(prefix·suffix·type 제외)를 받습니다. 레이블이 없으면 aria-label을 주세요."
          rows={[
            { name: "shortcut", type: "boolean", default: "false", description: "⌘K / Ctrl+K와 (입력란 밖의) /로 이 칸에 포커스. 한 페이지에 하나만 켭니다." },
            { name: "clearLabel", type: "string", default: '"검색어 지우기"', description: "지우기 버튼의 이름." },
            { name: "onClear", type: "() => void", description: "지우기 버튼이나 Esc로 비운 뒤 호출." },
            { name: "placeholder", type: "string", default: '"검색"', description: "자리 표시 글." },
          ]}
        />
        <PropsTable
          title="PasswordInput"
          note="Input의 props(type·suffix 제외)를 받습니다."
          rows={[
            { name: "revealLabel", type: "string", default: '"비밀번호 보기"', description: "보기 토글 버튼의 이름(aria-pressed로 상태를 알림)." },
            { name: "capsLockMessage", type: "ReactNode", default: '"Caps Lock이 켜져 있습니다."', description: "포커스 중 Caps Lock이 켜져 있으면 칸 아래에 보입니다." },
          ]}
        />
        <PropsTable
          title="useFieldContext()"
          note="Field 안에서 FieldContextValue를, 밖에서는 null을 돌려줍니다."
          rows={[
            { name: "id", type: "string", description: "컨트롤에 둘 id(레이블이 가리킴)." },
            { name: "labelId", type: "string | undefined", description: "레이블 요소의 id(aria-labelledby용)." },
            { name: "describedBy", type: "string | undefined", description: "힌트·오류 요소의 id들." },
            { name: "invalid", type: "boolean", description: "오류가 보이는 중." },
            { name: "required", type: "boolean | undefined", description: "Field의 required." },
            { name: "disabled", type: "boolean | undefined", description: "Field의 disabled." },
            { name: "aside", type: "HTMLElement | null", description: "레이블 줄 끝의 빈 자리(Textarea가 글자 수를 포털로 둠)." },
          ]}
        />
      </Props>
    </>
  );
}
