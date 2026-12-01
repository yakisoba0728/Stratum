import { startTransition, useActionState, useState, type ComponentProps } from "react";
import {
  Button, Field, Form, Input, NumberInput, PasswordInput, SearchInput, Select, Textarea, toast, useFieldContext, type ValidationErrors,
} from "@yakihyuk0728/stratum-ui";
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

const RESERVED = ["admin", "help", "www"];

function ValidateExample() {
  return (
    <form
      className="grid w-full max-w-md gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        toast(`acme.example/${new FormData(e.currentTarget).get("slug")} 주소를 만들었습니다`, { tone: "success" });
      }}
    >
      <Field
        label="공개 주소"
        required
        description="영문 소문자·숫자·하이픈, 3자 이상."
        validate={(v) => (RESERVED.includes(v) ? `"${v}"는 예약된 주소입니다.` : v.startsWith("-") ? "하이픈으로 시작할 수 없습니다." : null)}
      >
        <Input name="slug" prefix="acme.example/" pattern="[a-z0-9-]+" minLength={3} defaultValue="admin" autoComplete="off" />
      </Field>
      <Button type="submit" className="justify-self-start">주소 만들기</Button>
    </form>
  );
}

type InviteState = { errors?: ValidationErrors; done?: string; tries: number };
const TAKEN = ["haneul@example.com", "doyun@example.com"];
const TEAMS = [{ value: "design", label: "디자인" }, { value: "pay", label: "결제" }, { value: "growth", label: "성장" }];

/** Stands in for a server action: answers after a moment with errors by field name, or a done message. */
async function invite(prev: InviteState, data: FormData): Promise<InviteState> {
  await new Promise((r) => setTimeout(r, 700));
  const errors: ValidationErrors = {};
  const email = String(data.get("email"));
  if (TAKEN.includes(email)) errors.email = "이미 초대한 주소입니다.";
  if (data.get("team") === "pay") errors.team = "결제 팀은 자리가 가득 찼습니다.";
  if (Number(data.get("seats")) > 5) errors.seats = ["남은 좌석은 5개입니다.", "관리자에게 좌석을 더 요청하세요."];
  const tries = prev.tries + 1;
  return Object.keys(errors).length ? { errors, tries } : { done: `${email} 님을 초대했습니다.`, tries };
}

function ServerExample() {
  const [state, action, pending] = useActionState(invite, { tries: 0 });
  const bad = state.errors ? Object.keys(state.errors).length : 0;
  return (
    <Form
      aria-label="팀원 초대"
      className="grid w-full max-w-md gap-4"
      validationErrors={state.errors}
      // Keeps what was typed: an `action` prop would reset uncontrolled fields after each answer.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <Field label="이메일" required validate={(v) => (v.endsWith("@example.com") ? null : "회사 메일(@example.com)만 초대할 수 있습니다.")}>
        <Input name="email" type="email" defaultValue="haneul@example.com" autoComplete="off" />
      </Field>
      <Field label="팀">
        <Select name="team" options={TEAMS} defaultValue="pay" />
      </Field>
      <Field label="좌석">
        <NumberInput name="seats" min={1} max={20} defaultValue={8} suffix="석" />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>초대 보내기</Button>
        <p className="text-sm text-text-hint" role="status">
          {pending ? "서버가 확인하는 중…" : state.done ?? (bad ? `${state.tries}번째 답: 고칠 칸이 ${bad}개 있습니다.` : "")}
        </p>
      </div>
    </Form>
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
          description="비운 채로 '가입하기'를 눌러 보세요. 브라우저 메시지가 칸 아래에 뜹니다."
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
          description="prefix·suffix는 값에 들어가지 않습니다."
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
          description="Esc로 지웁니다. 레이블이 없으니 aria-label을 줍니다."
          code={`const [q, setQ] = useState("");
const hits = members.filter((m) => m.includes(q.trim()));

<SearchInput aria-label="팀원 검색" placeholder="이름이나 역할" value={q} onChange={(e) => setQ(e.target.value)} />
<ul aria-live="polite">{hits.map((m) => <li key={m}>{m}</li>)}</ul>`}
        >
          <SearchExample />
        </Example>

        <Example
          title="직접 만든 컨트롤을 Field에 넣기"
          description="useFieldContext()의 id와 describedBy를 자기 컨트롤에 붙입니다."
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

        <Example
          title="자기 검사: Field validate"
          description="'admin'을 고치지 않고 제출해 보세요. validate는 입력마다 도니 가볍게 둡니다."
          code={`const reserved = ["admin", "help", "www"];

<Field
  label="공개 주소"
  required
  description="영문 소문자·숫자·하이픈, 3자 이상."
  validate={(v) => (reserved.includes(v) ? \`"\${v}"는 예약된 주소입니다.\` : v.startsWith("-") ? "하이픈으로 시작할 수 없습니다." : null)}
>
  <Input name="slug" prefix="acme.example/" pattern="[a-z0-9-]+" minLength={3} />
</Field>`}
        >
          <ValidateExample />
        </Example>

        <Example
          title="서버 오류: Form validationErrors와 useActionState"
          description="validationErrors를 name별로 Field에 나눠 줍니다. 이 예의 서버는 가짜입니다."
          code={`import { startTransition, useActionState } from "react";
import { Button, Field, Form, Input, NumberInput, Select, type ValidationErrors } from "@yakihyuk0728/stratum-ui";

type State = { errors?: ValidationErrors; done?: string };

async function invite(_: State, data: FormData): Promise<State> {
  const res = await fetch("/api/invites", { method: "POST", body: data });
  if (res.status === 422) return { errors: await res.json() }; // { email: "이미 초대한 주소입니다.", seats: ["…", "…"] }
  return { done: "초대했습니다." };
}

function InviteForm() {
  const [state, action, pending] = useActionState(invite, {});
  return (
    <Form
      validationErrors={state.errors}
      // action={action}도 되지만, 그러면 React가 답을 받은 뒤 비제어 칸을 기본값으로 되돌립니다.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <Field label="이메일" required validate={(v) => (v.endsWith("@example.com") ? null : "회사 메일만 초대할 수 있습니다.")}>
        <Input name="email" type="email" />
      </Field>
      <Field label="팀"><Select name="team" options={teams} /></Field>
      <Field label="좌석"><NumberInput name="seats" min={1} max={20} suffix="석" /></Field>
      <Button type="submit" loading={pending}>초대 보내기</Button>
    </Form>
  );
}`}
        >
          <ServerExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Field"
          note="<div> 속성을 받습니다. 안의 컨트롤에 id와 aria 속성을 넘기며, 컨트롤에 직접 준 값이 이깁니다."
          rows={[
            { name: "label", type: "ReactNode", description: "컨트롤을 가리키는 <label>." },
            { name: "description", type: "ReactNode", description: "컨트롤 아래 힌트. 오류가 보이면 비켜 줍니다." },
            { name: "error", type: "ReactNode", description: "오류 문구. 없으면 blur나 제출 뒤 브라우저 제약 메시지를 보여 줍니다." },
            { name: "required", type: "boolean", description: "레이블에 * 표시를 하고 컨트롤에 required를 넘깁니다." },
            { name: "disabled", type: "boolean", description: "컨트롤에 disabled를 넘깁니다." },
            { name: "htmlFor", type: "string", default: "자동 생성", description: "컨트롤의 id." },
            { name: "validate", type: "(value: string, values: string[]) => string | false | null | undefined", description: "브라우저 제약 다음의 자기 검사. 메시지를 돌려주면 invalid. value는 첫 값, values는 전부." },
            { name: "name", type: "string", default: "안 컨트롤의 첫 name", description: "validationErrors와 validate가 쓰는 이름. 비었을 때 input이 없는 컨트롤(TagInput 등)에 줍니다." },
            { name: "children", type: "ReactNode", required: true, description: "컨트롤 하나(또는 useFieldContext를 읽는 자기 컨트롤)." },
          ]}
        />
        <PropsTable
          title="Form"
          note="<form> 속성을 모두 받습니다(React 19 action={fn} 포함). 라우터의 <Form>을 쓰면 FormValidationContext로 직접 감쌉니다."
          rows={[
            { name: "validationErrors", type: "ValidationErrors", description: "{ [name]: string | readonly string[] | null | undefined }. 제출 오류처럼 보이고 값을 바꾸면 사라집니다." },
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
          note="네이티브 <textarea> 속성을 받습니다. 글자에 맞춰 높이가 늘어납니다."
          rows={[
            { name: "limit", type: "number", description: "\"n / limit\" 글자 수. 넘으면 invalid가 되지만 입력을 자르지는 않습니다." },
            { name: "limitMessage", type: "(over: number, limit: number) => string", default: "\"…자를 넘었습니다. …자를 줄이세요.\"", description: "한도를 넘었을 때의 제약 메시지." },
            { name: "minRows", type: "number", default: "3", description: "가장 작은 줄 수." },
            { name: "maxRows", type: "number", default: "10", description: "이만큼 자란 뒤에는 스크롤합니다." },
          ]}
        />
        <PropsTable
          title="SearchInput"
          note="Input의 props(prefix·suffix·type 제외)를 받습니다. 레이블이 없으면 이름은 &quot;검색&quot;입니다."
          rows={[
            { name: "shortcut", type: "boolean", default: "false", description: "⌘K / Ctrl+K와 /로 포커스. 한 페이지에 하나만 켭니다." },
            { name: "clearLabel", type: "string", default: '"검색어 지우기"', description: "지우기 버튼의 이름." },
            { name: "onClear", type: "() => void", description: "지우기 버튼이나 Esc로 비운 뒤 호출." },
            { name: "placeholder", type: "string", default: '"검색"', description: "자리 표시 글." },
          ]}
        />
        <PropsTable
          title="PasswordInput"
          note="Input의 props(type·suffix 제외)를 받습니다."
          rows={[
            { name: "revealLabel", type: "string", default: '"비밀번호 보기"', description: "보기 토글 버튼의 이름." },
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
            { name: "aside", type: "HTMLElement | null", description: "레이블 줄 끝의 빈 자리(Textarea 글자 수 자리)." },
          ]}
        />
      </Props>
    </>
  );
}
