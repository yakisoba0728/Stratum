import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Separator } from "./index.js";

describe("Separator", () => {
  it("is decorative by default: role none, no orientation for assistive tech", () => {
    render(<Separator data-testid="s" className="my-4" />);
    const s = screen.getByTestId("s");
    expect(s).toHaveClass("separator", "my-4");
    expect(s).toHaveAttribute("role", "none");
    expect(s).toHaveAttribute("data-orientation", "horizontal");
    expect(s).not.toHaveAttribute("aria-orientation");
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("is a <span>, so it can sit in a paragraph without breaking the HTML (no hydration warning)", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(<p data-testid="p">요금제<Separator orientation="vertical" data-testid="v" />연간 결제<Separator data-testid="h" /></p>);
      expect(screen.getByTestId("v").tagName).toBe("SPAN");
      expect(screen.getByTestId("h").tagName).toBe("SPAN");
      expect(screen.getByTestId("p")).toContainElement(screen.getByTestId("h"));
      expect(errors).not.toHaveBeenCalled(); // React warns about a <div> in a <p>
    } finally {
      errors.mockRestore();
    }
  });

  it("is a separator with its orientation when not decorative", () => {
    render(<><Separator decorative={false} /><Separator decorative={false} orientation="vertical" data-testid="v" /></>);
    const [h, v] = screen.getAllByRole("separator");
    expect(h).toHaveAttribute("aria-orientation", "horizontal");
    expect(v).toHaveAttribute("aria-orientation", "vertical");
    expect(v).toHaveAttribute("data-orientation", "vertical");
  });
});
