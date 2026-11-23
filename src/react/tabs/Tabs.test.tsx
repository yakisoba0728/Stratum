import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { SegmentedControl, Tabs } from "./Tabs.js";

function Basic(props: { value?: string; defaultValue?: string; onValueChange?: (v: string) => void }) {
  return (
    <Tabs {...props}>
      <Tabs.List aria-label="프로젝트">
        <Tabs.Tab value="overview">개요</Tabs.Tab>
        <Tabs.Tab value="activity">활동</Tabs.Tab>
        <Tabs.Tab value="archive" disabled>보관함</Tabs.Tab>
        <Tabs.Tab value="members" badge={12}>팀원</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panels>
        <Tabs.Panel value="overview">개요 내용</Tabs.Panel>
        <Tabs.Panel value="activity">활동 내용</Tabs.Panel>
        <Tabs.Panel value="archive">보관 내용</Tabs.Panel>
        <Tabs.Panel value="members">팀원 내용</Tabs.Panel>
      </Tabs.Panels>
    </Tabs>
  );
}

const tab = (name: string | RegExp) => screen.getByRole("tab", { name });

describe("Tabs", () => {
  it("wires roles, names and the selected panel; the first enabled tab is the default", () => {
    render(<Basic />);
    expect(screen.getByRole("tablist", { name: "프로젝트" })).toBeInTheDocument();
    expect(tab("개요")).toHaveAttribute("aria-selected", "true");
    expect(tab("개요")).toHaveAttribute("tabindex", "0");
    expect(tab("활동")).toHaveAttribute("tabindex", "-1");
    const panel = screen.getByRole("tabpanel", { name: "개요" });
    expect(panel).toHaveTextContent("개요 내용");
    expect(tab("개요")).toHaveAttribute("aria-controls", panel.id);
    expect(screen.getByText("활동 내용")).not.toBeVisible();
    expect(tab("팀원 12")).toBeInTheDocument();
  });

  it("selects on click (uncontrolled) and reports the change", async () => {
    const onValueChange = vi.fn();
    render(<Basic defaultValue="activity" onValueChange={onValueChange} />);
    expect(tab("활동")).toHaveAttribute("aria-selected", "true");
    await userEvent.click(tab(/팀원/));
    expect(onValueChange).toHaveBeenCalledWith("members");
    expect(tab(/팀원/)).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("팀원 내용")).toBeVisible();
    await userEvent.click(tab("보관함"));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("moves with arrows, Home and End, skipping disabled tabs and wrapping (selection follows focus)", async () => {
    render(<Basic />);
    await userEvent.tab();
    expect(tab("개요")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("활동")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab(/팀원/)).toHaveFocus();
    expect(tab(/팀원/)).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("개요")).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{End}");
    expect(tab(/팀원/)).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(tab("개요")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(tab(/팀원/)).toHaveAttribute("aria-selected", "true");
    expect(tab(/팀원/)).toHaveAttribute("tabindex", "0");
  });

  it("follows the value prop when controlled", async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Basic value="activity" onValueChange={onValueChange} />);
    await userEvent.click(tab("개요"));
    expect(onValueChange).toHaveBeenCalledWith("overview");
    expect(tab("활동")).toHaveAttribute("aria-selected", "true");
    rerender(<Basic value="overview" onValueChange={onValueChange} />);
    expect(tab("개요")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("개요 내용")).toBeVisible();
  });
});

describe("SegmentedControl", () => {
  const options = [{ value: "day", label: "일" }, { value: "week", label: "주" }, { value: "month", label: "월" }];

  it("is a group of pressed buttons on its own", async () => {
    function Range() {
      const [v, setV] = useState("week");
      return <SegmentedControl aria-label="기간" options={options} value={v} onValueChange={setV} />;
    }
    render(<Range />);
    expect(screen.getByRole("group", { name: "기간" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "주" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "월" }));
    expect(screen.getByRole("button", { name: "월" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "주" })).toHaveAttribute("aria-pressed", "false");
  });

  it("is the tab list inside Tabs, and a filter inside a panel stays its own group", async () => {
    const onFilter = vi.fn();
    render(
      <Tabs>
        <SegmentedControl aria-label="보기" options={[{ value: "list", label: "목록" }, { value: "board", label: "보드" }]} />
        <Tabs.Panels>
          <Tabs.Panel value="list">
            <SegmentedControl aria-label="필터" options={options} defaultValue="day" onValueChange={onFilter} />
          </Tabs.Panel>
          <Tabs.Panel value="board">보드 내용</Tabs.Panel>
        </Tabs.Panels>
      </Tabs>,
    );
    expect(screen.getByRole("tablist", { name: "보기" })).toBeInTheDocument();
    expect(tab("목록")).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("button", { name: "월" }));
    expect(onFilter).toHaveBeenCalledWith("month");
    expect(tab("목록")).toHaveAttribute("aria-selected", "true");
    tab("목록").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("보드")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("보드 내용")).toBeVisible();
  });
});

describe("Tabs ids and first render", () => {
  it("a Tab's or Panel's own id keeps aria-controls and aria-labelledby wired", () => {
    render(
      <Tabs>
        <Tabs.List aria-label="결제">
          <Tabs.Tab value="card" id="pay-card">카드</Tabs.Tab>
          <Tabs.Tab value="bank">계좌</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="card">카드 정보</Tabs.Panel>
        <Tabs.Panel value="bank" id="pay-bank-panel">계좌 정보</Tabs.Panel>
      </Tabs>,
    );
    expect(tab("카드")).toHaveAttribute("id", "pay-card");
    expect(screen.getByRole("tabpanel", { name: "카드" })).toHaveAttribute("aria-labelledby", "pay-card");
    expect(tab("계좌")).toHaveAttribute("aria-controls", "pay-bank-panel");
    expect(document.getElementById("pay-bank-panel")).toHaveAttribute("aria-labelledby", tab("계좌").id);
  });

  it("server render: without defaultValue the first enabled tab is selected and its panel shown", () => {
    const html = renderToString(
      <Tabs>
        <Tabs.List aria-label="파일">
          <Tabs.Tab value="shared" disabled>공유됨</Tabs.Tab>
          <Tabs.Tab value="mine">내 파일</Tabs.Tab>
          <Tabs.Tab value="recent">최근</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panels>
          <Tabs.Panel value="shared">공유 목록</Tabs.Panel>
          <Tabs.Panel value="mine">내 목록</Tabs.Panel>
          <Tabs.Panel value="recent">최근 목록</Tabs.Panel>
        </Tabs.Panels>
      </Tabs>,
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    const selected = [...doc.querySelectorAll('[role="tab"][aria-selected="true"]')].map((t) => t.textContent);
    expect(selected).toEqual(["내 파일"]);
    const visible = [...doc.querySelectorAll('[role="tabpanel"]:not([hidden])')].map((p) => p.textContent);
    expect(visible).toEqual(["내 목록"]);
  });

  it("server render: a SegmentedControl tab list claims its first enabled option too", () => {
    const html = renderToString(
      <Tabs>
        <SegmentedControl aria-label="보기" options={[{ value: "list", label: "목록", disabled: true }, { value: "board", label: "보드" }]} />
        <Tabs.Panel value="list">목록 보기</Tabs.Panel>
        <Tabs.Panel value="board">보드 보기</Tabs.Panel>
      </Tabs>,
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect([...doc.querySelectorAll('[role="tabpanel"]:not([hidden])')].map((p) => p.textContent)).toEqual(["보드 보기"]);
  });

  it("after the claimed first render, the first switch still animates from the real selection", async () => {
    const onValueChange = vi.fn();
    render(<Basic onValueChange={onValueChange} />);
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.click(tab("활동"));
    expect(onValueChange).toHaveBeenCalledWith("activity");
    expect(screen.getByText("활동 내용")).toBeVisible();
    expect(screen.getByText("개요 내용")).not.toBeVisible();
  });
});
