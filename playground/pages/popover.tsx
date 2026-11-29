import { useState, type ReactNode } from "react";
import { Button, IconButton } from "../../src/react";
import { Popover } from "../../src/react/popover";
import { Tooltip } from "../../src/react/tooltip";
import "./popover.css";

export const title = "Popover";

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const Sliders = () => <Svg><path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" /></Svg>;
const Help = () => <Svg><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01" /></Svg>;
const Search = () => <Svg><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></Svg>;
const Refresh = () => <Svg><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5" /></Svg>;
const Chevron = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-4" style={{ rotate: open ? "180deg" : "0deg", transition: "rotate var(--dur-slow) var(--ease-spring)" }}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const fields = [
  { key: "assignee", label: "담당자", hint: "사람" },
  { key: "due", label: "마감일", hint: "날짜" },
  { key: "status", label: "진행 상태", hint: "단계" },
  { key: "done", label: "완료된 작업", hint: "필터" },
  { key: "comments", label: "댓글 수", hint: "숫자", extra: true },
  { key: "files", label: "첨부 파일", hint: "숫자", extra: true },
  { key: "activity", label: "최근 활동", hint: "시각", extra: true },
] as const;
type Key = (typeof fields)[number]["key"];
const defaults: Key[] = ["assignee", "due", "status"];

const tasks = [
  { title: "랜딩 페이지 문구 다듬기", assignee: "민지", due: "11월 28일", status: "진행 중", done: false, comments: 4, files: 1, activity: "2시간 전" },
  { title: "결제 실패 알림 메일 보내기", assignee: "도윤", due: "11월 30일", status: "검토", done: false, comments: 9, files: 0, activity: "어제" },
  { title: "12월 팀 회식 장소 예약", assignee: "서연", due: "12월 2일", status: "완료", done: true, comments: 2, files: 3, activity: "3일 전" },
];

export default function PopoverPage() {
  const [shown, setShown] = useState<Key[]>(defaults);
  const [more, setMore] = useState(false);
  const toggle = (k: Key, on: boolean) => setShown((s) => (on ? [...s, k] : s.filter((x) => x !== k)));
  const visible = tasks.filter((t) => shown.includes("done") || !t.done);

  const settings = (
    <>
      {fields.filter((f) => !("extra" in f) || more).map((f, i) => (
        <label key={f.key} className="pg-popover-field flex cursor-pointer items-center gap-2.5">
          <input type="checkbox" checked={shown.includes(f.key)} onChange={(e) => toggle(f.key, e.target.checked)} data-autofocus={i === 0 || undefined} />
          {f.label}
          <small className="ml-auto font-mono text-xs text-text-hint">{f.hint}</small>
        </label>
      ))}
      <button type="button" className="pg-popover-more flex items-center gap-1.5 rounded-sm text-sm text-text-hint" aria-expanded={more} onClick={() => setMore((m) => !m)} data-testid="more">
        {more ? "추가 항목 접기" : "추가 항목 3개 더 보기"}
        <Chevron open={more} />
      </button>
    </>
  );

  // Mounted on demand, already open (defaultOpen) or driven by state (open/onOpenChange).
  const [mounted, setMounted] = useState(false);
  const [plan, setPlan] = useState(false);

  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Popover</h1>
        <p className="text-text-hint">버튼에 붙어 열리는 작은 패널. 바깥을 누르거나 Esc로 닫히고, 포커스는 버튼으로 돌아갑니다. 내용이 늘거나 줄면 높이가 부드럽게 바뀝니다.</p>
      </header>

      <section className="grid gap-3 rounded-lg bg-surface p-5 ring" aria-labelledby="tasks-h">
        <div className="flex items-center gap-1">
          <h2 id="tasks-h" className="flex-1 text-sm font-medium text-text-hint">이번 주 작업</h2>
          <Tooltip content="검색" shortcut="/"><IconButton label="검색" icon={<Search />} /></Tooltip>
          <Tooltip content="새로 고침" shortcut="⌘R"><IconButton label="새로 고침" icon={<Refresh />} /></Tooltip>
          <Popover
            title="보기 설정"
            data-testid="view-popover"
            trigger={<Tooltip content="보기 설정"><IconButton label="보기 설정" icon={<Sliders />} data-testid="view" /></Tooltip>}
            content={settings}
            footer={
              <>
                <Button variant="secondary" size="sm" onClick={() => setShown(defaults)}>기본값으로</Button>
                <span className="pg-popover-spacer flex-1" />
                <Popover.Close><Button size="sm">완료</Button></Popover.Close>
              </>
            }
          />
        </div>
        <ul className="pg-popover-list grid" data-testid="tasks">
          {visible.map((t) => (
            <li key={t.title} className="flex flex-wrap items-center gap-x-3 py-2 pl-1" style={{ minHeight: 48 }}>
              <span className="min-w-0 flex-1">{t.title}</span>
              {fields.filter((f) => f.key !== "done" && shown.includes(f.key)).map((f) => (
                <span key={f.key} className="text-sm text-text-hint">{String(t[f.key as keyof typeof t])}</span>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-1.5 rounded-lg bg-surface p-5 ring" style={{ maxWidth: 360 }} aria-labelledby="form-h">
        <h2 id="form-h" className="mb-2 text-sm font-medium text-text-hint">새 공유 링크</h2>
        <div className="flex items-center gap-0.5 text-sm font-medium">
          <label htmlFor="slug">공개 주소</label>
          <Popover
            align="start"
            title="공개 주소"
            data-testid="help-popover"
            trigger={<Tooltip content="공개 주소란?"><IconButton size="xs" label="공개 주소란?" icon={<Help />} data-testid="help" /></Tooltip>}
            content={
              <>
                <p className="text-sm text-text-hint">링크를 받은 사람이 들어오는 주소의 끝부분입니다. 한 번 공유한 뒤 바꾸면 예전 링크는 열리지 않습니다.</p>
                <ul className="mt-2 mb-0 list-disc text-sm text-text-hint" style={{ paddingLeft: 18 }}>
                  <li>영문 소문자, 숫자, 하이픈(-)만</li>
                  <li>3–48자</li>
                </ul>
                <p className="mt-2 text-sm text-text-hint">예: <code className="rounded-xs bg-surface-2 px-1 text-xs text-text">/s/spring-offsite</code></p>
              </>
            }
          />
        </div>
        <input id="slug" defaultValue="spring-offsite" autoComplete="off" className="field-control" />
        <span className="text-sm text-text-hint">링크 주소와 미리보기 제목에 쓰입니다.</span>
      </section>
      <section className="flex flex-wrap items-center gap-2" aria-label="열림 상태">
        <Button variant="secondary" data-testid="mount-open" onClick={() => setMounted((m) => !m)}>{mounted ? "팝오버 치우기" : "열린 채로 붙이기"}</Button>
        {mounted && (
          <Popover defaultOpen title="오늘 일정" data-testid="default-open" trigger={<Button variant="secondary" data-testid="default-open-trigger">오늘 일정</Button>} content={<p className="text-sm text-text-hint">오후 3시 디자인 리뷰, 6시 팀 저녁.</p>} />
        )}
        <Popover
          open={plan}
          onOpenChange={setPlan}
          title="요금제"
          data-testid="controlled"
          trigger={<Button variant="secondary" data-testid="controlled-trigger">요금제</Button>}
          content={<p className="text-sm text-text-hint">팀 요금제는 다음 결제일부터 바뀝니다.</p>}
        />
        <span className="text-sm text-text-hint" data-testid="controlled-state">{plan ? "열림" : "닫힘"}</span>
      </section>
      <Placement />
    </div>
  );
}

// Placement: every side × align, with an arrow (or without), and one in right-to-left text. Test ids pp-<side>-<align>
// on the triggers, pp-<side>-<align>-panel on the panels.
const sides = [["top", "위"], ["bottom", "아래"], ["start", "시작 쪽"], ["end", "끝 쪽"]] as const;
const aligns = [["start", "시작"], ["center", "가운데"], ["end", "끝"]] as const;
const notes = ["오후 3시 디자인 리뷰", "결제 수단을 바꾸면 다음 달부터 적용됩니다", "알림은 평일 9시부터 6시까지만", "첨부 파일은 25MB까지"];

function Placement() {
  const [arrow, setArrow] = useState(true);
  return (
    <section className="grid gap-4 rounded-lg bg-surface p-5 ring" aria-labelledby="placement-h">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="placement-h" className="flex-1 text-sm font-medium text-text-hint">배치 · side × align</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={arrow} onChange={(e) => setArrow(e.target.checked)} data-testid="pp-arrow" />
          화살표
        </label>
      </div>
      <div className="mx-auto grid w-full max-w-md grid-cols-3 gap-2">
        {sides.map(([side, sideLabel], i) =>
          aligns.map(([align, alignLabel]) => (
            <Popover
              key={`${side}-${align}`}
              side={side}
              align={align}
              arrow={arrow}
              aria-label={`${sideLabel} · ${alignLabel}`}
              className="pg-popover-narrow"
              data-testid={`pp-${side}-${align}-panel`}
              trigger={<Button size="sm" variant="secondary" data-testid={`pp-${side}-${align}`}>{sideLabel} · {alignLabel}</Button>}
              content={<p className="text-sm text-text-hint">{notes[i]}</p>}
            />
          )),
        )}
      </div>
      <div dir="rtl" className="flex justify-center">
        <Popover
          side="end"
          align="center"
          arrow={arrow}
          aria-label="오른쪽에서 왼쪽으로"
          className="pg-popover-narrow"
          data-testid="pp-rtl-panel"
          trigger={<Button size="sm" variant="secondary" data-testid="pp-rtl">끝 쪽 (RTL)</Button>}
          content={<p className="text-sm text-text-hint">오른쪽에서 왼쪽으로 쓰는 글에서는 끝 쪽이 왼쪽입니다.</p>}
        />
      </div>
    </section>
  );
}
