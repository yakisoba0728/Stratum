import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Avatar, AvatarGroup, initials } from "./Avatar.js";

describe("Avatar", () => {
  it("makes initials from names in any script", () => {
    expect(initials("Jane Doe")).toBe("JD");
    expect(initials("  ada  lovelace byron ")).toBe("AB");
    expect(initials("김민수")).toBe("김");
    expect(initials("ada")).toBe("A");
    expect(initials("")).toBe("");
  });

  it("is an image named after the person, showing initials until the picture loads", () => {
    const { container } = render(<Avatar name="Jane Doe" src="/a.png" size="lg" />);
    const avatar = screen.getByRole("img", { name: "Jane Doe" });
    expect(avatar).toHaveClass("avatar", "avatar-lg");
    expect(avatar).toHaveTextContent("JD");
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("data-pending");
    fireEvent.load(img);
    expect(img).not.toHaveAttribute("data-pending");
  });

  it("falls back to initials when the image fails, and tries again with a new src", () => {
    const { container, rerender } = render(<Avatar name="김민수" src="/broken.png" />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("img", { name: "김민수" })).toHaveTextContent("김");
    rerender(<Avatar name="김민수" src="/ok.png" />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/ok.png");
  });

  it("without a name it is decorative", () => {
    const { container } = render(<Avatar />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("aria-labelledby alone names it: an image, not hidden", () => {
    render(<><span id="who">김민수</span><Avatar aria-labelledby="who" src="/a.png" /></>);
    const avatar = screen.getByRole("img", { name: "김민수" });
    expect(avatar).not.toHaveAttribute("aria-hidden");
    expect(avatar).not.toHaveAttribute("aria-label");
  });

  it("group folds the rest into +N", () => {
    render(
      <AvatarGroup max={2} size="sm" aria-label="참여자">
        <Avatar name="가" /><Avatar name="나" /><Avatar name="다" /><Avatar name="라" />
      </AvatarGroup>,
    );
    const group = screen.getByRole("group", { name: "참여자" });
    expect(group).toHaveClass("avatar-group", "avatar-sm");
    expect(screen.getAllByRole("img")).toHaveLength(3);
    expect(screen.getByRole("img", { name: "외 2명" })).toHaveTextContent("+2");
  });
});
