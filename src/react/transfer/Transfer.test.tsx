import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { useState } from "react";
import { Field } from "../form/Field.js";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { Transfer, type TransferOption } from "./index.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const people: TransferOption[] = [
  { value: "kim", label: "김하늘" },
  { value: "lee", label: "이도윤" },
  { value: "park", label: "박서연", disabled: true },
  { value: "choi", label: "최유나" },
  { value: "seo", label: "서지민" },
];

const list = (name: string) => screen.getByRole("listbox", { name });
const names = (el: HTMLElement) => within(el).queryAllByRole("option").map((o) => o.textContent);
const add = () => screen.getByRole("button", { name: "선택한 항목 추가" });
const remove = () => screen.getByRole("button", { name: "선택한 항목 빼기" });

describe("Transfer", () => {
  it("two named listboxes, the value on the right in its order; counts and named move buttons", () => {
    render(<Transfer label="담당자" options={people} defaultValue={["choi", "kim"]} />);
    expect(screen.getByRole("group", { name: "담당자" })).toHaveClass("transfer");
    expect(names(list("선택 가능"))).toEqual(["이도윤", "박서연", "서지민"]);
    expect(names(list("선택됨"))).toEqual(["최유나", "김하늘"]);
    expect(list("선택 가능")).toHaveAttribute("aria-multiselectable", "true");
    expect(screen.getAllByText("3개")[0]).toBeInTheDocument();
    expect(screen.getByText("2개")).toBeInTheDocument();
    // Nothing checked: the buttons say so (aria-disabled keeps them focusable).
    expect(add()).toHaveAttribute("aria-disabled", "true");
    expect(remove()).toHaveAttribute("aria-disabled", "true");
  });

  it("checking options and pressing → moves them right (appended), announced; ← moves them back", async () => {
    const onValueChange = vi.fn();
    render(<Transfer label="담당자" options={people} defaultValue={["choi"]} onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole("option", { name: "서지민" }));
    await userEvent.click(screen.getByRole("option", { name: "김하늘" }));
    expect(screen.getByText("4개 중 2개 선택")).toBeInTheDocument();
    expect(add()).not.toHaveAttribute("aria-disabled");
    await userEvent.click(add());
    // In the options' order, after what was there.
    expect(onValueChange).toHaveBeenLastCalledWith(["choi", "kim", "seo"]);
    expect(names(list("선택됨"))).toEqual(["최유나", "김하늘", "서지민"]);
    expect(screen.getByRole("status")).toHaveTextContent("2개를 선택됨(으)로 옮김");
    expect(add()).toHaveFocus();
    expect(add()).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(within(list("선택됨")).getByRole("option", { name: "최유나" }));
    await userEvent.click(remove());
    expect(onValueChange).toHaveBeenLastCalledWith(["kim", "seo"]);
    expect(names(list("선택 가능"))).toEqual(["이도윤", "박서연", "최유나"]);
  });

  it("select-all is checked, mixed or clear, skips disabled options, and follows the search", async () => {
    render(<Transfer label="담당자" options={people} />);
    const all = screen.getByRole("checkbox", { name: "선택 가능 모두 선택" });
    await userEvent.click(all);
    expect(all).toBeChecked();
    expect(within(list("선택 가능")).getByRole("option", { name: "박서연" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByText("5개 중 4개 선택")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("option", { name: "김하늘" }));
    expect(all).not.toBeChecked();
    expect((all as HTMLInputElement).indeterminate).toBe(true);
    await userEvent.click(all);
    await userEvent.click(all);
    expect((all as HTMLInputElement).indeterminate).toBe(false);
    expect(screen.getByText("5개")).toBeInTheDocument();
    // Searching: select-all takes only what is shown.
    await userEvent.type(screen.getByRole("searchbox", { name: "선택 가능 검색" }), "ㅅㅈ");
    expect(names(list("선택 가능"))).toEqual(["서지민"]);
    await userEvent.click(all);
    expect(screen.getByText("5개 중 1개 선택")).toBeInTheDocument();
    await userEvent.clear(screen.getByRole("searchbox", { name: "선택 가능 검색" }));
    await userEvent.type(screen.getByRole("searchbox", { name: "선택 가능 검색" }), "없는 사람");
    expect(within(list("선택 가능")).getByText("찾는 항목이 없습니다")).toBeInTheDocument();
  });

  it("the keyboard: arrows and Space check in a list, Ctrl+A checks all; Tab reaches the button", async () => {
    const onValueChange = vi.fn();
    render(<Transfer label="담당자" options={people} onValueChange={onValueChange} searchable={false} />);
    await userEvent.tab();
    expect(screen.getByRole("checkbox", { name: "선택 가능 모두 선택" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("option", { name: "김하늘" })).toHaveFocus();
    await userEvent.keyboard(" {ArrowDown} ");
    await userEvent.tab();
    expect(add()).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(["kim", "lee"]);
  });

  it("disabled options never move; a disabled transfer is all off", async () => {
    const { rerender } = render(<Transfer label="담당자" options={people} defaultValue={["park"]} />);
    // A disabled option on the right stays there.
    await userEvent.click(screen.getByRole("checkbox", { name: "선택됨 모두 선택" }).closest("label")!);
    expect(screen.getByRole("checkbox", { name: "선택됨 모두 선택" })).toBeDisabled();
    rerender(<Transfer label="담당자" options={people} defaultValue={["park"]} disabled />);
    expect(screen.getByRole("group")).toHaveAttribute("aria-disabled", "true");
    expect(add()).toBeDisabled();
    expect(screen.getAllByRole("listbox")[0]).toHaveAttribute("aria-disabled", "true");
  });

  it("controlled", async () => {
    function C() {
      const [v, setV] = useState<string[]>(["lee"]);
      return <><Transfer label="담당자" options={people} value={v} onValueChange={(n) => setV(n.slice(0, 2))} /><output>{v.join(",")}</output></>;
    }
    render(<C />);
    await userEvent.click(screen.getByRole("checkbox", { name: "선택 가능 모두 선택" }));
    await userEvent.click(add());
    expect(document.querySelector("output")).toHaveTextContent("lee,kim");
  });

  it("submits one entry per value in order under its name; a reset brings the first value back; Field names it", async () => {
    render(
      <form data-testid="f">
        <Field label="담당자" description="두 명까지">
          <Transfer options={people} name="owners" defaultValue={["seo"]} />
        </Field>
      </form>,
    );
    const f = screen.getByTestId("f") as HTMLFormElement;
    expect(screen.getByRole("group", { name: "담당자" })).toHaveAccessibleDescription("두 명까지");
    // The lists keep ids of their own.
    expect(new Set([...f.querySelectorAll("[id]")].map((e) => e.id)).size).toBe(f.querySelectorAll("[id]").length);
    await userEvent.click(screen.getByRole("option", { name: "김하늘" }));
    await userEvent.click(add());
    expect(new FormData(f).getAll("owners")).toEqual(["seo", "kim"]);
    act(() => f.reset());
    await screen.findByText("1개", { selector: ".transfer-count" });
    expect(new FormData(f).getAll("owners")).toEqual(["seo"]);
  });

  it("sortable: the right side is a Sortable of checkable rows with grips; the keyboard reorders the value", async () => {
    const onValueChange = vi.fn();
    render(<Transfer label="열 순서" options={people} defaultValue={["kim", "lee", "choi"]} sortable onValueChange={onValueChange} />);
    const right = screen.getByRole("list", { name: "선택됨" });
    expect(within(right).getAllByRole("listitem")).toHaveLength(3);
    const grip = within(right).getByRole("button", { name: "김하늘 옮기기" });
    act(() => grip.focus());
    await userEvent.keyboard(" {ArrowDown}{ArrowDown} ");
    expect(onValueChange).toHaveBeenLastCalledWith(["lee", "choi", "kim"]);
    await userEvent.click(within(right).getByRole("checkbox", { name: "이도윤" }));
    await userEvent.click(remove());
    expect(onValueChange).toHaveBeenLastCalledWith(["choi", "kim"]);
  });

  it("passes className and native props, forwards ref; English; renders on the server", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <LocaleProvider locale="en">
        <Transfer ref={ref} aria-label="Owners" options={people} className="mine" data-x="1" titles={["People", "Owners"]} />
      </LocaleProvider>,
    );
    const g = screen.getByRole("group", { name: "Owners" });
    expect(ref.current).toBe(g);
    expect(g).toHaveClass("transfer", "mine");
    expect(g).toHaveAttribute("data-x", "1");
    expect(screen.getByRole("button", { name: "Add selected" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select all in People" })).toBeInTheDocument();
    expect(screen.getByText("5 items")).toBeInTheDocument();
    expect(renderToString(<Transfer label="담당자" options={people} name="o" defaultValue={["kim"]} />)).toContain('value="kim"');
  });
});
