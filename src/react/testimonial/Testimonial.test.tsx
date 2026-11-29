import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Testimonial } from "./Testimonial.js";

describe("Testimonial", () => {
  it("is a figure: the quote in a blockquote, the author, role and photo in the caption", () => {
    render(<Testimonial data-testid="t" quote="회의 일정이 한 번에 정리됐어요." author="김하나" role="디자인 리드, 어느 회사" avatar="/a.png" cite="https://example.com/review" />);
    const figure = screen.getByRole("figure");
    expect(figure).toBe(screen.getByTestId("t"));
    expect(figure).toHaveClass("testimonial");
    expect(figure).not.toHaveClass("testimonial-plain", "testimonial-lg");
    const quote = figure.querySelector("blockquote")!;
    expect(quote).toHaveClass("testimonial-quote");
    expect(quote).toHaveAttribute("cite", "https://example.com/review");
    expect(quote.querySelector("p")).toHaveTextContent("회의 일정이 한 번에 정리됐어요.");
    const caption = figure.querySelector("figcaption")!;
    expect(caption.querySelector(".testimonial-name")).toHaveTextContent("김하나");
    expect(caption.querySelector(".testimonial-role")).toHaveTextContent("디자인 리드, 어느 회사");
    // The photo is decoration beside the name (no second reading of it), and shows initials until it loads.
    const avatar = caption.querySelector(".avatar")!;
    expect(avatar).toHaveAttribute("aria-hidden", "true");
    expect(avatar).toHaveClass("avatar-lg", "testimonial-avatar");
    expect(avatar.querySelector(".avatar-fallback")).toHaveTextContent("김");
  });

  it("takes its own quote markup and photo element, a plain variant and the large size", () => {
    render(<Testimonial quote={<><p>첫 문단</p><p>둘째 문단</p></>} author={<b>이도윤</b>} avatar={<img src="/b.png" alt="" data-testid="photo" />} variant="plain" size="lg" />);
    const figure = screen.getByRole("figure");
    expect(figure).toHaveClass("testimonial", "testimonial-plain", "testimonial-lg");
    expect(figure.querySelectorAll("blockquote > p")).toHaveLength(2);
    expect(screen.getByTestId("photo").parentElement).toHaveClass("testimonial-author");
    expect(figure.querySelector(".testimonial-role")).toBeNull();
  });

  it("avatar: true draws the initials alone (xl in the large size); none draws nothing", () => {
    const { unmount } = render(<Testimonial quote="좋아요" author="박서준" avatar size="lg" />);
    const avatar = screen.getByRole("figure").querySelector(".avatar")!;
    expect(avatar).toHaveClass("avatar-xl");
    expect(avatar.querySelector("img")).toBeNull();
    expect(avatar).toHaveTextContent("박");
    unmount();
    render(<Testimonial quote="좋아요" author="박서준" />);
    expect(screen.getByRole("figure").querySelector(".avatar")).toBeNull();
  });
});
