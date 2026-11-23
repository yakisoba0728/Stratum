import { useState } from "react";
import "../../src/css/components/contextmenu.css";
import { ContextMenu } from "../../src/react/contextmenu";

export const title = "ContextMenu";

const paths: Record<string, string[]> = {
  open: ["M15 3h6v6", "M10 14 21 3", "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"],
  pencil: ["M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z", "m15 5 4 4"],
  copy: ["M8 8h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z", "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"],
  share: ["M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8", "m16 6-4-4-4 4", "M12 2v13"],
  trash: ["M3 6h18", "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6", "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"],
  plus: ["M5 12h14", "M12 5v14"],
};
const Icon = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {paths[name].map((d) => <path key={d} d={d} />)}
  </svg>
);

const files = [
  { name: "3분기 매출 보고서.pdf", meta: "2.4MB · 김하늘" },
  { name: "팀 워크숍 사진.zip", meta: "184MB · 이도윤" },
  { name: "고객 인터뷰 메모.docx", meta: "96KB · 박서연" },
  { name: "신규 기능 일정표.xlsx", meta: "310KB · 최지우" },
];
const views = { grid: "격자", list: "목록", compact: "촘촘하게" } as const;

export default function ContextMenuPage() {
  const [log, setLog] = useState("");
  const [current, setCurrent] = useState(0);
  const [view, setView] = useState<keyof typeof views>("list");

  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">ContextMenu</h1>
        <p className="text-text-hint">항목을 오른쪽 클릭하거나(터치는 길게 누르기), 포커스한 뒤 Shift+F10·메뉴 키를 누르면 그 자리에 메뉴가 열립니다. 키보드 동작은 Menu와 같습니다.</p>
      </header>

      <ContextMenu
        data-testid="file-menu"
        label="파일 메뉴"
        trigger={
          <ul
            className="grid rounded-lg bg-surface p-2 shadow-[0_0_0_1px_var(--color-line)]"
            aria-label="파일"
            data-testid="files"
            onKeyDown={(e) => {
              const n = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
              if (!n) return;
              e.preventDefault();
              const next = (current + n + files.length) % files.length;
              setCurrent(next);
              (e.currentTarget.children[next] as HTMLElement).focus();
            }}
          >
            {files.map((f, i) => (
              <li
                key={f.name}
                tabIndex={i === current ? 0 : -1}
                onFocus={() => setCurrent(i)}
                className="flex h-12 items-center gap-3 rounded-md px-3 outline-offset-[-2px] hover:bg-hover focus-visible:bg-hover"
                data-testid={`file-${i}`}
              >
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-sm text-text-hint">{f.meta}</span>
              </li>
            ))}
          </ul>
        }
      >
        <ContextMenu.Label>{files[current].name}</ContextMenu.Label>
        <ContextMenu.Item icon={<Icon name="open" />} shortcut="↵" onSelect={() => setLog(`열기 → ${files[current].name}`)}>열기</ContextMenu.Item>
        <ContextMenu.Item icon={<Icon name="pencil" />} shortcut="F2" onSelect={() => setLog(`이름 바꾸기 → ${files[current].name}`)}>이름 바꾸기</ContextMenu.Item>
        <ContextMenu.Item icon={<Icon name="copy" />} shortcut="⌘D" onSelect={() => setLog(`복제 → ${files[current].name}`)}>복제</ContextMenu.Item>
        <ContextMenu.Item icon={<Icon name="share" />} onSelect={() => setLog(`공유 → ${files[current].name}`)}>공유</ContextMenu.Item>
        <ContextMenu.Separator />
        <ContextMenu.Item icon={<Icon name="trash" />} shortcut="⌫" tone="danger" onSelect={() => setLog(`삭제 → ${files[current].name}`)}>삭제</ContextMenu.Item>
      </ContextMenu>

      <ContextMenu
        data-testid="board-menu"
        label="보드 메뉴"
        trigger={
          <div
            className="grid h-64 place-items-center rounded-lg border border-dashed border-line bg-surface-1 text-sm text-text-hint"
            data-testid="board"
            tabIndex={0}
            aria-label="일정 보드"
            role="region"
          >
            빈 곳을 오른쪽 클릭해 보세요 · 오른쪽·아래 가장자리 근처에서는 메뉴가 왼쪽·위로 열립니다
          </div>
        }
      >
        <ContextMenu.Item icon={<Icon name="plus" />} onSelect={() => setLog("새 일정")}>새 일정</ContextMenu.Item>
        <ContextMenu.Item icon={<Icon name="plus" />} onSelect={() => setLog("새 메모")}>새 메모</ContextMenu.Item>
        <ContextMenu.Separator />
        <ContextMenu.Label>보기</ContextMenu.Label>
        <ContextMenu.RadioGroup aria-label="보기" value={view} onValueChange={(v) => { setView(v as keyof typeof views); setLog(`보기 → ${views[v as keyof typeof views]}`); }}>
          {Object.entries(views).map(([k, v]) => <ContextMenu.RadioItem key={k} value={k}>{v}</ContextMenu.RadioItem>)}
        </ContextMenu.RadioGroup>
      </ContextMenu>

      <p className="min-h-[18px] font-mono text-sm text-text-hint" aria-live="polite" data-testid="log">{log}</p>
    </div>
  );
}
