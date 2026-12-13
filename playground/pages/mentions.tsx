import { Fragment, useState, type ReactNode } from "react";
import { Avatar, Button, Field, Input, Mentions, parseMentions, type MentionOption } from "../../src/react";

export const title = "Mentions";

const team: MentionOption[] = [
  { value: "김하나", description: "디자인", avatar: <Avatar name="김하나" size="sm" /> },
  { value: "이도윤", description: "프론트엔드", avatar: <Avatar name="이도윤" size="sm" /> },
  { value: "박서준", description: "백엔드", avatar: <Avatar name="박서준" size="sm" /> },
  { value: "최유나", description: "QA", avatar: <Avatar name="최유나" size="sm" /> },
  { value: "정민재", description: "인프라", avatar: <Avatar name="정민재" size="sm" />, disabled: true },
];
const issues: MentionOption[] = [
  { value: "1024", label: "#1024 결제 영수증 중복 발행", textValue: "1024 결제 영수증 중복 발행", group: "열림" },
  { value: "1031", label: "#1031 설정 화면 합치기", textValue: "1031 설정 화면 합치기", group: "열림" },
  { value: "998", label: "#998 검색 느림", textValue: "998 검색 느림", group: "닫힘" },
];

// A company directory "on a server": 60 people, answered after a short delay.
const FAMILY = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임"];
const GIVEN = ["하나", "도윤", "서준", "유나", "민재", "지우"];
const directory: MentionOption[] = FAMILY.flatMap((f, i) =>
  GIVEN.map((g, j) => ({ value: `${f}${g}`, description: ["영업", "재무", "디자인", "개발", "운영"][(i + j) % 5], avatar: <Avatar name={`${f}${g}`} size="sm" /> })),
);

/** A posted comment with its mentions picked out. */
function Rendered({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const m of parseMentions(text, ["@", "#"])) {
    parts.push(text.slice(at, m.start));
    parts.push(<strong key={m.start} className="text-accent">{text.slice(m.start, m.end)}</strong>);
    at = m.end;
  }
  parts.push(text.slice(at));
  return <p className="whitespace-pre-wrap">{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</p>;
}

export default function MentionsPage() {
  // ---- Code review: people and issues ----
  const [draft, setDraft] = useState("");
  const [posted, setPosted] = useState<string[]>(["@이도윤 #1024 고친 부분 확인 부탁드려요."]);
  const [picked, setPicked] = useState<string[]>([]);
  const notify = [...new Set(parseMentions(draft, "@").map((m) => m.value))];

  // ---- Directory search ----
  const [calls, setCalls] = useState(0);
  const loadPeople = (query: string, _trigger: string, signal: AbortSignal) =>
    new Promise<MentionOption[]>((resolve, reject) => {
      setCalls((n) => n + 1);
      const timer = setTimeout(() => resolve(directory.filter((p) => p.value.includes(query) || (p.description as string).includes(query)).slice(0, 8)), 400);
      signal.addEventListener("abort", () => (clearTimeout(timer), reject(new DOMException("aborted", "AbortError"))));
    });

  // ---- A task form ----
  const [sent, setSent] = useState<string | null>(null);

  return (
    <div className="grid gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Mentions</h1>
        <p className="text-text-hint">@ 뒤에 이름을 쓰면 캐럿 아래에 사람 목록이 열리고, 쓸수록 좁혀집니다(초성도). ↑↓로 고르고 Enter·Tab으로 넣고 Esc로 닫습니다. 한글을 조합하는 동안에는 열리지 않습니다.</p>
      </header>
      <section className="grid gap-3" aria-labelledby="h-review">
        <h2 id="h-review" className="text-title font-semibold">코드 리뷰 댓글</h2>
        <ul className="grid gap-2 rounded-lg bg-surface p-4 ring" data-testid="review-posted">
          {posted.map((t, i) => (
            <li key={i}><Rendered text={t} /></li>
          ))}
        </ul>
        <Mentions
          aria-label="리뷰 댓글"
          prefix={["@", "#"]}
          options={{ "@": team, "#": issues }}
          value={draft}
          onValueChange={setDraft}
          onSelect={(o, t) => setPicked((p) => [...p, `${t}${o.value}`])}
          placeholder="@로 사람을, #로 이슈를 부르세요"
          minRows={2}
          data-testid="review"
        />
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-text-hint" data-testid="review-notify">{notify.length ? `알림 받을 사람: ${notify.join(", ")}` : "알림 받을 사람 없음"}</span>
          <Button
            size="sm"
            variant="primary"
            disabled={!draft.trim()}
            onClick={() => {
              setPosted((p) => [...p, draft]);
              setDraft("");
            }}
            data-testid="review-send"
          >
            댓글 달기
          </Button>
        </div>
        <output className="text-xs text-text-hint" data-testid="review-picked">{picked.join(" ")}</output>
      </section>

      <section className="grid gap-3" aria-labelledby="h-directory">
        <h2 id="h-directory" className="text-title font-semibold">사내 주소록에서 찾기 (서버)</h2>
        <Field label="공지 받는 사람" description="이름이나 부서로 찾습니다. 400ms 뒤에 답이 옵니다.">
          <Mentions loadOptions={loadPeople} placeholder="@김, @디자인…" minRows={2} data-testid="directory" />
        </Field>
        <output className="text-xs text-text-hint" data-testid="directory-calls">서버 요청 {calls}번</output>
      </section>

      <section className="grid gap-3" aria-labelledby="h-task">
        <h2 id="h-task" className="text-title font-semibold">작업 만들기</h2>
        <form
          className="grid gap-4 rounded-lg bg-surface p-5 ring"
          data-testid="task-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSent(String(new FormData(e.currentTarget).get("desc")));
          }}
          onReset={() => setSent(null)}
        >
          <Field label="제목" required>
            <Input name="title" defaultValue="영수증 중복 발행 고치기" />
          </Field>
          <Field label="설명" required>
            <Mentions name="desc" options={team} defaultValue="담당: " limit={140} data-testid="task-desc" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="reset" variant="transparent" data-testid="task-reset">처음으로</Button>
            <Button type="submit" variant="primary">만들기</Button>
          </div>
        </form>
        {sent !== null && <output className="text-sm" data-testid="task-output">{sent}</output>}
      </section>
    </div>
  );
}
