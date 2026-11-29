import { useState } from "react";
import { Button, IconButton } from "../../src/react";
import { Menu } from "../../src/react/menu";
import "./menu.css";

export const title = "Menu";

const paths: Record<string, string[]> = {
  pencil: ["M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z", "m15 5 4 4"],
  copy: ["M8 8h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z", "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"],
  share: ["M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8", "m16 6-4-4-4 4", "M12 2v13"],
  archive: ["M3 3h18v5H3z", "M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8", "M10 12h4"],
  trash: ["M3 6h18", "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6", "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"],
  more: ["M12 12h.01", "M19 12h.01", "M5 12h.01"],
  sort: ["m3 16 4 4 4-4", "M7 20V4", "M11 4h10", "M11 8h7", "M11 12h4"],
  clock: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 6v6l4 2"],
  history: ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5", "M12 7v5l4 2"],
  az: ["m3 16 4 4 4-4", "M7 20V4", "M20 8h-5", "M15 10V6.5a2.5 2.5 0 0 1 5 0V10", "M15 14h5l-5 6h5"],
  weight: ["M12 3v18", "M3 7h18", "m6 7-3 7a3 3 0 0 0 6 0z", "m18 7-3 7a3 3 0 0 0 6 0z"],
  download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m7 10 5 5 5-5", "M12 15V3"],
  globe: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M2 12h20", "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"],
};
const Icon = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {paths[name].map((d) => <path key={d} d={d} />)}
  </svg>
);

const rows = [
  { name: "분기 보고서.pdf", meta: "파일 · 2.4MB" },
  { name: "팀 온보딩 일정", meta: "일정 · 다음 주 월요일" },
  { name: "11월 결제 내역", meta: "결제 · 12건", locked: true },
];
const sorts = { recent: "최근 수정순", oldest: "오래된 순", name: "이름순", size: "크기순" } as const;
const languages = { ko: "한국어", en: "English", ja: "日本語" } as const;
const groups = { none: "묶지 않음", date: "날짜별", owner: "담당자별" } as const;

export default function MenuPage() {
  const [sort, setSort] = useState<keyof typeof sorts>("recent");
  const [lang, setLang] = useState<keyof typeof languages>("ko");
  const [log, setLog] = useState("");

  const [mounted, setMounted] = useState(false);
  const [sidebar, setSidebar] = useState(true);
  const [preview, setPreview] = useState(false);
  const [group, setGroup] = useState<keyof typeof groups>("none");

  return (
    <div className="grid gap-8" style={{ paddingBottom: 96 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Menu</h1>
        <p className="text-text-hint">버튼을 눌러 메뉴를 엽니다. 화살표·Home·End로 옮기고, 글자를 치면 그 글자로 시작하는 항목으로 갑니다. Enter로 고르고 Esc로 닫습니다.</p>
      </header>

      <section className="grid gap-3 rounded-lg bg-surface p-5 ring" aria-labelledby="files-h">
        <div className="flex items-center gap-2">
          <h2 id="files-h" className="flex-1 text-sm font-medium text-text-hint">최근 항목</h2>
          <Menu
            data-testid="sort-menu"
            trigger={
              <Button variant="secondary" size="sm" icon={<Icon name="sort" />} data-testid="sort">
                <span key={sort} className="pg-menu-rise">{sorts[sort]}</span>
                <Menu.Chevron />
              </Button>
            }
          >
            <Menu.Label>정렬 기준</Menu.Label>
            <Menu.RadioGroup value={sort} onValueChange={(v) => setSort(v as keyof typeof sorts)}>
              <Menu.RadioItem value="recent" icon={<Icon name="clock" />}>최근 수정순</Menu.RadioItem>
              <Menu.RadioItem value="oldest" icon={<Icon name="history" />}>오래된 순</Menu.RadioItem>
              <Menu.RadioItem value="name" icon={<Icon name="az" />}>이름순</Menu.RadioItem>
              <Menu.RadioItem value="size" icon={<Icon name="weight" />}>크기순</Menu.RadioItem>
            </Menu.RadioGroup>
          </Menu>
          <Menu
            align="end"
            data-testid="export-menu"
            trigger={<Button variant="secondary" size="sm" icon={<Icon name="download" />} data-testid="export">내보내기<Menu.Chevron /></Button>}
          >
            <Menu.Item onSelect={() => setLog("내보내기 → PDF")}>PDF 문서</Menu.Item>
            <Menu.Item onSelect={() => setLog("내보내기 → CSV")}>CSV 표</Menu.Item>
            <Menu.Item onSelect={() => setLog("내보내기 → PNG")}>PNG 이미지</Menu.Item>
            <Menu.Item onSelect={() => setLog("내보내기 → 인쇄")} shortcut="⌘P">인쇄</Menu.Item>
          </Menu>
        </div>
        <ul className="pg-menu-rows grid" data-testid="rows">
          {rows.map((r, i) => (
            <li key={r.name} className="flex items-center gap-3 pr-2 pl-4" style={{ height: 48 }}>
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              <span className="text-sm text-text-hint">{r.meta}</span>
              <Menu align="end" data-testid={`row-menu-${i}`} trigger={<IconButton label={`${r.name} 동작`} icon={<Icon name="more" />} data-testid={`row-${i}`} />}>
                <Menu.Label>{r.name}</Menu.Label>
                <Menu.Item icon={<Icon name="pencil" />} shortcut="⌘E" onSelect={() => setLog(`편집 → ${r.name}`)}>편집</Menu.Item>
                <Menu.Item icon={<Icon name="copy" />} shortcut="⌘D" onSelect={() => setLog(`복제 → ${r.name}`)}>복제</Menu.Item>
                <Menu.Item icon={<Icon name="share" />} onSelect={() => setLog(`공유 → ${r.name}`)}>공유</Menu.Item>
                <Menu.Item icon={<Icon name="archive" />} disabled={r.locked} onSelect={() => setLog(`보관 → ${r.name}`)}>보관</Menu.Item>
                <Menu.Separator />
                <Menu.Item icon={<Icon name="trash" />} shortcut="⌫" tone="danger" onSelect={() => setLog(`삭제 → ${r.name}`)}>삭제</Menu.Item>
              </Menu>
            </li>
          ))}
        </ul>
        <p className="font-mono text-sm text-text-hint" style={{ minHeight: 18 }} aria-live="polite" data-testid="log">{log}</p>
      </section>

      <footer className="pg-menu-statusbar fixed right-0 bottom-0 flex items-center gap-2 bg-surface px-4">
        <span className="flex-1 text-sm text-text-hint">상태 줄 · 아래 공간이 모자라 메뉴가 위로 열립니다</span>
        <Menu
          align="end"
          data-testid="lang-menu"
          trigger={
            <Button variant="secondary" size="sm" icon={<Icon name="globe" />} data-testid="lang">
              {languages[lang]}
              <Menu.Chevron />
            </Button>
          }
        >
          <Menu.Label>언어</Menu.Label>
          <Menu.RadioGroup value={lang} onValueChange={(v) => setLang(v as keyof typeof languages)}>
            <Menu.RadioItem value="ko">한국어</Menu.RadioItem>
            <Menu.RadioItem value="en">English</Menu.RadioItem>
            <Menu.RadioItem value="ja">日本語</Menu.RadioItem>
          </Menu.RadioGroup>
        </Menu>
      </footer>
      <section className="flex flex-wrap items-center gap-2" aria-label="열림 상태">
        <Button variant="secondary" data-testid="mount-open" onClick={() => setMounted((m) => !m)}>{mounted ? "메뉴 치우기" : "열린 채로 붙이기"}</Button>
        {mounted && (
          <Menu defaultOpen data-testid="default-open" trigger={<Button variant="secondary" data-testid="default-open-trigger">알림<Menu.Chevron /></Button>}>
            <Menu.Item>모두 읽음으로 표시</Menu.Item>
            <Menu.Item>알림 설정</Menu.Item>
          </Menu>
        )}
      </section>

      <section className="grid gap-3 rounded-lg bg-surface p-5 ring" aria-labelledby="nested-h">
        <div className="flex items-center gap-2">
          {/* 보기 sits at the left, so its submenus have room toward the inline end; 더 보기 at the right edge shows the flip. */}
          <h2 id="nested-h" className="text-sm font-medium text-text-hint">체크 항목과 하위 메뉴</h2>
          <Menu data-testid="view-menu" trigger={<Button variant="secondary" size="sm" data-testid="view">보기<Menu.Chevron /></Button>}>
            <Menu.Label>표시</Menu.Label>
            <Menu.CheckboxItem checked={sidebar} onCheckedChange={setSidebar}>사이드바</Menu.CheckboxItem>
            <Menu.CheckboxItem checked={preview} onCheckedChange={setPreview}>미리 보기</Menu.CheckboxItem>
            <Menu.CheckboxItem defaultChecked closeOnSelect onCheckedChange={(v) => setLog(`알림 배지 → ${v ? "켬" : "끔"}`)}>알림 배지</Menu.CheckboxItem>
            <Menu.Separator />
            <Menu.Sub>
              <Menu.SubTrigger icon={<Icon name="share" />} data-testid="share-trigger">공유</Menu.SubTrigger>
              <Menu.SubContent data-testid="share-sub">
                <Menu.Item icon={<Icon name="copy" />} onSelect={() => setLog("공유 → 링크 복사")}>링크 복사</Menu.Item>
                <Menu.Item onSelect={() => setLog("공유 → 메일")}>메일로 보내기</Menu.Item>
                <Menu.Sub>
                  <Menu.SubTrigger data-testid="team-trigger">팀에 보내기</Menu.SubTrigger>
                  <Menu.SubContent data-testid="team-sub">
                    {["디자인 팀", "결제 팀", "고객 지원 팀"].map((t) => <Menu.Item key={t} onSelect={() => setLog(`공유 → ${t}`)}>{t}</Menu.Item>)}
                  </Menu.SubContent>
                </Menu.Sub>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Sub>
              <Menu.SubTrigger icon={<Icon name="sort" />} data-testid="group-trigger">묶어 보기</Menu.SubTrigger>
              <Menu.SubContent data-testid="group-sub">
                <Menu.RadioGroup aria-label="묶어 보기" value={group} onValueChange={(v) => setGroup(v as keyof typeof groups)}>
                  {Object.entries(groups).map(([k, v]) => <Menu.RadioItem key={k} value={k}>{v}</Menu.RadioItem>)}
                </Menu.RadioGroup>
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Separator />
            <Menu.Item onSelect={() => setLog("새 창에서 열기")}>새 창에서 열기</Menu.Item>
          </Menu>
          <span className="flex-1" />
          <Menu
            align="end"
            data-testid="edge-menu"
            trigger={<IconButton label="파일 더 보기" icon={<Icon name="more" />} data-testid="edge" />}
          >
            <Menu.Item icon={<Icon name="pencil" />} onSelect={() => setLog("이름 바꾸기")}>이름 바꾸기</Menu.Item>
            <Menu.Sub>
              <Menu.SubTrigger icon={<Icon name="archive" />} data-testid="edge-trigger">이동</Menu.SubTrigger>
              <Menu.SubContent data-testid="edge-sub">
                {["보관함", "3분기 프로젝트", "개인 폴더"].map((t) => <Menu.Item key={t} onSelect={() => setLog(`이동 → ${t}`)}>{t}</Menu.Item>)}
              </Menu.SubContent>
            </Menu.Sub>
          </Menu>
        </div>
        <p className="text-sm text-text-hint" data-testid="view-state">
          사이드바 {sidebar ? "켬" : "끔"} · 미리 보기 {preview ? "켬" : "끔"} · {groups[group]}
        </p>
        <p className="text-sm text-text-hint">하위 메뉴는 행 옆(글 방향의 끝 쪽)에 열리고, 자리가 없으면 반대쪽으로 열립니다. 오른쪽 화살표·Enter·Space로 열고 왼쪽 화살표·Esc로 닫습니다. 휴대폰에서는 메뉴 위에 새 시트로 열리고 맨 위의 ‘뒤로’ 행으로 돌아갑니다.</p>
        {/* The trigger comes first: in RTL that is the right end, with the room for the submenu to its left. */}
        <div dir="rtl" className="flex items-center gap-2" data-testid="rtl-row">
          <Menu data-testid="rtl-menu" trigger={<Button variant="secondary" size="sm" data-testid="rtl">언어와 지역<Menu.Chevron /></Button>}>
            <Menu.CheckboxItem defaultChecked>자동 번역</Menu.CheckboxItem>
            <Menu.Sub>
              <Menu.SubTrigger icon={<Icon name="globe" />} data-testid="rtl-trigger">표시 언어</Menu.SubTrigger>
              <Menu.SubContent data-testid="rtl-sub">
                {Object.values(languages).map((l) => <Menu.Item key={l} onSelect={() => setLog(`표시 언어 → ${l}`)}>{l}</Menu.Item>)}
              </Menu.SubContent>
            </Menu.Sub>
            <Menu.Item onSelect={() => setLog("시간대")}>시간대</Menu.Item>
          </Menu>
          <span className="flex-1 text-sm text-text-hint">오른쪽에서 왼쪽으로 쓰는 화면(dir="rtl"): 하위 메뉴가 왼쪽으로 열리고 화살표도 거꾸로입니다.</span>
        </div>
      </section>
    </div>
  );
}
