import { beforeEach, describe, expect, test } from "vitest";
import * as E from "./editing.js";
import { History } from "./history.js";
import { toValue, ZWSP } from "./schema.js";

let root: HTMLDivElement;
beforeEach(() => {
  root = document.createElement("div");
  root.contentEditable = "true";
  document.body.replaceChildren(root);
});

/** Loads HTML with the selection written in it: `|` a caret, `[` … `]` a selection. */
function setup(html: string) {
  root.innerHTML = html;
  const found: Record<string, { node: Node; offset: number }> = {};
  const walker = document.createTreeWalker(root, 4);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
  for (const t of texts) {
    for (let i = t.data.search(/[[\]|]/); i >= 0; i = t.data.search(/[[\]|]/)) {
      found[t.data[i]!] = { node: t, offset: i };
      t.deleteData(i, 1);
    }
  }
  const a = found["|"] ?? found["["], f = found["|"] ?? found["]"];
  if (a && f) getSelection()!.setBaseAndExtent(a.node, a.offset, f.node, f.offset);
}

/** The editor's HTML with the selection written in (`|`, `[` `]`), zero-width spaces left out. */
function show(): string {
  const sel = getSelection()!;
  const clone = root.cloneNode(true) as HTMLElement;
  const path = (n: Node) => {
    const p: number[] = [];
    for (let x = n; x !== root; x = x.parentNode!) p.unshift(Array.prototype.indexOf.call(x.parentNode!.childNodes, x));
    return p;
  };
  const put = (node: Node, offset: number, mark: string) => {
    const c = path(node).reduce<Node>((n, i) => n.childNodes[i]!, clone);
    if (c.nodeType === 3) (c as Text).insertData(offset, mark);
    else c.insertBefore(document.createTextNode(mark), c.childNodes[offset] ?? null);
  };
  if (sel.rangeCount && root.contains(sel.anchorNode)) {
    const r = sel.getRangeAt(0);
    if (r.collapsed) put(r.startContainer, r.startOffset, "|");
    else {
      put(r.endContainer, r.endOffset, "]");
      put(r.startContainer, r.startOffset, "[");
    }
  }
  return clone.innerHTML.replaceAll(ZWSP, "");
}

/** Types like a browser would: into the text node at the caret (or a new one), the caret after it. */
function type(text: string) {
  const sel = getSelection()!;
  const r = sel.getRangeAt(0);
  if (!r.collapsed) r.deleteContents();
  if (r.startContainer.nodeType === 3) {
    const t = r.startContainer as Text, at = r.startOffset;
    t.insertData(at, text);
    sel.collapse(t, at + text.length);
  } else {
    const t = document.createTextNode(text);
    r.insertNode(t);
    sel.collapse(t, text.length);
  }
}
/** Types character by character, running the input rules after each as the editor does. */
function typeWithRules(text: string) {
  for (const ch of text) {
    type(ch);
    E.cleanZwsp(root);
    E.applyInputRule(root);
  }
}
const value = () => toValue(root);

describe("marks", () => {
  test("bold goes on over a selection and comes off part of it", () => {
    setup("<p>a[bc]d</p>");
    expect(E.toggleMark(root, "strong")).toBe(true);
    expect(show()).toBe("<p>a<strong>[bc]</strong>d</p>");
    setup("<p><strong>a[bc]d</strong></p>");
    E.toggleMark(root, "strong");
    expect(show()).toBe("<p><strong>a</strong>[bc]<strong>d</strong></p>");
  });

  test("a selection only partly bold becomes all bold; one all bold loses it", () => {
    setup("<p>[a<strong>b]</strong></p>");
    E.toggleMark(root, "strong");
    expect(value()).toBe("<p><strong>ab</strong></p>");
    getSelection()!.selectAllChildren(root.firstChild!);
    E.toggleMark(root, "strong");
    expect(value()).toBe("<p>ab</p>");
  });

  test("marks across blocks, nested in the schema's order", () => {
    setup("<p>a[b</p><p>c]d</p>");
    E.toggleMark(root, "em");
    E.toggleMark(root, "strong");
    expect(value()).toBe("<p>a<strong><em>b</em></strong></p><p><strong><em>c</em></strong>d</p>");
  });

  test("at a caret, an empty mark holds what is typed next; it goes when the caret leaves", () => {
    setup("<p>ab|</p>");
    E.toggleMark(root, "strong");
    expect(root.innerHTML).toBe(`<p>ab<strong>${ZWSP}</strong></p>`);
    type("c");
    E.cleanZwsp(root);
    expect(show()).toBe("<p>ab<strong>c|</strong></p>");
    // Turned off at the caret: what follows is plain.
    E.toggleMark(root, "strong");
    type("d");
    E.cleanZwsp(root);
    expect(value()).toBe("<p>ab<strong>c</strong>d</p>");
    // An empty mark the caret left behind is dropped.
    setup("<p>ab|</p>");
    E.toggleMark(root, "em");
    getSelection()!.collapse(root.firstChild!.firstChild!, 1);
    E.cleanZwsp(root);
    expect(root.innerHTML).toBe("<p>ab</p>");
  });

  test("formats: the marks every selected character has, the block, the list, the quote", () => {
    setup("<p><strong><em>[ab]</em></strong></p>");
    let f = E.formatsAt(root, E.rangeIn(root));
    expect([...f.marks].sort()).toEqual(["em", "strong"]);
    expect(f.block).toBe("p");
    setup("<p><strong>a[b</strong><em>c]</em></p>");
    expect(E.formatsAt(root, E.rangeIn(root)).marks.size).toBe(0);
    setup('<ul><li><p><a href="https://x.dev">l|ink</a></p></li></ul>');
    f = E.formatsAt(root, E.rangeIn(root));
    expect(f.href).toBe("https://x.dev");
    expect(f.list).toBe("ul");
    setup("<blockquote><p>[a</p><p>b]</p></blockquote>");
    expect(E.formatsAt(root, E.rangeIn(root)).quote).toBe(true);
  });

  test("a link goes on, and a new address replaces the old one (no link in a link)", () => {
    setup("<p>[ab]</p>");
    E.toggleMark(root, "a", { href: "https://x.dev" });
    expect(show()).toBe('<p><a href="https://x.dev">[ab]</a></p>');
    E.toggleMark(root, "a", { on: true, href: "https://y.dev" });
    expect(value()).toBe('<p><a href="https://y.dev">ab</a></p>');
    setup('<p><a href="https://x.dev">li|nk</a> after</p>');
    expect(E.selectLink(root)).toBe(true);
    E.toggleMark(root, "a", { on: false });
    expect(value()).toBe("<p>link after</p>");
  });

  test("marks don't go into a code block", () => {
    setup("<pre><code>a[b]c</code></pre>");
    expect(E.toggleMark(root, "strong")).toBe(false);
    setup("<pre><code>a|c</code></pre>");
    expect(E.toggleMark(root, "strong")).toBe(false);
    expect(value()).toBe("<pre><code>ac</code></pre>");
  });
});

describe("blocks", () => {
  test("a heading, and the same command again for a paragraph", () => {
    setup("<p>a|b</p>");
    E.setBlock(root, "h2");
    expect(show()).toBe("<h2>a|b</h2>");
    E.setBlock(root, "h3");
    expect(show()).toBe("<h3>a|b</h3>");
    E.setBlock(root, "h3");
    expect(show()).toBe("<p>a|b</p>");
  });

  test("blocks become one code block, a line each; a code block becomes paragraphs", () => {
    setup("<p>[a</p><p>b<strong>c</strong>]</p>");
    E.setBlock(root, "pre");
    expect(value()).toBe("<pre><code>a\nbc</code></pre>");
    E.setBlock(root, "pre");
    expect(value()).toBe("<p>a</p><p>bc</p>");
  });

  test("lists: on, another type, off", () => {
    setup("<p>[a</p><p>b]</p>");
    E.toggleList(root, "ul");
    expect(value()).toBe("<ul><li><p>a</p></li><li><p>b</p></li></ul>");
    E.toggleList(root, "ol");
    expect(value()).toBe("<ol><li><p>a</p></li><li><p>b</p></li></ol>");
    E.toggleList(root, "ol");
    expect(value()).toBe("<p>a</p><p>b</p>");
  });

  test("leaving the middle item of a list splits the list", () => {
    setup("<ul><li><p>a</p></li><li><p>b|</p></li><li><p>c</p></li></ul>");
    E.toggleList(root, "ul");
    expect(show()).toBe("<ul><li><p>a</p></li></ul><p>b|</p><ul><li><p>c</p></li></ul>");
  });

  test("Tab nests an item under the one before; Shift+Tab brings it back, then out of the list", () => {
    setup("<ul><li><p>a</p></li><li><p>b|</p></li></ul>");
    expect(E.indent(root)).toBe(true);
    expect(show()).toBe("<ul><li><p>a</p><ul><li><p>b|</p></li></ul></li></ul>");
    expect(E.outdent(root)).toBe(true);
    expect(show()).toBe("<ul><li><p>a</p></li><li><p>b|</p></li></ul>");
    expect(E.outdent(root)).toBe(true);
    expect(show()).toBe("<ul><li><p>a</p></li></ul><p>b|</p>");
    // Outside a list Tab isn't the editor's.
    expect(E.indent(root)).toBe(false);
  });

  test("the first item can't nest (Tab still belongs to the list)", () => {
    setup("<ul><li><p>a|</p></li></ul>");
    expect(E.indent(root)).toBe(true);
    expect(value()).toBe("<ul><li><p>a</p></li></ul>");
  });

  test("Shift+Tab: the items after it become its children", () => {
    setup("<ul><li><p>a</p><ul><li><p>b|</p></li><li><p>c</p></li></ul></li></ul>");
    E.outdent(root);
    expect(value()).toBe("<ul><li><p>a</p></li><li><p>b</p><ul><li><p>c</p></li></ul></li></ul>");
  });

  test("quote on and off", () => {
    setup("<p>[a</p><p>b]</p>");
    E.toggleQuote(root);
    expect(value()).toBe("<blockquote><p>a</p><p>b</p></blockquote>");
    E.toggleQuote(root);
    expect(value()).toBe("<p>a</p><p>b</p>");
  });

  test("a divider after the block, the caret in a paragraph after it", () => {
    setup("<p>a|</p>");
    E.insertDivider(root);
    expect(show()).toBe("<p>a</p><hr><p>|<br></p>");
    // From an empty paragraph: the divider takes its place.
    setup("<p>a</p><p>|</p>");
    E.insertDivider(root);
    expect(show()).toBe("<p>a</p><hr><p>|<br></p>");
  });
});

describe("Enter, Shift+Enter, Backspace", () => {
  test("Enter splits the paragraph; after a heading's end comes a paragraph", () => {
    setup("<p>ab|cd</p>");
    E.splitBlock(root);
    expect(show()).toBe("<p>ab</p><p>|cd</p>");
    setup("<h2>ab|</h2>");
    E.splitBlock(root);
    expect(show()).toBe("<h2>ab</h2><p>|<br></p>");
  });

  test("Enter in a list makes the next item; in an empty item it leaves the list", () => {
    setup("<ul><li><p>a|b</p></li></ul>");
    E.splitBlock(root);
    expect(show()).toBe("<ul><li><p>a</p></li><li><p>|b</p></li></ul>");
    setup("<ul><li><p>a</p></li><li><p>|</p></li></ul>");
    E.splitBlock(root);
    expect(show()).toBe("<ul><li><p>a</p></li></ul><p>|<br></p>");
  });

  test("Enter in an empty quote line leaves the quote", () => {
    setup("<blockquote><p>a</p><p>|</p></blockquote>");
    E.splitBlock(root);
    expect(value()).toBe("<blockquote><p>a</p></blockquote><p></p>");
  });

  test("Enter in a code block adds a line; on an empty last line it leaves", () => {
    setup("<pre><code>a|</code></pre>");
    E.splitBlock(root);
    expect(value()).toBe("<pre><code>a\n</code></pre>");
    E.splitBlock(root);
    expect(value()).toBe("<pre><code>a</code></pre><p></p>");
    expect(show()).toBe("<pre><code>a</code></pre><p>|<br></p>");
  });

  test("Shift+Enter: a line break", () => {
    setup("<p>a|</p>");
    E.insertBreak(root);
    type("b");
    expect(value()).toBe("<p>a<br>b</p>");
  });

  test("Backspace at a block's start: out of the list, out of the quote, heading to paragraph, divider gone", () => {
    setup("<ul><li><p>|a</p></li></ul>");
    expect(E.joinBackward(root)).toBe(true);
    expect(show()).toBe("<p>|a</p>");
    setup("<blockquote><p>|a</p></blockquote>");
    expect(E.joinBackward(root)).toBe(true);
    expect(value()).toBe("<p>a</p>");
    setup("<h2>|a</h2>");
    expect(E.joinBackward(root)).toBe(true);
    expect(value()).toBe("<p>a</p>");
    setup("<p>x</p><hr><p>|a</p>");
    expect(E.joinBackward(root)).toBe(true);
    expect(value()).toBe("<p>x</p><p>a</p>");
    setup("<p>x</p><p>a|b</p>");
    expect(E.joinBackward(root)).toBe(false);
  });
});

describe("paste", () => {
  test("pasted HTML loses scripts, handlers and javascript: links; one paragraph goes in inline", () => {
    setup("<p>x|y</p>");
    E.insertContent(root, {
      html: '<b onclick="evil()">bold</b><script>alert(1)</script><a href="javascript:alert(1)">link</a><img src=x onerror="alert(1)">',
    });
    expect(show()).toBe("<p>x<strong>bold</strong>link|y</p>");
    expect(root.querySelector("script, img, [onclick], [onerror]")).toBeNull();
  });

  test("pasted blocks split the paragraph and go between its halves", () => {
    setup("<p>ab|cd</p>");
    E.insertContent(root, { html: "<h1>T</h1><ul><li>i</li></ul>" });
    expect(show()).toBe("<p>ab</p><h2>T</h2><ul><li><p>i</p></li></ul><p>|cd</p>");
  });

  test("plain text: a blank line is a new paragraph, a newline a line break", () => {
    setup("<p>|</p>");
    E.insertContent(root, { text: "a\n\nb\nc" });
    expect(show()).toBe("<p>a</p><p>b<br>c|</p>");
    // Pasted paragraphs join the halves of the one they land in.
    setup("<p>x|y</p>");
    E.insertContent(root, { html: "<p>1</p><p>2</p>" });
    expect(show()).toBe("<p>x1</p><p>2|y</p>");
  });

  test("into a code block only the text goes", () => {
    setup("<pre><code>x|</code></pre>");
    E.insertContent(root, { html: "<p><b>a</b></p><p>b</p>", text: "a\nb" });
    expect(value()).toBe("<pre><code>xa\nb</code></pre>");
  });

  test("a selection is replaced", () => {
    setup("<p>a[bc]d</p>");
    E.insertContent(root, { text: "X" });
    expect(show()).toBe("<p>aX|d</p>");
  });

  test("nothing safe: nothing goes in", () => {
    setup("<p>a|</p>");
    E.insertContent(root, { html: "<script>x()</script><style>p{}</style>" });
    expect(value()).toBe("<p>a</p>");
  });
});

describe("Markdown input rules", () => {
  test.each([
    ["## ", "<h2>|<br></h2>"],
    ["# ", "<h2>|<br></h2>"],
    ["### ", "<h3>|<br></h3>"],
    ["- ", "<ul><li><p>|<br></p></li></ul>"],
    ["* ", "<ul><li><p>|<br></p></li></ul>"],
    ["1. ", "<ol><li><p>|<br></p></li></ol>"],
    ["> ", "<blockquote><p>|<br></p></blockquote>"],
    ["```", "<pre><code>|<br></code></pre>"],
    ["---", "<hr><p>|<br></p>"],
  ])("%j at a line's start", (md, out) => {
    setup("<p>|</p>");
    typeWithRules(md);
    expect(show()).toBe(out);
  });

  test("a heading keeps the text typed after the rule", () => {
    setup("<p>|</p>");
    typeWithRules("## Title");
    expect(value()).toBe("<h2>Title</h2>");
  });

  test.each([
    ["**bold** x", "<p><strong>bold</strong> x</p>"],
    ["~~gone~~ x", "<p><s>gone</s> x</p>"],
    ["`code` x", "<p><code>code</code> x</p>"],
    ["*it* x", "<p><em>it</em> x</p>"],
    ["_it_ x", "<p><em>it</em> x</p>"],
    ["snake_case_name", "<p>snake_case_name</p>"],
    ["2*3*4", "<p>2*3*4</p>"],
    ["** no **", "<p>** no **</p>"],
  ])("inline %j", (md, out) => {
    setup("<p>|</p>");
    typeWithRules(md);
    expect(value()).toBe(out);
  });

  test("start-of-line rules only at a line's start, and not where the block can't be", () => {
    setup("<p>x|</p>");
    typeWithRules(" ## ");
    expect(value()).toBe("<p>x ## </p>");
    setup("<ul><li><p>|</p></li></ul>");
    typeWithRules("## - ");
    expect(value()).toBe("<ul><li><p>## - </p></li></ul>");
  });

  test("no rules in a code block", () => {
    setup("<pre><code>|</code></pre>");
    typeWithRules("**a** ## ");
    expect(value()).toBe("<pre><code>**a** ## </code></pre>");
  });
});

describe("schema upkeep", () => {
  test("needsNormalize: what a browser leaves behind", () => {
    root.innerHTML = "<p>a<strong>b</strong></p><ul><li><p>c</p></li></ul><pre><code>d</code></pre><hr>";
    expect(E.needsNormalize(root)).toBe(false);
    for (const bad of ["<div>x</div>", "<p><span>x</span></p>", "<p><b>x</b></p>", "x", "<p style='color:red'>x</p>", "<ul><li>x</li></ul>", "<p></p>", ""]) {
      root.innerHTML = bad;
      expect(E.needsNormalize(root), bad).toBe(true);
    }
  });

  test("normalize turns a browser's <div> and <b> into the schema, the caret kept", () => {
    setup("<p>a</p><div><b>b|c</b></div>");
    E.normalize(root);
    expect(show()).toBe("<p>a</p><p><strong>b|c</strong></p>");
  });

  test("offsets round-trip through history", () => {
    setup("<p>ab</p><ul><li><p>c|d</p></li></ul><p>e</p>");
    const saved = E.saveSelection(root)!;
    expect(saved.anchor).toBe(7);
    const html = root.innerHTML;
    root.innerHTML = "<p>x</p>";
    root.innerHTML = html;
    E.restoreSelection(root, saved);
    expect(show()).toBe("<p>ab</p><ul><li><p>c|d</p></li></ul><p>e</p>");
  });
});

describe("history", () => {
  const state = (html: string) => ({ html, selection: null });
  test("typing in a row is one step; a command is its own; undo and redo walk them", () => {
    const h = new History();
    h.reset(state("0"));
    h.record(state("a"), "insert", 0);
    h.record(state("ab"), "insert", 300);
    h.record(state("abc"), "insert", 600);
    h.record(state("<b>abc</b>"), "other", 700);
    expect(h.undo()?.html).toBe("abc");
    expect(h.undo()?.html).toBe("0");
    expect(h.undo()).toBeNull();
    expect(h.redo()?.html).toBe("abc");
    expect(h.redo()?.html).toBe("<b>abc</b>");
    expect(h.redo()).toBeNull();
  });

  test("a pause, a caret move or a change of kind starts a new step; a new change drops the redo", () => {
    const h = new History();
    h.reset(state("0"));
    h.record(state("a"), "insert", 0);
    h.record(state("ab"), "insert", 5000);
    h.breakRun();
    h.record(state("abc"), "insert", 5100);
    h.record(state("ab"), "delete", 5200);
    expect(h.undo()?.html).toBe("abc");
    expect(h.undo()?.html).toBe("ab");
    h.record(state("abX"), "insert", 6000);
    expect(h.canRedo).toBe(false);
    expect(h.undo()?.html).toBe("ab");
  });
});
