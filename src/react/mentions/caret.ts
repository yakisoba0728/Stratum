// Where a character of a textarea is on screen: a hidden copy of the textarea (same box, font and wrapping) holds the
// text up to it, and a span after that text lands where the character does.

const COPIED = [
  "direction", "boxSizing", "width", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "borderStyle",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "fontStyle", "fontVariant", "fontWeight", "fontStretch", "fontSize",
  "fontSizeAdjust", "lineHeight", "fontFamily", "fontFeatureSettings", "fontKerning", "textAlign", "textTransform", "textIndent",
  "letterSpacing", "wordSpacing", "tabSize", "wordBreak", "overflowWrap", "hyphens",
] as const;

export interface CaretBox {
  /** From the textarea's border box, scrolled as it is now (px). */
  left: number;
  top: number;
  /** One line. */
  height: number;
}

/** The box of the character at `index` (or just after the text), relative to the textarea's border box. */
export function caretBox(el: HTMLTextAreaElement, index: number): CaretBox {
  const doc = el.ownerDocument;
  const cs = getComputedStyle(el);
  const div = doc.createElement("div");
  const st = div.style as unknown as Record<string, string>;
  for (const p of COPIED) st[p] = (cs as unknown as Record<string, string>)[p] ?? "";
  Object.assign(div.style, {
    // Off screen while measured (physical on purpose: it is only measured, then removed).
    position: "absolute", visibility: "hidden", top: "0", left: "-9999px", height: "auto",
    overflow: "hidden", whiteSpace: "pre-wrap", overflowWrap: "break-word",
  });
  div.textContent = el.value.slice(0, index);
  // A zero-width mark where the character is (its left edge is the caret in either direction), then the rest of the
  // text, so lines wrap as they do in the textarea (a word that wraps takes the caret with it).
  const span = doc.createElement("span");
  span.textContent = "\u200b";
  div.append(span, el.value.slice(index) || ".");
  doc.body.appendChild(div);
  const line = parseFloat(cs.lineHeight) || span.offsetHeight || parseFloat(cs.fontSize) * 1.5 || 20;
  const box = {
    left: span.offsetLeft + (parseFloat(cs.borderLeftWidth) || 0) - el.scrollLeft,
    top: span.offsetTop + (parseFloat(cs.borderTopWidth) || 0) - el.scrollTop,
    height: line,
  };
  div.remove();
  return box;
}
