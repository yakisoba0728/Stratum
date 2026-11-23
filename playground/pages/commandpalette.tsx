import { useState, type ReactNode } from "react";
import "../../src/css/components/commandpalette.css";
import { Button } from "../../src/react/button";
import { CommandPalette, type CommandItem } from "../../src/react/commandpalette";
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
    <div className="grid max-w-[640px] gap-6">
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
    </div>
  );
}
