import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { Field } from "../form/index.js";
import { LocaleProvider } from "../locale/index.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { ColorArea } from "./ColorArea.js";
import { ColorField } from "./ColorField.js";
import { ColorPicker } from "./ColorPicker.js";
import { ColorSlider } from "./ColorSlider.js";
import { ColorSwatch } from "./ColorSwatch.js";
import { ColorSwatchPicker } from "./ColorSwatchPicker.js";

beforeAll(installPopoverShim);
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));
const settle = () => act(() => new Promise((r) => setTimeout(r)));
const val = (el: Element | null | undefined) => (el as HTMLInputElement).value;
const submit = (form: HTMLFormElement) => [...new FormData(form).entries()].map(([k, v]) => `${k}=${v}`);

describe("ColorSwatch", () => {
  it("is an image named by its hex; alpha and none are marked", () => {
    render(<><ColorSwatch color="RGB(51, 103, 145)" /><ColorSwatch color="#33679180" size="lg" shape="circle" /><ColorSwatch color="" /><ColorSwatch color="#fff" label="흰색" /></>);
    expect(screen.getByRole("img", { name: "#336791" })).toHaveAttribute("data-size", "md");
    expect(screen.getByRole("img", { name: "#33679180" })).toHaveAttribute("data-alpha");
    expect(screen.getByRole("img", { name: "색 없음" })).toHaveAttribute("data-empty");
    expect(screen.getByRole("img", { name: "흰색" }).style.getPropertyValue("--swatch-color")).toBe("#ffffff");
  });
});

describe("ColorArea", () => {
  it("is a group of two sliders (saturation, brightness) with one tab stop; arrows step 1, Shift 10, Page by 10, Home/End", async () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(<ColorArea defaultValue="#ff0000" onValueChange={onValueChange} onValueCommit={onValueCommit} />);
    const group = screen.getByRole("group", { name: "색 영역" });
    const [x, y] = within(group).getAllByRole("slider");
    expect(x).toHaveAccessibleName("채도");
    expect(y).toHaveAccessibleName("명도");
    expect(x).toHaveAttribute("aria-roledescription", "2차원 슬라이더");
    expect(x).toHaveAttribute("aria-valuetext", "채도 100%, #ff0000");
    expect(y).toHaveAttribute("tabindex", "-1");
    x!.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(onValueChange).toHaveBeenLastCalledWith("#ff0303");
    expect(onValueCommit).toHaveBeenLastCalledWith("#ff0303");
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(y).toHaveFocus();
    expect(val(y)).toBe("90");
    await userEvent.keyboard("{PageDown}{Home}");
    expect(x).toHaveFocus();
    expect(val(x)).toBe("0");
    expect(onValueChange).toHaveBeenLastCalledWith("#cccccc");
  });

  it("right to left mirrors saturation: → lowers it", async () => {
    const onValueChange = vi.fn();
    render(<div dir="rtl" style={{ direction: "rtl" }}><ColorArea defaultValue="#ff0000" onValueChange={onValueChange} /></div>);
    screen.getAllByRole("slider")[0]!.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(val(screen.getAllByRole("slider")[0])).toBe("99");
  });

  it("a press moves the thumb there; the release commits; a form gets the hex and its reset puts it back", async () => {
    const onValueCommit = vi.fn();
    render(<form data-testid="f"><ColorArea name="bg" defaultValue="#ff0000" onValueCommit={onValueCommit} /></form>);
    const area = document.querySelector<HTMLElement>(".color-area")!;
    area.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON() {} });
    fireEvent.pointerDown(area, { button: 0, clientX: 100, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(area, { pointerId: 1 });
    expect(onValueCommit).toHaveBeenCalledWith("#804040");
    const form = screen.getByTestId("f") as HTMLFormElement;
    expect(submit(form)).toEqual(["bg=#804040"]);
    act(() => form.reset());
    await settle();
    expect(submit(form)).toEqual(["bg=#ff0000"]);
  });
});

describe("ColorSlider", () => {
  it("hue: a slider in degrees, arrows 1, Shift/Page 15, Home/End; keeps saturation and brightness", async () => {
    const onValueChange = vi.fn();
    render(<ColorSlider channel="hue" defaultValue="#ff0000" onValueChange={onValueChange} label="색상" />);
    const s = screen.getByRole("slider", { name: "색상" });
    expect(s).toHaveAttribute("max", "360");
    expect(s).toHaveAttribute("aria-valuetext", "0도");
    s.focus();
    await userEvent.keyboard("{PageUp}");
    expect(val(s)).toBe("15");
    expect(onValueChange).toHaveBeenLastCalledWith("#ff4000");
    await userEvent.keyboard("{End}");
    expect(s).toHaveAttribute("aria-valuetext", "360도");
  });

  it("alpha: 0–100%, the value gains an alpha byte; named in English by the locale", async () => {
    const onValueChange = vi.fn();
    render(<LocaleProvider locale="en-US"><ColorSlider channel="alpha" defaultValue="#336791" onValueChange={onValueChange} /></LocaleProvider>);
    const s = screen.getByRole("slider", { name: "Opacity" });
    expect(s).toHaveAttribute("aria-valuetext", "100%");
    s.focus();
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(onValueChange).toHaveBeenLastCalledWith("#336791e6");
  });
});

describe("ColorSwatchPicker", () => {
  it("is a radio group: one tab stop, arrows move and choose (wrapping), the value submits and resets", async () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="f">
        <ColorSwatchPicker aria-label="라벨 색" name="tone" defaultValue="#2563EB" onValueChange={onValueChange}
          colors={[{ value: "#ef4444", label: "빨강" }, { value: "#2563eb", label: "파랑" }, { value: "#16a34a", label: "초록", disabled: true }, "#a855f7"]} />
      </form>,
    );
    const group = screen.getByRole("radiogroup", { name: "라벨 색" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("aria-label"))).toEqual(["빨강", "파랑", "초록", "#a855f7"]);
    expect(screen.getByRole("radio", { name: "파랑" })).toHaveAttribute("aria-checked", "true");
    expect(radios.filter((r) => r.tabIndex === 0)).toEqual([screen.getByRole("radio", { name: "파랑" })]);
    screen.getByRole("radio", { name: "파랑" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "#a855f7" })).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith("#a855f7");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "빨강" })).toHaveAttribute("aria-checked", "true");
    const form = screen.getByTestId("f") as HTMLFormElement;
    expect(submit(form)).toEqual(["tone=#ef4444"]);
    act(() => form.reset());
    await settle();
    expect(submit(form)).toEqual(["tone=#2563eb"]);
  });
});

describe("ColorField", () => {
  it("reads hex without '#', rgb() and hsl(); tidies on blur to its format; an unreadable text is an error", async () => {
    const onValueChange = vi.fn();
    render(<ColorField aria-label="배경색" onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox", { name: "배경색" });
    await userEvent.type(input, "fa0");
    expect(onValueChange).toHaveBeenLastCalledWith("#ffaa00");
    await userEvent.tab();
    expect(input).toHaveValue("#ffaa00");
    await userEvent.clear(input);
    expect(onValueChange).toHaveBeenLastCalledWith("");
    await userEvent.type(input, "rgb(51 103 145 / 50%)");
    expect(onValueChange).toHaveBeenLastCalledWith("#33679180");
    await userEvent.clear(input);
    await userEvent.type(input, "blue-ish");
    await userEvent.tab();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect((input as HTMLInputElement).validationMessage).toBe("#336791이나 rgb(51, 103, 145)처럼 입력하세요.");
  });

  it("a pasted CSS declaration is cleaned and tidied; rgb format; alpha off makes it opaque", async () => {
    const onValueChange = vi.fn();
    render(<ColorField aria-label="글자색" format="rgb" alpha={false} onValueChange={onValueChange} />);
    const input = screen.getByRole("textbox", { name: "글자색" });
    input.focus();
    await userEvent.paste("color: #33679180;");
    expect(input).toHaveValue("rgb(51, 103, 145)");
    expect(onValueChange).toHaveBeenLastCalledWith("#336791");
  });

  it("in a Field: labelled, its error shown after blur; name submits the hex and reset restores it", async () => {
    render(
      <form data-testid="f">
        <Field label="브랜드 색"><ColorField name="brand" defaultValue="#336791" /></Field>
      </form>,
    );
    const input = screen.getByRole("textbox", { name: "브랜드 색" });
    expect(input).toHaveValue("#336791");
    expect(document.querySelector(".color-field .color-swatch")).toHaveAttribute("aria-hidden", "true");
    await userEvent.clear(input);
    await userEvent.type(input, "#f00");
    const form = screen.getByTestId("f") as HTMLFormElement;
    expect(submit(form)).toEqual(["brand=#ff0000"]);
    act(() => form.reset());
    await settle();
    expect(input).toHaveValue("#336791");
    expect(submit(form)).toEqual(["brand=#336791"]);
  });
});

describe("ColorPicker", () => {
  const panel = () => document.querySelector<HTMLElement>(".color-picker-panel")!;
  it("a trigger named by the colour opens a panel: area first, hue, opacity, the text field and swatches", async () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(<ColorPicker defaultValue="#336791" alpha swatches={["#ef4444", "#2563eb"]} onValueChange={onValueChange} onValueCommit={onValueCommit} />);
    const trigger = screen.getByRole("button", { name: "색 #336791" });
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    await userEvent.click(trigger);
    await settle();
    expect(panel()).toHaveAccessibleName("색 고르기");
    const area = within(panel()).getByRole("group", { name: "색 영역" });
    expect(within(area).getAllByRole("slider")[0]).toHaveFocus();
    expect(within(panel()).getByRole("slider", { name: "색상" })).toBeInTheDocument();
    expect(within(panel()).getByRole("slider", { name: "불투명도" })).toBeInTheDocument();
    expect(within(panel()).getByRole("textbox", { name: "색 값" })).toHaveValue("#336791");
    await userEvent.click(within(panel()).getByRole("radio", { name: "#ef4444" }));
    expect(onValueChange).toHaveBeenLastCalledWith("#ef4444");
    expect(onValueCommit).toHaveBeenLastCalledWith("#ef4444");
    expect(within(panel()).getByRole("textbox", { name: "색 값" })).toHaveValue("#ef4444");
    expect(trigger).toHaveAccessibleName("색 #ef4444");
  });

  it("the parts share one colour: a hue turned while black is kept by the area", async () => {
    const onValueChange = vi.fn();
    render(<ColorPicker defaultValue="#000000" onValueChange={onValueChange} defaultOpen />);
    await settle();
    const hue = within(panel()).getByRole("slider", { name: "색상" });
    hue.focus();
    await userEvent.keyboard("{PageUp}{PageUp}{PageUp}{PageUp}{PageUp}{PageUp}{PageUp}{PageUp}");
    expect(val(hue)).toBe("120");
    expect(onValueChange).not.toHaveBeenCalled(); // still black
    const [x, y] = within(panel()).getAllByRole("slider");
    x!.focus();
    await userEvent.keyboard("{End}");
    y!.focus();
    await userEvent.keyboard("{End}");
    // Full saturation, full brightness at the hue turned: green.
    await userEvent.keyboard("{PageUp}".repeat(10));
    expect(onValueChange).toHaveBeenLastCalledWith("#00ff00");
  });

  it("the format switch writes the field and the trigger in rgb or hsl; typing there sets the colour", async () => {
    const onFormatChange = vi.fn();
    render(<ColorPicker defaultValue="#336791" onFormatChange={onFormatChange} defaultOpen />);
    await settle();
    await userEvent.click(within(panel()).getByRole("button", { name: "RGB" }));
    expect(onFormatChange).toHaveBeenCalledWith("rgb");
    const field = within(panel()).getByRole("textbox", { name: "색 값" });
    expect(field).toHaveValue("rgb(51, 103, 145)");
    expect(document.querySelector(".color-picker-value")).toHaveTextContent("rgb(51, 103, 145)");
    await userEvent.clear(field);
    await userEvent.type(field, "hsl(0 100% 50%){Enter}");
    expect(field).toHaveValue("rgb(255, 0, 0)");
    expect(val(within(panel()).getAllByRole("slider")[0])).toBe("100");
  });

  it("in a Field and a form: named by the label and colour, submits the hex, reset puts it back; ref and className", async () => {
    const ref = createRef<HTMLButtonElement>();
    function App() {
      const [v, setV] = useState("#16a34a");
      return (
        <form data-testid="f">
          <Field label="팀 색"><ColorPicker name="team" value={v} onValueChange={setV} swatches={["#ef4444"]} className="mine" ref={ref} /></Field>
        </form>
      );
    }
    render(<App />);
    const trigger = screen.getByRole("button", { name: "팀 색 #16a34a" });
    expect(ref.current).toBe(trigger);
    expect(document.querySelector(".color-picker")).toHaveClass("mine");
    await userEvent.click(trigger);
    await settle();
    await userEvent.click(within(panel()).getByRole("radio", { name: "#ef4444" }));
    const form = screen.getByTestId("f") as HTMLFormElement;
    expect(submit(form)).toEqual(["team=#ef4444"]);
    act(() => form.reset());
    await settle();
    expect(submit(form)).toEqual(["team=#16a34a"]);
    expect(screen.getByRole("button", { name: "팀 색 #16a34a" })).toBeInTheDocument();
  });

  it("custom parts read the picker's colour; disabled can't open", async () => {
    render(
      <>
        <ColorPicker defaultValue="#336791" defaultOpen aria-label="강조색">
          <ColorPicker.Slider channel="hue" />
          <ColorPicker.Field aria-label="hex" swatch={false} />
        </ColorPicker>
        <ColorPicker disabled aria-label="꺼진 색" />
      </>,
    );
    await settle();
    expect(val(within(panel()).getByRole("slider", { name: "색상" }))).toBe("207");
    expect(within(panel()).getByRole("textbox", { name: "hex" })).toHaveValue("#336791");
    expect(screen.getByRole("button", { name: "강조색 #336791" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "꺼진 색 #336791" })).toBeDisabled();
  });
});
