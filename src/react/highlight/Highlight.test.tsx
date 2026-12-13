import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Highlight } from "./Highlight.js";
import { highlightRanges } from "./ranges.js";

const marked = (c: HTMLElement) => [...c.querySelectorAll("mark")].map((m) => m.textContent);

describe("highlightRanges", () => {
  it("finds every occurrence, case ignored, and merges overlaps", () => {
    expect(highlightRanges("Design review: design system", "design")).toEqual([{ start: 0, end: 6 }, { start: 15, end: 21 }]);
    expect(highlightRanges("Design", "design", { ignoreCase: false })).toEqual([]);
    expect(highlightRanges("aaaa", "aa")).toEqual([{ start: 0, end: 4 }]);
    expect(highlightRanges("배송 일정", ["배송", "송 일"])).toEqual([{ start: 0, end: 4 }]);
  });

  it("several terms; blank terms match nothing", () => {
    expect(highlightRanges("결제 알림과 팀 일정", ["알림", "일정", " "])).toEqual([{ start: 3, end: 5 }, { start: 9, end: 11 }]);
    expect(highlightRanges("결제", "")).toEqual([]);
    expect(highlightRanges("결제", "   ")).toEqual([]);
    expect(highlightRanges("", "a")).toEqual([]);
  });

  it("regular expression characters are plain text", () => {
    expect(highlightRanges("총액 (VAT 포함) $1.50*", "(vat")).toEqual([{ start: 3, end: 7 }]);
    expect(highlightRanges("a.b axb", "a.b")).toEqual([{ start: 0, end: 3 }]);
    expect(highlightRanges("1+1=2", "+")).toEqual([{ start: 1, end: 2 }]);
    expect(highlightRanges("[draft] *.ts", "*.ts")).toEqual([{ start: 8, end: 12 }]);
  });

  it("Hangul: initials, joined initials and a syllable still composing, as Combobox matches", () => {
    expect(highlightRanges("서울역에서 부산까지", "ㅅㅇ")).toEqual([{ start: 0, end: 2 }]);
    expect(highlightRanges("서울역에서 부산까지", "ㅄ")).toEqual([{ start: 6, end: 8 }]);
    expect(highlightRanges("서울", "서우")).toEqual([{ start: 0, end: 2 }]);
    expect(highlightRanges("서울", "성")).toEqual([{ start: 0, end: 2 }]);
    expect(highlightRanges("서울", "ㅅㅇ", { initials: false })).toEqual([]);
    expect(highlightRanges("서울", "울산")).toEqual([]);
  });

  it("an upper-case letter whose lower case is longer keeps the indexes in place", () => {
    // "İ".toLowerCase() is two units; it is compared as itself so the offsets after it still line up.
    expect(highlightRanges("İstanbul trip", "trip")).toEqual([{ start: 9, end: 13 }]);
  });
});

describe("Highlight", () => {
  it("wraps matches in <mark>, keeping the rest as plain text", () => {
    const { container } = render(<Highlight query="일정" data-testid="h" className="extra">팀 일정과 개인 일정</Highlight>);
    const root = container.firstElementChild!;
    expect(root).toHaveClass("highlight", "extra");
    expect(root).toHaveAttribute("data-testid", "h");
    expect(root).toHaveTextContent("팀 일정과 개인 일정");
    expect(marked(container)).toEqual(["일정", "일정"]);
    expect(container.querySelector("mark")).toHaveClass("highlight-mark");
  });

  it("several words, case ignored; no query marks nothing", () => {
    const { container, rerender } = render(<Highlight query={["invoice", "PAID"]}>Invoice #12 was paid</Highlight>);
    expect(marked(container)).toEqual(["Invoice", "paid"]);
    rerender(<Highlight query="">Invoice #12 was paid</Highlight>);
    expect(marked(container)).toEqual([]);
    expect(container).toHaveTextContent("Invoice #12 was paid");
  });

  it("initials match Hangul syllables; tone and mark class", () => {
    const { container } = render(<Highlight query="ㄱㅎㄴ" tone="accent" markClassName="m">김하늘 님이 댓글을 남겼습니다</Highlight>);
    expect(marked(container)).toEqual(["김하늘"]);
    expect(container.firstElementChild).toHaveAttribute("data-tone", "accent");
    expect(container.querySelector("mark")).toHaveClass("highlight-mark", "m");
  });
});
