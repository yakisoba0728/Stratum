// The editor's schema and the one function that enforces it. Everything that enters the editor (a value, a paste, a
// drop) and the editor's own DOM after the browser has edited it goes through `build()`, which reads any DOM and writes
// a new one from scratch: only the elements below, created here, with no attribute but a checked `href`, and text as
// text nodes. Nothing from the source is copied over (no attribute, no style, no element), so nothing it carried (a
// script, an event handler, a javascript: URL) can come along.
//
// The document:
//   root    → p | h2 | h3 | pre > code | blockquote | ul | ol | hr
//   blockquote → p
//   ul, ol  → li
//   li      → p | ul | ol
//   p, h2, h3 → inline;  pre > code → text
//   inline  → text | br | a[href] | strong | em | u | s | code, nested in that order (a outermost, code innermost)

/** A zero-width space: holds the caret inside an empty mark (a bold turned on before typing). Never in the value. */
export const ZWSP = "​";
export type TextTag = "p" | "h2" | "h3" | "pre";
/** The blocks that hold text: every caret position is in exactly one. */
export const TEXT_BLOCKS = "p, h2, h3, pre";
export type MarkTag = "strong" | "em" | "u" | "s" | "code";
export type ListTag = "ul" | "ol";
const ORDER = ["a", "strong", "em", "u", "s", "code"] as const;
type AnyMark = (typeof ORDER)[number];
interface Mark { tag: AnyMark; href?: string }

/** Dropped with everything inside: code, styles, embedded documents, form controls, media, metadata. */
const DROP = new Set([
  "script", "style", "template", "iframe", "frame", "frameset", "object", "embed", "applet", "noscript", "noembed", "noframes",
  "svg", "math", "head", "title", "meta", "link", "base", "input", "select", "textarea", "button", "option", "optgroup", "datalist",
  "canvas", "video", "audio", "source", "track", "img", "picture", "map", "area", "dialog", "slot", "portal", "param", "rp",
]);
/** Elements that end a line of text: their content starts a paragraph of its own. */
const BLOCKISH = new Set([
  "p", "div", "section", "article", "header", "footer", "main", "aside", "nav", "figure", "figcaption", "address", "center",
  "details", "summary", "dl", "dt", "dd", "fieldset", "legend", "form", "hgroup", "caption", "table", "thead", "tbody", "tfoot",
  "tr", "td", "th", "li", "h1", "h2", "h3", "h4", "h5", "h6", "body", "html", "search", "menu", "dir",
]);
const MARK_OF: Record<string, AnyMark> = {
  strong: "strong", b: "strong", em: "em", i: "em", cite: "em", dfn: "em", var: "em", u: "u", ins: "u",
  s: "s", strike: "s", del: "s", code: "code", kbd: "code", samp: "code", tt: "code",
};
const SCHEMES = new Set(["http", "https", "mailto", "tel"]);
/** A wrapper the editor puts around text to take marks off it; `build` (live) reads it and leaves it out. */
export const UNMARK = "x-unmark";
export const MARKS = ORDER;

/**
 * The link address if it is safe to keep, else null: http(s), mailto and tel, or a relative address. Control characters
 * and whitespace a browser would skip ("java\tscript:") are removed before the scheme is read, so they can't hide one.
 */
export function safeHref(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  // C0 controls, DEL, C1 controls: a URL parser drops tabs and newlines; none belongs in a link anyway.
  // eslint-disable-next-line no-control-regex
  const href = raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim();
  if (!href) return null;
  const scheme = /^([^/?#\s]*?):/.exec(href.replace(/\s/g, ""));
  if (scheme && !SCHEMES.has(scheme[1]!.toLowerCase())) return null;
  return href;
}

export interface BuildOptions {
  /**
   * The editor's own DOM (true) or outside HTML (false). Outside HTML has its whitespace collapsed as a browser shows it,
   * zero-width spaces dropped, and bold, italic, underline and strikethrough read from inline styles (what Google Docs
   * and Word paste). The editor's own text is kept exactly as typed, and its styles (a browser's leftovers) are ignored.
   */
  live?: boolean;
  /** Live only: nodes to carry over (a caret marker): each is replaced by the node the map gives, at the same place. */
  carry?: Map<Node, Node>;
}

type Ctx = "root" | "quote" | "li";

class Builder {
  readonly doc: Document;
  readonly live: boolean;
  readonly carry?: Map<Node, Node>;
  /** Carried nodes met between blocks: they go at the start of the next text block (or the end of the last). */
  pending: Node[] = [];
  constructor(doc: Document, o: BuildOptions) {
    this.doc = doc;
    this.live = !!o.live;
    this.carry = o.carry;
  }
}

/** Where blocks go: a container (the root, a quote, a list item) and the text block now taking inline content. */
class Sink {
  block: HTMLElement | null = null;
  /** The last character written to this block was a space (outside HTML collapses the next one). */
  space = true;
  constructor(readonly b: Builder, readonly parent: Node, readonly ctx: Ctx) {}
  close() {
    if (this.block) finish(this.block, this.b.live);
    this.block = null;
  }
  open(tag: "p" | "h2" | "h3") {
    this.close();
    const el = this.b.doc.createElement(tag);
    this.parent.appendChild(el);
    this.block = el;
    this.space = true;
    el.append(...this.b.pending.splice(0));
    return el;
  }
  ensure() {
    return this.block ?? this.open("p");
  }
}

/** A text block's end: outside HTML loses trailing spaces; an empty one gets a <br> so it has a line to type on. */
function finish(block: HTMLElement, live: boolean) {
  if (!live) {
    for (let last = lastText(block); last; last = lastText(block)) {
      const t = last.data.replace(/[ \t\n\r\f]+$/, "");
      if (t) {
        last.data = t;
        break;
      }
      removeUp(last, block);
    }
  }
  if (!hasContent(block)) block.appendChild(block.ownerDocument.createElement("br"));
}

const lastText = (el: Node): Text | null => {
  for (let n = el.lastChild; n; n = n.previousSibling) {
    if (n.nodeType === 3) return n as Text;
    if (n.nodeType === 1 && n.nodeName !== "BR") {
      const t = lastText(n);
      if (t) return t;
    }
    if (n.nodeName === "BR") return null;
  }
  return null;
};

/** Removes a node and the marks it leaves empty, up to (not including) `stop`. */
function removeUp(n: Node, stop: Node) {
  let p: Node | null = n.parentNode;
  n.parentNode?.removeChild(n);
  while (p && p !== stop && !p.firstChild) {
    const up: Node | null = p.parentNode;
    up?.removeChild(p);
    p = up;
  }
}

const hasContent = (el: Node): boolean => {
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 3 ? (n as Text).data.length > 0 : n.nodeType === 1 && (n.nodeName === "BR" || hasContent(n))) return true;
  }
  return false;
};

/** The marks an element adds (its tag, and for outside HTML its inline style), or removes (a `font-weight: normal` <b>). */
function marksOf(el: Element, b: Builder, marks: Mark[]): Mark[] {
  const tag = el.localName;
  let next = marks;
  const add = (m: Mark) => {
    next = next.filter((x) => x.tag !== m.tag).concat(m);
  };
  const drop = (t: AnyMark) => {
    next = next.filter((x) => x.tag !== t);
  };
  if (tag === "a") {
    const href = safeHref(el.getAttribute("href"));
    if (href) add({ tag: "a", href });
  } else if (MARK_OF[tag]) add({ tag: MARK_OF[tag]! });
  else if (b.live && tag === UNMARK) {
    // The editor's own wrapper for "take these marks off this text" (see `unmarkTag`).
    for (const t of (el.getAttribute("data-marks") ?? "").split(" ")) if ((ORDER as readonly string[]).includes(t)) drop(t as AnyMark);
  }
  if (!b.live) {
    const st = (el as HTMLElement).style;
    if (st) {
      const w = st.fontWeight;
      if (w === "bold" || w === "bolder" || Number(w) >= 600) add({ tag: "strong" });
      else if (w === "normal" || w === "lighter" || (w && Number(w) < 600)) drop("strong");
      if (st.fontStyle === "italic" || st.fontStyle === "oblique") add({ tag: "em" });
      else if (st.fontStyle === "normal" && tag !== "em" && tag !== "i") drop("em");
      const deco = `${st.textDecoration} ${st.textDecorationLine}`;
      if (/underline/.test(deco)) add({ tag: "u" });
      if (/line-through/.test(deco)) add({ tag: "s" });
    }
  }
  return next;
}

/** Text (or a carried node) into the current block, inside fresh elements for its marks (merged with their twins later). */
function put(sink: Sink, node: Node, marks: Mark[]) {
  const block = sink.ensure();
  const doc = sink.b.doc;
  let at: Node = block;
  for (const tag of ORDER) {
    const m = marks.find((x) => x.tag === tag);
    if (!m) continue;
    const el = doc.createElement(m.tag);
    if (m.href) el.setAttribute("href", m.href);
    at.appendChild(el);
    at = el;
  }
  at.appendChild(node);
}

function text(sink: Sink, data: string, marks: Mark[]) {
  const b = sink.b;
  let t = data;
  if (!b.live) {
    t = t.replace(/[ \t\n\r\f]+/g, " ").replaceAll(ZWSP, "");
    if (sink.space || !sink.block) t = t.replace(/^ /, "");
    // A space between blocks (the indentation of the HTML) starts no paragraph.
    if (!t || (!sink.block && !t.trim())) return;
    sink.space = t.endsWith(" ");
  } else if (!sink.block && !t.replace(/[ \t\n\r\f]/g, "")) return;
  if (!t) return;
  put(sink, b.doc.createTextNode(t), marks);
}

function carried(sink: Sink, n: Node, marks: Mark[]) {
  const to = sink.b.carry?.get(n);
  if (!to) return false;
  // Inside the marks around it: a caret in a bold word stays in the bold (what is typed next is bold too).
  if (sink.block) put(sink, to, marks);
  else sink.b.pending.push(to);
  return true;
}

const BR = Symbol("br");
type PreToken = string | Node | typeof BR;

/** The text of a <pre> (or code from elsewhere) as tokens: text, line breaks, carried nodes in their place. */
function preTokens(b: Builder, el: Node, out: PreToken[] = []): PreToken[] {
  for (const n of [...el.childNodes]) {
    if (b.carry?.has(n)) out.push(b.carry.get(n)!);
    else if (n.nodeType === 3) out.push(b.live ? (n as Text).data : (n as Text).data.replaceAll(ZWSP, ""));
    else if (n.nodeType === 1) {
      const tag = (n as Element).localName;
      if (DROP.has(tag)) continue;
      if (tag === "br") {
        out.push(BR);
        continue;
      }
      // A line a browser wrapped in a <div> starts on a new line.
      if (BLOCKISH.has(tag) && out.some((t) => typeof t === "string" ? t : t === BR) && !endsWithBreak(out)) out.push("\n");
      preTokens(b, n, out);
    }
  }
  return out;
}
const endsWithBreak = (t: PreToken[]) => {
  for (let i = t.length - 1; i >= 0; i--) {
    const x = t[i]!;
    if (x === BR) return true;
    if (typeof x === "string") {
      if (x) return x.endsWith("\n");
    }
  }
  return true;
};
/** The lines of a <pre>: its last <br> is the editor's filler (it holds an empty last line open) and is dropped. */
function preLines(b: Builder, el: Node): (string | Node)[] {
  const tokens = preTokens(b, el);
  for (let i = tokens.length - 1; i >= 0; i--) {
    const x = tokens[i]!;
    if (x === BR) {
      tokens.splice(i, 1);
      break;
    }
    if (typeof x === "string" ? x : false) break;
  }
  return tokens.map((t) => (t === BR ? "\n" : t));
}

function codeBlock(sink: Sink, el: Element) {
  const b = sink.b;
  sink.close();
  const pre = b.doc.createElement("pre");
  const code = b.doc.createElement("code");
  code.append(...b.pending.splice(0));
  const parts = preLines(b, el);
  // Outside HTML: no newline at the very end (it shows nothing there).
  if (!b.live) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]!;
      if (typeof p !== "string") continue;
      if (!p) continue;
      if (p.endsWith("\n")) parts[i] = p.slice(0, -1);
      break;
    }
  }
  let all = "";
  for (const p of parts) {
    if (typeof p === "string") {
      if (p) code.appendChild(b.doc.createTextNode(p));
      all += p;
    } else code.appendChild(p);
  }
  if (!all || all.endsWith("\n")) code.appendChild(b.doc.createElement("br"));
  pre.appendChild(code);
  sink.parent.appendChild(pre);
}

function list(sink: Sink, el: Element, marks: Mark[]) {
  const b = sink.b;
  // Lists live at the root and in list items; in a quote their items flatten into paragraphs.
  if (sink.ctx === "quote") return blocks(sink, el, marks);
  sink.close();
  const ul = b.doc.createElement(el.localName === "ol" ? "ol" : "ul");
  let li: Sink | null = null;
  for (const n of [...el.childNodes]) {
    if (n.nodeType === 1 && (n as Element).localName === "li") {
      li?.close();
      const item = b.doc.createElement("li");
      ul.appendChild(item);
      li = new Sink(b, item, "li");
      walkChildren(li, n, marksOf(n as Element, b, marks));
      li.close();
      li = null;
    } else if (n.nodeType === 1 || (n.nodeType === 3 && (n as Text).data.trim()) || b.carry?.has(n)) {
      // Loose content in a list (a nested list written beside its item, text a browser left there) joins the last item,
      // or starts one.
      if (n.nodeType === 1 && /^(ul|ol)$/.test((n as Element).localName) && ul.lastElementChild) {
        const last = new Sink(b, ul.lastElementChild, "li");
        list(last, n as Element, marks);
        continue;
      }
      if (!li) {
        const item = b.doc.createElement("li");
        ul.appendChild(item);
        li = new Sink(b, item, "li");
      }
      walk(li, n, marks);
    }
  }
  li?.close();
  for (const item of [...ul.children]) if (!item.firstChild) item.remove();
  if (ul.firstChild) sink.parent.appendChild(ul);
}

/** A block element's content, in paragraphs of its own. */
function blocks(sink: Sink, el: Node, marks: Mark[]) {
  sink.close();
  walkChildren(sink, el, marks);
  sink.close();
}

function walkChildren(sink: Sink, el: Node, marks: Mark[]) {
  // A copy: a carried node moves into the new document while this walks (its nextSibling would end the walk).
  for (const n of [...el.childNodes]) walk(sink, n, marks);
}

function walk(sink: Sink, n: Node, marks: Mark[]) {
  const b = sink.b;
  if (carried(sink, n, marks)) return;
  if (n.nodeType === 3) return text(sink, (n as Text).data, marks);
  if (n.nodeType === 11) return walkChildren(sink, n, marks);
  if (n.nodeType !== 1) return; // comments, processing instructions
  const el = n as Element;
  const tag = el.localName;
  if (DROP.has(tag)) return;
  if (tag === "br") {
    put(sink, b.doc.createElement("br"), []);
    sink.space = true;
    return;
  }
  if (tag === "hr") {
    sink.close();
    if (sink.ctx === "root") sink.parent.appendChild(b.doc.createElement("hr"));
    return;
  }
  if (tag === "pre") {
    if (sink.ctx === "root") return codeBlock(sink, el);
    // A code block inside a quote or a list item becomes a paragraph, its lines kept apart.
    sink.close();
    for (const p of preLines(b, el)) {
      if (typeof p !== "string") put(sink, p, []);
      else
        p.split("\n").forEach((line, i) => {
          if (i) put(sink, b.doc.createElement("br"), []);
          if (line) put(sink, b.doc.createTextNode(line), []);
        });
    }
    return sink.close();
  }
  if (tag === "ul" || tag === "ol") return list(sink, el, marks);
  if (tag === "blockquote") {
    if (sink.ctx !== "root") return blocks(sink, el, marks);
    sink.close();
    const q = b.doc.createElement("blockquote");
    const inner = new Sink(b, q, "quote");
    walkChildren(inner, el, marks);
    inner.close();
    if (q.firstChild) sink.parent.appendChild(q);
    return;
  }
  if (/^h[1-6]$/.test(tag)) {
    if (sink.ctx !== "root") return blocks(sink, el, marksOf(el, b, marks));
    sink.open(tag === "h1" || tag === "h2" ? "h2" : "h3");
    walkChildren(sink, el, marksOf(el, b, marks));
    return sink.close();
  }
  if (BLOCKISH.has(tag)) {
    const own = marksOf(el, b, marks);
    // A paragraph keeps its place even when empty (a blank line someone typed).
    if (tag === "p") {
      sink.open("p");
      walkChildren(sink, el, own);
      return sink.close();
    }
    return blocks(sink, el, own);
  }
  // Inline: a mark, or a wrapper that only passes its content on (span, font, a link without a safe address…).
  walkChildren(sink, el, marksOf(el, b, marks));
}

/** Joins neighbouring twins (two <strong>s, two links to the same address) and text nodes, at every depth. */
export function mergeTwins(parent: Node) {
  for (let n = parent.firstChild; n; ) {
    const next = n.nextSibling;
    if (next && n.nodeType === 1 && next.nodeType === 1) {
      const a = n as Element, c = next as Element;
      if (a.localName === c.localName && (ORDER as readonly string[]).includes(a.localName) && a.getAttribute("href") === c.getAttribute("href")) {
        while (c.firstChild) a.appendChild(c.firstChild);
        c.remove();
        continue;
      }
    }
    if (n.nodeType === 1) mergeTwins(n);
    n = next;
  }
  if (parent.nodeType === 1 || parent.nodeType === 11) {
    // Text nodes side by side become one (not across a carried marker).
    for (let n = parent.firstChild; n; n = n.nextSibling) {
      while (n.nodeType === 3 && n.nextSibling?.nodeType === 3) {
        (n as Text).data += (n.nextSibling as Text).data;
        n.nextSibling.remove();
      }
    }
  }
}

/** The editor document for any DOM (see the schema above). */
export function build(source: Node, doc: Document, o: BuildOptions = {}): DocumentFragment {
  const b = new Builder(doc, o);
  const out = doc.createDocumentFragment();
  const sink = new Sink(b, out, "root");
  walkChildren(sink, source, []);
  sink.close();
  if (b.pending.length) {
    const blocks = out.querySelectorAll<HTMLElement>("p, h2, h3, pre > code");
    const last = blocks[blocks.length - 1];
    if (last) last.append(...b.pending.splice(0));
    else {
      const p = doc.createElement("p");
      p.append(...b.pending.splice(0), doc.createElement("br"));
      out.appendChild(p);
    }
  }
  mergeTwins(out);
  return out;
}

/** Parses HTML into an inert document (no script runs, nothing loads) and returns its body. */
export function parse(html: string): HTMLElement {
  return new DOMParser().parseFromString(`<!doctype html><body>${html}`, "text/html").body;
}

/**
 * Cleans HTML from anywhere to what the editor keeps: paragraphs, headings (h1–h2 → h2, h3–h6 → h3), lists, quotes,
 * code blocks, rules, line breaks, and bold, italic, underline, strikethrough, inline code and links (http, https,
 * mailto, tel or relative). Everything else goes: scripts and styles with their content, every attribute but a safe
 * `href`, every other element (its text stays). Needs a DOM (a browser, or jsdom).
 */
export function sanitizeHtml(html: string): string {
  const frag = build(parse(html), document);
  const box = document.createElement("div");
  box.appendChild(frag);
  return toValue(box);
}

/**
 * The value of an editor root: its HTML without the editor's own helpers (zero-width spaces, the <br> that keeps an
 * empty block open, a code block's filler). An editor with nothing in it is "".
 */
export function toValue(root: Element): string {
  const box = root.cloneNode(true) as Element;
  const walker = box.ownerDocument.createTreeWalker(box, 4);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
  for (const t of texts) {
    if (!t.data.includes(ZWSP)) continue;
    t.data = t.data.replaceAll(ZWSP, "");
    if (!t.data) removeUp(t, box);
  }
  for (const br of box.querySelectorAll("pre br")) br.remove();
  for (const block of box.querySelectorAll("p, h2, h3")) {
    const kids = [...block.childNodes];
    if (kids.length === 1 && kids[0]!.nodeName === "BR") {
      block.replaceChildren();
      continue;
    }
    // One <br> at the end shows nothing; after another <br> it holds an empty last line, and stays.
    const last = block.lastChild;
    if (last?.nodeName === "BR" && last.previousSibling && last.previousSibling.nodeName !== "BR") last.remove();
  }
  mergeTwins(box);
  if (box.childNodes.length === 1 && box.firstChild!.nodeName === "P" && !box.firstChild!.firstChild) return "";
  if (!box.childNodes.length) return "";
  return box.innerHTML;
}

/** The text a reader sees, for counting: blocks' text without the editor's helpers. */
export function textLength(root: Element): number {
  let n = 0;
  for (const b of root.querySelectorAll(TEXT_BLOCKS)) n += (b.textContent ?? "").replaceAll(ZWSP, "").length;
  return n;
}
