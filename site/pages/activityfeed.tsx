import { useState } from "react";
import { ActivityFeed, Button, type ActivityItem } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const HOUR = 3_600_000;
const WHO = tr(["김하나", "이도윤", "박서연", "최지호"], ["Hana", "Doyun", "Seoyeon", "Jiho"]);
const DOCS = tr(["2분기 기획서", "온보딩 가이드", "출시 체크리스트"], ["Q2 plan", "Onboarding guide", "Launch checklist"]);
let seq = 0;
function event(time: number): ActivityItem {
  const i = seq++;
  switch (i % 4) {
    case 0: return { id: i, time, actor: WHO[i % 4], summary: tr("님이 문서를 고쳤습니다:", "edited"), target: { label: DOCS[i % 3]!, href: "#" } };
    case 1: return { id: i, time, actor: WHO[i % 4], summary: tr("님이 댓글을 남겼습니다", "commented"), content: <blockquote>{tr("숫자는 지난주 기준으로 맞췄어요.", "I matched the numbers to last week's.")}</blockquote> };
    case 2: return { id: i, time, tone: "success", summary: tr(`배포 #${480 + i} 완료`, `Deploy #${480 + i} finished`), status: tr("성공", "Succeeded") };
    default: return { id: i, time, tone: "danger", summary: tr(`배포 #${480 + i} 실패`, `Deploy #${480 + i} failed`), status: tr("실패", "Failed"), target: { label: tr("로그", "Logs"), href: "#" } };
  }
}
const start = Date.now();
const initial = Array.from({ length: 24 }, (_, i) => event(start - (i * 6 + 1) * HOUR));

const controls = {
  groupByDay: ctl.bool("groupByDay", true),
  paused: ctl.radio("paused", ["auto", "true", "false"], "auto"),
};

function Live({ groupByDay, paused }: { groupByDay: boolean; paused: "auto" | "true" | "false" }) {
  const [items, setItems] = useState(initial);
  return (
    <div className="grid w-full max-w-md gap-2">
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => setItems((all) => [event(Date.now()), ...all])}>{tr("새 이벤트", "New event")}</Button>
        <Button size="sm" variant="secondary" onClick={() => setItems((all) => [event(Date.now()), event(Date.now()), event(Date.now()), ...all])}>{tr("3개", "Three")}</Button>
      </div>
      <ActivityFeed
        items={items}
        groupByDay={groupByDay}
        paused={paused === "auto" ? undefined : paused === "true"}
        aria-label={tr("팀 활동", "Team activity")}
        className="rounded-lg bg-surface ring"
        style={{ height: 380 }}
      />
    </div>
  );
}

function MoreExample() {
  const all = Array.from({ length: 300 }, (_, i): ActivityItem => ({ id: `m${i}`, time: start - i * 3 * HOUR, tone: i % 7 === 3 ? "danger" : "success", summary: tr(`production 배포 #${900 - i}`, `production deploy #${900 - i}`) }));
  const [n, setN] = useState(30);
  const [loading, setLoading] = useState(false);
  return (
    <ActivityFeed
      items={all.slice(0, n)}
      hasMore={n < all.length}
      loading={loading}
      onEndReached={() => {
        setLoading(true);
        setTimeout(() => {
          setN((x) => x + 30);
          setLoading(false);
        }, 500);
      }}
      aria-label={tr("배포 기록", "Deploys")}
      className="w-full max-w-md rounded-lg bg-surface ring"
      style={{ height: 300 }}
    />
  );
}

export default function ActivityFeedPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "새 이벤트는 위로 들어와 나머지를 밀어 냅니다(동작 줄이기에서는 페이드만). 포인터나 포커스가 안에 있거나 아래로 내려 본 동안은 보던 자리가 그대로이고, 새 이벤트는 \"새 이벤트 N개\" 단추에 모입니다. 도착은 몇 개인지만 한 번에 읽어 줍니다.",
          "New events enter at the top and push the rest down (a fade under reduced motion). While the pointer or focus is in the feed, or it is scrolled down, what you're reading stays put and new events gather on a \"N new events\" button. Arrivals are announced as one count.",
        )}
        render={(v) => <Live key={`${v.groupByDay}-${v.paused}`} groupByDay={v.groupByDay} paused={v.paused} />}
        code={(v) => snippet(["ActivityFeed"], jsx("ActivityFeed", {
          items: raw("events"), groupByDay: v.groupByDay ? undefined : false, paused: v.paused === "auto" ? undefined : v.paused === "true",
          "aria-label": tr("팀 활동", "Team activity"), style: raw("{ height: 380 }"),
        }))}
      />

      <Examples>
        <Example
          title={tr("항목의 자리", "An item's slots")}
          description={tr("actor·summary·target이 한 줄 제목(글의 이름)이 되고, content는 그 아래, time과 status는 맨 아래입니다. 표시는 tone의 StatusDot(accent는 StatusDot의 info) 또는 icon이고, status는 시각 옆에 같은 tone의 점과 함께 나옵니다.", "actor, summary and target make the title line (the article's name); content goes below it, time and status at the bottom. The mark is a StatusDot in the tone (accent is StatusDot's info) or an icon; a status shows beside the time with a dot in the same tone.")}
          code={`{
  id: 42,
  time: "2024-05-14T09:12:00Z",
  tone: "danger",
  actor: "CI",
  summary: "배포가 실패했습니다",
  target: { label: "#482", href: "/deploys/482" },
  content: <blockquote>timeout after 30s</blockquote>,
  status: "실패",
}`}
        >
          <ActivityFeed
            items={[{ id: 1, time: start - 2 * 60_000, tone: "danger", actor: "CI", summary: tr("배포가 실패했습니다", "deploy failed"), target: { label: "#482", href: "#" }, content: <blockquote>timeout after 30s</blockquote>, status: tr("실패", "Failed") }]}
            groupByDay={false}
            aria-label={tr("예시", "Example")}
            className="w-full max-w-md rounded-lg bg-surface ring"
          />
        </Example>

        <Example
          title={tr("끝에서 더 불러오기", "Load more at the end")}
          description={tr("긴 기록은 가상 스크롤로 그립니다. 끝 근처에서 onEndReached, 불러오는 동안 aria-busy와 상태 줄. 전체 개수를 모르면 hasMore로 aria-setsize를 -1로 둡니다.", "Long histories are virtualized. Near the end onEndReached; while loading, aria-busy and a status row. With hasMore the total is unknown: aria-setsize is -1.")}
          code={`<ActivityFeed items={items} hasMore={hasMore} loading={loading} onEndReached={loadOlder} />`}
        >
          <MoreExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="ActivityFeed"
          note={tr(
            "WAI-ARIA feed입니다. 항목은 article(aria-posinset·aria-setsize, 제목 줄이 이름)이고 PageDown·PageUp으로 다음·이전 글로 갑니다. 날짜 머리는 보이기만 하고(aria-hidden), 각 글의 시각이 같은 정보를 읽어 줍니다.",
            "A WAI-ARIA feed: items are articles (aria-posinset, aria-setsize, named by their title line); PageDown and PageUp move to the next and previous one. Day headings are visual only (aria-hidden); each article's time reads the same.",
          )}
          rows={[
            { name: "items", type: "ActivityItem[]", required: true, description: tr("최신순. id·time·tone·icon·actor·summary·target·content·status.", "Newest first: id, time, tone, icon, actor, summary, target, content, status.") },
            { name: "renderItem", type: "(item) => ReactNode", description: tr("본문을 직접 그리기.", "Draw the body yourself.") },
            { name: "groupByDay", type: "boolean", default: "true", description: tr("오늘·어제·날짜 머리.", "Today, yesterday and date headings.") },
            { name: "paused", type: "boolean", description: tr("새 항목이 보던 자리를 움직이지 않게. 기본은 포인터·포커스가 안에 있거나 내려 본 동안.", "Keep arrivals from moving the view. Default: while the pointer or focus is in it, or it is scrolled down.") },
            { name: "onEndReached / loading / hasMore", type: "() => void / boolean / boolean", description: tr("끝에서 더 불러오기.", "Loading more at the end.") },
            { name: "now / timeZone", type: "DateInput / string", description: tr("서버와 하이드레이션 렌더의 기준 시각과 시간대(이후엔 브라우저 시계).", "The time and zone for the server and hydrating render (the browser's clock after).") },
            { name: "estimateSize", type: "number", default: "72", description: tr("재기 전 항목 높이(px).", "An item's height before it is measured (px).") },
            { name: "empty", type: "ReactNode", description: tr("항목이 없을 때.", "Shown when there are no items.") },
          ]}
        />
      </Props>
    </>
  );
}
