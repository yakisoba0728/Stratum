import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Watermark } from "./Watermark.js";

const layer = (c: HTMLElement) => c.querySelector<HTMLElement>(".watermark-layer");
const svgOf = (el: HTMLElement) => decodeURIComponent((el.style.maskImage || el.style.getPropertyValue("-webkit-mask-image")).replace(/^url\("data:image\/svg\+xml,|"\)$/g, ""));

describe("Watermark", () => {
  it("wraps its content and lays a hidden, decorative layer over it; native props pass through", () => {
    const { container } = render(<Watermark content="대외비" data-testid="w" className="x"><p>본문</p></Watermark>);
    const root = screen.getByTestId("w");
    expect(root).toHaveClass("watermark", "x");
    expect(root.firstElementChild).toHaveTextContent("본문");
    const l = layer(container)!;
    expect(l).toHaveAttribute("aria-hidden", "true");
    expect(l).toHaveAttribute("data-kind", "text");
    expect(svgOf(l)).toContain(">대외비</text>");
    expect(svgOf(l)).toContain('rotate(-22)');
    expect(l.style.maskSize || l.style.getPropertyValue("mask-size")).toMatch(/^\d+px \d+px$/);
  });

  it("several lines, escaped; rotate, gap, size and opacity", () => {
    const { container } = render(<Watermark content={["A&B <x>", "김하늘"]} rotate={0} gap={[10, 10]} fontSize={20} opacity={0.3} />);
    const l = layer(container)!;
    const svg = svgOf(l);
    expect(svg.match(/<text /g)).toHaveLength(2);
    expect(svg).toContain("A&#38;B &#60;x&#62;");
    expect(svg).toContain('font-size="20"');
    expect(svg).toContain("rotate(0)");
    expect(l.style.opacity).toBe("0.3");
    // Width: the longer line ("A&B <x>" ≈ 4.34em, "김하늘" = 3em) × 20px + the 10px gap.
    const [w] = (l.style.maskSize || l.style.getPropertyValue("mask-size")).split(" ").map(parseFloat);
    expect(w).toBe(Math.ceil(7 * 0.62 * 20 + 10));
  });

  it("no content: no layer", () => {
    const { container } = render(<Watermark>본문</Watermark>);
    expect(layer(container)).toBeNull();
  });

  it("protect: a removed or edited layer comes back", async () => {
    const { container } = render(<Watermark content="대외비" protect />);
    const first = layer(container)!;
    await act(async () => { first.remove(); await Promise.resolve(); });
    const second = layer(container)!;
    expect(second).toBe(first);
    expect(second.isConnected).toBe(true);
    await act(async () => { second.style.display = "none"; await Promise.resolve(); });
    const third = layer(container)!;
    expect(third).not.toBe(second);
    expect(third.style.display).toBe("");
  });

  it("without protect, a removed layer stays gone", async () => {
    const { container } = render(<Watermark content="대외비" />);
    await act(async () => { layer(container)!.remove(); await Promise.resolve(); });
    expect(layer(container)).toBeNull();
  });
});
