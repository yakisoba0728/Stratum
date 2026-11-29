import { useRef, useState, type MouseEvent } from "react";
import { Alert } from "../../src/react/alert";
import { Card } from "../../src/react/card";
import { Separator } from "../../src/react/separator";
import { Kbd } from "../../src/react/kbd";
import { Button, IconButton } from "../../src/react/button";
import { Badge } from "../../src/react/badge";
import { Avatar, AvatarGroup } from "../../src/react/avatar";

export const title = "Alert · Card · Kbd";

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const MORE = icon("M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z");
const BELL = icon("M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0");

const projects = [
  { id: "web", name: "웹사이트 개편", meta: "파일 48개 · 어제 수정", badge: <Badge tone="accent" dot>진행 중</Badge> },
  { id: "pay", name: "결제 흐름 정리", meta: "파일 12개 · 3일 전 수정", badge: <Badge tone="warning" dot>검토 대기</Badge> },
  { id: "app", name: "모바일 앱 1.4", meta: "파일 203개 · 지난주 수정", badge: <Badge tone="success" dot>배포됨</Badge> },
];

const shortcuts = [
  { label: "명령 팔레트", keys: "Mod+K" },
  { label: "새 파일", keys: "Mod+Shift+N" },
  { label: "저장", keys: "Mod+S" },
  { label: "보내기", keys: "Mod+Enter" },
];

export default function DisplayPage() {
  const [expiry, setExpiry] = useState(true);
  const [upload, setUpload] = useState<"idle" | "failed">("idle");
  const [opened, setOpened] = useState("");
  const restore = useRef<HTMLButtonElement>(null);
  const open = (name: string) => (e: MouseEvent) => {
    e.preventDefault();
    setOpened(name);
  };

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Alert · Card · Kbd</h1>
        <p className="text-text-hint">페이지 안의 안내 문구, 내용을 묶는 카드, 구분선, 단축키 표시, 본문 속 링크.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="alert-h">
        <h2 id="alert-h" className="text-title font-semibold">Alert</h2>
        <div className="grid gap-3" data-testid="alerts">
          <Alert tone="info" data-testid="alert-info" title="새 팀원이 합류했습니다" action={<a className="link" href="#display">팀 보기</a>}>
            김하나 님이 디자인 팀에 들어왔습니다. 프로젝트 권한을 확인해 주세요.
          </Alert>
          <Alert tone="success" data-testid="alert-success">12월 결제가 완료되었습니다. 영수증은 메일로 보냈습니다.</Alert>
          {expiry ? (
            <Alert
              tone="warning"
              data-testid="alert-warning"
              title="결제 카드가 곧 만료됩니다"
              action={<><Button size="sm">카드 변경</Button><Button size="sm" variant="transparent">나중에</Button></>}
              onDismiss={() => {
                setExpiry(false);
                // The close button goes away with the alert; hand focus to what replaces it.
                requestAnimationFrame(() => restore.current?.focus());
              }}
            >
              등록된 카드(**** 4821)가 다음 달 3일에 만료됩니다. 만료 전에 바꾸지 않으면 자동 결제가 멈춥니다.
            </Alert>
          ) : (
            <div className="flex items-center gap-3 text-sm text-text-hint">
              결제 카드 안내를 닫았습니다.
              <Button ref={restore} size="sm" variant="secondary" data-testid="restore" onClick={() => setExpiry(true)}>다시 보기</Button>
            </div>
          )}
          <Alert tone="neutral" icon={BELL} data-testid="alert-neutral">
            <Alert.Title>정기 점검 안내</Alert.Title>
            <Alert.Description>12월 7일 오전 2시부터 4시까지 알림 발송이 늦어질 수 있습니다.</Alert.Description>
          </Alert>
          <Alert tone="neutral" icon={null} data-testid="alert-plain">아이콘 없이 문구만 둔 안내입니다. 파일은 30일 동안 휴지통에 남습니다.</Alert>
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" data-testid="upload" onClick={() => setUpload("failed")}>파일 올리기</Button>
              <span className="text-sm text-text-hint">누르면 실패를 알리는 Alert가 나타나 바로 읽힙니다(live="assertive").</span>
            </div>
            {upload === "failed" && (
              <Alert tone="danger" live="assertive" data-testid="alert-danger" title="파일 3개를 올리지 못했습니다" onDismiss={() => setUpload("idle")} action={<Button size="sm" variant="secondary">다시 시도</Button>}>
                회의록.pdf 외 2개가 20MB를 넘습니다.
              </Alert>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="card-h">
        <h2 id="card-h" className="text-title font-semibold">Card</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card data-testid="card-plain">
            <p className="text-sm text-text-hint">이번 달 저장 공간</p>
            <p className="text-display font-semibold">18.4 GB</p>
            <p className="text-sm text-text-hint">50 GB 중 37% 사용</p>
          </Card>
          <Card data-testid="card-team">
            <Card.Header>
              <Card.Title>디자인 팀</Card.Title>
              <Card.Description>팀원 6명 · 공유 파일 124개</Card.Description>
              <IconButton size="xs" label="팀 메뉴" icon={MORE} />
            </Card.Header>
            <Card.Body>
              <AvatarGroup max={4} size="sm" aria-label="팀원">
                <Avatar name="김하나" /><Avatar name="이도윤" /><Avatar name="박서준" /><Avatar name="최유나" /><Avatar name="정민재" /><Avatar name="Alex Kim" />
              </AvatarGroup>
            </Card.Body>
            <Card.Footer>
              <Button size="sm">팀원 초대</Button>
              <Button size="sm" variant="transparent">설정</Button>
            </Card.Footer>
          </Card>
          <Card variant="elevated" padding="lg" data-testid="card-billing">
            <Card.Header>
              <Card.Title>다음 결제</Card.Title>
              <Card.Description>프로 요금제 · 매월 1일</Card.Description>
              <Badge tone="success">자동 결제</Badge>
            </Card.Header>
            <Card.Body>
              <p className="text-display font-semibold">₩29,000</p>
              <p className="text-sm text-text-hint">2026년 12월 1일에 **** 4821 카드로 결제됩니다.</p>
            </Card.Body>
          </Card>
          <Card padding="sm" data-testid="card-schedule">
            <p className="font-semibold">오늘 일정</p>
            <Separator className="my-2" data-testid="sep-horizontal" />
            <ul className="m-0 grid list-none gap-1 p-0 text-sm">
              <li>10:00 주간 회의</li>
              <li>14:00 고객 인터뷰</li>
              <li>16:30 디자인 리뷰</li>
            </ul>
          </Card>
        </div>

        <h3 className="font-semibold">누를 수 있는 카드</h3>
        <p className="text-sm text-text-hint">
          제목의 링크가 카드 전체로 넓어지고(<code>card-link</code>), 안의 다른 버튼은 따로 눌립니다. 열린 프로젝트: <strong data-testid="opened">{opened || "없음"}</strong>
        </p>
        <div className="grid gap-4 sm:grid-cols-3" data-testid="projects">
          {projects.map((p) => (
            <Card key={p.id} interactive data-testid={`project-${p.id}`}>
              <Card.Header>
                <Card.Title level={4}><a className="card-link" href="#display" onClick={open(p.name)}>{p.name}</a></Card.Title>
                <Card.Description>{p.meta}</Card.Description>
              </Card.Header>
              <Card.Footer>
                {p.badge}
                <IconButton size="xs" className="ml-auto" label={`${p.name} 메뉴`} icon={MORE} data-testid={`menu-${p.id}`} onClick={() => setOpened(`${p.name} 메뉴`)} />
              </Card.Footer>
            </Card>
          ))}
        </div>
        <a className="card card-interactive" href="#display" onClick={open("2026 회계 보고서.pdf")} data-testid="card-file">
          <span className="flex items-center gap-3">
            <span className="grid gap-1">
              <span className="font-semibold">2026 회계 보고서.pdf</span>
              <span className="text-sm text-text-hint">4.2 MB · 재무팀 공유</span>
            </span>
          </span>
        </a>
      </section>

      <section className="grid gap-4" aria-labelledby="sep-h">
        <h2 id="sep-h" className="text-title font-semibold">Separator</h2>
        <div className="flex items-center gap-2" role="group" aria-label="문서 도구" data-testid="toolbar">
          <Button size="sm" variant="transparent">굵게</Button>
          <Button size="sm" variant="transparent">기울임</Button>
          <Separator orientation="vertical" decorative={false} data-testid="sep-v" />
          <Button size="sm" variant="transparent">링크</Button>
          <Button size="sm" variant="transparent">표</Button>
          <Separator orientation="vertical" />
          <Button size="sm" variant="transparent">공유</Button>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="kbd-h">
        <h2 id="kbd-h" className="text-title font-semibold">Kbd</h2>
        <p data-testid="kbd-inline">
          어디서든 <Kbd keys="Mod+K" data-testid="kbd-mod-k" />로 명령 팔레트를 열고, <Kbd>Esc</Kbd>로 닫습니다.
        </p>
        <Card padding="none" data-testid="shortcuts">
          <ul className="m-0 grid list-none p-0">
            {shortcuts.map((s, i) => (
              <li key={s.keys}>
                {i > 0 && <Separator />}
                <span className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  {s.label}
                  <Kbd keys={s.keys} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="grid gap-4" aria-labelledby="link-h">
        <h2 id="link-h" className="text-title font-semibold">Link</h2>
        <p data-testid="link-text">
          알림 수신 방법은 <a className="link" href="#display" data-testid="link">알림 설정</a>에서 바꿀 수 있습니다. 결제 내역은 언제든{" "}
          <button type="button" className="link" data-testid="link-button">영수증 다시 보내기</button>로 받을 수 있습니다.
        </p>
      </section>

      <section className="grid gap-4" aria-labelledby="sep-inline-h">
        <h2 id="sep-inline-h" className="text-title font-semibold">문단 안의 Separator</h2>
        <p className="text-sm" data-testid="sep-paragraph">
          Team 요금제 <Separator orientation="vertical" className="mx-2" data-testid="sep-inline-v" /> 좌석 24개 <Separator orientation="vertical" className="mx-2" /> 연간 결제
          <Separator className="my-2" data-testid="sep-inline-h" />
          다음 결제일은 12월 1일입니다.
        </p>
      </section>
    </div>
  );
}
