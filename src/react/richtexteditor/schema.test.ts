import { describe, expect, it } from "vitest";
import { build, parse, safeHref, sanitizeHtml, textLength, toValue, ZWSP } from "./schema.js";

const clean = sanitizeHtml;
const live = (html: string) => {
  const box = document.createElement("div");
  box.appendChild(build(parse(html), document, { live: true }));
  return box.innerHTML;
};

describe("safeHref", () => {
  it("keeps http(s), mailto, tel and relative addresses", () => {
    for (const ok of ["https://x.dev/a?b#c", "http://x.dev", "mailto:a@b.c", "tel:+82101234", "/path", "page.html", "#top", "?q=1", "//cdn.x.dev/a"]) {
      expect(safeHref(ok)).toBe(ok);
    }
  });
  it("refuses script and data schemes however they are hidden", () => {
    for (const bad of [
      "javascript:alert(1)", "JAVASCRIPT:alert(1)", " javascript:alert(1)", "java\tscript:alert(1)", "java\nscript:alert(1)",
      "jav\u0000ascript:alert(1)", "\u0001javascript:alert(1)", "vbscript:msgbox", "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd", "blob:https://x.dev/1", "javascript&colon;alert(1)".replace("&colon;", ":"),
    ]) {
      expect(safeHref(bad)).toBeNull();
    }
    expect(safeHref("")).toBeNull();
    expect(safeHref("   ")).toBeNull();
    expect(safeHref(null)).toBeNull();
  });
});

describe("sanitizeHtml: what goes", () => {
  it("scripts, styles and embedded documents, with what is inside them", () => {
    expect(clean("<p>a<script>alert(1)</script>b</p>")).toBe("<p>ab</p>");
    expect(clean("<style>p{color:red}</style><p>x</p>")).toBe("<p>x</p>");
    expect(clean('<p>x<iframe src="https://evil"></iframe><object data="x"></object><embed src="x"></p>')).toBe("<p>x</p>");
    expect(clean("<template><p>hidden</p></template><p>shown</p>")).toBe("<p>shown</p>");
    expect(clean("<noscript><p>n</p></noscript><p>y</p>")).toBe("<p>y</p>");
    expect(clean('<svg><script>alert(1)</script><a href="javascript:x">s</a></svg><p>ok</p>')).toBe("<p>ok</p>");
    expect(clean("<math><mi>x</mi></math><p>ok</p>")).toBe("<p>ok</p>");
  });

  it("every event handler and other attribute", () => {
    expect(clean('<p onclick="alert(1)" class="c" id="i" style="color:red" data-x="1">t</p>')).toBe("<p>t</p>");
    expect(clean('<strong onmouseover="x()">b</strong>')).toBe("<p><strong>b</strong></p>");
    expect(clean('<a href="https://x.dev" onclick="x()" target="_blank" rel="opener" title="t">l</a>')).toBe('<p><a href="https://x.dev">l</a></p>');
    expect(clean('<img src=x onerror="alert(1)">text')).toBe("<p>text</p>");
    expect(clean('<details open ontoggle="alert(1)"><summary>s</summary>d</details>')).toBe("<p>s</p><p>d</p>");
    expect(clean('<body onload="alert(1)"><p>b</p></body>')).toBe("<p>b</p>");
  });

  it("links with unsafe addresses lose the link, keep the text", () => {
    expect(clean('<a href="javascript:alert(1)">click</a>')).toBe("<p>click</p>");
    expect(clean('<a href="  JaVaScRiPt:alert(1)">c</a>')).toBe("<p>c</p>");
    expect(clean('<a href="java&#x09;script:alert(1)">c</a>')).toBe("<p>c</p>");
    expect(clean('<a href="&#106;avascript:alert(1)">c</a>')).toBe("<p>c</p>");
    expect(clean('<a href="data:text/html;base64,PHNjcmlwdD4=">c</a>')).toBe("<p>c</p>");
    expect(clean("<a>no href</a>")).toBe("<p>no href</p>");
    expect(clean('<a href="mailto:a@b.c">m</a>')).toBe('<p><a href="mailto:a@b.c">m</a></p>');
  });

  it("form controls, media and metadata", () => {
    expect(clean('<p>a<input value="x"><button>b</button><select><option>o</option></select><textarea>t</textarea>c</p>')).toBe("<p>ac</p>");
    expect(clean('<p>a<video src="v"></video><audio src="a"></audio><canvas></canvas>b</p>')).toBe("<p>ab</p>");
    expect(clean('<meta charset="utf-8"><link rel="stylesheet" href="x"><base href="https://evil/"><title>t</title><p>p</p>')).toBe("<p>p</p>");
    expect(clean("<!-- a comment --><p>p<!-- in --></p>")).toBe("<p>p</p>");
  });

  it("is idempotent: cleaning clean HTML changes nothing", () => {
    const samples = [
      '<h1>T</h1><p>a <b>b</b> <i>c</i> <a href="/x">d</a></p><ul><li>1<ul><li>1.1</li></ul></li><li>2</li></ul><blockquote><p>q</p></blockquote><pre>x\n  y</pre><hr>',
      '<div><span style="font-weight:700">bold</span> and <span style="font-style:italic">it</span></div>',
      "<table><tr><td>a</td><td>b</td></tr></table>",
    ];
    for (const s of samples) expect(clean(clean(s))).toBe(clean(s));
  });
});

describe("sanitizeHtml: what stays, in the editor's shape", () => {
  it("marks: tags and their synonyms, in a fixed nesting order, twins joined", () => {
    expect(clean("<p><b>b</b><i>i</i><u>u</u><s>s</s><code>c</code></p>")).toBe("<p><strong>b</strong><em>i</em><u>u</u><s>s</s><code>c</code></p>");
    expect(clean("<p><strike>a</strike><del>b</del><ins>c</ins><kbd>d</kbd><cite>e</cite></p>")).toBe("<p><s>ab</s><u>c</u><code>d</code><em>e</em></p>");
    expect(clean('<p><code><a href="/x"><b>t</b></a></code></p>')).toBe('<p><a href="/x"><strong><code>t</code></strong></a></p>');
    expect(clean("<p><b>a</b><b>b</b></p>")).toBe("<p><strong>ab</strong></p>");
    expect(clean('<p><a href="/a">1</a><a href="/b">2</a></p>')).toBe('<p><a href="/a">1</a><a href="/b">2</a></p>');
  });

  it("styles from word processors become marks; Google Docs' normal-weight <b> wrapper doesn't bold", () => {
    expect(clean('<p><span style="font-weight:700">B</span><span style="font-style:italic">I</span><span style="text-decoration:underline">U</span><span style="text-decoration-line:line-through">S</span></p>')).toBe(
      "<p><strong>B</strong><em>I</em><u>U</u><s>S</s></p>",
    );
    expect(clean('<b style="font-weight:normal" id="docs-internal-guid-1"><p><span>plain</span></p></b>')).toBe("<p>plain</p>");
    expect(clean('<p><strong style="font-weight:400">n</strong></p>')).toBe("<p>n</p>");
  });

  it("headings: h1 and h2 become h2, h3 to h6 become h3", () => {
    expect(clean("<h1>a</h1><h2>b</h2><h3>c</h3><h4>d</h4><h6>e</h6>")).toBe("<h2>a</h2><h2>b</h2><h3>c</h3><h3>d</h3><h3>e</h3>");
  });

  it("blocks: divs and table cells to paragraphs, loose text to a paragraph, quotes hold paragraphs", () => {
    expect(clean("<div>a</div><div>b<div>c</div></div>")).toBe("<p>a</p><p>b</p><p>c</p>");
    expect(clean("loose <b>text</b>")).toBe("<p>loose <strong>text</strong></p>");
    expect(clean("<table><tr><th>h</th><td>a</td></tr></table>")).toBe("<p>h</p><p>a</p>");
    expect(clean("<blockquote>q<blockquote>inner</blockquote><h2>h</h2></blockquote>")).toBe("<blockquote><p>q</p><p>inner</p><p>h</p></blockquote>");
    expect(clean("<hr><p>a</p><hr/>")).toBe("<hr><p>a</p><hr>");
  });

  it("lists: items hold paragraphs and nested lists; loose content joins an item", () => {
    expect(clean("<ul><li>a</li><li>b<ol><li>c</li></ol></li></ul>")).toBe("<ul><li><p>a</p></li><li><p>b</p><ol><li><p>c</p></li></ol></li></ul>");
    expect(clean("<ol><li>a</li><ul><li>nested beside</li></ul></ol>")).toBe("<ol><li><p>a</p><ul><li><p>nested beside</p></li></ul></li></ol>");
    expect(clean("<ul>text<li>x</li></ul>")).toBe("<ul><li><p>text</p></li><li><p>x</p></li></ul>");
    expect(clean("<blockquote><ul><li>in a quote</li></ul></blockquote>")).toBe("<blockquote><p>in a quote</p></blockquote>");
  });

  it("whitespace: collapsed as a browser shows it, except in code blocks", () => {
    expect(clean("<p>  a \n\n b   </p>\n\n<p>\tc</p>")).toBe("<p>a b</p><p>c</p>");
    expect(clean("<pre>line 1\n    indented\n</pre>")).toBe("<pre><code>line 1\n    indented</code></pre>");
    expect(clean("<pre><b>x</b><br>y</pre>")).toBe("<pre><code>x\ny</code></pre>");
    expect(clean("<p>a<br>b</p>")).toBe("<p>a<br>b</p>");
  });

  it("an empty document is the empty string", () => {
    expect(clean("")).toBe("");
    expect(clean("<p></p>")).toBe("");
    expect(clean("<script>x</script>")).toBe("");
    expect(clean("   \n ")).toBe("");
  });
});

describe("the editor's own DOM (live)", () => {
  it("keeps typed whitespace and strips nothing typed; empty blocks get a line to type on", () => {
    expect(live("<p>a  b </p><p></p>")).toBe("<p>a  b </p><p><br></p>");
    expect(live("<div>browser div</div>")).toBe("<p>browser div</p>");
    expect(live('<p><span style="font-weight:bold">not from a paste</span></p>')).toBe("<p>not from a paste</p>");
  });

  it("x-unmark takes marks off its text", () => {
    expect(live('<p><strong>a<x-unmark data-marks="strong">b</x-unmark>c</strong></p>')).toBe("<p><strong>a</strong>b<strong>c</strong></p>");
    expect(live('<p><a href="/x"><em>l<x-unmark data-marks="a em">i</x-unmark></em></a></p>')).toBe('<p><a href="/x"><em>l</em></a>i</p>');
  });

  it("toValue: no zero-width spaces, no filler <br>, nothing for an empty editor", () => {
    const box = document.createElement("div");
    box.innerHTML = `<p><strong>${ZWSP}</strong>a<br></p><pre><code>x\n<br></code></pre><p><br></p>`;
    expect(toValue(box)).toBe("<p>a</p><pre><code>x\n</code></pre><p></p>");
    box.innerHTML = "<p><br></p>";
    expect(toValue(box)).toBe("");
    box.innerHTML = `<h2>a</h2><p>b${ZWSP}c</p>`;
    expect(textLength(box)).toBe(3);
  });
});
