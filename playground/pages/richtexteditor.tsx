import { useRef, useState } from "react";
import { Avatar, Button, Field, Input, RichTextEditor, sanitizeHtml, type RichTextEditorHandle } from "../../src/react";

export const title = "RichTextEditor";

const template = `<h2>회의록</h2><p><strong>일시</strong> 5월 14일 오후 2시 · <strong>참석</strong> 김하나, 이도윤</p><h3>결정한 것</h3><ol><li><p>배포는 목요일로 옮긴다</p></li><li><p>결제 화면 문구를 다시 쓴다</p><ul><li><p>초안은 <a href="https://example.com/doc">공유 문서</a>에</p></li></ul></li></ol><blockquote><p>다음 회의 전까지 각자 맡은 부분을 정리해 온다.</p></blockquote><pre><code>npm run release -- --tag next</code></pre>`;

type Comment = { id: number; who: string; html: string };

export default function RichTextEditorPage() {
  // ---- A post: title + body in a form ----
  const [sent, setSent] = useState<{ title: string; body: string } | null>(null);

  // ---- Comments: a compact editor that sends and clears ----
  const [comments, setComments] = useState<Comment[]>([
    { id: 1, who: "김하나", html: "<p>좋아요. <strong>목요일</strong>이면 QA 일정도 맞습니다.</p>" },
  ]);
  const [draft, setDraft] = useState("");
  const comment = useRef<RichTextEditorHandle>(null);
  const send = () => {
    if (!draft) return;
    setComments((c) => [...c, { id: Date.now(), who: "나", html: draft }]);
    setDraft("");
    comment.current?.focus();
  };

  // ---- Controlled: the value, a template, and a read-only view of the same HTML ----
  const [doc, setDoc] = useState("<p>여기에 쓰면 오른쪽이 따라옵니다.</p>");

  return (
    <div className="grid gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">RichTextEditor</h1>
        <p className="text-text-hint">문단·제목·목록·인용·코드와 굵게·기울임·링크. Markdown처럼 써도 바뀌고(## · - · 1. · &gt; · **굵게**), 붙여 넣은 HTML은 허용 목록으로 정리됩니다. 한글을 조합하는 동안에는 규칙과 단축키가 동작하지 않습니다.</p>
      </header>
      <section className="grid gap-3" aria-labelledby="h-post">
        <h2 id="h-post" className="text-title font-semibold">새 글</h2>
        <form
          className="grid gap-4 rounded-lg bg-surface p-5 ring"
          data-testid="post-form"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            setSent({ title: String(data.get("title")), body: String(data.get("body")) });
          }}
          onReset={() => setSent(null)}
        >
          <Field label="제목" required>
            <Input name="title" defaultValue="이번 주 배포 정리" />
          </Field>
          <Field label="본문" required description="## 제목, - 목록, **굵게** 처럼 Markdown으로도 쓸 수 있습니다.">
            <RichTextEditor name="body" maxLength={2000} placeholder="무엇을 바꿨는지 적어 주세요" minHeight={180} maxHeight={420} data-testid="post-editor" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="reset" variant="transparent" data-testid="post-reset">처음으로</Button>
            <Button type="submit" variant="primary" data-testid="post-submit">올리기</Button>
          </div>
        </form>
        {sent && (
          <div className="grid gap-2 text-sm" data-testid="post-output">
            <p className="font-semibold">{sent.title}</p>
            <code className="block overflow-x-auto rounded-md bg-surface-1 p-3">{sent.body}</code>
          </div>
        )}
      </section>

      <section className="grid gap-3" aria-labelledby="h-comments">
        <h2 id="h-comments" className="text-title font-semibold">댓글</h2>
        <ul className="grid gap-3" data-testid="comments">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar name={c.who} size="sm" />
              <div className="grid gap-1">
                <span className="text-sm font-semibold">{c.who}</span>
                {/* Stored HTML is shown through the same allowlist the editor uses. */}
                <div className="rte-content" style={{ padding: 0, minHeight: 0 }} dangerouslySetInnerHTML={{ __html: sanitizeHtml(c.html) }} />
              </div>
            </li>
          ))}
        </ul>
        <RichTextEditor
          aria-label="댓글"
          handleRef={comment}
          value={draft}
          onValueChange={setDraft}
          tools={["bold", "italic", "code", "link", "|", "bulletList"]}
          toolbarEnd={<Button size="sm" variant="primary" onMouseDown={(e) => e.preventDefault()} onClick={send} disabled={!draft} data-testid="comment-send">댓글 달기</Button>}
          placeholder="댓글 쓰기"
          minHeight={64}
          data-testid="comment-editor"
        />
      </section>

      <section className="grid gap-3" aria-labelledby="h-live">
        <h2 id="h-live" className="text-title font-semibold">값 제어와 읽기 전용</h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setDoc(template)} data-testid="template">회의록 양식 넣기</Button>
          <Button size="sm" variant="transparent" onClick={() => setDoc("")} data-testid="clear">비우기</Button>
        </div>
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
          <RichTextEditor aria-label="회의록" value={doc} onValueChange={setDoc} minHeight={240} data-testid="controlled-editor" />
          <RichTextEditor aria-label="회의록 미리 보기" value={doc} readOnly data-testid="readonly" />
        </div>
        <output className="block overflow-x-auto rounded-md bg-surface-1 p-3 font-mono text-xs" data-testid="live-html">{doc}</output>
      </section>
    </div>
  );
}
