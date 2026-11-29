import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { SegmentedControl, Tabs, type TabsListProps } from "./Tabs.js";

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

  it("mirrors ← and → in right-to-left text (→ goes back toward the start)", async () => {
    render(<div dir="rtl"><Basic /></div>);
    await userEvent.tab();
    expect(tab("개요")).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(tab("활동")).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("개요")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab(/팀원/)).toHaveAttribute("aria-selected", "true");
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

describe("Tabs that come and go", () => {
  function Files({ tabs, ...props }: { tabs: string[]; value?: string; defaultValue?: string; onValueChange?: (v: string) => void }) {
    return (
      <Tabs {...props}>
        <Tabs.List aria-label="파일">
          {tabs.map((t) => <Tabs.Tab key={t} value={t}>{t}</Tabs.Tab>)}
        </Tabs.List>
        <Tabs.Panels>
          {tabs.map((t) => <Tabs.Panel key={t} value={t}>{t} 목록</Tabs.Panel>)}
        </Tabs.Panels>
      </Tabs>
    );
  }
  const stops = () => screen.getAllByRole("tab").filter((t) => t.tabIndex === 0).map((t) => t.textContent);

  it("uncontrolled: removing the selected tab selects the first enabled one, its panel and the indicator", () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Files tabs={["문서", "사진", "음악"]} defaultValue="사진" onValueChange={onValueChange} />);
    rerender(<Files tabs={["문서", "음악"]} defaultValue="사진" onValueChange={onValueChange} />);
    expect(tab("문서")).toHaveAttribute("aria-selected", "true");
    expect(stops()).toEqual(["문서"]);
    expect(screen.getByRole("tabpanel", { name: "문서" })).toBeVisible();
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("문서");
    expect(screen.getByRole("tablist")).not.toHaveAttribute("data-empty");
  });

  it("controlled: a value naming a missing tab is reported once; the list keeps a tab stop and hides the indicator", () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Files tabs={["문서", "사진"]} value="사진" onValueChange={onValueChange} />);
    rerender(<Files tabs={["문서"]} value="사진" onValueChange={onValueChange} />);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("문서");
    // The owner kept its value: nothing is selected, but Tab still reaches the list.
    expect(tab("문서")).toHaveAttribute("aria-selected", "false");
    expect(stops()).toEqual(["문서"]);
    expect(screen.getByRole("tablist")).toHaveAttribute("data-empty");
    rerender(<Files tabs={["문서"]} value="사진" onValueChange={onValueChange} />);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    // The owner follows: one tab stop, on the selection, and the indicator is back.
    rerender(<Files tabs={["문서", "음악"]} value="음악" onValueChange={onValueChange} />);
    expect(stops()).toEqual(["음악"]);
    expect(screen.getByRole("tablist")).not.toHaveAttribute("data-empty");
  });

  it("a controlled owner that follows the report shows the first tab's panel", () => {
    function Owner({ tabs }: { tabs: string[] }) {
      const [v, setV] = useState("사진");
      return <Files tabs={tabs} value={v} onValueChange={setV} />;
    }
    const { rerender } = render(<Owner tabs={["문서", "사진"]} />);
    rerender(<Owner tabs={["문서"]} />);
    expect(tab("문서")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "문서" })).toBeVisible();
  });

  it("the size observer lets go of removed tabs", () => {
    const observed = new Set<Element>();
    class RO {
      observe(el: Element) { observed.add(el); }
      unobserve(el: Element) { observed.delete(el); }
      disconnect() { observed.clear(); }
    }
    vi.stubGlobal("ResizeObserver", RO);
    try {
      const { rerender } = render(<Files tabs={["문서", "사진", "음악"]} />);
      const gone = tab("사진");
      expect(observed.has(gone)).toBe(true);
      rerender(<Files tabs={["문서", "음악"]} />);
      expect(observed.has(gone)).toBe(false);
      expect(observed.has(tab("음악"))).toBe(true);
      expect(observed.has(screen.getByRole("tablist"))).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("Tab badge", () => {
  it("ticks when its count or text changes, not when an element badge re-renders", () => {
    // Motion on: a stub WAAPI that records which elements animate.
    const ticks: Element[] = [];
    Element.prototype.animate = function (this: Element) {
      ticks.push(this);
      return { cancel() {}, finished: new Promise(() => {}) } as unknown as Animation;
    };
    try {
      const Row = ({ n, tag }: { n: number; tag: string }) => (
        <Tabs>
          <Tabs.List aria-label="받은 편지함">
            <Tabs.Tab value="all" badge={n}>전체</Tabs.Tab>
            <Tabs.Tab value="flag" badge={<b>{tag}</b>}>중요</Tabs.Tab>
          </Tabs.List>
        </Tabs>
      );
      const { rerender } = render(<Row n={3} tag="새" />);
      const count = tab(/전체/).querySelector(".tab-badge > span")!, el = tab(/중요/).querySelector(".tab-badge > span")!;
      rerender(<Row n={3} tag="새" />);
      expect(ticks.filter((t) => t === count || t === el)).toEqual([]);
      rerender(<Row n={4} tag="새" />);
      expect(ticks.filter((t) => t === count)).toHaveLength(1);
      expect(ticks.filter((t) => t === el)).toEqual([]);
    } finally {
      delete (Element.prototype as Partial<Element>).animate;
    }
  });
});

describe("Tabs orientation and activation", () => {
  const Settings = (props: { orientation?: "vertical"; activation?: "manual"; onValueChange?: (v: string) => void }) => (
    <Tabs {...props}>
      <Tabs.List aria-label="설정">
        <Tabs.Tab value="general">일반</Tabs.Tab>
        <Tabs.Tab value="notify">알림</Tabs.Tab>
        <Tabs.Tab value="billing" disabled>결제</Tabs.Tab>
        <Tabs.Tab value="security">보안</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panels>
        <Tabs.Panel value="general">일반 설정</Tabs.Panel>
        <Tabs.Panel value="notify">알림 설정</Tabs.Panel>
        <Tabs.Panel value="billing">결제 설정</Tabs.Panel>
        <Tabs.Panel value="security">보안 설정</Tabs.Panel>
      </Tabs.Panels>
    </Tabs>
  );

  it("vertical: aria-orientation, ↑/↓ move and select, ←/→ do nothing", async () => {
    const onValueChange = vi.fn();
    const { container } = render(<Settings orientation="vertical" onValueChange={onValueChange} />);
    const list = screen.getByRole("tablist", { name: "설정" });
    expect(list).toHaveAttribute("aria-orientation", "vertical");
    expect(list).toHaveAttribute("data-orientation", "vertical");
    expect(container.querySelector(".tabs")).toHaveAttribute("data-orientation", "vertical");
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("일반")).toHaveFocus();
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowDown}");
    expect(tab("알림")).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    expect(tab("보안")).toHaveFocus();
    expect(screen.getByText("보안 설정")).toBeVisible();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(tab("일반")).toHaveAttribute("aria-selected", "true");
    expect(onValueChange.mock.calls.map((c) => c[0])).toEqual(["notify", "security", "notify", "general"]);
  });

  it("horizontal stays the default: aria-orientation horizontal, no data-orientation", () => {
    render(<Settings />);
    const list = screen.getByRole("tablist");
    expect(list).toHaveAttribute("aria-orientation", "horizontal");
    expect(list).not.toHaveAttribute("data-orientation");
  });

  it("manual: arrows only move focus (the tab stop stays on the selection); Enter and Space select", async () => {
    const onValueChange = vi.fn();
    render(<Settings activation="manual" onValueChange={onValueChange} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("알림")).toHaveFocus();
    expect(tab("일반")).toHaveAttribute("aria-selected", "true");
    expect(tab("일반")).toHaveAttribute("tabindex", "0");
    expect(tab("알림")).toHaveAttribute("tabindex", "-1");
    expect(onValueChange).not.toHaveBeenCalled();
    // From the focused tab, not the selected one; the disabled tab is skipped.
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("보안")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("security");
    expect(tab("보안")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("보안 설정")).toBeVisible();
    await userEvent.keyboard("{Home}");
    expect(tab("일반")).toHaveFocus();
    await userEvent.keyboard(" ");
    expect(tab("일반")).toHaveAttribute("aria-selected", "true");
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it("manual applies to a SegmentedControl tab list too", async () => {
    render(
      <Tabs activation="manual">
        <SegmentedControl aria-label="보기" options={[{ value: "list", label: "목록" }, { value: "board", label: "보드" }]} />
      </Tabs>,
    );
    tab("목록").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab("보드")).toHaveFocus();
    expect(tab("목록")).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    expect(tab("보드")).toHaveAttribute("aria-selected", "true");
  });
});

describe("Tabs scroll buttons", () => {
  it("wraps the row with two pointer-only buttons that scroll it; off by default", async () => {
    const { container, rerender } = render(
      <Tabs><Tabs.List aria-label="파일"><Tabs.Tab value="a">문서</Tabs.Tab><Tabs.Tab value="b">사진</Tabs.Tab></Tabs.List></Tabs>,
    );
    expect(container.querySelector(".tabs-scroller")).toBeNull();
    rerender(
      <Tabs><Tabs.List aria-label="파일" scrollButtons><Tabs.Tab value="a">문서</Tabs.Tab><Tabs.Tab value="b">사진</Tabs.Tab></Tabs.List></Tabs>,
    );
    const scroller = container.querySelector(".tabs-scroller")!;
    const list = screen.getByRole("tablist", { name: "파일" });
    expect(list.parentElement).toBe(scroller);
    const buttons = [...scroller.querySelectorAll<HTMLButtonElement>(".tabs-scroll")];
    expect(buttons.map((b) => b.dataset.side)).toEqual(["left", "right"]);
    for (const b of buttons) {
      expect(b).toHaveAttribute("aria-hidden", "true");
      expect(b).toHaveAttribute("tabindex", "-1");
    }
    const scrollBy = vi.fn();
    list.scrollBy = scrollBy as unknown as typeof list.scrollBy;
    Object.defineProperty(list, "clientWidth", { value: 300 });
    await userEvent.click(buttons[1]);
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 210, behavior: "auto" });
    await userEvent.click(buttons[0]);
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -210, behavior: "auto" });
  });

  it("a vertical list gets no scroll buttons", () => {
    const { container } = render(
      <Tabs orientation="vertical"><Tabs.List aria-label="파일" scrollButtons><Tabs.Tab value="a">문서</Tabs.Tab></Tabs.List></Tabs>,
    );
    expect(container.querySelector(".tabs-scroller")).toBeNull();
  });
});

describe("Link tabs", () => {
  const Routes = (props: { value?: string; onValueChange?: (v: string) => void; renderLink?: TabsListProps["renderLink"] }) => (
    <Tabs value={props.value} onValueChange={props.onValueChange}>
      <Tabs.List links aria-label="프로젝트" renderLink={props.renderLink}>
        <Tabs.Tab value="/overview" href="/overview">개요</Tabs.Tab>
        <Tabs.Tab value="/members" href="/members" badge={3}>팀원</Tabs.Tab>
        <Tabs.Tab value="/archive" href="/archive" disabled>보관함</Tabs.Tab>
      </Tabs.List>
    </Tabs>
  );

  it("is a named nav of links, not a tablist; the current page is aria-current", () => {
    render(<Routes value="/members" />);
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    const nav = screen.getByRole("navigation", { name: "프로젝트" });
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["개요", "팀원 3", "보관함"]);
    expect(nav).toContainElement(links[0]);
    expect(links[0]).toHaveAttribute("href", "/overview");
    expect(links[0]).not.toHaveAttribute("aria-current");
    expect(links[1]).toHaveAttribute("aria-current", "page");
    expect(links[0]).not.toHaveAttribute("tabindex");
    // Disabled: a link without href, announced as disabled.
    expect(links[2]).not.toHaveAttribute("href");
    expect(links[2]).toHaveAttribute("aria-disabled", "true");
  });

  it("a value that is none of them claims nothing (no first-tab fallback, no change reported)", () => {
    const onValueChange = vi.fn();
    render(<Routes value="/elsewhere" onValueChange={onValueChange} />);
    expect(screen.getAllByRole("link").filter((l) => l.hasAttribute("aria-current"))).toEqual([]);
    expect(onValueChange).not.toHaveBeenCalled();
    render(<Tabs><Tabs.List links aria-label="빈 값"><Tabs.Tab value="a" href="#a">가</Tabs.Tab></Tabs.List></Tabs>);
    expect(screen.getByRole("link", { name: "가" })).not.toHaveAttribute("aria-current");
  });

  it("a plain click reports the value (the link navigates); a modified click or a disabled link doesn't", async () => {
    const onValueChange = vi.fn();
    const stop = (e: MouseEvent) => e.preventDefault();
    document.addEventListener("click", stop);
    try {
      render(<Routes value="/overview" onValueChange={onValueChange} />);
      await userEvent.click(screen.getByRole("link", { name: /팀원/ }));
      expect(onValueChange).toHaveBeenCalledWith("/members");
      await userEvent.keyboard("{Control>}");
      await userEvent.click(screen.getByRole("link", { name: "개요" }));
      await userEvent.keyboard("{/Control}");
      await userEvent.click(screen.getByRole("link", { name: "보관함" }));
      expect(onValueChange).toHaveBeenCalledTimes(1);
    } finally {
      document.removeEventListener("click", stop);
    }
  });

  it("renderLink renders each link (the router's), with the anchor props and href", () => {
    const seen: string[] = [];
    render(<Routes value="/overview" renderLink={({ href, ...p }) => { seen.push(href); return <a {...p} href={`#${href}`} data-router="" />; }} />);
    expect(seen).toEqual(["/overview", "/members"]);
    const first = screen.getByRole("link", { name: "개요" });
    expect(first).toHaveAttribute("href", "#/overview");
    expect(first).toHaveAttribute("data-router");
    expect(first).toHaveAttribute("aria-current", "page");
    expect(first).toHaveClass("tab");
  });

  it("server render: links with the current one marked, no tab roles", () => {
    const html = renderToString(<Routes value="/overview" />);
    expect(html).toContain("<nav");
    expect(html).toContain('aria-current="page"');
    expect(html).not.toContain('role="tab');
  });
});
