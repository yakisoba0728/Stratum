// Editing the editor's DOM without document.execCommand: Ranges, a few structural moves, and `build()` (live) after
// each change to put the document back into the schema. The selection survives a change as two marker elements put at
// its ends before anything moves (a moved node would drop a Range inside it) and carried through the rebuild; it
// survives history (innerHTML snapshots) as character offsets.
import { build, MARKS, parse, TEXT_BLOCKS, UNMARK, ZWSP, type MarkTag } from "./schema.js";

export type Mark = MarkTag | "a";
export type BlockType = "p" | "h2" | "h3" | "pre";
export type ListType = "ul" | "ol";

const CARET = "x-caret";
const elementOf = (n: Node | null): Element | null => (n ? (n.nodeType === 1 ? (n as Element) : n.parentElement) : null);
const visible = (s: string | null | undefined) => (s ?? "").replaceAll(ZWSP, "");

// ---- Positions as numbers (history) ----------------------------------------------------------------------------

const BLOCK_RE = /^(P|H2|H3|PRE|LI|UL|OL|BLOCKQUOTE|HR)$/;
/** How many "characters" a node spans: text, a <br>, and one for the start of each block. */
function size(n: Node): number {
  if (n.nodeType === 3) return (n as Text).data.length;
  if (n.nodeName === "BR") return 1;
  let s = BLOCK_RE.test(n.nodeName) ? 1 : 0;
  for (let c = n.firstChild; c; c = c.nextSibling) s += size(c);
  return s;
}

/** A point as a number: what lies before it in the editor (see `size`). */
export function toOffset(root: Node, node: Node, offset: number): number {
  const r = root.ownerDocument!.createRange();
  r.setStart(root, 0);
  try {
    r.setEnd(node, offset);
  } catch {
    return 0;
  }
  let s = 0;
  for (let c = r.cloneContents().firstChild; c; c = c.nextSibling) s += size(c);
  return s;
}

/** The point at a number (the inverse of `toOffset`; past the end, the end). */
export function fromOffset(root: Node, n: number): { node: Node; offset: number } {
  let left = n;
  const walk = (parent: Node): { node: Node; offset: number } | null => {
    let i = 0;
    for (let c = parent.firstChild; c; c = c.nextSibling, i++) {
      if (c.nodeType === 3) {
        const len = (c as Text).data.length;
        if (left <= len) return { node: c, offset: left };
        left -= len;
      } else if (c.nodeName === "BR") {
        if (left === 0) return { node: parent, offset: i };
        left -= 1;
      } else if (c.nodeType === 1) {
        if (BLOCK_RE.test(c.nodeName)) {
          if (left === 0) return { node: parent, offset: i };
          left -= 1;
        }
        const inner = walk(c);
        if (inner) return inner;
      }
    }
    if (left === 0) return { node: parent, offset: i };
    return null;
  };
  return walk(root) ?? { node: root, offset: root.childNodes.length };
}

export interface SavedSelection {
  anchor: number;
  focus: number;
}
export function saveSelection(root: HTMLElement): SavedSelection | null {
  const sel = root.ownerDocument.getSelection();
  if (!sel || !sel.anchorNode || !sel.focusNode || !root.contains(sel.anchorNode) || !root.contains(sel.focusNode)) return null;
  return { anchor: toOffset(root, sel.anchorNode, sel.anchorOffset), focus: toOffset(root, sel.focusNode, sel.focusOffset) };
}
/** Sets the selection from saved offsets (none: the end). A point between blocks moves into the text block after it. */
export function restoreSelection(root: HTMLElement, saved: SavedSelection | null) {
  const sel = root.ownerDocument.getSelection();
  if (!sel) return;
  if (!saved) return placeCaretAtEnd(root);
  const into = (p: { node: Node; offset: number }) => {
    if (p.node.nodeType === 3 || blockAt(root, p.node)) return p;
    const next = p.node.childNodes[p.offset];
    const block = next?.nodeType === 1 ? ((next as Element).matches(TEXT_BLOCKS) ? (next as Element) : (next as Element).querySelector(TEXT_BLOCKS)) : null;
    if (block) return { node: block.localName === "pre" ? block.firstChild ?? block : block, offset: 0 };
    return p;
  };
  const a = into(fromOffset(root, saved.anchor)), f = into(fromOffset(root, saved.focus));
  sel.setBaseAndExtent(a.node, a.offset, f.node, f.offset);
}
export function placeCaretAtEnd(root: HTMLElement) {
  const blocks = root.querySelectorAll<HTMLElement>(TEXT_BLOCKS);
  const last = blocks[blocks.length - 1];
  const sel = root.ownerDocument.getSelection();
  if (!sel) return;
  const target: Node = last ? (last.localName === "pre" ? last.firstChild ?? last : last) : root;
  let offset = target.childNodes.length;
  if (target.lastChild?.nodeName === "BR") offset--;
  sel.collapse(target, Math.max(0, offset));
}

// ---- Changing the DOM with the selection carried ------------------------------------------------------------------

/** The editor's range, if the selection is inside it. */
export function rangeIn(root: HTMLElement): Range | null {
  const sel = root.ownerDocument.getSelection();
  if (!sel || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  return root.contains(r.commonAncestorContainer) ? r : null;
}

function setRange(doc: Document, r: Range) {
  const sel = doc.getSelection();
  if (!sel) return;
  sel.removeAllRanges();
  sel.addRange(r);
}

interface Markers {
  a: HTMLElement;
  f: HTMLElement;
}
/** Two empty elements at the ends of the range (the anchor and focus): nodes, so they move with what they're in. */
function placeMarkers(doc: Document, range: Range): Markers {
  const sel = doc.getSelection();
  const backward = !range.collapsed && !!sel && sel.anchorNode === range.endContainer && sel.anchorOffset === range.endOffset;
  const start = doc.createElement(CARET), end = doc.createElement(CARET);
  const r = range.cloneRange();
  r.collapse(false);
  r.insertNode(end);
  const s = range.cloneRange();
  s.collapse(true);
  s.insertNode(start);
  return backward ? { a: end, f: start } : { a: start, f: end };
}

/**
 * Changes the editor with `change`, then puts it back into the schema (`build`, live) with the selection where it was:
 * markers stand at the selection's ends first, ride through the change and the rebuild, and the selection is set
 * back at them. Pass `range` null to leave the selection alone. Elements held from before are stale afterwards.
 */
export function mutate(root: HTMLElement, range: Range | null, change: () => void = () => {}) {
  const doc = root.ownerDocument;
  const m = range ? placeMarkers(doc, range) : null;
  change();
  const carry = new Map<Node, Node>();
  for (const el of root.querySelectorAll(CARET)) carry.set(el, el);
  root.replaceChildren(build(root, doc, { live: true, carry }));
  if (!root.firstChild) root.append(emptyParagraph(doc));
  const at = (el: HTMLElement) => (el.isConnected && root.contains(el) ? { parent: el.parentNode!, i: Array.prototype.indexOf.call(el.parentNode!.childNodes, el) as number } : null);
  const a = m && at(m.a), f = m && at(m.f);
  for (const el of [...root.querySelectorAll(CARET)]) el.remove();
  if (!m) return;
  if (!a || !f) return placeCaretAtEnd(root);
  // Each index counted the other marker if it stood earlier in the same parent; both are gone now.
  const a2 = f.parent === a.parent && f.i < a.i ? { ...a, i: a.i - 1 } : a;
  const f2 = a.parent === f.parent && a.i < f.i ? { ...f, i: f.i - 1 } : f;
  doc.getSelection()?.setBaseAndExtent(a2.parent, a2.i, f2.parent, f2.i);
}

/** Puts the root back into the schema, keeping the selection (see `mutate`). */
export const normalize = (root: HTMLElement, range: Range | null = rangeIn(root)) => mutate(root, range);

export function emptyParagraph(doc: Document) {
  const p = doc.createElement("p");
  p.appendChild(doc.createElement("br"));
  return p;
}

/** Whether the root holds anything the schema wouldn't make (a browser's <div>, a <span style>, a <b>, loose text). */
export function needsNormalize(root: HTMLElement): boolean {
  const inline = (el: Element): boolean => {
    for (const c of el.childNodes) {
      if (c.nodeType === 3) continue;
      if (c.nodeType !== 1) return false;
      const e = c as Element, t = e.localName;
      if (t === "br") continue;
      if (!(MARKS as readonly string[]).includes(t)) return false;
      if (e.attributes.length && !(t === "a" && e.attributes.length === 1 && e.hasAttribute("href"))) return false;
      if (!inline(e)) return false;
    }
    return true;
  };
  const container = (el: Element, allowed: string[]): boolean => {
    if (!el.firstChild) return false;
    for (const c of el.childNodes) {
      if (c.nodeType !== 1) return false;
      const e = c as Element, t = e.localName;
      if (!allowed.includes(t) || e.attributes.length) return false;
      if (t === "ul" || t === "ol") {
        if (!e.firstChild || [...e.childNodes].some((li) => li.nodeName !== "LI" || (li as Element).attributes.length || !container(li as Element, ["p", "ul", "ol"]))) return false;
      } else if (t === "blockquote") {
        if (!container(e, ["p"])) return false;
      } else if (t === "pre") {
        const code = e.firstChild;
        if (e.childNodes.length !== 1 || code?.nodeName !== "CODE" || (code as Element).attributes.length || !code.firstChild) return false;
        if ([...code.childNodes].some((n) => n.nodeType !== 3 && n.nodeName !== "BR")) return false;
      } else if (t !== "hr" && (!e.firstChild || !inline(e))) return false;
    }
    return true;
  };
  return !container(root, ["p", "h2", "h3", "pre", "blockquote", "ul", "ol", "hr"]);
}

/**
 * Takes the zero-width spaces out of text that has other characters (one typed after a bold turned on), and drops the
 * empty marks no caret is in any more. The selection stays on the same characters.
 */
export function cleanZwsp(root: HTMLElement) {
  const doc = root.ownerDocument;
  const sel = doc.getSelection();
  const walker = doc.createTreeWalker(root, 4);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n as Text).data.includes(ZWSP)) texts.push(n as Text);
  if (!texts.length) return;
  type Pt = { node: Node | null; offset: number };
  let anchor: Pt = { node: sel?.anchorNode ?? null, offset: sel?.anchorOffset ?? 0 };
  let focus: Pt = { node: sel?.focusNode ?? null, offset: sel?.focusOffset ?? 0 };
  let moved = false;
  for (const t of texts) {
    const holdsCaret = anchor.node === t || focus.node === t;
    if (!visible(t.data)) {
      if (holdsCaret) continue;
      let p: Node | null = t.parentNode;
      t.remove();
      while (p && p !== root && !p.firstChild && !(p as Element).matches(TEXT_BLOCKS)) {
        const up: Node | null = p.parentNode;
        up?.removeChild(p);
        p = up;
      }
      if (p && p !== root && !p.firstChild) p.appendChild(doc.createElement("br"));
      continue;
    }
    const shift = (pt: Pt): Pt => (pt.node === t ? { node: t, offset: pt.offset - (t.data.slice(0, pt.offset).split(ZWSP).length - 1) } : pt);
    anchor = shift(anchor);
    focus = shift(focus);
    moved ||= holdsCaret;
    t.data = t.data.replaceAll(ZWSP, "");
  }
  if (moved && sel && anchor.node && focus.node) sel.setBaseAndExtent(anchor.node, anchor.offset, focus.node, focus.offset);
}

// ---- What the selection is in ------------------------------------------------------------------------------------

/** The text block (p, h2, h3, pre) a point is in. */
export function blockAt(root: HTMLElement, node: Node | null): HTMLElement | null {
  const el = elementOf(node)?.closest<HTMLElement>(TEXT_BLOCKS);
  return el && el !== root && root.contains(el) ? el : null;
}

/** Whether nothing a reader sees lies between a block's start and this point. */
function atStart(block: HTMLElement, node: Node, offset: number) {
  const r = block.ownerDocument.createRange();
  r.setStart(block, 0);
  r.setEnd(node, offset);
  const frag = r.cloneContents();
  return !visible(frag.textContent) && !frag.querySelector("br");
}

/** The text blocks the range touches, in order. */
export function blocksIn(root: HTMLElement, range: Range): HTMLElement[] {
  const start = blockAt(root, range.startContainer);
  if (range.collapsed) return start ? [start] : [];
  const out = [...root.querySelectorAll<HTMLElement>(TEXT_BLOCKS)].filter((b) => range.intersectsNode(b));
  // A selection that ends at the very start of a block (a triple click) doesn't take that block.
  const last = out[out.length - 1];
  if (out.length > 1 && last && last.contains(range.endContainer) && atStart(last, range.endContainer, range.endOffset)) out.pop();
  return out;
}

/** The marks over the whole selection (each character in it has them), the block type, the list and quote around it. */
export interface Formats {
  marks: Set<Mark>;
  href: string | null;
  block: BlockType | null;
  list: ListType | null;
  quote: boolean;
}
export const NO_FORMATS: Formats = { marks: new Set(), href: null, block: null, list: null, quote: false };
export function formatsAt(root: HTMLElement, range: Range | null): Formats {
  if (!range) return NO_FORMATS;
  const marksOf = (n: Node) => {
    const s = new Set<Mark>();
    let href: string | null = null;
    for (let e = elementOf(n); e && e !== root; e = e.parentElement) {
      const t = e.localName;
      if (t === "a") {
        s.add("a");
        href ??= e.getAttribute("href");
      } else if ((MARKS as readonly string[]).includes(t) && !e.closest("pre")) s.add(t as Mark);
      if (/^(p|h2|h3|pre)$/.test(t)) break;
    }
    return { s, href };
  };
  const texts = range.collapsed ? [] : textsIn(range).filter((t) => visible(t.data));
  let marks: Set<Mark>, href: string | null;
  if (!texts.length) ({ s: marks, href } = marksOf(range.startContainer));
  else {
    const all = texts.map(marksOf);
    marks = new Set([...all[0]!.s].filter((x) => all.every((a) => a.s.has(x))));
    href = all[0]!.href;
  }
  const blocks = blocksIn(root, range);
  const types = new Set(blocks.map((b) => b.localName as BlockType));
  const lists = blocks.map((b) => b.closest("li")?.parentElement?.localName as ListType | undefined);
  return {
    marks,
    href: marks.has("a") ? href : null,
    block: types.size === 1 ? [...types][0]! : null,
    list: lists.length && lists.every((l) => l && l === lists[0]) ? lists[0]! : null,
    quote: blocks.length > 0 && blocks.every((b) => !!b.closest("blockquote")),
  };
}
export const sameFormats = (a: Formats, b: Formats) =>
  a.href === b.href && a.block === b.block && a.list === b.list && a.quote === b.quote && a.marks.size === b.marks.size && [...a.marks].every((m) => b.marks.has(m));

/** The text nodes the range covers (with `split`, split at its ends first so they lie wholly inside). */
export function textsIn(range: Range, split = false): Text[] {
  if (split) {
    const end = range.endContainer, start = range.startContainer;
    if (end.nodeType === 3 && range.endOffset > 0 && range.endOffset < (end as Text).length) (end as Text).splitText(range.endOffset);
    if (start.nodeType === 3 && range.startOffset > 0 && range.startOffset < (start as Text).length) {
      const rest = (start as Text).splitText(range.startOffset);
      // The end, if it was in the same node, moved to `rest` with the split (DOM range rules); the start stays behind.
      range.setStart(rest, 0);
    }
  }
  const common = range.commonAncestorContainer;
  if (common.nodeType === 3) return range.collapsed ? [] : [common as Text];
  const out: Text[] = [];
  const walker = common.ownerDocument!.createTreeWalker(common, 4);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n as Text;
    if (!range.intersectsNode(t)) continue;
    if (t === range.endContainer && range.endOffset === 0) continue;
    if (t === range.startContainer && range.startOffset === t.length) continue;
    out.push(t);
  }
  return out;
}

// ---- Marks ------------------------------------------------------------------------------------------------------

const createMark = (doc: Document, mark: Mark, href?: string) => {
  const el = doc.createElement(mark);
  if (mark === "a" && href) el.setAttribute("href", href);
  return el;
};
const unmark = (doc: Document, mark: Mark) => {
  const el = doc.createElement(UNMARK);
  el.setAttribute("data-marks", mark);
  return el;
};

/**
 * Turns a mark on or off over the selection: off when every character already has it, else on (`on` forces one). A
 * collapsed selection gets an empty mark holding a zero-width space, so what is typed next takes it (or loses it). A
 * link (`href`) replaces the link the text was in. Marks don't go into code blocks. Returns false when nothing changed.
 */
export function toggleMark(root: HTMLElement, mark: Mark, opts: { href?: string; on?: boolean } = {}): boolean {
  const range = rangeIn(root);
  if (!range) return false;
  const doc = root.ownerDocument;
  const on = opts.on ?? !formatsAt(root, range).marks.has(mark);
  if (range.collapsed) {
    if (blockAt(root, range.startContainer)?.localName === "pre") return false;
    const holder = on ? createMark(doc, mark, opts.href) : unmark(doc, mark);
    const z = doc.createTextNode(ZWSP);
    holder.appendChild(z);
    range.insertNode(holder);
    const r = doc.createRange();
    r.setStart(z, 1);
    setRange(doc, r);
    normalize(root, r);
    return true;
  }
  const texts = textsIn(range, true).filter((t) => !t.parentElement?.closest("pre"));
  if (!texts.length) return false;
  const first = texts[0]!, last = texts[texts.length - 1]!;
  for (const t of texts) {
    let w: HTMLElement;
    if (on && mark === "a") {
      // A new address: the old link comes off this text, the new one goes on.
      w = unmark(doc, "a");
      w.appendChild(createMark(doc, "a", opts.href));
    } else w = on ? createMark(doc, mark) : unmark(doc, mark);
    t.replaceWith(w);
    (w.firstElementChild ?? w).appendChild(t);
  }
  const r = doc.createRange();
  r.setStart(first, 0);
  r.setEnd(last, last.length);
  setRange(doc, r);
  normalize(root, r);
  return true;
}

/** Selects the whole link around the caret (to change or remove it); false when the caret isn't in one. */
export function selectLink(root: HTMLElement): boolean {
  const range = rangeIn(root);
  const a = range && elementOf(range.startContainer)?.closest("a");
  if (!a || !root.contains(a)) return false;
  const r = root.ownerDocument.createRange();
  r.selectNodeContents(a);
  setRange(root.ownerDocument, r);
  return true;
}

/** Text at the caret (replacing the selection), optionally in a mark: a link typed into an empty selection. */
export function insertText(root: HTMLElement, text: string, mark?: { mark: Mark; href?: string }) {
  const range = rangeIn(root);
  if (!range) return;
  const doc = root.ownerDocument;
  range.deleteContents();
  const t = doc.createTextNode(text);
  const node = mark ? createMark(doc, mark.mark, mark.href) : t;
  if (mark) node.appendChild(t);
  range.insertNode(node);
  const r = doc.createRange();
  r.setStartAfter(node);
  setRange(doc, r);
  normalize(root, r);
}

// ---- Blocks -----------------------------------------------------------------------------------------------------

/** The root's child that holds a node. */
function topLevel(root: HTMLElement, n: Node): HTMLElement {
  let e = n as HTMLElement;
  while (e.parentElement && e.parentElement !== root) e = e.parentElement;
  return e;
}
function cleanupEmpty(root: HTMLElement) {
  for (const el of [...root.querySelectorAll("li, ul, ol, blockquote")].reverse()) if (!el.querySelector(`${TEXT_BLOCKS}, ${CARET}`)) el.remove();
}

/** A code block's lines as blocks of `type`, each with the nodes (text, carried markers) of its line. */
function preToBlocks(pre: HTMLElement, type: string): HTMLElement[] {
  const doc = pre.ownerDocument;
  let line = doc.createElement(type);
  const out: HTMLElement[] = [line];
  const next = () => {
    line = doc.createElement(type);
    out.push(line);
  };
  const code = pre.querySelector("code") ?? pre;
  for (const n of [...code.childNodes]) {
    if (n.nodeType === 3) {
      (n as Text).data.split("\n").forEach((part, i) => {
        if (i) next();
        if (part) line.appendChild(doc.createTextNode(part));
      });
    } else if (n.nodeName === "BR") {
      if (n.nextSibling) next();
    } else line.appendChild(n);
  }
  return out;
}

/**
 * Makes the text blocks in the selection paragraphs, headings or one code block. With `toggle`, blocks already of that
 * type go back to paragraphs. Headings and code blocks live at the root: in a quote or a list item they stay paragraphs.
 */
export function setBlock(root: HTMLElement, type: BlockType, toggle = true) {
  const range = rangeIn(root);
  if (!range) return;
  const doc = root.ownerDocument;
  const blocks = blocksIn(root, range);
  if (!blocks.length) return;
  const target: BlockType = toggle && type !== "p" && blocks.every((b) => b.localName === type) ? "p" : type;
  mutate(root, range, () => {
    if (target === "pre") {
      // Several blocks become one code block, a line each.
      const pre = doc.createElement("pre"), code = doc.createElement("code");
      pre.appendChild(code);
      blocks.forEach((b, i) => {
        if (i) code.appendChild(doc.createTextNode("\n"));
        const kids = b.localName === "pre" ? [...(b.querySelector("code") ?? b).childNodes] : [...b.childNodes];
        code.append(...kids.filter((n) => !(n.nodeName === "BR" && !n.nextSibling)).map((n) => (n.nodeName === "BR" ? doc.createTextNode("\n") : n)));
      });
      // Out of a quote or a list: the code block goes to the root, after the quote or list it was in.
      const top = topLevel(root, blocks[0]!);
      if (top === blocks[0]) top.replaceWith(pre);
      else top.after(pre);
      for (const b of blocks) if (b.isConnected && b !== top) b.remove();
      cleanupEmpty(root);
      return;
    }
    for (const b of blocks) {
      if (b.localName === "pre") b.replaceWith(...preToBlocks(b, target));
      else if (b.localName !== target) {
        const el = doc.createElement(target);
        el.append(...b.childNodes);
        b.replaceWith(el);
      }
    }
  });
}

/** Moves a block out of its quote: the quote splits around it. */
function liftFromQuote(block: HTMLElement) {
  const q = block.closest("blockquote")!;
  const after = block.ownerDocument.createElement("blockquote");
  while (block.nextSibling) after.appendChild(block.nextSibling);
  q.after(block);
  if (after.firstChild) block.after(after);
  if (!q.firstChild) q.remove();
}

/** Wraps the selected blocks in a quote, or takes them out of it. */
export function toggleQuote(root: HTMLElement) {
  const range = rangeIn(root);
  if (!range) return;
  const doc = root.ownerDocument;
  const blocks = blocksIn(root, range);
  if (!blocks.length) return;
  mutate(root, range, () => {
    if (blocks.every((b) => b.closest("blockquote"))) {
      for (const b of blocks) liftFromQuote(b);
      return;
    }
    const tops = [...new Set(blocks.map((b) => topLevel(root, b)))];
    const q = doc.createElement("blockquote");
    tops[0]!.before(q);
    for (const t of tops) {
      if (t.localName === "blockquote") q.append(...t.childNodes);
      else if (t.localName === "ul" || t.localName === "ol") q.append(...t.querySelectorAll(TEXT_BLOCKS));
      else if (t.localName === "pre") q.append(...preToBlocks(t, "p"));
      else if (t.localName !== "hr") q.appendChild(t);
      if (t.isConnected && t !== q && t.parentElement === root && !t.querySelector(TEXT_BLOCKS) && t.localName !== "hr") t.remove();
    }
    cleanupEmpty(root);
  });
}

/** Moves a block out of its list item to the root, after the outermost list (which splits there). */
function liftFromList(root: HTMLElement, block: HTMLElement) {
  const doc = root.ownerDocument;
  const li = block.closest("li")!;
  let outer = li.parentElement!;
  for (let up = outer.parentElement?.closest("ul, ol"); up && root.contains(up); up = up.parentElement?.closest("ul, ol")) outer = up as HTMLElement;
  // What follows the block goes into a new list after it: its own item's nested lists, then the items after it at
  // each level up to the outermost list.
  const after = doc.createElement(outer.localName);
  for (let n: Node | null = block.nextSibling; n; n = n.nextSibling) if (n.nodeName === "UL" || n.nodeName === "OL") after.append(...n.childNodes);
  for (let level: HTMLElement | null = li; level; ) {
    const list: HTMLElement = level.parentElement!;
    const rest: Node[] = [];
    for (let n = level.nextSibling; n; n = n.nextSibling) rest.push(n);
    after.append(...rest);
    level = list === outer ? null : list.closest("li");
  }
  outer.after(block);
  if (after.firstChild) block.after(after);
  if (!li.querySelector(TEXT_BLOCKS)) li.remove();
}

/** Puts the selected blocks in a list of this type, changes the list's type, or takes them out of the list. */
export function toggleList(root: HTMLElement, type: ListType) {
  const range = rangeIn(root);
  if (!range) return;
  const doc = root.ownerDocument;
  const blocks = blocksIn(root, range);
  if (!blocks.length) return;
  const lists = blocks.map((b) => b.closest("li")?.parentElement ?? null);
  mutate(root, range, () => {
    if (lists.every((l) => l && l.localName === type)) {
      for (const b of blocks) liftFromList(root, b);
    } else if (lists.every((l) => l)) {
      for (const l of new Set(lists)) {
        const nl = doc.createElement(type);
        nl.append(...l!.childNodes);
        l!.replaceWith(nl);
      }
    } else {
      const tops = [...new Set(blocks.map((b) => topLevel(root, b)))];
      const list = doc.createElement(type);
      tops[0]!.before(list);
      const item = (p: HTMLElement) => {
        const li = doc.createElement("li");
        li.appendChild(p);
        list.appendChild(li);
      };
      for (const t of tops) {
        if (t.localName === "ul" || t.localName === "ol") {
          list.append(...t.childNodes);
          t.remove();
        } else if (t.localName === "blockquote") {
          for (const p of [...t.children] as HTMLElement[]) item(p);
          t.remove();
        } else if (t.localName === "pre") {
          for (const p of preToBlocks(t, "p")) item(p);
          t.remove();
        } else if (t.localName !== "hr") item(t);
      }
    }
    cleanupEmpty(root);
  });
}

/** Tab in a list: the item goes under the one before it. False outside a list. */
export function indent(root: HTMLElement): boolean {
  const range = rangeIn(root);
  const li = range && elementOf(range.startContainer)?.closest("li");
  if (!range || !li || !root.contains(li)) return false;
  const prev = li.previousElementSibling;
  if (!prev) return true; // the first item can't go deeper; the key is still the list's
  mutate(root, range, () => {
    let sub = [...prev.children].find((c) => c.localName === "ul" || c.localName === "ol");
    if (!sub) {
      sub = root.ownerDocument.createElement(li.parentElement!.localName);
      prev.appendChild(sub);
    }
    sub.appendChild(li);
  });
  return true;
}

/** Shift+Tab in a list: the item comes out one level (out of the list at the top level). False outside a list. */
export function outdent(root: HTMLElement): boolean {
  const range = rangeIn(root);
  const li = range && elementOf(range.startContainer)?.closest("li");
  if (!range || !li || !root.contains(li)) return false;
  const list = li.parentElement!, parentLi = list.parentElement?.closest("li");
  mutate(root, range, () => {
    if (!parentLi || !root.contains(parentLi)) {
      const block = li.querySelector<HTMLElement>(TEXT_BLOCKS);
      if (block) liftFromList(root, block);
      cleanupEmpty(root);
      return;
    }
    // The items after it become its children; it goes after its parent item.
    const rest: Node[] = [];
    for (let n = li.nextSibling; n; n = n.nextSibling) rest.push(n);
    if (rest.length) {
      let sub = [...li.children].find((c) => c.localName === "ul" || c.localName === "ol");
      if (!sub) {
        sub = root.ownerDocument.createElement(list.localName);
        li.appendChild(sub);
      }
      sub.append(...rest);
    }
    parentLi.after(li);
    if (!list.firstChild) list.remove();
  });
  return true;
}

/** A divider after the current block (in place of it when it is an empty paragraph), the caret in a paragraph after. */
export function insertDivider(root: HTMLElement) {
  const doc = root.ownerDocument;
  const range = rangeIn(root);
  const block = range ? blockAt(root, range.startContainer) : null;
  const top = block ? topLevel(root, block) : (root.lastElementChild as HTMLElement | null);
  const hr = doc.createElement("hr");
  const next = top?.nextElementSibling;
  // An empty paragraph already after it takes the caret; else a new one.
  const p = next && next.localName === "p" && !visible(next.textContent) ? (next as HTMLElement) : emptyParagraph(doc);
  if (top) top.after(hr);
  else root.append(hr);
  if (!p.isConnected) hr.after(p);
  if (block && block === top && block.localName === "p" && !visible(block.textContent)) block.remove();
  const r = doc.createRange();
  r.setStart(p, 0);
  setRange(doc, r);
  normalize(root, r);
}

// ---- Keys: Enter, Shift+Enter, Backspace -----------------------------------------------------------------------------

/**
 * Enter: splits the block at the caret (after a heading's end the new line is a paragraph; in a list item it makes the
 * next item). In an empty list item it leaves the list (a level up), in an empty quote line it leaves the quote. In a
 * code block it adds a line; Enter on an empty last line leaves the code block.
 */
export function splitBlock(root: HTMLElement) {
  let range = rangeIn(root);
  if (!range) return;
  const doc = root.ownerDocument;
  if (!range.collapsed) {
    range.deleteContents();
    normalize(root, range);
    range = rangeIn(root);
    if (!range) return;
  }
  const block = blockAt(root, range.startContainer);
  if (!block) return;
  if (block.localName === "pre") {
    const code = block.querySelector("code") ?? block;
    const tail = doc.createRange();
    tail.setStart(range.startContainer, range.startOffset);
    tail.setEnd(code, code.childNodes.length);
    if (!visible(tail.toString()) && (code.textContent ?? "").endsWith("\n")) {
      // An empty last line: it goes, and a paragraph after the code block takes the caret.
      const last = [...code.childNodes].reverse().find((n) => n.nodeType === 3 && (n as Text).data) as Text | undefined;
      if (last?.data.endsWith("\n")) last.data = last.data.slice(0, -1);
      const p = emptyParagraph(doc);
      topLevel(root, block).after(p);
      const r = doc.createRange();
      r.setStart(p, 0);
      setRange(doc, r);
      normalize(root, r);
      return;
    }
    const nl = doc.createTextNode("\n");
    range.insertNode(nl);
    const r = doc.createRange();
    r.setStartAfter(nl);
    setRange(doc, r);
    normalize(root, r);
    return;
  }
  const empty = !visible(block.textContent);
  const li = block.closest("li");
  if (empty && li && root.contains(li) && li.querySelector(TEXT_BLOCKS) === block) {
    outdent(root);
    return;
  }
  if (empty && block.closest("blockquote")) {
    mutate(root, range, () => liftFromQuote(block));
    return;
  }
  const tail = doc.createRange();
  tail.setStart(range.startContainer, range.startOffset);
  tail.setEnd(block, block.childNodes.length);
  const rest = tail.extractContents();
  const next = doc.createElement(/^h[23]$/.test(block.localName) && !visible(rest.textContent) ? "p" : block.localName);
  const marker = doc.createElement(CARET);
  next.append(marker, rest);
  if (li && root.contains(li) && block.parentElement === li) {
    const item = doc.createElement("li");
    item.appendChild(next);
    // The item's nested list goes with the new item (it follows the caret's line).
    while (block.nextSibling) item.appendChild(block.nextSibling);
    li.after(item);
  } else block.after(next);
  const r = doc.createRange();
  r.setStartBefore(marker);
  r.setEndAfter(marker);
  setRange(doc, r);
  mutate(root, r, () => marker.remove());
  rangeIn(root)?.collapse(true);
}

/** Shift+Enter: a line break in the block (a newline in a code block). */
export function insertBreak(root: HTMLElement) {
  const range = rangeIn(root);
  if (!range) return;
  const doc = root.ownerDocument;
  range.deleteContents();
  const inPre = blockAt(root, range.startContainer)?.localName === "pre";
  const node = inPre ? doc.createTextNode("\n") : doc.createElement("br");
  range.insertNode(node);
  // A <br> at a block's end shows nothing: a second one holds the new line open (the value drops the extra one).
  if (!inPre && !node.nextSibling) node.after(doc.createElement("br"));
  const r = doc.createRange();
  r.setStartAfter(node);
  setRange(doc, r);
  normalize(root, r);
}

/**
 * Backspace at the start of a block: a list item comes out a level, a quote line leaves the quote, a heading or code
 * block becomes a paragraph, a divider before a paragraph goes. False when the browser's own join should run.
 */
export function joinBackward(root: HTMLElement): boolean {
  const range = rangeIn(root);
  if (!range || !range.collapsed) return false;
  const block = blockAt(root, range.startContainer);
  if (!block || !atStart(block, range.startContainer, range.startOffset)) return false;
  const li = block.closest("li");
  if (li && root.contains(li) && li.querySelector(TEXT_BLOCKS) === block) return outdent(root);
  if (block.closest("blockquote")) {
    mutate(root, range, () => liftFromQuote(block));
    return true;
  }
  if (block.localName !== "p") {
    setBlock(root, "p", false);
    return true;
  }
  const prev = block.previousElementSibling;
  if (block.parentElement === root && prev?.localName === "hr") {
    prev.remove();
    return true;
  }
  return false;
}

// ---- Inserting (paste, drop) ---------------------------------------------------------------------------------------

/** Plain text as paragraphs: a blank line starts one, a single newline is a line break. */
function textToBlocks(doc: Document, text: string) {
  const box = doc.createElement("div");
  for (const para of text.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const p = doc.createElement("p");
    para.split("\n").forEach((l, i) => {
      if (i) p.appendChild(doc.createElement("br"));
      if (l) p.appendChild(doc.createTextNode(l));
    });
    box.appendChild(p);
  }
  return box;
}

/**
 * Outside content into the selection, cleaned (`build`: the schema's elements only, no attribute but a safe href).
 * One paragraph goes inline at the caret; blocks split the text block there and go between its halves. In a code
 * block only the text goes in.
 */
export function insertContent(root: HTMLElement, content: { html?: string; text?: string }) {
  const range = rangeIn(root);
  if (!range) return;
  const doc = root.ownerDocument;
  if (!range.collapsed) {
    range.deleteContents();
    normalize(root, range);
  }
  const at = rangeIn(root);
  if (!at) return;
  const block = blockAt(root, at.startContainer);
  if (block?.localName === "pre") {
    const text = content.text ?? (content.html ? parse(content.html).textContent ?? "" : "");
    const t = doc.createTextNode(text.replace(/\r\n?/g, "\n"));
    at.insertNode(t);
    const r = doc.createRange();
    r.setStartAfter(t);
    setRange(doc, r);
    normalize(root, r);
    return;
  }
  const frag = content.html ? build(parse(content.html), doc) : build(textToBlocks(doc, content.text ?? ""), doc, { live: true });
  const blocks = [...frag.childNodes];
  if (!blocks.length) return;
  if (blocks.length === 1 && blocks[0]!.nodeName === "P") {
    const inline = [...blocks[0]!.childNodes].filter((n) => !(n.nodeName === "BR" && !n.nextSibling));
    if (!inline.length) return;
    const last = inline[inline.length - 1]!;
    const f = doc.createDocumentFragment();
    f.append(...inline);
    at.insertNode(f);
    const r = doc.createRange();
    r.setStartAfter(last);
    setRange(doc, r);
    normalize(root, r);
    return;
  }
  const marker = doc.createElement(CARET);
  if (!block) root.append(...blocks, marker);
  else {
    const tail = doc.createRange();
    tail.setStart(at.startContainer, at.startOffset);
    tail.setEnd(block, block.childNodes.length);
    const rest = tail.extractContents();
    // A pasted paragraph at either end joins the half of the block it meets, as in a word processor.
    const first = blocks[0]!, last = blocks[blocks.length - 1]!;
    if (first.nodeName === "P" && /^(p|h2|h3)$/.test(block.localName)) {
      block.append(...first.childNodes);
      blocks.shift();
    }
    if (last.nodeName === "P" && blocks.includes(last)) (last as HTMLElement).append(marker, rest);
    else {
      const after = doc.createElement(block.localName);
      after.append(marker, rest);
      blocks.push(after);
    }
    // Next to the block, in its container: a list item or a quote turns what it can't hold into paragraphs.
    block.after(...blocks);
    if (!visible(block.textContent) && !block.querySelector("br")) block.remove();
  }
  const r = doc.createRange();
  r.setStartBefore(marker);
  r.setEndAfter(marker);
  setRange(doc, r);
  mutate(root, r, () => marker.remove());
  rangeIn(root)?.collapse(true);
}

// ---- Input rules (Markdown as you type) ------------------------------------------------------------------------------

/** The text from the block's start to the caret (what a start-of-line rule reads); null past a line break. */
function textBefore(block: HTMLElement, range: Range) {
  const r = block.ownerDocument.createRange();
  r.setStart(block, 0);
  r.setEnd(range.startContainer, range.startOffset);
  const frag = r.cloneContents();
  return frag.querySelector("br") ? null : visible(frag.textContent);
}
/** Deletes from the block's start to the caret (the Markdown that triggered a rule). */
function deleteBefore(block: HTMLElement, range: Range) {
  const r = block.ownerDocument.createRange();
  r.setStart(block, 0);
  r.setEnd(range.startContainer, range.startOffset);
  r.deleteContents();
  setRange(block.ownerDocument, r);
}

const INLINE_RULES: [RegExp, Mark, number][] = [
  [/(?:^|[^*])\*\*([^*\s](?:[^*]*[^*\s])?)\*\*$/, "strong", 2],
  [/(?:^|[^~])~~([^~\s](?:[^~]*[^~\s])?)~~$/, "s", 2],
  [/(?:^|[^`])`([^`]+)`$/, "code", 1],
  [/(?:^|[^*\p{L}\p{N}])\*([^*\s](?:[^*]*[^*\s])?)\*$/u, "em", 1],
  [/(?:^|[^_\p{L}\p{N}])_([^_\s](?:[^_]*[^_\s])?)_$/u, "em", 1],
];

/**
 * After a character is typed: Markdown at the start of a line turns the block into its kind ("# " or "## " a heading 2,
 * "### " a heading 3, "- " "* " "+ " a list, "1. " a numbered list, "> " a quote, "```" a code block, "---" a divider),
 * and a closing `**`, `*`, `_`, `~~` or `` ` `` marks what it closes as bold, italic, strikethrough or code. Returns
 * true when a rule ran. Never call it while an IME is composing.
 */
export function applyInputRule(root: HTMLElement): boolean {
  const range = rangeIn(root);
  if (!range || !range.collapsed || range.startContainer.nodeType !== 3) return false;
  const block = blockAt(root, range.startContainer);
  if (!block || block.localName === "pre") return false;
  const before = textBefore(block, range);
  const atRoot = block.parentElement === root;
  const inList = !!block.closest("li"), inQuote = !!block.closest("blockquote");
  const whole = visible(block.textContent);
  if (before !== null) {
    const rule = (test: boolean, run: () => void) => {
      if (!test) return false;
      deleteBefore(block, range);
      run();
      return true;
    };
    if (rule(atRoot && /^#{1,2} $/.test(before), () => setBlock(root, "h2", false))) return true;
    if (rule(atRoot && before === "### ", () => setBlock(root, "h3", false))) return true;
    if (rule(!inList && /^[-*+] $/.test(before), () => toggleList(root, "ul"))) return true;
    if (rule(!inList && /^1[.)] $/.test(before), () => toggleList(root, "ol"))) return true;
    if (rule(!inQuote && !inList && before === "> ", () => toggleQuote(root))) return true;
    if (rule(atRoot && before === "```" && whole === "```", () => setBlock(root, "pre", false))) return true;
    if (rule(atRoot && block.localName === "p" && before === "---" && whole === "---", () => insertDivider(root))) return true;
  }
  const text = range.startContainer as Text;
  if (text.parentElement?.closest("code")) return false;
  const typed = text.data.slice(0, range.startOffset);
  for (const [re, mark, d] of INLINE_RULES) {
    const m = re.exec(typed);
    if (!m) continue;
    const inner = m[1]!;
    const from = typed.length - inner.length - 2 * d;
    const doc = root.ownerDocument;
    text.replaceData(from, inner.length + 2 * d, inner);
    const r = doc.createRange();
    r.setStart(text, from);
    r.setEnd(text, from + inner.length);
    setRange(doc, r);
    toggleMark(root, mark, { on: true });
    // The caret after it, outside the mark: typing goes on plain.
    const after = rangeIn(root);
    if (after) {
      after.collapse(false);
      setRange(doc, after);
      toggleMark(root, mark, { on: false });
    }
    return true;
  }
  return false;
}
