import { useState } from "react";
import { ContextMenu } from "../../src/react/contextmenu";
import "./contextmenu.css";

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
  const [remind, setRemind] = useState(true);
  const [pinned, setPinned] = useState(false);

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
            className="m-0 grid rounded-lg bg-surface p-2 ring"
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
                className="pg-contextmenu-file flex items-center gap-3 rounded-md px-3"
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
            className="flex items-center justify-center rounded-lg border border-line bg-surface-1 text-sm text-text-hint"
            style={{ height: 256, borderStyle: "dashed" }}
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
        <ContextMenu.RadioGroup value={view} onValueChange={(v) => { setView(v as keyof typeof views); setLog(`보기 → ${views[v as keyof typeof views]}`); }}>
          {Object.entries(views).map(([k, v]) => <ContextMenu.RadioItem key={k} value={k}>{v}</ContextMenu.RadioItem>)}
        </ContextMenu.RadioGroup>
      </ContextMenu>

      <p className="font-mono text-sm text-text-hint" style={{ minHeight: 18 }} aria-live="polite" data-testid="log">{log}</p>

      {/* One short row: the board above must stay near the bottom of a scrolled-down page (its edge-flip test). */}
      <div className="flex flex-wrap gap-3">
        <ContextMenu
          data-testid="event-menu"
          label="일정 메뉴"
          trigger={
            <div className="pg-contextmenu-tile flex flex-1 items-center gap-3 rounded-lg bg-surface px-4 ring" tabIndex={0} role="region" aria-label="팀 회의 일정" data-testid="event">
              <span className="min-w-0 flex-1 truncate">주간 팀 회의 · 목요일 오후 2시</span>
              <span className="text-sm text-text-hint">{[remind && "알림", pinned && "고정"].filter(Boolean).join(" · ") || "체크 항목·하위 메뉴"}</span>
            </div>
          }
        >
          <ContextMenu.CheckboxItem checked={remind} onCheckedChange={setRemind}>10분 전 알림</ContextMenu.CheckboxItem>
          <ContextMenu.CheckboxItem checked={pinned} onCheckedChange={setPinned}>맨 위에 고정</ContextMenu.CheckboxItem>
          <ContextMenu.Separator />
          <ContextMenu.Sub>
            <ContextMenu.SubTrigger icon={<Icon name="share" />} data-testid="event-share">공유</ContextMenu.SubTrigger>
            <ContextMenu.SubContent data-testid="event-share-sub">
              {["링크 복사", "캘린더 초대 보내기", "메신저로 보내기"].map((t) => <ContextMenu.Item key={t} onSelect={() => setLog(`일정 공유 → ${t}`)}>{t}</ContextMenu.Item>)}
            </ContextMenu.SubContent>
          </ContextMenu.Sub>
          <ContextMenu.Item icon={<Icon name="trash" />} tone="danger" onSelect={() => setLog("일정 삭제")}>삭제</ContextMenu.Item>
        </ContextMenu>
        <div dir="rtl" className="flex flex-1">
          <ContextMenu
            data-testid="rtl-ctx-menu"
            label="RTL 메뉴"
            trigger={
              <div className="pg-contextmenu-tile flex flex-1 items-center rounded-lg bg-surface px-4 text-sm text-text-hint ring" tabIndex={0} role="region" aria-label="오른쪽에서 왼쪽 영역" data-testid="rtl-area">
                dir="rtl": 메뉴가 누른 곳의 왼쪽으로, 하위 메뉴도 왼쪽으로 열립니다
              </div>
            }
          >
            <ContextMenu.Item onSelect={() => setLog("RTL → 열기")}>열기</ContextMenu.Item>
            <ContextMenu.Sub>
              <ContextMenu.SubTrigger data-testid="rtl-ctx-trigger">보내기</ContextMenu.SubTrigger>
              <ContextMenu.SubContent data-testid="rtl-ctx-sub">
                {["메일", "메신저"].map((t) => <ContextMenu.Item key={t} onSelect={() => setLog(`RTL 보내기 → ${t}`)}>{t}</ContextMenu.Item>)}
              </ContextMenu.SubContent>
            </ContextMenu.Sub>
          </ContextMenu>
        </div>
      </div>
    </div>
  );
}
