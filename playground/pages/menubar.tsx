import { useState } from "react";
import { Menu } from "../../src/react/menu";
import { Menubar } from "../../src/react/menubar";

export const title = "Menubar";

const zooms = { "75": "75%", "100": "100%", "125": "125%" } as const;

export default function MenubarPage() {
  const [log, setLog] = useState("");
  const [ruler, setRuler] = useState(true);
  const [outline, setOutline] = useState(false);
  const [zoom, setZoom] = useState<keyof typeof zooms>("100");
  const run = (what: string) => () => setLog(what);

  return (
    <div className="grid max-w-3xl gap-8" style={{ paddingBottom: 160 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Menubar</h1>
        <p className="text-text-hint">편집기 위쪽의 파일·편집·보기 막대입니다. 버튼마다 Menu가 열리고, 하나가 열려 있으면 ←/→나 포인터로 옆 메뉴로 바로 옮겨 갑니다.</p>
      </header>

      <section className="grid gap-3 rounded-lg bg-surface p-5 ring" aria-labelledby="h-doc">
        <h2 id="h-doc" className="text-base font-semibold">문서 편집기</h2>
        <Menubar aria-label="문서 편집기" data-testid="editor">
          <Menubar.Menu label="파일" data-testid="menu-file">
            <Menu.Item shortcut="⌘N" onSelect={run("새 문서")}>새 문서</Menu.Item>
            <Menu.Item shortcut="⌘O" onSelect={run("열기")}>열기…</Menu.Item>
            <Menu.Sub>
              <Menu.SubTrigger>최근 파일</Menu.SubTrigger>
              <Menu.SubContent data-testid="menu-recent">
                <Menu.Item onSelect={run("분기 보고서.pdf")}>분기 보고서.pdf</Menu.Item>
                <Menu.Item onSelect={run("팀 온보딩 일정.md")}>팀 온보딩 일정.md</Menu.Item>
                <Menu.Item onSelect={run("11월 결제 내역.xlsx")}>11월 결제 내역.xlsx</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Separator />
            <Menu.Item shortcut="⌘S" onSelect={run("저장")}>저장</Menu.Item>
            <Menu.Item disabled>PDF로 내보내기</Menu.Item>
          </Menubar.Menu>
          <Menubar.Menu label="편집" data-testid="menu-edit">
            <Menu.Item shortcut="⌘Z" onSelect={run("실행 취소")}>실행 취소</Menu.Item>
            <Menu.Item shortcut="⇧⌘Z" onSelect={run("다시 실행")}>다시 실행</Menu.Item>
            <Menu.Separator />
            <Menu.Item shortcut="⌘X" onSelect={run("잘라내기")}>잘라내기</Menu.Item>
            <Menu.Item shortcut="⌘C" onSelect={run("복사")}>복사</Menu.Item>
            <Menu.Item shortcut="⌘V" onSelect={run("붙여넣기")}>붙여넣기</Menu.Item>
          </Menubar.Menu>
          <Menubar.Menu label="보기" data-testid="menu-view">
            <Menu.CheckboxItem checked={ruler} onCheckedChange={setRuler}>눈금자</Menu.CheckboxItem>
            <Menu.CheckboxItem checked={outline} onCheckedChange={setOutline}>개요 보기</Menu.CheckboxItem>
            <Menu.Separator />
            <Menu.Label>확대</Menu.Label>
            <Menu.RadioGroup value={zoom} onValueChange={(v) => setZoom(v as keyof typeof zooms)}>
              {Object.entries(zooms).map(([k, v]) => <Menu.RadioItem key={k} value={k} closeOnSelect={false}>{v}</Menu.RadioItem>)}
            </Menu.RadioGroup>
          </Menubar.Menu>
          <Menubar.Menu label="공유" disabled>
            <Menu.Item>링크 복사</Menu.Item>
          </Menubar.Menu>
          <Menubar.Menu label="도움말" data-testid="menu-help">
            <Menu.Item onSelect={run("단축키")}>단축키</Menu.Item>
            <Menu.Item onSelect={run("새 소식")}>새 소식</Menu.Item>
          </Menubar.Menu>
        </Menubar>
        <p className="text-sm text-text-hint">
          마지막 동작: <span data-testid="menubar-log">{log || "없음"}</span> · 눈금자 {ruler ? "켬" : "끔"} · 개요 {outline ? "켬" : "끔"} · 확대 <span data-testid="menubar-zoom">{zooms[zoom]}</span>
        </p>
      </section>

      <section className="grid gap-3 rounded-lg bg-surface p-5 ring" aria-labelledby="h-proj">
        <h2 id="h-proj" className="text-base font-semibold">프로젝트 관리</h2>
        <Menubar aria-label="프로젝트" data-testid="project">
          <Menubar.Menu label="프로젝트">
            <Menu.Item onSelect={run("새 프로젝트")}>새 프로젝트</Menu.Item>
            <Menu.Item onSelect={run("보관함")}>보관함</Menu.Item>
          </Menubar.Menu>
          <Menubar.Menu label="팀">
            <Menu.Item onSelect={run("팀원 초대")}>팀원 초대</Menu.Item>
            <Menu.Item onSelect={run("권한")}>권한 관리</Menu.Item>
          </Menubar.Menu>
          <Menubar.Menu label="결제">
            <Menu.Item onSelect={run("청구서")}>청구서</Menu.Item>
            <Menu.Item tone="danger" onSelect={run("구독 해지")}>구독 해지</Menu.Item>
          </Menubar.Menu>
        </Menubar>
      </section>
    </div>
  );
}
