import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { Field } from "../form/Field.js";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { Tree, type TreeNode } from "./index.js";

const files: TreeNode[] = [
  {
    id: "docs", label: "문서", children: [
      { id: "plan", label: "기획안.pdf" },
      { id: "budget", label: "예산.xlsx" },
      { id: "old", label: "보관", disabled: true, children: [{ id: "2024", label: "2024년" }] },
    ],
  },
  { id: "photos", label: "사진", children: [{ id: "trip", label: "여행" }, { id: "team", label: "팀 행사" }] },
  { id: "readme", label: "읽어 보기.md" },
];
const item = (name: string | RegExp) => screen.getByRole("treeitem", { name });
const ids = (el: HTMLElement) => el.dataset.id;
const focusedId = () => (document.activeElement as HTMLElement | null)?.dataset.id;
const states = () => Object.fromEntries([...document.querySelectorAll<HTMLElement>("[role=treeitem]")].map((x) => [x.dataset.id, x.getAttribute("aria-checked")]));

describe("Tree", () => {
  it("is a named tree with levels, positions and expanded state; one Tab stop", async () => {
    render(<><button type="button">앞</button><Tree label="파일" items={files} defaultExpanded={["docs"]} /></>);
    const tree = screen.getByRole("tree", { name: "파일" });
    expect(tree).not.toHaveAttribute("aria-multiselectable");
    const docs = item(/^문서/);
    expect(docs).toHaveAttribute("aria-expanded", "true");
    expect(docs).toHaveAttribute("aria-level", "1");
    expect(docs).toHaveAttribute("aria-posinset", "1");
    expect(docs).toHaveAttribute("aria-setsize", "3");
    expect(item("예산.xlsx")).toHaveAttribute("aria-level", "2");
    expect(item("예산.xlsx")).toHaveAttribute("aria-posinset", "2");
    expect(item(/^사진/)).toHaveAttribute("aria-expanded", "false");
    expect(item("읽어 보기.md")).not.toHaveAttribute("aria-expanded");
    expect(item(/^보관/)).toHaveAttribute("aria-disabled", "true");
    // Closed branches don't render their rows until first opened.
    expect(screen.queryByRole("treeitem", { name: "여행" })).toBeNull();
    expect(screen.getByRole("group")).toBeInTheDocument();
    expect(tree.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "앞" }));
    await userEvent.tab();
    expect(docs).toHaveFocus();
  });

  it("↑/↓ move through the rows on screen (past disabled ones), →/← open, enter, close and climb; Home/End", async () => {
    const onExpandedChange = vi.fn();
    render(<Tree label="파일" items={files} onExpandedChange={onExpandedChange} />);
    await userEvent.tab();
    expect(focusedId()).toBe("docs");
    await userEvent.keyboard("{ArrowDown}");
    expect(focusedId()).toBe("photos");
    await userEvent.keyboard("{ArrowRight}");
    expect(onExpandedChange).toHaveBeenLastCalledWith(["photos"]);
    expect(item(/^사진/)).toHaveAttribute("aria-expanded", "true");
    expect(focusedId()).toBe("photos");
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedId()).toBe("trip");
    await userEvent.keyboard("{ArrowRight}"); // a leaf: nothing
    expect(focusedId()).toBe("trip");
    await userEvent.keyboard("{ArrowLeft}");
    expect(focusedId()).toBe("photos");
    await userEvent.keyboard("{ArrowLeft}");
    expect(item(/^사진/)).toHaveAttribute("aria-expanded", "false");
    expect(onExpandedChange).toHaveBeenLastCalledWith([]);
    await userEvent.keyboard("{Home}{ArrowRight}{ArrowDown}{ArrowDown}");
    expect(focusedId()).toBe("budget");
    await userEvent.keyboard("{ArrowDown}"); // 보관 is disabled
    expect(focusedId()).toBe("photos");
    await userEvent.keyboard("{End}");
    expect(focusedId()).toBe("readme");
    await userEvent.keyboard("{ArrowDown}"); // no wrap
    expect(focusedId()).toBe("readme");
  });

  it("right to left: → climbs and ← opens", async () => {
    render(<div dir="rtl" style={{ direction: "rtl" }}><Tree label="파일" items={files} /></div>);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowLeft}");
    expect(item(/^문서/)).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{ArrowLeft}");
    expect(focusedId()).toBe("plan");
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedId()).toBe("docs");
  });

  it("* opens every sibling; typeahead jumps, with a Hangul initial too", async () => {
    render(<Tree label="파일" items={files} />);
    await userEvent.tab();
    await userEvent.keyboard("*");
    expect(item(/^문서/)).toHaveAttribute("aria-expanded", "true");
    expect(item(/^사진/)).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("ㅇ");
    expect(focusedId()).toBe("budget");
    await userEvent.keyboard("ㅇ");
    expect(focusedId()).toBe("trip");
    // A pause, then a whole syllable.
    const now = vi.spyOn(performance, "now").mockReturnValue(performance.now() + 5000);
    fireEvent.keyDown(document.activeElement!, { key: "팀" });
    now.mockRestore();
    expect(focusedId()).toBe("team");
  });

  it("single: a click or Enter/Space chooses; the arrows only move; a click on the arrow only opens", async () => {
    const onValueChange = vi.fn();
    render(<Tree label="파일" items={files} onValueChange={onValueChange} name="file" />);
    const docs = item(/^문서/);
    await userEvent.click(docs.querySelector(".tree-toggle")!);
    expect(docs).toHaveAttribute("aria-expanded", "true");
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText("예산.xlsx"));
    expect(onValueChange).toHaveBeenLastCalledWith(["budget"]);
    expect(item("예산.xlsx")).toHaveAttribute("aria-selected", "true");
    expect(item("예산.xlsx")).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(["plan"]);
    await userEvent.keyboard("{ArrowDown} ");
    expect(onValueChange).toHaveBeenLastCalledWith(["budget"]);
    // A disabled row is neither chosen nor focused by a press.
    await userEvent.click(screen.getByText("보관"));
    expect(onValueChange).toHaveBeenCalledTimes(3);
    expect(focusedId()).toBe("budget");
    expect(document.querySelector<HTMLInputElement>('input[name="file"]')!.value).toBe("budget");
  });

  it("none: rows aren't selectable; a click or Enter on a branch opens it", async () => {
    render(<Tree label="목차" items={files} selectionMode="none" />);
    expect(item(/^문서/)).not.toHaveAttribute("aria-selected");
    await userEvent.click(screen.getByText("사진"));
    expect(item(/^사진/)).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Enter}");
    expect(item(/^사진/)).toHaveAttribute("aria-expanded", "false");
  });

  it("multiple: click one, Ctrl/⌘+click toggles, Shift+click a range; Space toggles, Shift+↓ extends, Ctrl+A all", async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    render(<Tree label="파일" items={files} selectionMode="multiple" defaultExpanded={["docs", "photos"]} onValueChange={onValueChange} />);
    expect(screen.getByRole("tree")).toHaveAttribute("aria-multiselectable", "true");
    await user.click(screen.getByText("기획안.pdf"));
    expect(onValueChange).toHaveBeenLastCalledWith(["plan"]);
    await user.keyboard("{Control>}");
    await user.click(screen.getByText("여행"));
    await user.keyboard("{/Control}");
    expect(onValueChange).toHaveBeenLastCalledWith(["plan", "trip"]);
    await user.keyboard("{Shift>}");
    await user.click(screen.getByText("읽어 보기.md"));
    await user.keyboard("{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith(["trip", "team", "readme"]);
    // Shift+click holds back the text selection, not focus: the keys go on from the clicked row.
    expect(focusedId()).toBe("readme");
    await user.click(screen.getByText("문서"));
    expect(onValueChange).toHaveBeenLastCalledWith(["docs"]);
    await user.keyboard("{Shift>}{ArrowDown}{ArrowDown}{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith(["docs", "plan", "budget"]);
    await user.keyboard("{ArrowDown} ");
    expect(focusedId()).toBe("photos");
    expect(onValueChange).toHaveBeenLastCalledWith(["docs", "plan", "budget", "photos"]);
    await user.keyboard(" ");
    expect(onValueChange).toHaveBeenLastCalledWith(["docs", "plan", "budget"]);
    await user.keyboard("{Control>}a{/Control}");
    expect(onValueChange).toHaveBeenLastCalledWith(["docs", "plan", "budget", "photos", "trip", "team", "readme"]);
    await user.keyboard("{Control>}a{/Control}");
    expect(onValueChange).toHaveBeenLastCalledWith([]);
  });

  it("checkboxes: a branch checks its children; a branch follows them (mixed); disabled ones keep their state", async () => {
    const onValueChange = vi.fn();
    render(<Tree label="파일" items={files} checkboxes defaultExpanded={["docs", "photos"]} defaultValue={["2024"]} onValueChange={onValueChange} />);
    expect(screen.getByRole("tree")).toHaveAttribute("aria-multiselectable", "true");
    expect(item(/^문서/)).not.toHaveAttribute("aria-selected");
    expect(states()).toMatchObject({ docs: "mixed", old: "true", photos: "false" });
    await userEvent.click(screen.getByText("사진"));
    expect(onValueChange).toHaveBeenLastCalledWith(["old", "2024", "photos", "trip", "team"]); // 보관 follows its enabled child
    expect(states()).toMatchObject({ photos: "true", trip: "true", team: "true" });
    await userEvent.click(screen.getByText("여행"));
    expect(states()).toMatchObject({ photos: "mixed", trip: "false", team: "true" });
    await userEvent.click(screen.getByText("기획안.pdf"));
    await userEvent.keyboard("{ArrowDown} ");
    // Both enabled children checked: the branch is checked (the disabled one was already).
    expect(states()).toMatchObject({ docs: "true", plan: "true", budget: "true" });
    await userEvent.click(screen.getByText("문서"));
    expect(states()).toMatchObject({ docs: "mixed", plan: "false", budget: "false", old: "true" });
    expect(onValueChange).toHaveBeenLastCalledWith(["old", "2024", "team"]);
  });

  it("checkboxes: a branch's id checks what is under it; unchecking a child leaves the branch mixed", async () => {
    const onValueChange = vi.fn();
    render(<Tree label="파일" items={files} checkboxes defaultExpanded={["photos"]} defaultValue={["photos"]} onValueChange={onValueChange} />);
    expect(states()).toMatchObject({ photos: "true", trip: "true", team: "true" });
    await userEvent.click(screen.getByText("팀 행사"));
    expect(onValueChange).toHaveBeenLastCalledWith(["trip"]);
    expect(states()).toMatchObject({ photos: "mixed", trip: "true", team: "false" });
    await userEvent.keyboard("{Control>}a{/Control}");
    expect(onValueChange).toHaveBeenLastCalledWith(["docs", "plan", "budget", "photos", "trip", "team", "readme"]);
  });

  it("controlled expanded and value follow the parent", async () => {
    function Demo() {
      const [open, setOpen] = useState<string[]>([]);
      const [value, setValue] = useState<string[]>(["trip"]);
      return (
        <>
          <Tree label="파일" items={files} expanded={open} onExpandedChange={setOpen} value={value} onValueChange={setValue} />
          <button type="button" onClick={() => setOpen(["photos"])}>사진 열기</button>
          <output>{value.join(",")}</output>
        </>
      );
    }
    render(<Demo />);
    await userEvent.click(screen.getByRole("button", { name: "사진 열기" }));
    expect(item("여행")).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByText("팀 행사"));
    expect(screen.getByRole("status")).toHaveTextContent("team");
  });

  it("refused control: a click on the arrow asks but the parent keeps it closed", async () => {
    const onExpandedChange = vi.fn();
    render(<Tree label="파일" items={files} expanded={[]} onExpandedChange={onExpandedChange} />);
    await userEvent.click(item(/^문서/).querySelector(".tree-toggle")!);
    expect(onExpandedChange).toHaveBeenCalledWith(["docs"]);
    expect(item(/^문서/)).toHaveAttribute("aria-expanded", "false");
  });

  it("loads children on the first open (busy meanwhile), then never again; a failure closes it to try again", async () => {
    let finish: (kids: TreeNode[]) => void = () => {};
    let fail: () => void = () => {};
    const loadChildren = vi.fn((node: TreeNode) => new Promise<TreeNode[]>((res, rej) => {
      finish = res;
      fail = () => rej(new Error(node.id));
    }));
    const lazy: TreeNode[] = [{ id: "team", label: "팀", hasChildren: true }, { id: "empty", label: "빈 폴더" }];
    render(<Tree label="팀" items={lazy} loadChildren={loadChildren} />);
    const team = item(/^팀/);
    expect(team).toHaveAttribute("aria-expanded", "false");
    expect(item("빈 폴더")).not.toHaveAttribute("aria-expanded");
    await userEvent.click(team.querySelector(".tree-toggle")!);
    expect(loadChildren).toHaveBeenCalledTimes(1);
    expect(team).toHaveAttribute("aria-busy", "true");
    expect(team.querySelector(".spinner")).not.toBeNull();
    expect(team).toHaveAccessibleName("팀 불러오는 중");
    await act(async () => fail());
    expect(team).not.toHaveAttribute("aria-busy");
    expect(team).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(team.querySelector(".tree-toggle")!);
    expect(loadChildren).toHaveBeenCalledTimes(2);
    await act(async () => finish([{ id: "kim", label: "김하나" }, { id: "lee", label: "이도윤" }]));
    expect(team).not.toHaveAttribute("aria-busy");
    expect(item("김하나")).toHaveAttribute("aria-level", "2");
    await userEvent.click(team.querySelector(".tree-toggle")!);
    await userEvent.click(team.querySelector(".tree-toggle")!);
    expect(loadChildren).toHaveBeenCalledTimes(2);
  });

  it("children loaded under a checked branch arrive checked", async () => {
    let finish: (kids: TreeNode[]) => void = () => {};
    const onValueChange = vi.fn();
    const loadChildren = () => new Promise<TreeNode[]>((res) => (finish = res));
    render(<Tree label="지역" items={[{ id: "seoul", label: "서울", hasChildren: true }]} loadChildren={loadChildren} checkboxes onValueChange={onValueChange} />);
    await userEvent.click(screen.getByText("서울"));
    expect(onValueChange).toHaveBeenLastCalledWith(["seoul"]);
    await userEvent.keyboard("{ArrowRight}");
    await act(async () => finish([{ id: "gangnam", label: "강남구" }, { id: "mapo", label: "마포구" }]));
    expect(states()).toMatchObject({ seoul: "true", gangnam: "true", mapo: "true" });
  });

  it("focus inside a branch that closes goes to the branch", async () => {
    function Demo() {
      const [open, setOpen] = useState(["photos"]);
      return <><Tree label="파일" items={files} expanded={open} onExpandedChange={setOpen} /><button type="button" onClick={() => setOpen([])}>모두 닫기</button></>;
    }
    render(<Demo />);
    await userEvent.click(screen.getByText("여행"));
    expect(focusedId()).toBe("trip");
    fireEvent.click(screen.getByRole("button", { name: "모두 닫기" }));
    expect(focusedId()).toBe("photos");
  });

  it("form: one hidden input per chosen id, and a reset brings back the first value", async () => {
    render(
      <form data-testid="f">
        <Tree label="파일" items={files} selectionMode="multiple" name="files" defaultValue={["readme"]} />
      </form>,
    );
    const form = screen.getByTestId("f") as HTMLFormElement;
    await userEvent.click(screen.getByText("사진"));
    expect(new FormData(form).getAll("files")).toEqual(["photos"]);
    vi.useFakeTimers();
    try {
      fireEvent.reset(form);
      act(() => void vi.runAllTimers());
    } finally {
      vi.useRealTimers();
    }
    expect(new FormData(form).getAll("files")).toEqual(["readme"]);
  });

  it("inside a Field the label names it; disabled takes it out of the tab order", () => {
    render(<Field label="공유할 폴더" disabled><Tree items={files} /></Field>);
    const tree = screen.getByRole("tree", { name: "공유할 폴더" });
    expect(tree).toHaveAttribute("aria-disabled", "true");
    expect(tree.querySelectorAll('[tabindex="0"]')).toHaveLength(0);
  });

  it("forwards className, style, native props and ref; empty text from the locale or the prop", () => {
    const ref = vi.fn();
    const { rerender } = render(<Tree label="파일" items={[]} className="mine" style={{ maxHeight: 200 }} data-testid="t" ref={ref} />);
    const t = screen.getByTestId("t");
    expect(t).toHaveClass("tree", "mine");
    expect(t.style.maxHeight).toBe("200px");
    expect(ref).toHaveBeenCalledWith(t);
    expect(t).toHaveTextContent("항목이 없습니다");
    rerender(<LocaleProvider locale="en"><Tree label="Files" items={[]} data-testid="t" /></LocaleProvider>);
    expect(screen.getByTestId("t")).toHaveTextContent("No items");
    rerender(<Tree label="파일" items={[]} data-testid="t" emptyLabel="폴더가 비었습니다" />);
    expect(screen.getByTestId("t")).toHaveTextContent("폴더가 비었습니다");
  });

  it("server-renders open branches open, closed ones without their rows", () => {
    const html = renderToString(<Tree label="파일" items={files} defaultExpanded={["docs"]} defaultValue={["plan"]} />);
    expect(html).toContain('role="tree"');
    expect(html).toContain("기획안.pdf");
    expect(html).not.toContain("여행");
    expect(html).toContain('aria-selected="true"');
    expect(html).not.toContain("data-enter");
    void ids;
  });
});
