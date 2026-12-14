// Built-in text, Korean and English: the `carousel` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const carouselMessages: MessageSection<"carousel"> = {
  name: "carousel",
  ko: {
    roleDescription: "캐러셀",
    slideRoleDescription: "슬라이드",
    prev: "이전 슬라이드",
    next: "다음 슬라이드",
    slide: (i, n) => `${i} / ${n}`,
    pickers: "슬라이드 고르기",
    goTo: (i) => `${i}번 슬라이드`,
    play: "자동 넘김 시작",
    pause: "자동 넘김 멈춤",
  },
  en: {
    roleDescription: "carousel",
    slideRoleDescription: "slide",
    prev: "Previous slide",
    next: "Next slide",
    slide: (i, n) => `${i} of ${n}`,
    pickers: "Choose a slide",
    goTo: (i) => `Slide ${i}`,
    play: "Start slide rotation",
    pause: "Stop slide rotation",
  },
};
