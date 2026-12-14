// Built-in text, Korean and English: the `image`, `lightbox` sections of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const imageMessages: MessageSection<"image"> = {
  name: "image",
  ko: { error: "이미지를 불러오지 못했습니다", preview: (alt) => (alt ? `${alt} 크게 보기` : "이미지 크게 보기") },
  en: { error: "Couldn't load the image", preview: (alt) => (alt ? `View ${alt} larger` : "View image larger") },
};

export const lightboxMessages: MessageSection<"lightbox"> = {
  name: "lightbox",
  ko: {
    label: "이미지 보기",
    close: "닫기",
    prev: "이전 이미지",
    next: "다음 이미지",
    zoomIn: "확대",
    zoomOut: "축소",
    reset: "원래 크기",
    position: (i, n) => `${i} / ${n}`,
    zoom: (p) => `${p}%`,
  },
  en: {
    label: "Image viewer",
    close: "Close",
    prev: "Previous image",
    next: "Next image",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    reset: "Actual size",
    position: (i, n) => `${i} of ${n}`,
    zoom: (p) => `${p}%`,
  },
};
