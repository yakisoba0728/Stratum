import { startTransition, useActionState, useState, type ComponentProps } from "react";
import {
  Button, Field, Form, Input, NumberInput, PasswordInput, SearchInput, Select, Textarea, toast, useFieldContext, type ValidationErrors,
} from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  kind: ctl.select(tr("컨트롤", "Control"), [
    { value: "input", label: "Input" },
    { value: "textarea", label: "Textarea" },
    { value: "search", label: "SearchInput" },
    { value: "password", label: "PasswordInput" },
  ], "input"),
  label: ctl.text("label", tr("프로젝트 이름", "Project name")),
  description: ctl.text("description", tr("팀원과 공개 페이지에 보입니다.", "Shown to your team and on the public page.")),
  error: ctl.text("error", "", { placeholder: tr("비우면 브라우저 메시지", "Empty: browser message") }),
  placeholder: ctl.text("placeholder", tr("예: 봄 워크숍", "e.g. Spring offsite")),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind !== "textarea" }),
  prefix: ctl.text("prefix", "", { when: (v) => v.kind === "input" || v.kind === "password", placeholder: "https://" }),
  suffix: ctl.text("suffix", "", { when: (v) => v.kind === "input", placeholder: tr("개", "items") }),
  limit: ctl.number("limit", 80, { min: 0, max: 500, step: 10, when: (v) => v.kind === "textarea", description: tr("0이면 글자 수 표시 없음", "0 hides the character count") }),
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
        toast(tr(`${data.get("email")}로 초대 메일을 보냈습니다`, `Invite sent to ${data.get("email")}`), { tone: "success" });
        e.currentTarget.reset();
      }}
    >
      <Field label={tr("이메일", "Email")} required description={tr("초대 메일을 받을 주소입니다.", "Where we'll send your invite.")}>
        <Input type="email" name="email" autoComplete="email" placeholder="name@company.com" />
      </Field>
      <Field label={tr("비밀번호", "Password")} required description={tr("8자 이상으로 정하세요.", "At least 8 characters.")}>
        <PasswordInput name="password" minLength={8} autoComplete="new-password" />
      </Field>
      <Field label={tr("자기소개", "Bio")}>
        <Textarea name="bio" limit={60} minRows={2} placeholder={tr("팀원에게 보일 한 줄 소개", "A one-line intro for your team")} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="reset" variant="secondary">{tr("지우기", "Clear")}</Button>
        <Button type="submit">{tr("가입하기", "Sign up")}</Button>
      </div>
    </form>
  );
}

const MEMBERS = tr(
  ["김하늘 · 디자인", "이도윤 · 프론트엔드", "박서준 · 백엔드", "최유나 · 마케팅", "정민재 · 결제 운영", "한지우 · 고객 지원"],
  ["Avery Chen · Design", "Jordan Lee · Frontend", "Sam Patel · Backend", "Maya Brooks · Marketing", "Leo Garcia · Payments ops", "Nina Park · Support"],
);

function SearchExample() {
  const [q, setQ] = useState("");
  const hits = MEMBERS.filter((m) => m.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="grid w-full max-w-sm gap-3">
      <SearchInput aria-label={tr("팀원 검색", "Search members")} placeholder={tr("이름이나 역할", "Name or role")} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="grid list-none gap-1 p-0" aria-live="polite">
        {hits.length ? hits.map((m) => <li key={m} className="rounded-md bg-surface px-3 py-2 text-sm ring">{m}</li>) : <li className="text-sm text-text-hint">{tr("맞는 팀원이 없습니다", "No matching members")}</li>}
      </ul>
    </div>
  );
}

function ColorExample() {
  const [color, setColor] = useState("#336791");
  return (
    <Field label={tr("브랜드 색", "Brand color")} description={tr("공개 페이지의 버튼과 링크에 씁니다.", "Used for buttons and links on the public page.")}>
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
        const slug = new FormData(e.currentTarget).get("slug");
        toast(tr(`acme.example/${slug} 주소를 만들었습니다`, `Created acme.example/${slug}`), { tone: "success" });
      }}
    >
      <Field
        label={tr("공개 주소", "Public URL")}
        required
        description={tr("영문 소문자·숫자·하이픈, 3자 이상.", "Lowercase letters, numbers and hyphens; 3 or more.")}
        validate={(v) => (RESERVED.includes(v) ? tr(`"${v}"는 예약된 주소입니다.`, `"${v}" is reserved.`) : v.startsWith("-") ? tr("하이픈으로 시작할 수 없습니다.", "Can't start with a hyphen.") : null)}
      >
        <Input name="slug" prefix="acme.example/" pattern="[a-z0-9-]+" minLength={3} defaultValue="admin" autoComplete="off" />
      </Field>
      <Button type="submit" className="justify-self-start">{tr("주소 만들기", "Create URL")}</Button>
    </form>
  );
}

type InviteState = { errors?: ValidationErrors; done?: string; tries: number };
const TAKEN = ["haneul@example.com", "doyun@example.com", "avery@example.com", "jordan@example.com"];
const TEAMS = [{ value: "design", label: tr("디자인", "Design") }, { value: "pay", label: tr("결제", "Payments") }, { value: "growth", label: tr("성장", "Growth") }];

/** Stands in for a server action: answers after a moment with errors by field name, or a done message. */
async function invite(prev: InviteState, data: FormData): Promise<InviteState> {
  await new Promise((r) => setTimeout(r, 700));
  const errors: ValidationErrors = {};
  const email = String(data.get("email"));
  if (TAKEN.includes(email)) errors.email = tr("이미 초대한 주소입니다.", "This address is already invited.");
  if (data.get("team") === "pay") errors.team = tr("결제 팀은 자리가 가득 찼습니다.", "The Payments team is full.");
  if (Number(data.get("seats")) > 5) errors.seats = tr(["남은 좌석은 5개입니다.", "관리자에게 좌석을 더 요청하세요."], ["Only 5 seats are left.", "Ask an admin for more seats."]);
  const tries = prev.tries + 1;
  return Object.keys(errors).length ? { errors, tries } : { done: tr(`${email} 님을 초대했습니다.`, `Invited ${email}.`), tries };
}

function ServerExample() {
  const [state, action, pending] = useActionState(invite, { tries: 0 });
  const bad = state.errors ? Object.keys(state.errors).length : 0;
  return (
    <Form
      aria-label={tr("팀원 초대", "Invite a member")}
      className="grid w-full max-w-md gap-4"
      validationErrors={state.errors}
      // Keeps what was typed: an `action` prop would reset uncontrolled fields after each answer.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <Field label={tr("이메일", "Email")} required validate={(v) => (v.endsWith("@example.com") ? null : tr("회사 메일(@example.com)만 초대할 수 있습니다.", "Only work addresses (@example.com) can be invited."))}>
        <Input name="email" type="email" defaultValue={tr("haneul@example.com", "avery@example.com")} autoComplete="off" />
      </Field>
      <Field label={tr("팀", "Team")}>
        <Select name="team" options={TEAMS} defaultValue="pay" />
      </Field>
      <Field label={tr("좌석", "Seats")}>
        <NumberInput name="seats" min={1} max={20} defaultValue={8} suffix={tr("석", "seats")} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending}>{tr("초대 보내기", "Send invite")}</Button>
        <p className="text-sm text-text-hint" role="status">
          {pending ? tr("서버가 확인하는 중…", "Checking with the server…") : state.done ?? (bad ? tr(`${state.tries}번째 답: 고칠 칸이 ${bad}개 있습니다.`, `Reply ${state.tries}: ${bad === 1 ? "1 field needs" : `${bad} fields need`} fixing.`) : "")}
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
          title={tr("가입 폼: 네이티브 검사", "Sign-up form: native validation")}
          description={tr("비운 채로 '가입하기'를 눌러 보세요. 브라우저 메시지가 칸 아래에 뜹니다.", "Press “Sign up” with the fields empty. The browser's message shows under each field.")}
          code={tr(`<form onSubmit={(e) => { e.preventDefault(); invite(new FormData(e.currentTarget)); }}>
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
</form>`, `<form onSubmit={(e) => { e.preventDefault(); invite(new FormData(e.currentTarget)); }}>
  <Field label="Email" required description="Where we'll send your invite.">
    <Input type="email" name="email" autoComplete="email" placeholder="name@company.com" />
  </Field>
  <Field label="Password" required description="At least 8 characters.">
    <PasswordInput name="password" minLength={8} autoComplete="new-password" />
  </Field>
  <Field label="Bio">
    <Textarea name="bio" limit={60} minRows={2} placeholder="A one-line intro for your team" />
  </Field>
  <Button type="reset" variant="secondary">Clear</Button>
  <Button type="submit">Sign up</Button>
</form>`)}
        >
          <SignupExample />
        </Example>

        <Example
          title={tr("앞뒤 표시가 있는 입력", "Prefix and suffix")}
          description={tr("prefix·suffix는 값에 들어가지 않습니다.", "prefix and suffix aren't part of the value.")}
          code={tr(`<Field label="공개 주소">
  <Input prefix="https://" defaultValue="acme.example/spring" />
</Field>
<Field label="월 예산">
  <Input prefix="₩" suffix="원" inputMode="numeric" defaultValue="1,200,000" />
</Field>
<Field label="첨부 한도">
  <Input size="sm" suffix="MB" defaultValue="25" />
</Field>`, `<Field label="Public URL">
  <Input prefix="https://" defaultValue="acme.example/spring" />
</Field>
<Field label="Monthly budget">
  <Input prefix="$" suffix="USD" inputMode="numeric" defaultValue="1,200" />
</Field>
<Field label="Attachment limit">
  <Input size="sm" suffix="MB" defaultValue="25" />
</Field>`)}
        >
          <div className="grid w-full max-w-sm gap-4">
            <Field label={tr("공개 주소", "Public URL")}><Input prefix="https://" defaultValue="acme.example/spring" /></Field>
            <Field label={tr("월 예산", "Monthly budget")}><Input prefix={tr("₩", "$")} suffix={tr("원", "USD")} inputMode="numeric" defaultValue={tr("1,200,000", "1,200")} /></Field>
            <Field label={tr("첨부 한도", "Attachment limit")}><Input size="sm" suffix="MB" defaultValue="25" /></Field>
          </div>
        </Example>

        <Example
          title={tr("목록 거르기", "Filtering a list")}
          description={tr("Esc로 지웁니다. 레이블이 없으니 aria-label을 줍니다.", "Esc clears it. There's no label, so give it an aria-label.")}
          code={tr(`const [q, setQ] = useState("");
const hits = members.filter((m) => m.includes(q.trim()));

<SearchInput aria-label="팀원 검색" placeholder="이름이나 역할" value={q} onChange={(e) => setQ(e.target.value)} />
<ul aria-live="polite">{hits.map((m) => <li key={m}>{m}</li>)}</ul>`, `const [q, setQ] = useState("");
const hits = members.filter((m) => m.toLowerCase().includes(q.trim().toLowerCase()));

<SearchInput aria-label="Search members" placeholder="Name or role" value={q} onChange={(e) => setQ(e.target.value)} />
<ul aria-live="polite">{hits.map((m) => <li key={m}>{m}</li>)}</ul>`)}
        >
          <SearchExample />
        </Example>

        <Example
          title={tr("직접 만든 컨트롤을 Field에 넣기", "Your own control in a Field")}
          description={tr("useFieldContext()의 id와 describedBy를 자기 컨트롤에 붙입니다.", "Put the id and describedBy from useFieldContext() on your control.")}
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

${tr(`<Field label="브랜드 색" description="공개 페이지의 버튼과 링크에 씁니다.">`, `<Field label="Brand color" description="Used for buttons and links on the public page.">`)}
  <ColorInput value={color} onChange={(e) => setColor(e.target.value)} />
</Field>`}
        >
          <ColorExample />
        </Example>

        <Example
          title={tr("자기 검사: Field validate", "Custom checks: Field validate")}
          description={tr("'admin'을 고치지 않고 제출해 보세요. validate는 입력마다 도니 가볍게 둡니다.", "Submit without changing “admin”. validate runs on every keystroke, so keep it light.")}
          code={tr(`const reserved = ["admin", "help", "www"];

<Field
  label="공개 주소"
  required
  description="영문 소문자·숫자·하이픈, 3자 이상."
  validate={(v) => (reserved.includes(v) ? \`"\${v}"는 예약된 주소입니다.\` : v.startsWith("-") ? "하이픈으로 시작할 수 없습니다." : null)}
>
  <Input name="slug" prefix="acme.example/" pattern="[a-z0-9-]+" minLength={3} />
</Field>`, `const reserved = ["admin", "help", "www"];

<Field
  label="Public URL"
  required
  description="Lowercase letters, numbers and hyphens; 3 or more."
  validate={(v) => (reserved.includes(v) ? \`"\${v}" is reserved.\` : v.startsWith("-") ? "Can't start with a hyphen." : null)}
>
  <Input name="slug" prefix="acme.example/" pattern="[a-z0-9-]+" minLength={3} />
</Field>`)}
        >
          <ValidateExample />
        </Example>

        <Example
          title={tr("서버 오류: Form validationErrors와 useActionState", "Server errors: Form validationErrors and useActionState")}
          description={tr("validationErrors를 name별로 Field에 나눠 줍니다. 이 예의 서버는 가짜입니다.", "validationErrors goes to each Field by name. The server here is fake.")}
          code={tr(`import { startTransition, useActionState } from "react";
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
}`, `import { startTransition, useActionState } from "react";
import { Button, Field, Form, Input, NumberInput, Select, type ValidationErrors } from "@yakihyuk0728/stratum-ui";

type State = { errors?: ValidationErrors; done?: string };

async function invite(_: State, data: FormData): Promise<State> {
  const res = await fetch("/api/invites", { method: "POST", body: data });
  if (res.status === 422) return { errors: await res.json() }; // { email: "This address is already invited.", seats: ["…", "…"] }
  return { done: "Invited." };
}

function InviteForm() {
  const [state, action, pending] = useActionState(invite, {});
  return (
    <Form
      validationErrors={state.errors}
      // action={action} works too, but then React resets uncontrolled fields to their defaults after each reply.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <Field label="Email" required validate={(v) => (v.endsWith("@example.com") ? null : "Only work addresses can be invited.")}>
        <Input name="email" type="email" />
      </Field>
      <Field label="Team"><Select name="team" options={teams} /></Field>
      <Field label="Seats"><NumberInput name="seats" min={1} max={20} suffix="seats" /></Field>
      <Button type="submit" loading={pending}>Send invite</Button>
    </Form>
  );
}`)}
        >
          <ServerExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Field"
          note={tr("<div> 속성을 받습니다. 안의 컨트롤에 id와 aria 속성을 넘기며, 컨트롤에 직접 준 값이 이깁니다.", "Takes <div> attributes. Passes an id and aria attributes to the control inside; values set on the control itself win.")}
          rows={[
            { name: "label", type: "ReactNode", description: tr("컨트롤을 가리키는 <label>.", "A <label> for the control.") },
            { name: "description", type: "ReactNode", description: tr("컨트롤 아래 힌트. 오류가 보이면 비켜 줍니다.", "A hint under the control. Steps aside while an error shows.") },
            { name: "error", type: "ReactNode", description: tr("오류 문구. 없으면 blur나 제출 뒤 브라우저 제약 메시지를 보여 줍니다.", "The error text. Without it, the browser's constraint message shows after blur or submit.") },
            { name: "required", type: "boolean", description: tr("레이블에 * 표시를 하고 컨트롤에 required를 넘깁니다.", "Marks the label with * and passes required to the control.") },
            { name: "disabled", type: "boolean", description: tr("컨트롤에 disabled를 넘깁니다.", "Passes disabled to the control.") },
            { name: "htmlFor", type: "string", default: tr("자동 생성", "generated"), description: tr("컨트롤의 id.", "The control's id.") },
            { name: "validate", type: "(value: string, values: string[]) => string | false | null | undefined", description: tr("브라우저 제약 다음의 자기 검사. 메시지를 돌려주면 invalid. value는 첫 값, values는 전부.", "Your own check, after the browser's constraints. Return a message to mark it invalid. value is the first value, values all of them.") },
            { name: "name", type: "string", default: tr("안 컨트롤의 첫 name", "first name inside"), description: tr("validationErrors와 validate가 쓰는 이름. 비었을 때 input이 없는 컨트롤(TagInput 등)에 줍니다.", "The name validationErrors and validate use. Give it to controls without an input (TagInput and the like).") },
            { name: "children", type: "ReactNode", required: true, description: tr("컨트롤 하나(또는 useFieldContext를 읽는 자기 컨트롤).", "One control (or your own that reads useFieldContext).") },
          ]}
        />
        <PropsTable
          title="Form"
          note={tr("<form> 속성을 모두 받습니다(React 19 action={fn} 포함). 라우터의 <Form>을 쓰면 FormValidationContext로 직접 감쌉니다.", "Takes every <form> attribute (React 19 action={fn} included). With a router's <Form>, wrap it in FormValidationContext yourself.")}
          rows={[
            { name: "validationErrors", type: "ValidationErrors", description: tr("{ [name]: string | readonly string[] | null | undefined }. 제출 오류처럼 보이고 값을 바꾸면 사라집니다.", "{ [name]: string | readonly string[] | null | undefined }. Shown like submit errors; each clears when its value changes.") },
          ]}
        />
        <PropsTable
          title="Input"
          note={tr("네이티브 <input>의 속성을 받습니다. prefix·suffix가 있으면 className과 style은 칸 상자에 붙습니다.", "Takes native <input> attributes. With a prefix or suffix, className and style go on the outer box.")}
          rows={[
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("높이 40px 또는 34px.", "40px or 34px tall.") },
            { name: "prefix", type: "ReactNode", description: tr("칸 안 앞쪽 표시(\"https://\", \"₩\").", "Shown inside, before the text (\"https://\", \"$\").") },
            { name: "suffix", type: "ReactNode", description: tr("칸 안 뒤쪽 표시(\"MB\", \"개\").", "Shown inside, after the text (\"MB\", \"items\").") },
          ]}
        />
        <PropsTable
          title="Textarea"
          note={tr("네이티브 <textarea> 속성을 받습니다. 글자에 맞춰 높이가 늘어납니다.", "Takes native <textarea> attributes. Grows to fit its text.")}
          rows={[
            { name: "limit", type: "number", description: tr("\"n / limit\" 글자 수. 넘으면 invalid가 되지만 입력을 자르지는 않습니다.", "An \"n / limit\" character count. Going over marks it invalid but never cuts the text.") },
            { name: "limitMessage", type: "(over: number, limit: number) => string", default: tr("\"…자를 넘었습니다. …자를 줄이세요.\"", "\"Over the …-character limit. Remove ….\""), description: tr("한도를 넘었을 때의 제약 메시지.", "The constraint message when over the limit.") },
            { name: "minRows", type: "number", default: "3", description: tr("가장 작은 줄 수.", "The fewest rows.") },
            { name: "maxRows", type: "number", default: "10", description: tr("이만큼 자란 뒤에는 스크롤합니다.", "Scrolls once it grows this tall.") },
          ]}
        />
        <PropsTable
          title="SearchInput"
          note={tr("Input의 props(prefix·suffix·type 제외)를 받습니다. 레이블이 없으면 이름은 \"검색\"입니다.", "Takes Input's props (except prefix, suffix and type). Without a label, its name is \"Search\".")}
          rows={[
            { name: "shortcut", type: "boolean", default: "false", description: tr("⌘K / Ctrl+K와 /로 포커스. 한 페이지에 하나만 켭니다.", "Focus with ⌘K / Ctrl+K and /. Turn it on for one per page.") },
            { name: "clearLabel", type: "string", default: tr('"검색어 지우기"', '"Clear search"'), description: tr("지우기 버튼의 이름.", "The clear button's name.") },
            { name: "onClear", type: "() => void", description: tr("지우기 버튼이나 Esc로 비운 뒤 호출.", "Called after clearing with the button or Esc.") },
            { name: "placeholder", type: "string", default: tr('"검색"', '"Search"'), description: tr("자리 표시 글.", "The placeholder text.") },
          ]}
        />
        <PropsTable
          title="PasswordInput"
          note={tr("Input의 props(type·suffix 제외)를 받습니다.", "Takes Input's props (except type and suffix).")}
          rows={[
            { name: "revealLabel", type: "string", default: tr('"비밀번호 보기"', '"Show password"'), description: tr("보기 토글 버튼의 이름.", "The reveal toggle's name.") },
            { name: "capsLockMessage", type: "ReactNode", default: tr('"Caps Lock이 켜져 있습니다."', '"Caps Lock is on."'), description: tr("포커스 중 Caps Lock이 켜져 있으면 칸 아래에 보입니다.", "Shown under the field while it has focus and Caps Lock is on.") },
          ]}
        />
        <PropsTable
          title="useFieldContext()"
          note={tr("Field 안에서 FieldContextValue를, 밖에서는 null을 돌려줍니다.", "Returns a FieldContextValue inside a Field, null outside.")}
          rows={[
            { name: "id", type: "string", description: tr("컨트롤에 둘 id(레이블이 가리킴).", "The id for the control (the label points at it).") },
            { name: "labelId", type: "string | undefined", description: tr("레이블 요소의 id(aria-labelledby용).", "The label element's id (for aria-labelledby).") },
            { name: "describedBy", type: "string | undefined", description: tr("힌트·오류 요소의 id들.", "The ids of the hint and error.") },
            { name: "invalid", type: "boolean", description: tr("오류가 보이는 중.", "An error is showing.") },
            { name: "required", type: "boolean | undefined", description: tr("Field의 required.", "The Field's required.") },
            { name: "disabled", type: "boolean | undefined", description: tr("Field의 disabled.", "The Field's disabled.") },
            { name: "aside", type: "HTMLElement | null", description: tr("레이블 줄 끝의 빈 자리(Textarea 글자 수 자리).", "An empty slot at the end of the label row (where Textarea puts its count).") },
          ]}
        />
      </Props>
    </>
  );
}
