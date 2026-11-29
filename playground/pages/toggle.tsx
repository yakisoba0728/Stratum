import { useState, type FormEvent, type ReactNode } from "react";
import { Button, IconButton, Input, Menu, Toggle, ToggleGroup, Toolbar } from "../../src/react";

export const title = "Toggle · ToggleGroup · Toolbar";

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const I = {
  bold: icon(<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" />),
  italic: icon(<><path d="M19 4h-9" /><path d="M14 20H5" /><path d="M15 4 9 20" /></>),
  underline: icon(<><path d="M6 4v6a6 6 0 0 0 12 0V4" /><path d="M4 20h16" /></>),
  left: icon(<><path d="M21 6H3" /><path d="M15 12H3" /><path d="M17 18H3" /></>),
  center: icon(<><path d="M21 6H3" /><path d="M17 12H7" /><path d="M19 18H5" /></>),
  right: icon(<><path d="M21 6H3" /><path d="M21 12H9" /><path d="M21 18H7" /></>),
  justify: icon(<><path d="M3 6h18" /><path d="M3 12h18" /><path d="M3 18h18" /></>),
  list: icon(<><path d="M8 6h13" /><path d="M8 12h13" /><path d="M8 18h13" /><path d="M3 6h.01" /><path d="M3 12h.01" /><path d="M3 18h.01" /></>),
  grid: icon(<><rect width="7" height="7" x="3" y="3" rx="1" /><rect width="7" height="7" x="14" y="3" rx="1" /><rect width="7" height="7" x="14" y="14" rx="1" /><rect width="7" height="7" x="3" y="14" rx="1" /></>),
  board: icon(<><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M9 3v18" /><path d="M15 3v18" /></>),
  pin: icon(<><path d="M12 17v5" /><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" /></>),
  bell: icon(<><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" /></>),
  link: icon(<><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></>),
  undo: icon(<><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>),
  redo: icon(<><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></>),
  pen: icon(<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />),
  eraser: icon(<><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" /><path d="M22 21H7" /><path d="m5 11 9 9" /></>),
  shapes: icon(<><circle cx="7" cy="7" r="4" /><rect x="13" y="13" width="8" height="8" rx="1" /></>),
};

const label = { left: "왼쪽", center: "가운데", right: "오른쪽", justify: "양쪽" } as const;

export default function TogglePage() {
  const [pinned, setPinned] = useState(false);
  const [align, setAlign] = useState<string | null>("left");
  const [view, setView] = useState<string | null>("grid");
  const [format, setFormat] = useState<string[]>(["bold"]);
  const [submitted, setSubmitted] = useState("");
  const [saved, setSaved] = useState(0);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitted(new FormData(e.currentTarget).getAll("channel").join(", ") || "없음");
  };
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Toggle · ToggleGroup · Toolbar</h1>
        <p className="text-text-hint">
          눌린 상태가 남는 버튼(<code className="code">aria-pressed</code>), 그 묶음(하나만 고르면 배경이 미끄러짐), 그리고 Tab 정거장 하나에 화살표로 오가는 도구 모음.
        </p>
      </header>

      <section className="grid gap-3" aria-label="Toggle">
        <h2 className="text-title font-semibold">Toggle</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Toggle icon={I.pin} pressed={pinned} onPressedChange={setPinned} data-testid="pin">고정</Toggle>
          <Toggle size="sm" icon={I.bell}>알림 끄기</Toggle>
          <Toggle size="xs">작게</Toggle>
          <Toggle icon={I.bold} label="굵게" data-testid="toggle-icon" />
          <Toggle icon={I.italic} label="기울임 (크게)" size="md" />
          <Toggle icon={I.underline} label="밑줄 (작게)" size="xs" defaultPressed />
          <Toggle disabled>비활성</Toggle>
          <Toggle disabled defaultPressed>눌린 비활성</Toggle>
        </div>
        <p className="text-sm text-text-hint" data-testid="pin-state">{pinned ? "목록 위에 고정됨" : "고정 안 됨"}</p>
      </section>

      <section className="grid gap-4" aria-label="ToggleGroup">
        <h2 className="text-title font-semibold">ToggleGroup</h2>
        <div className="flex flex-wrap items-center gap-6">
          <ToggleGroup type="single" aria-label="문단 정렬" value={align} onValueChange={setAlign} data-testid="align">
            {(Object.keys(label) as (keyof typeof label)[]).map((k) => (
              <ToggleGroup.Item key={k} value={k} icon={I[k]} label={`${label[k]} 정렬`} />
            ))}
          </ToggleGroup>
          <ToggleGroup type="single" aria-label="보기" value={view} onValueChange={setView} deselectable={false} size="md" data-testid="view">
            <ToggleGroup.Item value="list" icon={I.list}>목록</ToggleGroup.Item>
            <ToggleGroup.Item value="grid" icon={I.grid}>격자</ToggleGroup.Item>
            <ToggleGroup.Item value="board" icon={I.board}>보드에서 보기</ToggleGroup.Item>
            <ToggleGroup.Item value="calendar" disabled>달력</ToggleGroup.Item>
          </ToggleGroup>
          <ToggleGroup type="multiple" aria-label="글자 모양" value={format} onValueChange={setFormat} data-testid="format">
            <ToggleGroup.Item value="bold" icon={I.bold} label="굵게" />
            <ToggleGroup.Item value="italic" icon={I.italic} label="기울임" />
            <ToggleGroup.Item value="underline" icon={I.underline} label="밑줄" />
          </ToggleGroup>
        </div>
        <p className="text-sm text-text-hint" data-testid="group-state">
          정렬 {align ? label[align as keyof typeof label] : "없음"} · 보기 {view} · 글자 {format.length ? format.join("+") : "보통"}
        </p>
        <div className="flex flex-wrap items-start gap-6">
          <ToggleGroup type="single" aria-label="도구" orientation="vertical" defaultValue="pen" size="xs" data-testid="vertical">
            <ToggleGroup.Item value="pen" icon={I.pen}>펜</ToggleGroup.Item>
            <ToggleGroup.Item value="eraser" icon={I.eraser}>지우개</ToggleGroup.Item>
            <ToggleGroup.Item value="shapes" icon={I.shapes}>도형</ToggleGroup.Item>
          </ToggleGroup>
          <form className="grid gap-2" onSubmit={submit} data-testid="channels-form">
            <ToggleGroup type="multiple" aria-label="알림 받을 곳" name="channel" defaultValue={["mail"]} size="sm">
              <ToggleGroup.Item value="mail">메일</ToggleGroup.Item>
              <ToggleGroup.Item value="push">푸시</ToggleGroup.Item>
              <ToggleGroup.Item value="sms">문자</ToggleGroup.Item>
            </ToggleGroup>
            <div className="flex gap-2">
              <Button size="sm" type="submit">저장</Button>
              <Button size="sm" type="reset" variant="secondary">되돌리기</Button>
            </div>
            <p className="text-sm text-text-hint" data-testid="submitted">보낸 값: {submitted || "—"}</p>
          </form>
        </div>
      </section>

      <section className="grid gap-4" aria-label="Toolbar">
        <h2 className="text-title font-semibold">Toolbar</h2>
        <Toolbar aria-label="문서 서식" data-testid="toolbar">
          <Toolbar.Group aria-label="되돌리기">
            <IconButton icon={I.undo} label="실행 취소" />
            <IconButton icon={I.redo} label="다시 실행" disabled />
          </Toolbar.Group>
          <Toolbar.Separator />
          <ToggleGroup type="multiple" aria-label="글자 모양" defaultValue={["italic"]} data-testid="tb-format">
            <ToggleGroup.Item value="bold" icon={I.bold} label="굵게" />
            <ToggleGroup.Item value="italic" icon={I.italic} label="기울임" />
            <ToggleGroup.Item value="underline" icon={I.underline} label="밑줄" />
          </ToggleGroup>
          <Toolbar.Separator />
          <ToggleGroup type="single" aria-label="문단 정렬" defaultValue="left" data-testid="tb-align">
            {(Object.keys(label) as (keyof typeof label)[]).map((k) => (
              <ToggleGroup.Item key={k} value={k} icon={I[k]} label={`${label[k]} 정렬`} />
            ))}
          </ToggleGroup>
          <Toolbar.Separator />
          <Toggle icon={I.link} label="링크" />
          <Menu trigger={<Button variant="transparent" size="sm" data-testid="tb-menu">글꼴<Menu.Chevron /></Button>}>
            <Menu.Item>Pretendard</Menu.Item>
            <Menu.Item>고정폭</Menu.Item>
          </Menu>
          <Input size="sm" aria-label="찾기" placeholder="찾기" data-testid="tb-find" style={{ width: 140 }} />
          <Button size="sm" onClick={() => setSaved((n) => n + 1)} data-testid="tb-save">저장</Button>
        </Toolbar>
        <p className="text-sm text-text-hint" data-testid="saved">저장 {saved}번</p>
        <Toolbar aria-label="그리기 도구" orientation="vertical" data-testid="toolbar-vertical">
          <ToggleGroup type="single" aria-label="도구" orientation="vertical" defaultValue="pen">
            <ToggleGroup.Item value="pen" icon={I.pen} label="펜" />
            <ToggleGroup.Item value="eraser" icon={I.eraser} label="지우개" />
            <ToggleGroup.Item value="shapes" icon={I.shapes} label="도형" />
          </ToggleGroup>
          <Toolbar.Separator />
          <IconButton icon={I.undo} label="실행 취소" />
        </Toolbar>
      </section>
    </div>
  );
}
