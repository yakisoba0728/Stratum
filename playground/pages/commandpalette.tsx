import { useState, type ReactNode } from "react";
import { Button } from "../../src/react/button";
import { CommandPalette, type CommandFilter, type CommandItem, type CommandSearchContext } from "../../src/react/commandpalette";
import { useIsMac } from "../../src/react/internal/platform";

export const title = "CommandPalette";

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const Plus = () => <Svg><path d="M5 12h14M12 5v14" /></Svg>;
const File = () => <Svg><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z" /><path d="M14 2v5h6" /></Svg>;
const Calendar = () => <Svg><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></Svg>;
const User = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Svg>;
const Bell = () => <Svg><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></Svg>;
const Moon = () => <Svg><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9" /></Svg>;
const Card = () => <Svg><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></Svg>;

export default function CommandPalettePage() {
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState("");
  const mac = useIsMac();
  const say = (s: string) => () => setLog(s);
  const items: CommandItem[] = [
    { id: "new-project", label: "새 프로젝트 만들기", group: "만들기", icon: <Plus />, shortcut: "Mod+Shift+P", onSelect: say("새 프로젝트를 만들었습니다") },
    { id: "new-doc", label: "새 문서", group: "만들기", icon: <File />, shortcut: "Mod+N", keywords: ["파일", "노트"], onSelect: say("새 문서를 열었습니다") },
    { id: "new-event", label: "일정 추가", group: "만들기", icon: <Calendar />, keywords: ["캘린더", "미팅"], onSelect: say("일정을 추가했습니다") },
    { id: "go-inbox", label: "알림함으로 이동", group: "이동", icon: <Bell />, shortcut: "Alt+I", onSelect: say("알림함으로 이동") },
    { id: "go-team", label: "팀원 목록", group: "이동", icon: <User />, keywords: ["사람", "멤버"], onSelect: say("팀원 목록으로 이동") },
    { id: "go-billing", label: "결제 내역", group: "이동", icon: <Card />, description: "영수증과 다음 결제일", onSelect: say("결제 내역으로 이동") },
    { id: "theme", label: "어두운 테마로 바꾸기", group: "설정", icon: <Moon />, keywords: ["다크", "테마"], onSelect: say("테마를 바꿨습니다") },
    { id: "notify-off", label: "알림 일시 중지", group: "설정", icon: <Bell />, description: "1시간 동안 알림을 받지 않습니다", onSelect: say("알림을 멈췄습니다") },
    { id: "export", label: "데이터 내보내기", group: "설정", icon: <File />, disabled: true },
  ];

  return (
    <div className="grid gap-6" style={{ maxWidth: 640 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">CommandPalette</h1>
        <p className="text-text-hint">
          어디서든 <kbd>{mac ? "⌘K" : "Ctrl K"}</kbd>로 엽니다. 입력해 걸러 내고(초성도 됩니다: ㅇㄹ → 알림함), <kbd>↑</kbd>·<kbd>↓</kbd>로 옮겨 <kbd>Enter</kbd>로
          실행합니다. 실행한 명령은 다음에 열 때 "최근"에 먼저 나옵니다. <kbd>Esc</kbd>는 검색어를 지우고, 한 번 더 누르면 닫습니다.
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => setOpen(true)} data-testid="open">
          명령 열기 <kbd className="ml-1 text-xs text-text-hint">{mac ? "⌘K" : "Ctrl K"}</kbd>
        </Button>
        <span className="font-mono text-sm text-text-hint" aria-live="polite" data-testid="log">{log}</span>
      </div>
      <CommandPalette items={items} open={open} onOpenChange={setOpen} data-testid="palette" />
      <NestedPalette />
    </div>
  );
}

const Folder = () => <Svg><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></Svg>;
const Flag = () => <Svg><path d="M4 22V4h12l-2 4 2 4H4" /></Svg>;

const PROJECTS = ["봄 캠페인", "웹사이트 개편", "모바일 앱 2.0", "고객 설문", "연말 행사"];
const TEAMS: [string, string[]][] = [["디자인", ["김하늘", "박서연"]], ["개발", ["이준", "최민", "한결"]], ["마케팅", ["정다은"]]];
const FILES = ["보고서_11월.pdf", "회의록_주간.docx", "시안_v3.png", "예산표.xlsx", "보고서_10월.pdf", "계약서_초안.docx", "발표자료.key"];

/** A pretend server: answers after a moment, or not at all once the search moved on (the signal aborts it). */
const fetchFiles = (q: string, signal: AbortSignal) =>
  new Promise<string[]>((done, fail) => {
    const t = setTimeout(() => done(FILES.filter((f) => f.toLowerCase().includes(q.toLowerCase()))), 450);
    signal.addEventListener("abort", () => { clearTimeout(t); fail(signal.reason); });
  });

/** Prefix matches first, then word starts, then anywhere in the label or a keyword (a custom `filter`). */
const ranked: CommandFilter = (item, search) => {
  const q = search.toLowerCase(), label = item.label.toLowerCase();
  if (label.startsWith(q)) return 3;
  if (label.split(/\s+/).some((w) => w.startsWith(q))) return 2;
  return label.includes(q) || item.keywords?.some((k) => k.includes(q)) ? 1 : 0;
};

/**
 * Pages and async results: "프로젝트 열기" and "담당자 지정" open lists of their own (Backspace goes back), "파일 찾기" is a
 * page filled by the pretend server, and typing at the top also asks it for a few files.
 */
function NestedPalette() {
  const [log, setLog] = useState("");
  const say = (s: string) => () => setLog(s);
  const items: CommandItem[] = [
    { id: "projects", label: "프로젝트 열기", group: "이동", icon: <Folder />, keywords: ["project"], children: PROJECTS.map((p) => ({ id: `p:${p}`, label: p, icon: <Folder />, onSelect: say(`${p} 열기`) })) },
    { id: "files", label: "파일 찾기", group: "이동", icon: <File />, keywords: ["문서", "file"], children: [] },
    {
      id: "assign", label: "담당자 지정", group: "작업", icon: <User />,
      children: TEAMS.map(([team, people]) => ({ id: `t:${team}`, label: `${team} 팀`, group: "팀", children: people.map((m) => ({ id: `m:${m}`, label: m, icon: <User />, onSelect: say(`담당자: ${m}`) })) })),
    },
    {
      id: "priority", label: "우선순위 바꾸기", group: "작업", icon: <Flag />,
      children: ["긴급", "높음", "보통", "낮음"].map((x) => ({ id: `pr:${x}`, label: x, onSelect: say(`우선순위: ${x}`) })),
    },
    { id: "new-file", label: "새 파일 올리기", group: "작업", icon: <Plus />, onSelect: say("파일 올리기 창을 열었습니다") },
  ];
  const onSearch = async (q: string, { page, signal }: CommandSearchContext): Promise<CommandItem[]> => {
    if (page?.id !== "files" && (page || !q)) return []; // at the top only while typing; inside other pages nothing
    const found = await fetchFiles(q, signal);
    return (page ? found : found.slice(0, 3)).map((f) => ({ id: `f:${f}`, label: f, group: page ? undefined : "파일", icon: <File />, onSelect: say(`${f} 열기`) }));
  };
  return (
    <section className="grid gap-3 rounded-lg bg-surface p-5 ring" aria-labelledby="nested-h">
      <h2 id="nested-h" className="text-base font-semibold">페이지 · 비동기 검색 · 점수 함수</h2>
      <p className="text-sm text-text-hint">
        "프로젝트 열기"처럼 끝에 화살표가 있는 항목은 하위 목록으로 들어가고, 입력 앞에 경로가 붙습니다. 빈 입력에서 <kbd>⌫</kbd>나 <kbd>Esc</kbd>로
        돌아옵니다. "파일 찾기"와 위에서 입력한 검색어는 가짜 서버에 물어보며 그동안 불러오는 줄이 보입니다. 순서는 앞부분이 맞는 명령이 먼저입니다.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <CommandPalette
          label="작업 팔레트"
          placeholder="명령이나 파일 검색"
          shortcut={false}
          items={items}
          filter={ranked}
          onSearch={onSearch}
          trigger={<Button variant="secondary" data-testid="open-nested">작업 팔레트 열기</Button>}
          data-testid="nested-palette"
        />
        <span className="font-mono text-sm text-text-hint" aria-live="polite" data-testid="nested-log">{log}</span>
      </div>
    </section>
  );
}
