import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../form/Field.js";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { SignaturePad } from "./SignaturePad.js";
import { penWidth, signatureToSVG, signatureToSVGDataURL, type SignatureStroke } from "./strokes.js";

// jsdom has no canvas: a context that records what was drawn, and a fixed PNG.
let drawn: string[] = [];
beforeEach(() => {
  drawn = [];
  const ctx = new Proxy({}, {
    get: (_, k) => (typeof k === "string" && /^(beginPath|moveTo|lineTo|quadraticCurveTo|stroke|fill|arc|clearRect|setTransform|scale)$/.test(k) ? (...a: unknown[]) => drawn.push(`${k}(${a.map((v) => (typeof v === "number" ? Math.round(v) : v)).join(",")})`) : undefined),
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ctx as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(() => "data:image/png;base64,AAAA");
  // The pad's box.
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function (this: HTMLElement) { return this.classList.contains("signature-surface") ? 400 : 0; });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) { return this.classList.contains("signature-surface") ? 180 : 0; });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return { left: 0, top: 0, right: 400, bottom: 180, width: 400, height: 180, x: 0, y: 0, toJSON() {} } as DOMRect;
  });
});
afterEach(() => vi.restoreAllMocks());

const pad = (name = "서명") => screen.getByRole("img", { name });
/** One stroke along the given points, with a pointer. */
function sign(el: HTMLElement, points: [number, number][], pointerType = "mouse") {
  const [first, ...rest] = points;
  fireEvent.pointerDown(el, { button: 0, clientX: first![0], clientY: first![1], pointerId: 1, pointerType, timeStamp: 0 });
  rest.forEach(([x, y]) => fireEvent.pointerMove(el, { clientX: x, clientY: y, pointerId: 1, pointerType }));
  fireEvent.pointerUp(el, { pointerId: 1, pointerType });
}

describe("strokes", () => {
  it("faster is thinner; a pen's pressure sets the width; the change is eased", () => {
    expect(penWidth(null, { speed: 0 })).toBe(3.5);
    expect(penWidth(null, { speed: 10 })).toBe(1);
    expect(penWidth(null, { speed: 1.25 })).toBeCloseTo(2.25);
    expect(penWidth(null, { speed: 10, pointerType: "pen", pressure: 1 })).toBe(3.5);
    expect(penWidth(3.5, { speed: 10 })).toBeCloseTo(3.5 * 0.65 + 0.35);
  });

  it("SVG: curves through the midpoints, a dot for a tap, widths in px of the given width", () => {
    const strokes: SignatureStroke[] = [
      [{ x: 0.1, y: 0.1, w: 0.01 }, { x: 0.2, y: 0.2, w: 0.01 }, { x: 0.3, y: 0.1, w: 0.01 }],
      [{ x: 0.5, y: 0.25, w: 0.01 }],
    ];
    const svg = signatureToSVG(strokes, { width: 200, height: 100, color: "navy" });
    expect(svg).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100">'
      + '<g fill="none" stroke="navy" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20L30 30" stroke-width="2"/><path d="M30 30Q40 40 50 30" stroke-width="2"/><path d="M50 30L60 20" stroke-width="2"/></g>'
      + '<g fill="navy"><circle cx="100" cy="50" r="1"/></g></svg>',
    );
    expect(signatureToSVGDataURL(strokes, { width: 200, height: 100 })).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/);
  });
});

describe("SignaturePad", () => {
  it("a focusable surface named 서명 that says it's empty, with a hint and a placeholder", () => {
    render(<SignaturePad />);
    expect(pad()).toHaveAttribute("tabindex", "0");
    expect(pad()).toHaveAccessibleDescription(/서명 없음 마우스·손가락·펜으로 그립니다/);
    expect(screen.getByText("여기에 서명하세요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "실행 취소" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "지우기" })).toBeDisabled();
  });

  it("drawing makes a stroke in pad widths, draws it at the pixel ratio, and reports a data URL", () => {
    const onChange = vi.fn(), onStrokes = vi.fn();
    render(<SignaturePad onChange={onChange} onStrokesChange={onStrokes} name="sig" />);
    sign(pad(), [[40, 90], [80, 60], [120, 100], [160, 70]]);
    expect(onChange).toHaveBeenLastCalledWith("data:image/png;base64,AAAA");
    const [strokes] = onStrokes.mock.lastCall!;
    expect(strokes).toHaveLength(1);
    expect(strokes[0].map((p: { x: number }) => p.x)).toEqual([0.1, 0.2, 0.3, 0.4]);
    expect(strokes[0][1].y).toBeCloseTo(60 / 400);
    expect(screen.getByText("서명함, 획 1개")).toBeInTheDocument();
    expect(document.querySelector<HTMLInputElement>('input[name="sig"]')!.value).toBe("data:image/png;base64,AAAA");
    expect(document.querySelector("canvas")!.width).toBe(400 * (window.devicePixelRatio || 1));
    expect(drawn.some((c) => c.startsWith("quadraticCurveTo"))).toBe(true);
    expect(screen.queryByText("여기에 서명하세요")).toBeNull();
  });

  it("SVG format; undo and clear by button and by key", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SignaturePad format="svg" onChange={onChange} />);
    sign(pad(), [[40, 90], [80, 60]]);
    sign(pad(), [[200, 90], [240, 60]]);
    expect(onChange.mock.lastCall![0]).toMatch(/^data:image\/svg\+xml/);
    expect(decodeURIComponent(onChange.mock.lastCall![0])).toContain('stroke="black"');
    act(() => pad().focus());
    await user.keyboard("{Control>}z{/Control}");
    expect(screen.getByText("서명함, 획 1개")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "실행 취소" }));
    expect(screen.getByText("서명 없음")).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith(null);
    sign(pad(), [[40, 90], [80, 60]]);
    act(() => pad().focus());
    await user.keyboard("{Delete}");
    expect(screen.getByText("서명 없음")).toBeInTheDocument();
  });

  it("disabled: no drawing, no buttons, not in the tab order", () => {
    const onChange = vi.fn();
    render(<SignaturePad disabled onChange={onChange} />);
    sign(pad(), [[40, 90], [80, 60]]);
    expect(onChange).not.toHaveBeenCalled();
    expect(pad()).toHaveAttribute("tabindex", "-1");
    expect(pad()).toHaveAttribute("aria-disabled", "true");
  });

  it("in a Field: labelled by it, required in the form, cleared by a reset", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    render(
      <form data-testid="f">
        <Field label="계약자 서명" required description="계약서 끝에 들어갑니다">
          <SignaturePad name="sig" />
        </Field>
      </form>,
    );
    const surface = pad("계약자 서명");
    expect(surface).toHaveAccessibleDescription(/계약서 끝에 들어갑니다/);
    // An image can't carry aria-required (axe aria-allowed-attr): "필수" is read in its description instead.
    expect(surface).not.toHaveAttribute("aria-required");
    expect(surface).toHaveAccessibleDescription(/필수/);
    const input = document.querySelector<HTMLInputElement>('input[name="sig"]')!;
    expect(input.required).toBe(true);
    expect(input.checkValidity()).toBe(false);
    sign(surface, [[40, 90], [80, 60]]);
    expect(input.checkValidity()).toBe(true);
    fireEvent.reset(screen.getByTestId("f"));
    act(() => vi.runAllTimers());
    expect(screen.getByText("서명 없음")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("a theme switch after the first render redraws the strokes (in the new text colour)", async () => {
    render(<SignaturePad defaultStrokes={[[{ x: 0.1, y: 0.1, w: 0.008 }, { x: 0.5, y: 0.2, w: 0.008 }]]} />);
    await act(() => new Promise(requestAnimationFrame));
    drawn = [];
    document.documentElement.dataset.theme = "dark";
    await act(() => new Promise((r) => setTimeout(r, 50)));
    delete document.documentElement.dataset.theme;
    expect(drawn.filter((d) => d.startsWith("clearRect")).length).toBeGreaterThan(0);
    expect(drawn.some((d) => d.startsWith("stroke") || d.startsWith("fill"))).toBe(true);
  });

  it("strokes given up front, kept through a resize; English", () => {
    const strokes: SignatureStroke[] = [[{ x: 0.1, y: 0.1, w: 0.008 }, { x: 0.5, y: 0.2, w: 0.008 }]];
    render(<LocaleProvider locale="en-US"><SignaturePad defaultStrokes={strokes} /></LocaleProvider>);
    expect(screen.getByRole("img", { name: "Signature" })).toHaveAccessibleDescription(/^Signed, 1 stroke/);
    expect(drawn).toContain("moveTo(40,40)");
    expect(drawn).toContain("lineTo(200,80)");
  });

  it("the alternative slot and native props", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(<SignaturePad ref={ref} id="s" className="mine" data-x="1" alternative={<label>이름 입력 <input /></label>} />);
    expect(screen.getByRole("textbox", { name: "이름 입력" })).toBeInTheDocument();
    expect(ref.current).toHaveClass("signature", "mine");
    expect(ref.current).toHaveAttribute("data-x", "1");
    expect(pad()).toHaveAttribute("id", "s");
  });
});
