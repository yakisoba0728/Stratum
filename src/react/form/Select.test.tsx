import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { installPopoverShim } from "../popover/test-popover.js";
import { Field } from "./Field.js";
import { Select, type SelectOption } from "./Select.js";

beforeAll(installPopoverShim);

const Dot = () => <svg data-testid="icon" aria-hidden />;
// Grouped out of order on purpose: listed as ungrouped first, then each group where it first appears.
const regions: SelectOption[] = [
  { value: "seoul", label: "서울", group: "국내", description: "기본 지역" },
  { value: "tokyo", label: "도쿄", group: "해외", icon: <Dot /> },
  { value: "auto", label: "자동 선택" },
  { value: "busan", label: "부산", group: "국내", disabled: true },
  { value: "virginia", label: "버지니아", group: "해외", description: "미국 동부" },
  { value: "jeju", label: "제주", group: "국내" },
];

const box = () => screen.getByRole("combobox");
const active = () => document.getElementById(box().getAttribute("aria-activedescendant") ?? "")?.querySelector(".select-option-label")?.firstChild?.textContent;

describe("Select groups, descriptions and icons", () => {
  it("lists groups under named headings, ungrouped options first; option ids follow the listed order", async () => {
    render(<Select aria-label="지역" options={regions} />);
    await userEvent.click(box());
    const list = screen.getByRole("listbox");
    const groups = screen.getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("aria-labelledby") && document.getElementById(g.getAttribute("aria-labelledby")!)?.textContent)).toEqual(["국내", "해외"]);
    expect(screen.getByRole("group", { name: "국내" })).toBeInTheDocument();
    expect([...list.querySelectorAll("[role=option]")].map((o) => o.getAttribute("data-value"))).toEqual(["auto", "seoul", "busan", "jeju", "tokyo", "virginia"]);
    expect(list.firstElementChild).toHaveAttribute("data-value", "auto");
    const ids = [...list.querySelectorAll("[role=option]")].map((o) => o.id);
    expect(ids).toEqual([...ids].sort((a, b) => Number(a.split("-").at(-1)) - Number(b.split("-").at(-1))));
  });

  it("the keys walk the listed order across groups, skipping disabled options; typeahead too", async () => {
    const onValueChange = vi.fn();
    render(<Select aria-label="지역" options={regions} defaultValue="auto" onValueChange={onValueChange} />);
    box().focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(active()).toBe("자동 선택");
    await userEvent.keyboard("{ArrowDown}");
    expect(active()).toBe("서울");
    await userEvent.keyboard("{ArrowDown}");
    expect(active()).toBe("제주");
    await userEvent.keyboard("{ArrowDown}");
    expect(active()).toBe("도쿄");
    await userEvent.keyboard("{End}");
    expect(active()).toBe("버지니아");
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("virginia");
    // Closed typeahead: ㄷ finds 도쿄 in the other group.
    await userEvent.keyboard("ㄷ");
    expect(onValueChange).toHaveBeenLastCalledWith("tokyo");
  });

  it("a description is a quieter second line, the option's description (not its name); the trigger shows label and icon only", async () => {
    render(<Select aria-label="지역" options={regions} defaultValue="tokyo" />);
    expect(box()).toHaveTextContent(/^도쿄$/);
    expect(box().querySelector(".select-value [data-testid=icon]")).not.toBeNull();
    await userEvent.click(box());
    const seoul = screen.getByRole("option", { name: "서울" });
    expect(seoul).toHaveAccessibleDescription("기본 지역");
    expect(seoul.querySelector(".select-option-description")).toHaveTextContent("기본 지역");
    const tokyo = screen.getByRole("option", { name: "도쿄" });
    expect(tokyo.querySelector(".select-option-icon [data-testid=icon]")).not.toBeNull();
    await userEvent.click(seoul);
    expect(box()).toHaveTextContent(/^서울$/);
  });

  it("options without groups, icons or descriptions render as before (no group, no extra spans)", async () => {
    render(<Select aria-label="요금제" options={[{ value: "a", label: "무료" }, { value: "b", label: "팀" }]} />);
    await userEvent.click(box());
    expect(screen.queryByRole("group")).toBeNull();
    const o = screen.getByRole("option", { name: "무료" });
    expect([...o.children].map((c) => c.tagName.toLowerCase() + (c.getAttribute("class") ? `.${c.getAttribute("class")}` : ""))).toEqual(["span.select-option-label", "svg"]);
  });
});

describe("Select widths", () => {
  const plans = [{ value: "free", label: "무료" }, { value: "enterprise", label: "엔터프라이즈 (연간 계약)" }];

  it("the list is at least the trigger's width by default, and always gets --anchor-width", async () => {
    render(<Select aria-label="요금제" options={plans} />);
    Object.defineProperty(box(), "offsetWidth", { value: 240, configurable: true });
    await userEvent.click(box());
    const list = screen.getByRole("listbox");
    expect(list.style.minWidth).toBe("240px");
    expect(list.style.getPropertyValue("--anchor-width")).toBe("240px");
  });

  it("matchTriggerWidth={false}: the list keeps its own width", async () => {
    render(<Select aria-label="요금제" options={plans} matchTriggerWidth={false} />);
    Object.defineProperty(box(), "offsetWidth", { value: 240, configurable: true });
    await userEvent.click(box());
    const list = screen.getByRole("listbox");
    expect(list.style.minWidth).toBe("");
    expect(list.style.getPropertyValue("--anchor-width")).toBe("240px");
  });

  it("fitContent: every label sits unseen in the trigger (so the widest sets its width), out of its name", () => {
    render(<Field label="요금제"><Select options={plans} defaultValue="free" fitContent placeholder="고르세요" /></Field>);
    const b = screen.getByRole("combobox", { name: "요금제 무료" });
    expect(b).toHaveClass("select-fit");
    const sizes = [...b.querySelectorAll(".select-fit-size")];
    expect(sizes.map((s) => s.textContent)).toEqual(["고르세요", "무료", "엔터프라이즈 (연간 계약)"]);
    for (const s of sizes) expect(s).toHaveAttribute("aria-hidden", "true");
    expect(b.querySelector(".select-fit-box > .select-value")).toHaveTextContent("무료");
  });

  it("server render: groups, descriptions and a fitted trigger", () => {
    const html = renderToString(<Select aria-label="지역" options={regions} defaultValue="seoul" fitContent />);
    expect(html).toContain('role="group"');
    expect(html).toContain("기본 지역");
    expect(html).toContain("select-fit-size");
  });
});

describe("Select grouped highlight", () => {
  it("scrolls the active option into view across a group heading", async () => {
    const seen: string[] = [];
    const proto = Element.prototype as Element & { scrollIntoView?: unknown };
    const was = proto.scrollIntoView;
    proto.scrollIntoView = function (this: Element) { seen.push(this.getAttribute("data-value") ?? ""); } as Element["scrollIntoView"];
    try {
      render(<Select aria-label="지역" options={regions} defaultValue="jeju" />);
      box().focus();
      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{ArrowDown}");
      act(() => {});
      expect(seen.at(-1)).toBe("tokyo");
    } finally {
      proto.scrollIntoView = was;
    }
  });
});
