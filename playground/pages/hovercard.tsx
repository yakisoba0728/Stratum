import { Button } from "../../src/react/button";
import { Badge } from "../../src/react/badge";
import { HoverCard } from "../../src/react/hovercard";

export const title = "HoverCard";

const people = {
  haneul: { name: "김하늘", role: "디자인 리드", team: "제품팀", note: "이번 주는 화·목 재택 근무입니다.", initials: "하" },
  doyun: { name: "이도윤", role: "백엔드 개발", team: "플랫폼팀", note: "결제 모듈 담당. 질문은 #결제 채널로.", initials: "도" },
};

function Person({ id }: { id: keyof typeof people }) {
  const p = people[id];
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent">{p.initials}</span>
        <div className="grid">
          <strong className="font-semibold">{p.name}</strong>
          <span className="text-sm text-text-hint">{p.role} · {p.team}</span>
        </div>
      </div>
      <p className="text-sm text-text-hint">{p.note}</p>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" data-testid={`message-${id}`}>메시지 보내기</Button>
        <a href={`#hovercard`} className="self-center text-sm text-accent no-underline" data-testid={`profile-${id}`}>프로필 보기</a>
      </div>
    </div>
  );
}

export default function HoverCardPage() {
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">HoverCard</h1>
        <p className="text-text-hint">링크에 마우스를 잠시 올리거나 키보드로 포커스하면 미리보기 카드가 뜹니다. 카드로 포인터를 옮겨도 유지되고, Esc로 닫힙니다. 카드가 열려 있을 때 Tab을 누르면 카드 안의 버튼·링크로 들어가고, 마지막 항목에서 Tab을 누르면 링크 다음으로 이어집니다. 터치에서는 뜨지 않습니다.</p>
      </header>

      <section className="grid gap-4 rounded-lg bg-surface p-5 ring" style={{ lineHeight: "28px" }} aria-label="활동">
        <p>
          <HoverCard content={<Person id="haneul" />} data-testid="card-haneul">
            <a href="#hovercard" className="font-medium text-accent no-underline" data-testid="link-haneul">@김하늘</a>
          </HoverCard>
          님이 <strong>3분기 로드맵</strong> 문서에 댓글을 남겼고,{" "}
          <HoverCard content={<Person id="doyun" />} align="end" data-testid="card-doyun">
            <a href="#hovercard" className="font-medium text-accent no-underline" data-testid="link-doyun">@이도윤</a>
          </HoverCard>
          님이 결제 실패 알림 설정을 바꿨습니다.
        </p>
        <p>
          다음 일정:{" "}
          <HoverCard
            data-testid="card-event"
            content={
              <div className="grid gap-2">
                <div className="flex items-center gap-2"><strong className="flex-1 font-semibold">주간 회의</strong><Badge tone="accent">반복</Badge></div>
                <p className="text-sm text-text-hint">목요일 오후 2시 – 3시 · 회의실 B</p>
                <p className="text-sm">참석자 6명 · 안건 3개</p>
              </div>
            }
          >
            <a href="#hovercard" className="font-medium text-accent no-underline" data-testid="link-event">주간 회의</a>
          </HoverCard>
          {" "}· 파일 첨부 2개
        </p>
        <button className="border-0 bg-transparent p-0 text-sm text-text-hint" style={{ justifySelf: "start", textDecoration: "underline" }} data-testid="after">다음 요소</button>
      </section>
    </div>
  );
}
