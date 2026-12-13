import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { useState } from "react";
import { Field } from "../form/Field.js";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { Cascader, type CascaderOption } from "./index.js";

beforeAll(installPopoverShim);

const regions: CascaderOption[] = [
  {
    value: "seoul", label: "서울", children: [
      { value: "gangnam", label: "강남구", children: [{ value: "yeoksam", label: "역삼동" }, { value: "samsung", label: "삼성동" }] },
      { value: "mapo", label: "마포구", children: [{ value: "hapjeong", label: "합정동" }] },
      { value: "jongno", label: "종로구", disabled: true, children: [{ value: "sajik", label: "사직동" }] },
    ],
  },
  { value: "busan", label: "부산", children: [{ value: "haeundae", label: "해운대구" }] },
  { value: "jeju", label: "제주" },
];

const trigger = () => screen.getByRole("combobox", { name: /지역/ });
const columns = () => screen.getAllByRole("listbox");
const names = (list: HTMLElement) => within(list).getAllByRole("option").map((o) => o.textContent);

describe("Cascader", () => {
  it("opens on the first column; a click on an option with children opens the next column; a click on one that ends chooses the path and closes", async () => {
    const onValueChange = vi.fn();
    render(<Cascader aria-label="지역" options={regions} onValueChange={onValueChange} />);
    expect(trigger()).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger()).toHaveTextContent("선택하세요");
    await userEvent.click(trigger());
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(columns()).toHaveLength(1);
    expect(names(columns()[0]!)).toEqual(["서울", "부산", "제주"]);
    expect(screen.getByRole("option", { name: "서울" })).toHaveFocus();
    await userEvent.click(screen.getByRole("option", { name: "서울" }));
    expect(columns()).toHaveLength(2);
    expect(columns()[1]).toHaveAccessibleName("서울");
    await userEvent.click(screen.getByRole("option", { name: "강남구" }));
    await userEvent.click(screen.getByRole("option", { name: "삼성동" }));
    expect(onValueChange).toHaveBeenLastCalledWith(["seoul", "gangnam", "samsung"], [regions[0], regions[0]!.children![0], regions[0]!.children![0]!.children![1]]);
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).toHaveTextContent("서울 / 강남구 / 삼성동");
    expect(trigger()).toHaveFocus();
  });

  it("keys: ↓/↑ move in a column (showing what's under), → goes in, ← comes back, Enter on an end chooses; disabled skipped", async () => {
    const onValueChange = vi.fn();
    render(<Cascader aria-label="지역" options={regions} onValueChange={onValueChange} />);
    trigger().focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "서울" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "부산" })).toHaveFocus();
    // The next column shows what's under the focused option.
    expect(names(columns()[1]!)).toEqual(["해운대구"]);
    await userEvent.keyboard("{ArrowUp}{ArrowRight}");
    expect(screen.getByRole("option", { name: "강남구" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    // 종로구 is disabled: ↓ stops on 마포구.
    expect(screen.getByRole("option", { name: "마포구" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("option", { name: "서울" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{End}");
    expect(screen.getByRole("option", { name: "마포구" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("option", { name: "합정동" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(["seoul", "mapo", "hapjeong"], expect.any(Array));
    expect(trigger()).toHaveFocus();
    // Opening again shows the chosen path, on its last column.
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "합정동" })).toHaveFocus();
    expect(screen.getByRole("option", { name: "합정동" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "마포구" })).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Escape}");
  });

  it("→/← mirror right to left", async () => {
    render(<div dir="rtl" style={{ direction: "rtl" }}><Cascader aria-label="지역" options={regions} /></div>);
    trigger().focus();
    await userEvent.keyboard("{ArrowDown}{ArrowLeft}");
    expect(screen.getByRole("option", { name: "강남구" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("option", { name: "서울" })).toHaveFocus();
  });

  it("typeahead in a column, Hangul initials included", async () => {
    render(<Cascader aria-label="지역" options={regions} />);
    trigger().focus();
    await userEvent.keyboard("{ArrowDown}ㅈ");
    expect(screen.getByRole("option", { name: "제주" })).toHaveFocus();
  });

  it("changeOnSelect: an option with children is a value too, and the panel stays open on its column", async () => {
    const onValueChange = vi.fn();
    render(<Cascader aria-label="지역" options={regions} changeOnSelect onValueChange={onValueChange} />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("option", { name: "부산" }));
    expect(onValueChange).toHaveBeenLastCalledWith(["busan"], [regions[1]]);
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("option", { name: "해운대구" })).toHaveFocus();
  });

  it("searchable: typing lists the whole matching paths (initials too); ↓ and Enter choose one", async () => {
    const onValueChange = vi.fn();
    render(<Cascader aria-label="지역" options={regions} searchable onValueChange={onValueChange} />);
    await userEvent.click(trigger());
    const box = screen.getByRole("combobox", { name: "검색" });
    expect(box).toHaveFocus();
    await userEvent.type(box, "ㅎ");
    const results = screen.getByRole("listbox", { name: "검색" });
    expect(names(results)).toEqual(["서울 / 마포구 / 합정동", "부산 / 해운대구"]);
    expect(screen.getByRole("status")).toHaveTextContent("2개 찾음");
    expect(box).toHaveAttribute("aria-activedescendant", within(results).getAllByRole("option")[0]!.id);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(["busan", "haeundae"], expect.any(Array));
    expect(trigger()).toHaveFocus();
    // A path through a disabled option is listed, not offered.
    await userEvent.click(trigger());
    await userEvent.type(screen.getByRole("combobox", { name: "검색" }), "사직");
    expect(screen.getByRole("option", { name: /사직동/ })).toHaveAttribute("aria-disabled", "true");
    await userEvent.clear(screen.getByRole("combobox", { name: "검색" }));
    await userEvent.type(screen.getByRole("combobox", { name: "검색" }), "없는");
    expect(screen.getByText("맞는 항목이 없습니다")).toBeInTheDocument();
  });

  it("typing in a column with a search box starts a search", async () => {
    render(<Cascader aria-label="지역" options={regions} searchable />);
    await userEvent.click(trigger());
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("option", { name: "서울" })).toHaveFocus();
    await userEvent.keyboard("ㅈ");
    expect(screen.getByRole("combobox", { name: "검색" })).toHaveFocus();
    expect(screen.getByRole("combobox", { name: "검색" })).toHaveValue("ㅈ");
  });

  it("controlled: shows the given path and asks through onValueChange", async () => {
    function Controlled() {
      const [v, setV] = useState<string[]>(["busan", "haeundae"]);
      return (
        <>
          <Cascader aria-label="지역" options={regions} value={v} onValueChange={setV} />
          <output>{v.join(",")}</output>
        </>
      );
    }
    render(<Controlled />);
    expect(trigger()).toHaveTextContent("부산 / 해운대구");
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("option", { name: "제주" }));
    expect(document.querySelector("output")).toHaveTextContent("jeju");
    expect(trigger()).toHaveTextContent("제주");
  });

  it("a path that doesn't end (or doesn't exist) is not a value; displayRender and separator", () => {
    const { rerender } = render(<Cascader aria-label="지역" options={regions} value={["seoul"]} />);
    expect(trigger()).toHaveTextContent("선택하세요");
    rerender(<Cascader aria-label="지역" options={regions} value={["seoul", "gangnam", "yeoksam"]} separator=" › " />);
    expect(trigger()).toHaveTextContent("서울 › 강남구 › 역삼동");
    rerender(<Cascader aria-label="지역" options={regions} value={["seoul", "gangnam", "yeoksam"]} displayRender={(labels) => labels.at(-1)} />);
    expect(trigger()).toHaveTextContent(/^지역?역삼동$|^역삼동$/);
  });

  it("submits one entry per level under its name, resets, and holds the form back when required and empty", async () => {
    render(
      <form data-testid="f">
        <Field label="지역">
          <Cascader options={regions} name="region" required defaultValue={["seoul", "gangnam", "yeoksam"]} />
        </Field>
      </form>,
    );
    const f = screen.getByTestId("f") as HTMLFormElement;
    const button = screen.getByRole("combobox", { name: /지역/ });
    expect(button).toHaveAccessibleName("지역 서울 / 강남구 / 역삼동");
    expect(new FormData(f).getAll("region")).toEqual(["seoul", "gangnam", "yeoksam"]);
    expect(f.checkValidity()).toBe(true);
    await userEvent.click(button);
    await userEvent.click(screen.getByRole("option", { name: "제주" }));
    expect(new FormData(f).getAll("region")).toEqual(["jeju"]);
    act(() => f.reset());
    await screen.findByText("서울 / 강남구 / 역삼동");
    expect(new FormData(f).getAll("region")).toEqual(["seoul", "gangnam", "yeoksam"]);
  });

  it("required and empty: the form is invalid with the built-in message", () => {
    render(<form data-testid="f"><Cascader aria-label="지역" options={regions} name="r" required /></form>);
    const f = screen.getByTestId("f") as HTMLFormElement;
    expect(f.checkValidity()).toBe(false);
    expect(f.querySelector<HTMLInputElement>(".select-native")!.validationMessage).toBe("항목을 선택하세요.");
  });

  it("disabled options can't be chosen or entered; a disabled cascader doesn't open", async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Cascader aria-label="지역" options={regions} onValueChange={onValueChange} />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("option", { name: "서울" }));
    await userEvent.click(screen.getByRole("option", { name: "종로구" }));
    expect(screen.queryByRole("option", { name: "사직동" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    act(() => screen.getByRole("dialog", { hidden: true }).hidePopover());
    rerender(<Cascader aria-label="지역" options={regions} disabled />);
    expect(trigger()).toBeDisabled();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("expandTrigger hover: resting on an option with children shows its column", async () => {
    render(<Cascader aria-label="지역" options={regions} expandTrigger="hover" />);
    await userEvent.click(trigger());
    fireEvent.pointerEnter(screen.getByRole("option", { name: "부산" }), { pointerType: "mouse" });
    expect(screen.getByRole("option", { name: "해운대구" })).toBeInTheDocument();
  });

  it("the phone's back row names the level it returns to", async () => {
    render(<Cascader aria-label="지역" options={regions} />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("option", { name: "서울" }));
    const back = screen.getByRole("button", { name: "뒤로: 서울" });
    expect(screen.getByRole("option", { name: "강남구" }).closest(".cascader-column")).toHaveAttribute("data-current");
    await userEvent.click(back);
    expect(screen.getByRole("option", { name: "서울" })).toHaveFocus();
    expect(screen.getByRole("option", { name: "서울" }).closest(".cascader-column")).toHaveAttribute("data-current");
  });

  it("passes className and native props, forwards ref; English; renders on the server", () => {
    const ref = { current: null as HTMLButtonElement | null };
    render(
      <LocaleProvider locale="en">
        <Cascader ref={ref} aria-label="Region" options={regions} className="mine" data-x="1" />
      </LocaleProvider>,
    );
    const b = screen.getByRole("combobox", { name: /Region/ });
    expect(ref.current).toBe(b);
    expect(b).toHaveClass("cascader", "mine");
    expect(b).toHaveAttribute("data-x", "1");
    expect(b).toHaveTextContent("Select…");
    expect(renderToString(<Cascader aria-label="지역" options={regions} defaultValue={["jeju"]} name="r" />)).toContain('value="jeju"');
  });
});
