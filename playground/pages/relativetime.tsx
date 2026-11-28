import { useState } from "react";
import { Avatar } from "../../src/react/avatar";
import { Button } from "../../src/react/button";
import { RelativeTime, formatRelative } from "../../src/react/relativetime";

export const title = "RelativeTime";

const card = "grid gap-4 rounded-lg bg-surface p-5 ring";
const S = 1000, M = 60 * S, H = 60 * M, D = 24 * H;
// Fixed when the page loads, so every list reads from the same moment.
const T0 = Date.now();

const notifications = [
  { who: "이서연", what: "결제가 완료되었습니다 · 프로 요금제", at: T0 - 20 * S },
  { who: "김민수", what: "‘3분기 로드맵’에 댓글을 남겼습니다", at: T0 - 3 * M },
  { who: "박지훈", what: "팀 일정 ‘디자인 리뷰’를 바꿨습니다", at: T0 - 5 * H },
  { who: "최유진", what: "파일 report.pdf를 공유했습니다", at: T0 - 26 * H },
  { who: "정하늘", what: "프로젝트 ‘앱 리뉴얼’에 초대했습니다", at: T0 - 9 * D },
  { who: "Alex Kim", what: "청구서 #2026-10을 보냈습니다", at: T0 - 45 * D },
];

const files = [
  { name: "회의록_11월.docx", at: T0 - 40 * M },
  { name: "예산안_v3.xlsx", at: T0 - 3 * D },
  { name: "브랜드_가이드.pdf", at: T0 - 20 * D },
  { name: "계약서_스캔.png", at: T0 - 400 * D },
];

const schedule = [
  { what: "결제 카드 만료 알림", at: T0 + 30 * S },
  { what: "주간 팀 회의", at: T0 + 2 * H },
  { what: "디자인 리뷰", at: T0 + 26 * H },
  { what: "분기 보고서 마감", at: T0 + 12 * D },
];

export default function RelativeTimePage() {
  const [comments, setComments] = useState([{ text: "좋아요, 이대로 진행해요.", at: T0 - 2 * M }]);
  const [locale, setLocale] = useState("ko-KR");
  return (
    <div className="grid gap-8" style={{ maxWidth: 720 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">RelativeTime</h1>
        <p className="text-text-hint">
          “방금”, “3분 전”, “어제”처럼 지난(또는 남은) 시간을 말하는 <code>&lt;time&gt;</code>. 마우스를 올리면 전체 날짜가 보이고, 모든 인스턴스가 타이머 하나를 나눠 쓰며 저절로
          갱신됩니다. 서버 렌더링과 하이드레이션은 props만으로 정해지는 같은 HTML을 그리고, 그 뒤에 브라우저의 시계·시간대·언어로 바뀝니다.
        </p>
      </header>

      <section className={card} aria-labelledby="noti-h">
        <h2 id="noti-h" className="text-sm font-medium text-text-hint">알림</h2>
        <ul className="grid list-none gap-3 p-0" data-testid="notifications">
          {notifications.map((n) => (
            <li key={n.what} className="flex items-center gap-3">
              <Avatar name={n.who} size="sm" />
              <p className="flex-1 min-w-0 truncate text-sm"><b className="font-medium">{n.who}</b> {n.what}</p>
              <RelativeTime date={n.at} className="text-sm text-text-hint" />
            </li>
          ))}
        </ul>
      </section>

      <section className={card} aria-labelledby="comments-h">
        <div className="flex items-center justify-between gap-4">
          <h2 id="comments-h" className="text-sm font-medium text-text-hint">댓글 · 실시간 갱신</h2>
          <Button size="sm" variant="secondary" onClick={() => setComments((c) => [...c, { text: `확인했습니다 (${c.length}번째)`, at: Date.now() }])}>댓글 달기</Button>
        </div>
        <ul className="grid list-none gap-2 p-0" data-testid="comments">
          {comments.map((c) => (
            <li key={c.at} className="flex items-baseline justify-between gap-3 text-sm">
              <span>{c.text}</span>
              <RelativeTime date={c.at} className="text-xs text-text-hint" />
            </li>
          ))}
        </ul>
      </section>

      <section className={card} aria-labelledby="files-h">
        <h2 id="files-h" className="text-sm font-medium text-text-hint">파일 · 일주일이 지나면 날짜로</h2>
        <ul className="grid list-none gap-2 p-0" data-testid="files">
          {files.map((f) => (
            <li key={f.name} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-mono">{f.name}</span>
              <RelativeTime date={f.at} threshold={7 * D} className="text-text-hint" />
            </li>
          ))}
        </ul>
      </section>

      <section className={card} aria-labelledby="schedule-h">
        <h2 id="schedule-h" className="text-sm font-medium text-text-hint">다가오는 일정</h2>
        <ul className="grid list-none gap-2 p-0" data-testid="schedule">
          {schedule.map((s) => (
            <li key={s.what} className="flex items-baseline justify-between gap-3 text-sm">
              <span>{s.what}</span>
              <RelativeTime date={s.at} numeric="always" className="text-text-hint" />
            </li>
          ))}
        </ul>
      </section>

      <section className={card} aria-labelledby="locale-h">
        <div className="flex items-center justify-between gap-4">
          <h2 id="locale-h" className="text-sm font-medium text-text-hint">언어</h2>
          <select className="field-control control-sm" style={{ width: "auto" }} aria-label="언어" value={locale} onChange={(e) => setLocale(e.target.value)} data-testid="locale">
            <option value="ko-KR">한국어</option>
            <option value="en-US">English</option>
            <option value="ja-JP">日本語</option>
          </select>
        </div>
        <dl className="grid gap-2 text-sm" style={{ gridTemplateColumns: "auto 1fr" }} data-testid="locales">
          {[20 * S, 3 * M, 5 * H, D, 9 * D, 400 * D].map((ms) => (
            <div key={ms} className="contents">
              <dt className="font-mono text-text-hint">{formatRelative(T0 - ms, T0, "ko-KR", { numeric: "always" })}</dt>
              <dd><RelativeTime date={T0 - ms} locale={locale} /></dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
