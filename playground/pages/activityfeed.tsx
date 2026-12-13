import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityFeed, Avatar, Button, Switch, type ActivityItem } from "../../src/react";

export const title = "ActivityFeed";

const people = ["김하나", "이도윤", "박서연", "최지호", "정민준"];
const docs = ["2분기 기획서", "온보딩 가이드", "디자인 토큰 표", "출시 체크리스트"];
const HOUR = 3_600_000;

let seq = 0;
function makeEvent(time: number): ActivityItem {
  const i = seq++;
  const who = people[i % people.length]!;
  const kind = i % 5;
  const actor = (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <Avatar name={who} size="sm" style={{ width: 20, height: 20, fontSize: 10 }} />
      {who}
    </span>
  );
  if (kind === 0) return { id: i, time, actor, summary: "님이 문서를 고쳤습니다:", target: { label: docs[i % docs.length]!, href: "#doc" } };
  if (kind === 1) return { id: i, time, actor, summary: "님이 댓글을 남겼습니다", content: <blockquote>숫자는 지난주 대시보드 기준으로 맞췄어요. 확인 부탁드립니다.</blockquote> };
  if (kind === 2) return { id: i, time, tone: "success", summary: `배포 #${480 + i}가 끝났습니다`, status: "성공" };
  if (kind === 3) return { id: i, time, tone: "danger", summary: `배포 #${480 + i}가 실패했습니다`, status: "실패", target: { label: "로그 보기", href: "#logs" } };
  return { id: i, time, tone: "accent", actor, summary: "님이 팀에 합류했습니다" };
}

const now = Date.now();
const history: ActivityItem[] = Array.from({ length: 30 }, (_, i) => makeEvent(now - (i * 7 + 1) * HOUR));
const deploys: ActivityItem[] = Array.from({ length: 2000 }, (_, i) => ({
  id: `d${i}`,
  time: now - i * 2.5 * HOUR,
  tone: i % 9 === 4 ? "danger" : "success",
  summary: `production 배포 #${5000 - i}`,
  status: i % 9 === 4 ? "실패" : "성공",
}));

export default function ActivityFeedPage() {
  const [team, setTeam] = useState(history);
  const [auto, setAuto] = useState(false);
  const add = useCallback((n = 1) => setTeam((all) => [...Array.from({ length: n }, () => makeEvent(Date.now())), ...all]), []);
  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => add(), 2000);
    return () => clearInterval(id);
  }, [auto, add]);

  const [shown, setShown] = useState(40);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const more = useCallback(() => {
    setLoading(true);
    timer.current = setTimeout(() => {
      setShown((n) => Math.min(deploys.length, n + 40));
      setLoading(false);
    }, 500);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">ActivityFeed</h1>
        <p className="text-text-hint">새 이벤트는 위에 들어와 나머지를 밀어 냅니다. 포인터나 포커스가 안에 있거나 아래로 내려 본 동안은 보던 자리가 움직이지 않고, 새 이벤트는 위쪽 단추에 모입니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-team">
        <h2 id="h-team" className="text-title font-semibold">팀 활동 (실시간)</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => add()} data-testid="add-event">이벤트 1개</Button>
          <Button size="sm" variant="secondary" onClick={() => add(3)} data-testid="add-burst">3개 한꺼번에</Button>
          <Switch size="sm" label="2초마다" checked={auto} onCheckedChange={setAuto} data-testid="auto" />
        </div>
        <ActivityFeed items={team} aria-label="팀 활동" className="rounded-lg bg-surface ring" style={{ height: 420 }} data-testid="team" />
      </section>

      <section className="grid gap-3" aria-labelledby="h-deploys">
        <h2 id="h-deploys" className="text-title font-semibold">배포 기록 (끝에서 더 불러오기)</h2>
        <ActivityFeed
          items={deploys.slice(0, shown)}
          hasMore={shown < deploys.length}
          loading={loading}
          onEndReached={more}
          estimateSize={64}
          aria-label="배포 기록"
          className="rounded-lg bg-surface ring"
          style={{ height: 360 }}
          data-testid="deploys"
        />
      </section>

      <section className="grid gap-3" aria-labelledby="h-side">
        <h2 id="h-side" className="text-title font-semibold">사이드 패널 (날짜 묶음 없음)</h2>
        <aside className="rounded-lg bg-surface ring" style={{ width: 320 }}>
          <ActivityFeed items={team.slice(0, 6)} groupByDay={false} paused aria-label="최근 알림" style={{ maxHeight: 300 }} data-testid="side" />
        </aside>
      </section>
    </div>
  );
}
