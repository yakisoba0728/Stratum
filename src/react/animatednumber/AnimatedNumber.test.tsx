import { afterEach, describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { AnimatedNumber } from "./AnimatedNumber.js";
import { cubicBezier } from "./bezier.js";

describe("cubicBezier (the count's curve)", () => {
  it("reads a token as written or minified, and named easings", () => {
    const out = cubicBezier("cubic-bezier(.22,1,.36,1)");
    expect(out(0)).toBe(0);
    expect(out(1)).toBe(1);
    expect(out(0.25)).toBeGreaterThan(0.7); // decelerating: most of the way early
    for (let x = 0.05; x < 1; x += 0.05) expect(out(x)).toBeGreaterThanOrEqual(out(x - 0.05));
    expect(cubicBezier("cubic-bezier(0.22, 1, 0.36, 1)")(0.25)).toBeCloseTo(out(0.25), 6);
    expect(cubicBezier("linear")(0.3)).toBeCloseTo(0.3, 5);
    expect(cubicBezier("")(0.5)).toBeCloseTo(cubicBezier("ease")(0.5), 6);
  });
});

afterEach(() => void delete document.documentElement.dataset.motion);

const visual = (root: Element) => root.querySelector(".animated-number-visual")!;
const wheelDigits = (root: Element) => [...root.querySelectorAll<HTMLElement>(".animated-number-digit")].map((d) => Number(d.style.getPropertyValue("--digit")));

describe("AnimatedNumber", () => {
  it("formats with Intl.NumberFormat; the accessible text is the final value and the moving digits are hidden", () => {
    const { container } = render(<AnimatedNumber value={1234567} data-testid="n" />);
    const root = container.firstElementChild!;
    expect(root).toHaveClass("animated-number");
    expect(root).toHaveTextContent("1,234,567"); // the hidden copy (the visual also spells the digits on its wheels)
    expect(root.querySelector(".animated-number-text")).toHaveTextContent(/^1,234,567$/);
    expect(visual(root)).toHaveAttribute("aria-hidden", "true");
    // Roll: one wheel per digit, set to that digit; separators stay still.
    expect(wheelDigits(root)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect([...root.querySelectorAll(".animated-number-static")].map((s) => s.textContent)).toEqual([",", ","]);
    expect(root.querySelectorAll(".animated-number-wheel")[0]!.children).toHaveLength(10);
  });

  it("takes a locale and options (currency, percent, other numbering systems)", () => {
    const { container, rerender } = render(<AnimatedNumber value={12000} format={{ style: "currency", currency: "KRW" }} />);
    const text = () => container.querySelector(".animated-number-text")!.textContent;
    expect(text()).toBe(new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW" }).format(12000));
    rerender(<AnimatedNumber value={0.375} format={{ style: "percent", maximumFractionDigits: 1 }} />);
    expect(text()).toBe("37.5%");
    expect(wheelDigits(container)).toEqual([3, 7, 5]);
    // Arabic-Indic digits: the wheels spin through that system's own figures.
    rerender(<AnimatedNumber value={42} locale="ar-EG" />);
    expect(text()).toBe(new Intl.NumberFormat("ar-EG").format(42));
    expect(wheelDigits(container)).toEqual([4, 2]);
    expect(container.querySelector(".animated-number-wheel")!.textContent).toBe(Array.from({ length: 10 }, (_, i) => new Intl.NumberFormat("ar-EG").format(i)).join(""));
  });

  it("a malformed locale tag falls back to Korean, and options Intl rejects to plain digits, instead of throwing", () => {
    const { container, rerender } = render(<AnimatedNumber value={1234} locale="not a locale!" />);
    const text = () => container.querySelector(".animated-number-text")!.textContent;
    expect(text()).toBe("1,234");
    expect(wheelDigits(container)).toEqual([1, 2, 3, 4]);
    rerender(<AnimatedNumber value={1234} format={{ style: "currency" }} />); // currency style without a currency
    expect(text()).toBe("1,234");
  });

  it("a new value moves the wheels (the ones keep their key when the number grows)", () => {
    const { container, rerender } = render(<AnimatedNumber value={98} />);
    const ones = container.querySelectorAll(".animated-number-digit")[1];
    rerender(<AnimatedNumber value={102} />);
    expect(wheelDigits(container)).toEqual([1, 0, 2]);
    expect(container.querySelectorAll(".animated-number-digit")[2]).toBe(ones);
    expect(container.querySelector(".animated-number-text")!.textContent).toBe("102");
  });

  it("only a digit that appears in a later render is marked to roll in (none on the first render)", () => {
    const enter = () => [...document.querySelectorAll(".animated-number-digit")].map((d) => d.hasAttribute("data-enter"));
    const { rerender } = render(<AnimatedNumber value={98} />);
    expect(enter()).toEqual([false, false]);
    rerender(<AnimatedNumber value={102} />);
    expect(enter()).toEqual([true, false, false]);
    rerender(<AnimatedNumber value={103} />);
    expect(enter()).toEqual([false, false, false]);
  });

  it("count: the visual is the formatted text; reduced motion (and jsdom, without WAAPI) lands on the value at once", () => {
    document.documentElement.dataset.motion = "reduce";
    const { container, rerender } = render(<AnimatedNumber animation="count" value={10} format={{ maximumFractionDigits: 0 }} />);
    expect(visual(container).textContent).toBe("10");
    rerender(<AnimatedNumber animation="count" value={2500} format={{ maximumFractionDigits: 0 }} />);
    expect(visual(container).textContent).toBe("2,500");
    expect(container.querySelector(".animated-number-text")!.textContent).toBe("2,500");
    expect(container.querySelector(".animated-number-digit")).toBeNull();
  });

  it("passes native props and class names", () => {
    const { container } = render(<AnimatedNumber value={3} className="text-title" id="total" title="합계" />);
    const root = container.firstElementChild!;
    expect(root).toHaveClass("animated-number", "text-title");
    expect(root).toHaveAttribute("id", "total");
    expect(root).toHaveAttribute("data-animation", "roll");
  });
});
