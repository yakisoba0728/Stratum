import { useState, type ReactNode } from "react";
import { Button, IconButton } from "../../src/react";
import { Dialog } from "../../src/react/dialog";
import { Tooltip } from "../../src/react/tooltip";
import "./tooltip.css";

export const title = "Tooltip";

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const icons = {
  bold: <Svg><path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" /></Svg>,
  italic: <Svg><path d="M19 4h-9M14 20H5M15 4 9 20" /></Svg>,
  link: <Svg><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></Svg>,
  image: <Svg><rect width="18" height="18" x="3" y="3" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21" /></Svg>,
  list: <Svg><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></Svg>,
  home: <Svg><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></Svg>,
  inbox: <Svg><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></Svg>,
  calendar: <Svg><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></Svg>,
  settings: <Svg><path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" /></Svg>,
  bell: <Svg><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" /></Svg>,
  help: <Svg><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01" /></Svg>,
  volume: <Svg><path d="M11 5 6 9H2v6h4l5 4zM15.54 8.46a5 5 0 0 1 0 7.07" /></Svg>,
  mute: <Svg><path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6" /></Svg>,
  cloud: <Svg><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" /></Svg>,
};

export default function TooltipPage() {
  const [muted, setMuted] = useState(false);
  return (
    <div className="grid gap-8" style={{ paddingBottom: 96 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Tooltip</h1>
        <p className="text-text-hint">아이콘 버튼에 마우스를 올리면 잠시 뒤 툴팁이 뜹니다. 한 번 뜬 뒤 옆 버튼으로 옮기면 기다리지 않고 미끄러져 따라옵니다. Tab으로 옮기면 바로 뜨고 Esc로 숨깁니다. 터치에서는 길게 누릅니다.</p>
      </header>

      <section className="grid gap-3 rounded-lg bg-surface p-5 ring" aria-labelledby="editor-h">
        <h2 id="editor-h" className="text-sm font-medium text-text-hint">메모 편집기</h2>
        <div className="flex items-center gap-1" role="toolbar" aria-label="서식" data-testid="toolbar">
          <Tooltip content="굵게" shortcut="⌘B"><IconButton label="굵게" icon={icons.bold} data-testid="bold" /></Tooltip>
          <Tooltip content="기울임" shortcut="⌘I"><IconButton label="기울임" icon={icons.italic} data-testid="italic" /></Tooltip>
          <Tooltip content="링크 넣기" shortcut="⌘K"><IconButton label="링크 넣기" icon={icons.link} data-testid="link" /></Tooltip>
          <Tooltip content="이미지 올리기"><IconButton label="이미지 올리기" icon={icons.image} data-testid="image" /></Tooltip>
          <Tooltip content="글머리 목록"><IconButton label="글머리 목록" icon={icons.list} data-testid="list" /></Tooltip>
          <span className="mx-1 bg-line" style={{ width: 1, height: 20 }} />
          <Tooltip content={muted ? "알림 소리 켜기" : "알림 소리 끄기"}>
            <IconButton label={muted ? "알림 소리 켜기" : "알림 소리 끄기"} icon={muted ? icons.mute : icons.volume} aria-pressed={muted} onClick={() => setMuted((m) => !m)} data-testid="mute" />
          </Tooltip>
        </div>
        <p className="rounded-md bg-surface-1 p-3 text-sm text-text-hint">다음 주 디자인 리뷰 전까지 시안 두 가지를 정리해 공유하기.</p>
      </section>

      <section className="grid gap-3 rounded-lg bg-surface p-5 ring" aria-labelledby="rails-h">
        <h2 id="rails-h" className="text-sm font-medium text-text-hint">옆으로 뜨는 툴팁</h2>
        <div className="flex items-center justify-between gap-4">
          <div className="grid gap-1 rounded-lg bg-surface-1 p-1" data-testid="left-rail">
            <Tooltip content="홈" placement="right"><IconButton label="홈" icon={icons.home} data-testid="home" /></Tooltip>
            <Tooltip content="받은 편지함" placement="right"><IconButton label="받은 편지함" icon={icons.inbox} data-testid="inbox" /></Tooltip>
            <Tooltip content="일정" placement="right"><IconButton label="일정" icon={icons.calendar} data-testid="calendar" /></Tooltip>
            <Tooltip content="환경 설정" shortcut="⌘," placement="right"><IconButton label="환경 설정" icon={icons.settings} /></Tooltip>
          </div>
          <p className="flex-1 text-center text-sm text-text-hint">왼쪽 막대는 오른쪽으로, 오른쪽 막대는 왼쪽으로 뜹니다. 화면 끝에 닿으면 반대쪽으로 뒤집힙니다.</p>
          <div className="grid gap-1 rounded-lg bg-surface-1 p-1">
            <Tooltip content="알림" placement="left"><IconButton label="알림" icon={icons.bell} data-testid="bell" /></Tooltip>
            <Tooltip content="도움말" shortcut="?" placement="left"><IconButton label="도움말" icon={icons.help} /></Tooltip>
          </div>
        </div>
      </section>

      <section className="grid gap-3 rounded-lg bg-surface p-5 ring" aria-labelledby="rich-h">
        <h2 id="rich-h" className="text-sm font-medium text-text-hint">서식 있는 내용 · 모달 안</h2>
        <div className="flex items-center gap-3">
          <Tooltip content={<><b>3명</b>이 이 문서를 보고 있습니다</>} delay={300}>
            <IconButton label="공유 상태" icon={icons.cloud} data-testid="rich" />
          </Tooltip>
          <Dialog trigger={<Button variant="secondary" data-testid="tip-dialog-open">공유 설정 열기</Button>} data-testid="tip-dialog">
            <Dialog.Body>
              <Dialog.Title>공유 설정</Dialog.Title>
              <div className="flex items-center gap-2">
                <span className="text-sm">링크가 있는 사람 모두 볼 수 있습니다</span>
                <Tooltip content="팀 밖의 사람도 링크로 열 수 있습니다. 끄면 팀원만 열 수 있습니다.">
                  <IconButton label="도움말" icon={icons.help} data-testid="dlg-anchor" />
                </Tooltip>
              </div>
            </Dialog.Body>
            <Dialog.Actions>
              {/* Focus opens on 닫기, not on the help button: a tooltip shown by keyboard focus would own the next Escape. */}
              <Dialog.Close><Button variant="secondary" data-autofocus>닫기</Button></Dialog.Close>
            </Dialog.Actions>
          </Dialog>
        </div>
      </section>

      <footer className="pg-tooltip-statusbar fixed right-0 bottom-0 flex items-center gap-1 bg-surface px-4">
        <span className="flex-1 text-sm text-text-hint">상태 줄 · 툴팁은 아래를 원하지만 자리가 없어 위로 뒤집힙니다</span>
        <Tooltip content="모든 변경 사항이 저장됨" placement="bottom"><IconButton label="동기화 상태" icon={icons.cloud} data-testid="sync" /></Tooltip>
      </footer>
      <Placement />
    </div>
  );
}

// Placement: every side × align, with the arrow (or without), offsets, and one in right-to-left text. Test ids
// tp-<side>-<align> on the anchors.
const sides = [["top", "위"], ["bottom", "아래"], ["start", "시작 쪽"], ["end", "끝 쪽"]] as const;
const aligns = [["start", "시작"], ["center", "가운데"], ["end", "끝"]] as const;

function Placement() {
  const [arrow, setArrow] = useState(true);
  return (
    <section className="grid gap-4 rounded-lg bg-surface p-5 ring" aria-labelledby="tip-placement-h">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="tip-placement-h" className="flex-1 text-sm font-medium text-text-hint">배치 · side × align</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={arrow} onChange={(e) => setArrow(e.target.checked)} data-testid="tp-arrow" />
          화살표
        </label>
      </div>
      <div className="mx-auto grid w-full max-w-md grid-cols-3 gap-2">
        {sides.map(([side, sideLabel]) =>
          aligns.map(([align, alignLabel]) => (
            <Tooltip key={`${side}-${align}`} side={side} align={align} arrow={arrow} content={`${sideLabel}에 ${alignLabel} 맞춤으로 뜨는 설명`}>
              <Button size="sm" variant="secondary" data-testid={`tp-${side}-${align}`}>{sideLabel} · {alignLabel}</Button>
            </Tooltip>
          )),
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Tooltip side="bottom" align="start" sideOffset={12} alignOffset={8} arrow={arrow} content="12px 떨어지고 8px 안쪽으로">
          <Button size="sm" variant="secondary" data-testid="tp-offset">간격 조절</Button>
        </Tooltip>
        <span dir="rtl">
          <Tooltip side="end" arrow={arrow} content="끝 쪽은 왼쪽">
            <Button size="sm" variant="secondary" data-testid="tp-rtl">끝 쪽 (RTL)</Button>
          </Tooltip>
        </span>
      </div>
    </section>
  );
}
