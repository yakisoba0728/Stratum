import { beforeAll, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocaleProvider } from "../locale/index.js";
import { Image, ImageGroup } from "./Image.js";
import { Lightbox } from "./Lightbox.js";

// jsdom has no modal <dialog>: give it just enough (open attribute, close event).
beforeAll(() => {
  document.documentElement.dataset.motion = "reduce";
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

const SRC = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='30'/%3E";
const frame = (c: HTMLElement) => c.querySelector<HTMLElement>(".image")!;

describe("Image", () => {
  it("a frame that keeps its ratio, with a placeholder until the image loads, then the image", () => {
    const { container } = render(<Image src={SRC} alt="회의실 사진" ratio={16 / 9} className="w-full" data-testid="img" />);
    const f = frame(container);
    expect(f).toHaveClass("image", "w-full");
    expect(f).toHaveAttribute("data-state", "loading");
    expect(f).toHaveAttribute("data-ratio");
    expect(f.style.aspectRatio).toMatch(/^1\.777/);
    expect(f.querySelector(".image-placeholder")).toHaveClass("skeleton");
    const img = screen.getByRole("img", { name: "회의실 사진" });
    expect(img).toHaveAttribute("data-testid", "img"); // native props reach the <img>
    expect(img).toHaveAttribute("loading", "lazy");
    expect(img).toHaveAttribute("decoding", "async");
    fireEvent.load(img);
    expect(f).toHaveAttribute("data-state", "loaded");
  });

  it("a failed image shows the fallback, which keeps the image's name", () => {
    const onError = vi.fn();
    const { container } = render(<Image src="/missing.png" alt="영수증" ratio="4 / 3" onError={onError} />);
    fireEvent.error(screen.getByRole("img", { name: "영수증" }));
    expect(onError).toHaveBeenCalled();
    expect(frame(container)).toHaveAttribute("data-state", "error");
    const fallback = screen.getByRole("img", { name: "영수증" });
    expect(fallback).toHaveClass("image-fallback");
    expect(fallback).toHaveTextContent("이미지를 불러오지 못했습니다");
  });

  it("a fallback address is tried once; a node fallback is shown as is", () => {
    const { container, rerender } = render(<Image src="/missing.png" alt="표지" fallback={SRC} />);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("img", { name: "표지" })).toHaveAttribute("src", SRC);
    fireEvent.error(screen.getByRole("img"));
    expect(frame(container)).toHaveAttribute("data-state", "error");
    rerender(<Image key="b" src="/missing.png" alt="" fallback={<span data-testid="mine">이미지 없음</span>} />);
    fireEvent.error(container.querySelector("img")!);
    expect(screen.getByTestId("mine")).toBeInTheDocument();
    expect(container.querySelector(".image-fallback")).not.toHaveAttribute("role"); // decorative: no name to keep
  });

  it("the English fallback text", () => {
    render(<LocaleProvider locale="en-US"><Image src="/x.png" alt="Receipt" /></LocaleProvider>);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("img", { name: "Receipt" })).toHaveTextContent("Couldn't load the image");
  });

  it("preview: the image becomes a button that opens a Lightbox; Escape-like close returns", async () => {
    render(<Image src={SRC} alt="제품 사진" preview caption="앞면" />);
    const button = screen.getByRole("button", { name: "제품 사진 크게 보기" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(button);
    const dialog = screen.getByRole("dialog", { name: "이미지 보기" });
    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveClass("dialog", "lightbox");
    expect(dialog.querySelector(".lightbox-image")).toHaveAttribute("alt", "제품 사진");
    expect(dialog).toHaveTextContent("앞면");
    // One image: no position, no previous or next.
    expect(screen.queryByRole("button", { name: "다음 이미지" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(dialog).not.toHaveAttribute("open");
  });

  it("no preview button while the image has failed", () => {
    render(<Image src="/missing.png" alt="지도" preview />);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("ImageGroup", () => {
  it("one Lightbox for every image inside, in page order; ←/→ and the buttons step, the ends stop", async () => {
    const onIndexChange = vi.fn();
    render(
      <ImageGroup onIndexChange={onIndexChange}>
        <div><Image src={SRC} alt="거실" /></div>
        <Image src={SRC} alt="주방" />
        <Image.Group><span /></Image.Group>
        <Image src={SRC} alt="욕실" />
      </ImageGroup>,
    );
    await userEvent.click(screen.getByRole("button", { name: "주방 크게 보기" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog.querySelector(".lightbox-position")).toHaveTextContent("2 / 3");
    expect(dialog.querySelector(".lightbox-image")).toHaveAttribute("alt", "주방");
    await userEvent.click(screen.getByRole("button", { name: "다음 이미지" }));
    expect(onIndexChange).toHaveBeenLastCalledWith(2);
    expect(dialog.querySelector(".lightbox-image")).toHaveAttribute("alt", "욕실");
    // At the end the arrow is off but keeps the focus the click gave it (aria-disabled, not disabled), and does nothing.
    const next = screen.getByRole("button", { name: "다음 이미지" });
    expect(next).toHaveAttribute("aria-disabled", "true");
    expect(next).toBeEnabled();
    expect(next).toHaveFocus();
    await userEvent.click(next);
    expect(onIndexChange).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(dialog, { key: "ArrowLeft" });
    fireEvent.keyDown(dialog, { key: "ArrowLeft" });
    expect(dialog.querySelector(".lightbox-image")).toHaveAttribute("alt", "거실");
    expect(dialog.querySelector(".lightbox-position")).toHaveTextContent("1 / 3");
    expect(screen.getByRole("button", { name: "이전 이미지" })).toHaveAttribute("aria-disabled", "true");
  });
});

describe("Lightbox", () => {
  const images = [{ src: SRC, alt: "1번 슬라이드 사진" }, { src: SRC, alt: "2번 슬라이드 사진" }];

  it("controlled, with loop: past the last goes to the first; right to left the arrows mirror", () => {
    const onIndexChange = vi.fn();
    const { rerender } = render(<Lightbox images={images} open onOpenChange={() => {}} index={1} onIndexChange={onIndexChange} loop />);
    const dialog = screen.getByRole("dialog");
    fireEvent.keyDown(dialog, { key: "ArrowRight" });
    expect(onIndexChange).toHaveBeenLastCalledWith(0);
    dialog.style.direction = "rtl";
    fireEvent.keyDown(dialog, { key: "ArrowLeft" });
    expect(onIndexChange).toHaveBeenLastCalledWith(0); // still index 1 (controlled): ← is "next" right to left
    rerender(<Lightbox images={images} open onOpenChange={() => {}} index={0} onIndexChange={onIndexChange} loop />);
    fireEvent.keyDown(dialog, { key: "ArrowRight" });
    expect(onIndexChange).toHaveBeenLastCalledWith(1); // → is "previous" right to left, and loops to the last
  });

  it("zoom: the buttons, + − and 0; the level shows as a percentage; reset is off at 100%", async () => {
    render(<Lightbox images={images} defaultOpen />);
    const dialog = screen.getByRole("dialog");
    const zoom = () => dialog.querySelector(".lightbox-zoom")!.textContent;
    const img = () => dialog.querySelector<HTMLElement>(".lightbox-image")!;
    expect(zoom()).toBe("100%");
    expect(screen.getByRole("button", { name: "원래 크기" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "축소" })).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByRole("button", { name: "확대" }));
    expect(zoom()).toBe("150%");
    expect(img().style.scale).toBe("1.5");
    fireEvent.keyDown(dialog, { key: "+" });
    expect(zoom()).toBe("225%");
    fireEvent.keyDown(dialog, { key: "-" });
    expect(zoom()).toBe("150%");
    // Zoomed in, the arrows move the image instead of changing it.
    fireEvent.keyDown(dialog, { key: "ArrowRight" });
    expect(dialog.querySelector(".lightbox-position")).toHaveTextContent("1 / 2");
    fireEvent.keyDown(dialog, { key: "0" });
    expect(zoom()).toBe("100%");
    fireEvent.keyDown(dialog, { key: "ArrowRight" });
    expect(dialog.querySelector(".lightbox-position")).toHaveTextContent("2 / 2");
    // The zoom stops at maxZoom.
    for (let i = 0; i < 6; i++) fireEvent.keyDown(dialog, { key: "=" });
    expect(zoom()).toBe("400%");
    expect(screen.getByRole("button", { name: "확대" })).toHaveAttribute("aria-disabled", "true");
    // Reset under focus turns itself off and keeps the focus.
    const reset = screen.getByRole("button", { name: "원래 크기" });
    await userEvent.click(reset);
    expect(zoom()).toBe("100%");
    expect(reset).toHaveAttribute("aria-disabled", "true");
    expect(reset).toHaveFocus();
  });

  it("a double click zooms in and out", () => {
    render(<Lightbox images={images} defaultOpen />);
    const stage = screen.getByRole("dialog").querySelector(".lightbox-stage")!;
    fireEvent.doubleClick(stage.querySelector("img")!);
    expect(screen.getByRole("dialog").querySelector(".lightbox-zoom")).toHaveTextContent("200%");
    fireEvent.doubleClick(stage.querySelector("img")!);
    expect(screen.getByRole("dialog").querySelector(".lightbox-zoom")).toHaveTextContent("100%");
  });

  it("the trigger opens it; English names", async () => {
    const onOpenChange = vi.fn();
    render(<LocaleProvider locale="en"><Lightbox images={images} trigger={<button>Open gallery</button>} onOpenChange={onOpenChange} /></LocaleProvider>);
    await userEvent.click(screen.getByRole("button", { name: "Open gallery" }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole("dialog", { name: "Image viewer" })).toHaveAttribute("open");
    expect(screen.getByRole("button", { name: "Next image" })).toBeInTheDocument();
    expect(screen.getByRole("dialog").querySelector(".lightbox-position")).toHaveTextContent("1 of 2");
    act(() => void 0);
  });
});
