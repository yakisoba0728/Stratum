import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState } from "react";
import { Checkbox, CheckboxGroup, Radio, RadioGroup, Switch } from ".";

beforeAll(() => {
  // jsdom has no matchMedia; the motion helpers read it.
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
});

describe("Checkbox", () => {
  it("is a labelled checkbox whose description and error are linked, not part of the name", () => {
    render(<Checkbox label="약관 동의" description="서비스 이용에 필요합니다." error="동의해야 합니다." />);
    const c = screen.getByRole("checkbox", { name: "약관 동의" });
    expect(c).toHaveAccessibleDescription("서비스 이용에 필요합니다. 동의해야 합니다.");
    expect(c).toHaveAttribute("aria-invalid", "true");
  });

  it("works uncontrolled and reports changes", async () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox label="주간 요약 받기" defaultChecked onCheckedChange={onCheckedChange} />);
    const c = screen.getByRole("checkbox");
    expect(c).toBeChecked();
    await userEvent.click(screen.getByText("주간 요약 받기"));
    expect(c).not.toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
  });

  it("follows a controlled value and toggles with Space", async () => {
    function Demo() {
      const [on, setOn] = useState(false);
      return <Checkbox label="알림" checked={on} onCheckedChange={setOn} />;
    }
    render(<Demo />);
    const c = screen.getByRole("checkbox");
    c.focus();
    await userEvent.keyboard(" ");
    expect(c).toBeChecked();
  });

  it("reports indeterminate as mixed and keeps disabled native", () => {
    render(<><Checkbox label="일부" indeterminate /><Checkbox label="잠김" disabled /></>);
    expect(screen.getByRole("checkbox", { name: "일부" })).toBePartiallyChecked();
    expect(screen.getByRole("checkbox", { name: "잠김" })).toBeDisabled();
  });

  it("puts className on the row and the ref on the input", () => {
    let el: HTMLInputElement | null = null;
    render(<Checkbox label="행" className="custom" ref={(e) => { el = e; }} />);
    expect(screen.getByRole("checkbox").closest("label")).toHaveClass("check", "custom");
    expect(el).toBe(screen.getByRole("checkbox"));
  });
});

describe("CheckboxGroup", () => {
  const Files = (p: { onValueChange?: (v: string[]) => void; defaultValue?: string[] }) => (
    <CheckboxGroup label="공유할 파일" selectAll defaultValue={p.defaultValue} onValueChange={p.onValueChange}>
      <Checkbox value="a" label="기획안.pdf" />
      <Checkbox value="b" label="회의록.docx" />
      <Checkbox value="c" label="일정표.xlsx" />
      <Checkbox value="d" label="잠긴 파일" disabled />
    </CheckboxGroup>
  );

  it("derives the parent's tri-state from the children", async () => {
    render(<Files defaultValue={["a"]} />);
    const all = screen.getByRole("checkbox", { name: "모두 선택" });
    expect(all).toBePartiallyChecked();
    await userEvent.click(screen.getByRole("checkbox", { name: "기획안.pdf" }));
    expect(all).not.toBeChecked();
    expect(all).not.toBePartiallyChecked();
    expect(screen.getByRole("group", { name: "공유할 파일" })).toBeInTheDocument();
  });

  it("select-all checks every enabled child (cascading) and reports the final value once", async () => {
    const onValueChange = vi.fn();
    render(<Files onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "모두 선택" }));
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(["a", "b", "c"]);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "일정표.xlsx" })).toBeChecked());
    expect(screen.getByRole("checkbox", { name: "잠긴 파일" })).not.toBeChecked();
    // Every enabled child is on, so the next click clears them.
    await userEvent.click(screen.getByRole("checkbox", { name: "모두 선택" }));
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "기획안.pdf" })).not.toBeChecked());
  });

  it("is controlled through value", async () => {
    function Demo() {
      const [v, setV] = useState<string[]>(["x"]);
      return (
        <>
          <CheckboxGroup label="채널" value={v} onValueChange={setV}>
            <Checkbox value="x" label="이메일" />
            <Checkbox value="y" label="문자" />
          </CheckboxGroup>
          <output>{v.join(",")}</output>
        </>
      );
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole("checkbox", { name: "문자" }));
    expect(screen.getByRole("status")).toHaveTextContent("x,y");
  });
});

describe("RadioGroup", () => {
  const Billing = (p: { onValueChange?: (v: string) => void; value?: string }) => (
    <RadioGroup label="결제 주기" defaultValue="monthly" value={p.value} onValueChange={p.onValueChange}>
      <Radio value="monthly" label="매월" />
      <Radio value="quarterly" label="분기" disabled />
      <Radio value="yearly" label="매년" description="2개월 무료" />
    </RadioGroup>
  );

  it("is a named radiogroup sharing one name", () => {
    render(<Billing />);
    expect(screen.getByRole("radiogroup", { name: "결제 주기" })).toBeInTheDocument();
    const radios = screen.getAllByRole("radio");
    expect(new Set(radios.map((r) => r.getAttribute("name"))).size).toBe(1);
    expect(screen.getByRole("radio", { name: "매월" })).toBeChecked();
  });

  it("selects on click and reports the value (uncontrolled)", async () => {
    const onValueChange = vi.fn();
    render(<Billing onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "매년" }));
    expect(onValueChange).toHaveBeenCalledWith("yearly");
    expect(screen.getByRole("radio", { name: "매년" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "매월" })).not.toBeChecked();
  });

  it("stays on a controlled value until the owner changes it", async () => {
    const onValueChange = vi.fn();
    render(<Billing value="monthly" onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "매년" }));
    expect(onValueChange).toHaveBeenCalledWith("yearly");
    expect(screen.getByRole("radio", { name: "매월" })).toBeChecked();
  });

  it("arrow keys skip the disabled option", async () => {
    render(<Billing />);
    screen.getByRole("radio", { name: "매월" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "매년" })).toHaveFocus();
    expect(screen.getByRole("radio", { name: "매년" })).toBeChecked();
  });
});

describe("group text", () => {
  it("links a group's description and error to the fieldset; a radio group reports invalid", () => {
    render(
      <>
        <CheckboxGroup label="받을 알림" description="하나 이상 고르세요." error="알림을 하나 이상 골라야 합니다.">
          <Checkbox value="mail" label="이메일" />
        </CheckboxGroup>
        <RadioGroup label="배송 방법" error="배송 방법을 고르세요." required>
          <Radio value="post" label="택배" />
        </RadioGroup>
      </>,
    );
    expect(screen.getByRole("group", { name: "받을 알림" })).toHaveAccessibleDescription("하나 이상 고르세요. 알림을 하나 이상 골라야 합니다.");
    const radios = screen.getByRole("radiogroup", { name: "배송 방법" });
    expect(radios).toHaveAttribute("aria-invalid", "true");
    expect(radios).toHaveAccessibleDescription("배송 방법을 고르세요.");
    expect(screen.getByRole("radio", { name: "택배" })).toBeRequired();
  });

  it("an error (a server's, say) is an alert, on a group and on a single box", () => {
    const { rerender } = render(
      <>
        <CheckboxGroup label="받을 알림"><Checkbox value="mail" label="이메일" /></CheckboxGroup>
        <Checkbox label="약관에 동의합니다" />
      </>,
    );
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    rerender(
      <>
        <CheckboxGroup label="받을 알림" error="알림을 하나 이상 골라야 합니다."><Checkbox value="mail" label="이메일" /></CheckboxGroup>
        <Checkbox label="약관에 동의합니다" error="동의해야 가입할 수 있습니다." />
      </>,
    );
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual(["알림을 하나 이상 골라야 합니다.", "동의해야 가입할 수 있습니다."]);
  });
});

describe("form reset", () => {
  const reset = async (form: HTMLFormElement) => {
    act(() => form.reset());
    await act(() => new Promise((r) => setTimeout(r)));
  };

  it("groups go back to their first value; a controlled one asks for it through onValueChange", async () => {
    const onChannels = vi.fn();
    const onBilling = vi.fn();
    function Demo() {
      const [v, setV] = useState<string[]>(["x"]);
      return (
        <form data-testid="f">
          <CheckboxGroup label="채널" name="ch" value={v} onValueChange={(n) => { onChannels(n); setV(n); }}>
            <Checkbox value="x" label="이메일" />
            <Checkbox value="y" label="문자" />
          </CheckboxGroup>
          <RadioGroup label="결제 주기" name="cycle" defaultValue="monthly" onValueChange={onBilling}>
            <Radio value="monthly" label="매월" />
            <Radio value="yearly" label="매년" />
          </RadioGroup>
          <RadioGroup label="배송" name="ship">
            <Radio value="post" label="택배" />
            <Radio value="pickup" label="방문 수령" />
          </RadioGroup>
        </form>
      );
    }
    render(<Demo />);
    const form = screen.getByTestId("f") as HTMLFormElement;
    await userEvent.click(screen.getByRole("checkbox", { name: "문자" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "이메일" }));
    await userEvent.click(screen.getByRole("radio", { name: "매년" }));
    await userEvent.click(screen.getByRole("radio", { name: "방문 수령" }));
    expect([...new FormData(form).entries()]).toEqual([["ch", "y"], ["cycle", "yearly"], ["ship", "pickup"]]);
    await reset(form);
    expect([...new FormData(form).entries()]).toEqual([["ch", "x"], ["cycle", "monthly"]]);
    expect(onChannels).toHaveBeenLastCalledWith(["x"]);
    expect(onBilling).toHaveBeenLastCalledWith("monthly");
    // The state follows too: the next click starts from the reset value.
    await userEvent.click(screen.getByRole("checkbox", { name: "문자" }));
    expect(onChannels).toHaveBeenLastCalledWith(["x", "y"]);
    await userEvent.click(screen.getByRole("radio", { name: "방문 수령" }));
    await userEvent.click(screen.getByRole("radio", { name: "택배" }));
    expect(screen.getByRole("radio", { name: "택배" })).toBeChecked();
  });

  it("a controlled group whose owner keeps its value shows that value again", async () => {
    function Locked() {
      const [v, setV] = useState("monthly");
      // The owner takes yearly and never goes back.
      return (
        <form data-testid="f">
          <RadioGroup label="결제 주기" name="cycle" value={v} onValueChange={(n) => n === "yearly" && setV(n)}>
            <Radio value="monthly" label="매월" />
            <Radio value="yearly" label="매년" />
          </RadioGroup>
        </form>
      );
    }
    render(<Locked />);
    await userEvent.click(screen.getByRole("radio", { name: "매년" }));
    await reset(screen.getByTestId("f") as HTMLFormElement); // the browser checks monthly (the mount state) again
    expect(screen.getByRole("radio", { name: "매년" })).toBeChecked();
  });
});

describe("Switch", () => {
  it("has role switch, a name and a description, and toggles", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="이메일 알림" description="새 소식을 메일로 받습니다." size="sm" labelPosition="start" onCheckedChange={onCheckedChange} />);
    const s = screen.getByRole("switch", { name: "이메일 알림" });
    expect(s).toHaveAccessibleDescription("새 소식을 메일로 받습니다.");
    expect(s.closest("label")).toHaveClass("switch", "switch-sm");
    expect(s.closest("label")).toHaveAttribute("data-label-position", "start");
    await userEvent.click(s);
    expect(s).toBeChecked();
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("does nothing while disabled", async () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="방해 금지" disabled onCheckedChange={onCheckedChange} />);
    await userEvent.click(screen.getByRole("switch"));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});

describe("CheckboxGroup select-all and the form", () => {
  const reset = async (form: HTMLFormElement) => {
    act(() => form.reset());
    await act(() => new Promise((r) => setTimeout(r)));
  };

  it("a reset that changes nothing leaves the select-all box checked (it mounted before the children registered)", async () => {
    render(
      <form data-testid="f">
        <CheckboxGroup label="파일" name="f" selectAll defaultValue={["a", "b"]}>
          <Checkbox value="a" label="A" />
          <Checkbox value="b" label="B" />
        </CheckboxGroup>
      </form>,
    );
    const all = screen.getByRole("checkbox", { name: "모두 선택" }) as HTMLInputElement;
    expect(all.checked).toBe(true);
    await reset(screen.getByTestId("f") as HTMLFormElement);
    expect(screen.getByRole("checkbox", { name: "A" })).toBeChecked();
    expect(all.checked).toBe(true);
    // So a click on it clears them, as the box shows.
    await userEvent.click(all);
    expect(screen.getByRole("checkbox", { name: "A" })).not.toBeChecked();
  });

  it("the inputs (and the form data) follow select-all at once; only the boxes cascade", async () => {
    document.documentElement.style.setProperty("--stagger", "32ms");
    try {
      const seen: string[][] = [];
      // An auto-submitting filter form reads the form data once the value changed (an effect after the commit).
      function Probe({ v }: { v: string[] }) {
        useEffect(() => {
          if (v.length) seen.push(new FormData(document.querySelector("form")!).getAll("f") as string[]);
        }, [v]);
        return null;
      }
      function Demo() {
        const [v, setV] = useState<string[]>([]);
        return (
          <form>
            <CheckboxGroup label="파일" name="f" selectAll value={v} onValueChange={setV}>
              {["a", "b", "c", "d", "e"].map((x) => <Checkbox key={x} value={x} label={x} />)}
            </CheckboxGroup>
            <Probe v={v} />
          </form>
        );
      }
      const { container } = render(<Demo />);
      act(() => screen.getByRole("checkbox", { name: "모두 선택" }).click());
      expect(seen[0]).toEqual(["a", "b", "c", "d", "e"]);
      // Each row's box waits a little less than the one before it.
      const delays = [...container.querySelectorAll<HTMLElement>(".choice-items .check")].map((r) => parseFloat(r.style.getPropertyValue("--cascade")));
      expect(delays[0]).toBe(32);
      expect(delays.every((d, i) => i === 0 || d > delays[i - 1]!)).toBe(true);
      expect(delays[4]! - delays[3]!).toBeLessThan(delays[1]! - delays[0]!);
      // The count follows the boxes, and the delays go once they have all turned.
      expect(container.querySelector(".check-count")).toHaveTextContent("0 / 5");
      await waitFor(() => expect(container.querySelector(".check-count")).toHaveTextContent("5 / 5"));
      expect(container.querySelector<HTMLElement>(".choice-items .check")!.style.getPropertyValue("--cascade")).toBe("");
    } finally {
      document.documentElement.style.removeProperty("--stagger");
    }
  });

  it("a click on a child during the cascade ends it at once", async () => {
    document.documentElement.style.setProperty("--stagger", "32ms");
    try {
      const { container } = render(
        <CheckboxGroup label="파일" selectAll>
          {["a", "b", "c"].map((x) => <Checkbox key={x} value={x} label={x} />)}
        </CheckboxGroup>,
      );
      act(() => screen.getByRole("checkbox", { name: "모두 선택" }).click());
      act(() => screen.getByRole("checkbox", { name: "c" }).click());
      expect(screen.getByRole("checkbox", { name: "c" })).not.toBeChecked();
      expect(container.querySelector(".check-count")).toHaveTextContent("2 / 3");
      expect([...container.querySelectorAll<HTMLElement>(".choice-items .check")].map((r) => r.style.getPropertyValue("--cascade"))).toEqual(["", "", ""]);
    } finally {
      document.documentElement.style.removeProperty("--stagger");
    }
  });
});

describe("RadioGroup form data", () => {
  // jsdom doesn't fire `formdata` when a FormData is built, as browsers do; the test sends it the way they would.
  const entries = (form: HTMLFormElement) => {
    const formData = new FormData(form);
    form.dispatchEvent(Object.assign(new Event("formdata"), { formData }));
    return [...formData.entries()];
  };

  it("without a name, the generated one groups the radios but is left out of the form data", async () => {
    render(
      <form data-testid="f">
        <RadioGroup label="배송">
          <Radio value="post" label="택배" />
          <Radio value="pickup" label="방문 수령" />
        </RadioGroup>
      </form>,
    );
    const [post, pickup] = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(post!.name).not.toBe("");
    expect(post!.name).toBe(pickup!.name);
    await userEvent.click(post!);
    expect(entries(screen.getByTestId("f") as HTMLFormElement)).toEqual([]);
  });

  it("a given name is submitted", async () => {
    render(
      <form data-testid="f">
        <RadioGroup label="배송" name="ship">
          <Radio value="post" label="택배" />
        </RadioGroup>
      </form>,
    );
    await userEvent.click(screen.getByRole("radio", { name: "택배" }));
    expect(entries(screen.getByTestId("f") as HTMLFormElement)).toEqual([["ship", "post"]]);
  });
});
