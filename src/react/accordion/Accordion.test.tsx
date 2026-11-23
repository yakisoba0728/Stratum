import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Accordion, Disclosure } from "./Accordion.js";

const Faq = (props: Parameters<typeof Accordion>[0]) => (
  <Accordion {...props}>
    <Accordion.Item value="a"><Accordion.Trigger>결제 수단</Accordion.Trigger><Accordion.Content>카드와 계좌이체</Accordion.Content></Accordion.Item>
    <Accordion.Item value="b" disabled><Accordion.Trigger>환불</Accordion.Trigger><Accordion.Content>7일 이내</Accordion.Content></Accordion.Item>
    <Accordion.Item value="c"><Accordion.Trigger>알림 설정</Accordion.Trigger><Accordion.Content>이메일과 푸시</Accordion.Content></Accordion.Item>
  </Accordion>
);
const expanded = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-expanded");

describe("Accordion", () => {
  it("wires heading, button and region", () => {
    render(<Faq defaultValue={["a"]} />);
    const trigger = screen.getByRole("button", { name: "결제 수단" });
    expect(trigger.parentElement!.tagName).toBe("H3");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const region = screen.getByRole("region", { name: "결제 수단" });
    expect(trigger).toHaveAttribute("aria-controls", region.id);
    expect(region.closest(".accordion-item")).toHaveAttribute("data-state", "open");
    expect(screen.getByRole("button", { name: "환불" })).toBeDisabled();
  });

  it("single: opening one closes the other; the open one can close", async () => {
    const onValueChange = vi.fn();
    render(<Faq defaultValue={["a"]} onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("button", { name: "알림 설정" }));
    expect(expanded("결제 수단")).toBe("false");
    expect(expanded("알림 설정")).toBe("true");
    expect(onValueChange).toHaveBeenLastCalledWith(["c"]);
    await userEvent.click(screen.getByRole("button", { name: "알림 설정" }));
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(expanded("알림 설정")).toBe("false");
  });

  it("multiple keeps several open", async () => {
    render(<Faq multiple defaultValue={["a"]} />);
    await userEvent.click(screen.getByRole("button", { name: "알림 설정" }));
    expect(expanded("결제 수단")).toBe("true");
    expect(expanded("알림 설정")).toBe("true");
  });

  it("controlled: follows value and reports requests", async () => {
    function Controlled() {
      const [value, setValue] = useState<string[]>([]);
      return <><Faq value={value} onValueChange={setValue} /><output>{value.join(",")}</output></>;
    }
    render(<Controlled />);
    await userEvent.click(screen.getByRole("button", { name: "결제 수단" }));
    expect(screen.getByRole("status")).toHaveTextContent("a");
    expect(expanded("결제 수단")).toBe("true");
    const onValueChange = vi.fn();
    render(<Faq value={["c"]} onValueChange={onValueChange} />);
    const [, fixed] = screen.getAllByRole("button", { name: "결제 수단" });
    await userEvent.click(fixed);
    expect(onValueChange).toHaveBeenCalledWith(["a"]);
    expect(fixed).toHaveAttribute("aria-expanded", "false");
  });

  it("arrow keys, Home and End move between enabled headers and wrap", async () => {
    render(<Faq />);
    screen.getByRole("button", { name: "결제 수단" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "알림 설정" })).toHaveFocus(); // skips the disabled one
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "결제 수단" })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("button", { name: "알림 설정" })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("button", { name: "결제 수단" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("button", { name: "알림 설정" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(expanded("알림 설정")).toBe("true");
  });

  it("Disclosure holds its own state", async () => {
    const onOpenChange = vi.fn();
    render(<Disclosure onOpenChange={onOpenChange}><Disclosure.Trigger level={2}>고급 옵션</Disclosure.Trigger><Disclosure.Content>내용</Disclosure.Content></Disclosure>);
    const trigger = screen.getByRole("button", { name: "고급 옵션" });
    expect(trigger.parentElement!.tagName).toBe("H2");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it("a Disclosure inside a panel keeps its own state and its own keyboard scope", async () => {
    render(
      <Accordion defaultValue={["a"]}>
        <Accordion.Item value="a">
          <Accordion.Trigger>프로젝트</Accordion.Trigger>
          <Accordion.Content>
            <Disclosure defaultOpen><Disclosure.Trigger>상세</Disclosure.Trigger><Disclosure.Content>내용</Disclosure.Content></Disclosure>
          </Accordion.Content>
        </Accordion.Item>
        <Accordion.Item value="b"><Accordion.Trigger>일정</Accordion.Trigger><Accordion.Content>-</Accordion.Content></Accordion.Item>
      </Accordion>,
    );
    expect(expanded("상세")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "상세" }));
    expect(expanded("상세")).toBe("false");
    expect(expanded("프로젝트")).toBe("true"); // the parent stays open
    screen.getByRole("button", { name: "프로젝트" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "일정" })).toHaveFocus();
  });
});
