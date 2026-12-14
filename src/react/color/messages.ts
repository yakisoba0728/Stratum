// Built-in text, Korean and English: the `colorArea`, `colorSlider`, `colorSwatch`, `colorField`, `colorPicker`
// sections of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";

export const colorAreaMessages: MessageSection<"colorArea"> = {
  name: "colorArea",
  ko: { label: "색 영역", saturation: "채도", brightness: "명도", roleDescription: "2차원 슬라이더", valueText: (label, n, hex) => `${label} ${n}%, ${hex}` },
  en: { label: "Color area", saturation: "Saturation", brightness: "Brightness", roleDescription: "2D slider", valueText: (label, n, hex) => `${label} ${n}%, ${hex}` },
};

export const colorSliderMessages: MessageSection<"colorSlider"> = {
  name: "colorSlider",
  ko: { hue: "색상", alpha: "불투명도", valueText: (channel, n) => (channel === "hue" ? `${n}도` : `${n}%`) },
  en: { hue: "Hue", alpha: "Opacity", valueText: (channel, n) => (channel === "hue" ? `${n}°` : `${n}%`) },
};

export const colorSwatchMessages: MessageSection<"colorSwatch"> = {
  name: "colorSwatch",
  ko: { none: "색 없음" },
  en: { none: "No color" },
};

export const colorFieldMessages: MessageSection<"colorField"> = {
  name: "colorField",
  ko: { invalid: "#336791이나 rgb(51, 103, 145)처럼 입력하세요." },
  en: { invalid: "Enter a color, like #336791 or rgb(51, 103, 145)." },
};

export const colorPickerMessages: MessageSection<"colorPicker"> = {
  name: "colorPicker",
  ko: { label: "색", dialog: "색 고르기", format: "형식", value: "색 값", swatches: "추천 색" },
  en: { label: "Color", dialog: "Choose a color", format: "Format", value: "Color value", swatches: "Suggested colors" },
};
