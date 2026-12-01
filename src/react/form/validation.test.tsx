// Field `validate` and Form `validationErrors`: a Field's own message and a server's, on a hidden carrier input, shown
// with the native timing (blur, submit, then following the typing).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { startTransition, useActionState, useState } from "react";
import { renderToString } from "react-dom/server";
import { installPopoverShim } from "../popover/test-popover.js";
import { Field, Form, FormValidationContext, Input, NumberInput, Select, type ValidationErrors } from ".";
import { TagInput } from "../taginput/TagInput.js";
import { Combobox } from "../combobox/Combobox.js";
import { DatePicker } from "../datepicker/DatePicker.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));
// A submit pass ends with a task: let the last test's end before the next starts.
afterEach(() => new Promise((r) => setTimeout(r)));

const tick = () => act(() => new Promise((r) => setTimeout(r)));
const box = (name: string) => screen.getByRole("textbox", { name });
const submit = (form: HTMLFormElement) => act(() => void form.requestSubmit());
const companyMail = (v: string) => (v.endsWith("@example.com") ? null : "회사 메일(@example.com)만 쓸 수 있습니다.");

describe("Field validate", () => {
  it("runs after the native checks, shows on blur, follows the typing and clears", async () => {
    const validate = vi.fn(companyMail);
    render(<form><Field label="이메일" required validate={validate}><Input name="email" type="email" /></Field><button>보내기</button></form>);
    const input = box("이메일");
    expect(validate).not.toHaveBeenCalled(); // empty and required: the browser's message comes first
    await userEvent.type(input, "minji@gmail.com");
    await tick();
    expect(validate).toHaveBeenLastCalledWith("minji@gmail.com", ["minji@gmail.com"]);
    expect(screen.queryByRole("alert")).toBeEmptyDOMElement(); // not before the blur
    await userEvent.tab();
    expect(screen.getByRole("alert")).toHaveTextContent("회사 메일(@example.com)만 쓸 수 있습니다.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("회사 메일(@example.com)만 쓸 수 있습니다.");
    await userEvent.clear(input);
    await tick();
    expect(screen.getByRole("alert").textContent).not.toContain("회사 메일"); // now the native "required" message
    await userEvent.type(input, "minji@example.com");
    await tick();
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("blocks the submit: the message shows, the control takes focus, nothing is sent", async () => {
    const onSubmit = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit} data-testid="f">
        <Field label="팀 이름"><Input name="team" defaultValue="관리자" /></Field>
        <Field label="별칭" validate={(v) => v.includes("관리자") && "‘관리자’는 쓸 수 없습니다."}><Input name="alias" defaultValue="관리자 팀" /></Field>
      </form>,
    );
    submit(screen.getByTestId("f") as HTMLFormElement);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert")[1]).toHaveTextContent("‘관리자’는 쓸 수 없습니다.");
    expect(box("별칭")).toHaveFocus();
  });

  it("the carrier is unnamed and out of reach: nothing extra is submitted or tabbed to", async () => {
    const { container } = render(<form data-testid="f"><Field label="이름" validate={() => null}><Input name="name" defaultValue="하늘" /></Field></form>);
    const carrier = container.querySelector(".field-validity") as HTMLInputElement;
    expect(carrier).toHaveAttribute("tabindex", "-1");
    expect(carrier).toHaveAttribute("aria-hidden", "true");
    expect([...new FormData(screen.getByTestId("f") as HTMLFormElement).keys()]).toEqual(["name"]);
    act(() => carrier.focus());
    expect(box("이름")).toHaveFocus();
  });

  it("a Field without validate, outside a Form, renders as before (no carrier)", () => {
    const { container } = render(<Field label="이름"><Input /></Field>);
    expect(container.querySelector(".field-validity")).toBeNull();
  });

  it("a disabled Field doesn't validate", () => {
    render(<form data-testid="f"><Field label="코드" disabled validate={() => "틀렸습니다."}><Input name="code" /></Field></form>);
    expect((screen.getByTestId("f") as HTMLFormElement).checkValidity()).toBe(true);
  });

  it("controls that submit several values get them all: TagInput (named on the Field), and none at all when empty", async () => {
    const validate = vi.fn((_: string, all: string[]) => (all.length > 2 ? "라벨은 2개까지 붙일 수 있습니다." : null));
    render(<form data-testid="f"><Field label="라벨" name="labels" validate={validate}><TagInput name="labels" defaultValue={["디자인", "긴급"]} /></Field></form>);
    expect(validate).toHaveBeenLastCalledWith("디자인", ["디자인", "긴급"]);
    const input = screen.getByRole("textbox", { name: "라벨" });
    await userEvent.type(input, "번역{Enter}");
    await tick();
    expect(validate).toHaveBeenLastCalledWith("디자인", ["디자인", "긴급", "번역"]);
    submit(screen.getByTestId("f") as HTMLFormElement);
    expect(screen.getByRole("alert")).toHaveTextContent("라벨은 2개까지 붙일 수 있습니다.");
  });

  it("Combobox, NumberInput, DatePicker and Select get it for free, by their submitted value", async () => {
    const seen: Record<string, string> = {};
    const spy = (k: string) => (v: string) => void (seen[k] = v);
    render(
      <form>
        <Field label="도시" validate={spy("city")}><Combobox name="city" options={[{ value: "seoul", label: "서울" }, { value: "busan", label: "부산" }]} defaultValue="busan" /></Field>
        <Field label="인원" validate={spy("seats")}><NumberInput name="seats" defaultValue={4} /></Field>
        <Field label="시작일" validate={spy("start")}><DatePicker name="start" defaultValue="2026-12-01" /></Field>
        <Field label="요금제" validate={spy("plan")}><Select name="plan" options={[{ value: "free", label: "무료" }, { value: "team", label: "팀" }]} defaultValue="team" /></Field>
        <Field label="메모" validate={spy("memo")}><Input defaultValue="이름 없는 칸" /></Field>
      </form>,
    );
    expect(seen).toEqual({ city: "busan", seats: "4", start: "2026-12-01", plan: "team", memo: "이름 없는 칸" });
  });
});

describe("Form validationErrors", () => {
  function Invite({ errors, onSubmit }: { errors?: ValidationErrors; onSubmit?: () => void }) {
    return (
      <Form data-testid="f" validationErrors={errors} onSubmit={(e) => (e.preventDefault(), onSubmit?.())}>
        <Field label="이름"><Input name="name" defaultValue="김하늘" /></Field>
        <Field label="이메일"><Input name="email" type="email" defaultValue="haneul@example.com" /></Field>
        <Field label="팀"><Select name="team" options={[{ value: "design", label: "디자인" }, { value: "pay", label: "결제" }]} defaultValue="pay" /></Field>
      </Form>
    );
  }

  it("shows each error in the Field whose control has that name, invalid and announced; the first one takes focus", () => {
    const { rerender } = render(<Invite />);
    expect(screen.getByTestId("f").tagName).toBe("FORM");
    rerender(<Invite errors={{ email: "이미 초대한 주소입니다.", team: ["자리가 없습니다.", "관리자에게 문의하세요."], other: "어디에도 없는 칸" }} />);
    const [, email, team] = screen.getAllByRole("alert");
    expect(email).toHaveTextContent("이미 초대한 주소입니다.");
    expect(email).not.toHaveAttribute("aria-live"); // an alert, like a submit's
    expect(team).toHaveTextContent("자리가 없습니다. 관리자에게 문의하세요.");
    expect(box("이메일")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("combobox", { name: "팀 결제" })).toHaveAttribute("aria-invalid", "true");
    expect(box("이름")).not.toHaveAttribute("aria-invalid");
    expect(box("이메일")).toHaveFocus();
    expect((screen.getByTestId("f") as HTMLFormElement).checkValidity()).toBe(false);
  });

  it("changing the value dismisses it; a re-render with the same errors doesn't bring it back; a new submit does", async () => {
    const onSubmit = vi.fn();
    const errors = { email: "이미 초대한 주소입니다." };
    const { rerender } = render(<Invite errors={errors} onSubmit={onSubmit} />);
    const email = box("이메일");
    await userEvent.type(email, "x");
    await tick();
    expect(email).not.toHaveAttribute("aria-invalid");
    expect((screen.getByTestId("f") as HTMLFormElement).checkValidity()).toBe(true);
    rerender(<Invite errors={{ ...errors }} onSubmit={onSubmit} />); // an inline object: same words, new identity
    await tick();
    expect(email).not.toHaveAttribute("aria-invalid");
    submit(screen.getByTestId("f") as HTMLFormElement);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    act(() => box("이름").focus());
    rerender(<Invite errors={{ ...errors }} onSubmit={onSubmit} />); // the server says it again
    await tick();
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveFocus();
  });

  it("a standing error refuses the submit (focusing its Field) until its value changes", async () => {
    const onSubmit = vi.fn();
    render(<Invite errors={{ team: "자리가 없습니다." }} onSubmit={onSubmit} />);
    await tick(); // the arrival's focus pass ends
    act(() => box("이름").focus());
    submit(screen.getByTestId("f") as HTMLFormElement);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("combobox", { name: "팀 결제" })).toHaveFocus();
    await userEvent.click(screen.getByRole("combobox", { name: "팀 결제" }));
    await userEvent.click(screen.getByRole("option", { name: "디자인" }));
    await tick();
    submit(screen.getByTestId("f") as HTMLFormElement);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("errors that go away clear the Field", async () => {
    const { rerender } = render(<Invite errors={{ email: "이미 초대한 주소입니다." }} />);
    expect(box("이메일")).toHaveAttribute("aria-invalid", "true");
    rerender(<Invite errors={{}} />);
    await tick();
    expect(box("이메일")).not.toHaveAttribute("aria-invalid");
  });

  it("a Field's own `name` matches when its control has none yet (an empty TagInput)", () => {
    render(
      <Form validationErrors={{ tags: "라벨을 하나 이상 붙이세요." }}>
        <Field label="라벨" name="tags"><TagInput name="tags" /></Field>
      </Form>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("라벨을 하나 이상 붙이세요.");
    expect(screen.getByRole("textbox", { name: "라벨" })).toHaveFocus();
  });

  it("FormValidationContext works around another form element", () => {
    render(
      <FormValidationContext value={{ code: "만료된 코드입니다." }}>
        <form><Field label="초대 코드"><Input name="code" defaultValue="JOIN-1" /></Field></form>
      </FormValidationContext>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("만료된 코드입니다.");
  });

  it("works with useActionState: the action's errors show, and a fixed value submits", async () => {
    const seen: string[] = [];
    async function invite(_: { errors?: ValidationErrors }, data: FormData) {
      const email = String(data.get("email"));
      seen.push(email);
      return email === "taken@example.com" ? { errors: { email: "이미 초대한 주소입니다." } } : {};
    }
    function App() {
      const [state, action] = useActionState(invite, {});
      const [email, setEmail] = useState("taken@example.com");
      return (
        <Form data-testid="f" validationErrors={state.errors} onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); startTransition(() => action(d)); }}>
          <Field label="이메일" validate={companyMail}><Input name="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        </Form>
      );
    }
    render(<App />);
    submit(screen.getByTestId("f") as HTMLFormElement);
    await tick();
    await tick();
    expect(screen.getByRole("alert")).toHaveTextContent("이미 초대한 주소입니다.");
    expect(box("이메일")).toHaveFocus();
    await userEvent.clear(box("이메일"));
    await userEvent.type(box("이메일"), "new@example.com");
    await tick();
    expect(box("이메일")).not.toHaveAttribute("aria-invalid");
    submit(screen.getByTestId("f") as HTMLFormElement);
    await tick();
    expect(seen).toEqual(["taken@example.com", "new@example.com"]);
  });

  it("works as a form action (the README's example): the reset after the action keeps the value sent, and the error shows", async () => {
    type State = { errors?: ValidationErrors; values?: Record<string, string> };
    async function invite(_: State, data: FormData): Promise<State> {
      const values = { email: String(data.get("email")) };
      return values.email === "taken@example.com" ? { errors: { email: "이미 초대한 주소입니다." }, values } : { values: { email: "" } };
    }
    function App() {
      const [state, formAction] = useActionState(invite, {});
      return (
        <Form data-testid="f" action={formAction} validationErrors={state.errors}>
          <Field label="이메일" required validate={companyMail}><Input name="email" type="email" defaultValue={state.values?.email} /></Field>
        </Form>
      );
    }
    render(<App />);
    await userEvent.type(box("이메일"), "taken@example.com");
    submit(screen.getByTestId("f") as HTMLFormElement);
    await tick();
    await tick();
    expect(box("이메일")).toHaveValue("taken@example.com");
    expect(screen.getByRole("alert")).toHaveTextContent("이미 초대한 주소입니다.");
    expect(box("이메일")).toHaveAttribute("aria-invalid", "true");
  });

  it("renders on the server (Form, a Field with validate)", () => {
    const html = renderToString(
      <Form validationErrors={{ email: "이미 초대한 주소입니다." }}>
        <Field label="이메일" validate={companyMail}><Input name="email" /></Field>
      </Form>,
    );
    expect(html).toContain("<form");
    expect(html).toContain('class="field-validity"');
  });
});

describe("Field validate with a bad native value", () => {
  it("doesn't run validate while the browser's own check fails", () => {
    const validate = vi.fn(() => null);
    render(<form><Field label="이메일" validate={validate}><Input type="email" defaultValue="haneul@" /></Field></form>);
    fireEvent.input(box("이메일"));
    expect(validate).not.toHaveBeenCalled();
  });
});

describe("Field after a form reset", () => {
  const reset = async (form: HTMLFormElement) => {
    act(() => form.reset());
    await tick();
  };

  it("a shown native error clears when the reset brings back a valid value", async () => {
    const { container } = render(
      <form>
        <Field label="이름" required><Input name="n" defaultValue="민지" /></Field>
        <button type="button">다른 곳</button>
      </form>,
    );
    const input = box("이름");
    await userEvent.clear(input);
    await userEvent.click(screen.getByRole("button", { name: "다른 곳" })); // the blur reveals it
    expect(input).toHaveAttribute("aria-invalid", "true");
    await reset(container.querySelector("form")!);
    expect(input).toHaveValue("민지");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(container.querySelector(".field-reveal[data-tone=danger]")).not.toHaveAttribute("data-open");
  });

  it("validate's message follows the restored value, so the form submits", async () => {
    const { container } = render(
      <form>
        <Field label="이름" validate={(v) => (v.length < 2 ? "두 글자 이상" : null)}><Input name="n" defaultValue="민지" /></Field>
      </form>,
    );
    const form = container.querySelector("form")!;
    await userEvent.clear(box("이름"));
    await userEvent.type(box("이름"), "a");
    await tick();
    expect(container.querySelector<HTMLInputElement>(".field-validity")!.validationMessage).toBe("두 글자 이상");
    await reset(form);
    expect(box("이름")).toHaveValue("민지");
    const sent = vi.fn((e: Event) => e.preventDefault());
    form.addEventListener("submit", sent);
    submit(form);
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it("a reset by the user dismisses a server error (the action's own reset keeps it: see 'works as a form action')", async () => {
    render(
      <Form data-testid="f" validationErrors={{ email: "이미 초대한 주소입니다." }}>
        <Field label="이메일"><Input name="email" defaultValue="taken@example.com" /></Field>
      </Form>,
    );
    const form = screen.getByTestId("f") as HTMLFormElement;
    await tick();
    expect(box("이메일")).toHaveAttribute("aria-invalid", "true");
    await reset(form);
    expect(box("이메일")).not.toHaveAttribute("aria-invalid");
    expect(form.checkValidity()).toBe(true);
  });
});
