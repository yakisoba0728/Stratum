import { describe, expect, it } from "vitest";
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

  it("is a separator with its orientation when not decorative", () => {
    render(<><Separator decorative={false} /><Separator decorative={false} orientation="vertical" data-testid="v" /></>);
    const [h, v] = screen.getAllByRole("separator");
    expect(h).toHaveAttribute("aria-orientation", "horizontal");
    expect(v).toHaveAttribute("aria-orientation", "vertical");
    expect(v).toHaveAttribute("data-orientation", "vertical");
  });
});
