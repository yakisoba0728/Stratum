import { useCallback, useRef, useState } from "react";
import { Avatar, Badge, Button, Input, Select, VirtualList, type VirtualListHandle } from "../../src/react";

export const title = "VirtualList";

const family = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임"];
const given = ["하나", "도윤", "서연", "지호", "민준", "수아", "예린", "태오", "하린", "시우"];
const teams = ["디자인", "플랫폼", "결제", "모바일", "데이터"];
const contacts = Array.from({ length: 100_000 }, (_, i) => ({
  id: i,
  name: `${family[i % 10]}${given[Math.floor(i / 10) % 10]} ${i + 1}`,
  team: teams[i % 5]!,
}));

const sentences = [
  "좋아요.",
  "다음 주 회의 전에 한 번 더 볼게요.",
  "배포 뒤에 결제 화면의 버튼 간격이 조금 넓어 보입니다. 모바일에서 확인해 주실 수 있나요? 스크린숏은 스레드에 올려 두었습니다.",
  "확인했습니다. 수정본을 올렸어요.",
  "이번 분기 목표는 첫 화면 로딩을 1초 안으로 줄이는 것입니다. 이미지 지연 로딩, 글꼴 하위 집합, 번들 나누기를 차례로 적용하고, 측정은 매주 월요일 대시보드에서 합니다. 질문은 이 스레드에 남겨 주세요.",
];
const comments = Array.from({ length: 2000 }, (_, i) => ({ id: `c${i}`, who: `${family[i % 10]}${given[(i * 3) % 10]}`, text: sentences[(i * 7) % 5]! }));

const photos = Array.from({ length: 500 }, (_, i) => ({ id: i, hue: (i * 37) % 360, label: `사진 ${i + 1}` }));

type Msg = { id: number; text: string; mine: boolean };
const msg = (id: number): Msg => ({ id, text: sentences[Math.abs(id) % 5]!, mine: Math.abs(id) % 3 === 0 });

export default function VirtualListPage() {
  const contactsRef = useRef<VirtualListHandle>(null);
  const [index, setIndex] = useState("50000");
  const [align, setAlign] = useState<"start" | "center" | "end" | "auto">("start");

  // Chat: starts at the end; older pages come in above, the view stays on what was read.
  const [chat, setChat] = useState<Msg[]>(() => Array.from({ length: 40 }, (_, i) => msg(i)));
  const [olderLoading, setOlderLoading] = useState(false);
  const loadOlder = useCallback(() => {
    if (olderLoading) return;
    setOlderLoading(true);
    setTimeout(() => {
      setChat((all) => (all[0]!.id <= -200 ? all : [...Array.from({ length: 30 }, (_, i) => msg(all[0]!.id - 30 + i)), ...all]));
      setOlderLoading(false);
    }, 600);
  }, [olderLoading]);

  // Feed: more at the end.
  const [feed, setFeed] = useState(() => contacts.slice(0, 30));
  const [feedLoading, setFeedLoading] = useState(false);
  const loadMore = useCallback(() => {
    setFeedLoading(true);
    setTimeout(() => {
      setFeed((all) => contacts.slice(0, all.length + 30));
      setFeedLoading(false);
    }, 600);
  }, []);

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">VirtualList</h1>
        <p className="text-text-hint">보이는 곳 근처의 항목만 그립니다. 항목마다 전체에서의 자리(aria-setsize·aria-posinset)를 알리고, 포커스를 가진 항목은 범위 밖으로 나가도 남깁니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-contacts">
        <h2 id="h-contacts" className="text-title font-semibold">연락처 10만 명 (같은 높이)</h2>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            contactsRef.current?.scrollToIndex(Number(index) - 1, { align, behavior: "smooth" });
          }}
        >
          <label className="grid gap-1 text-sm">
            번호
            <Input type="number" min={1} max={contacts.length} value={index} onChange={(e) => setIndex(e.target.value)} data-testid="jump-index" style={{ width: 120 }} />
          </label>
          <label className="grid gap-1 text-sm">
            <span aria-hidden>정렬</span>
            <Select
              aria-label="정렬"
              value={align}
              onValueChange={(v) => setAlign(v as typeof align)}
              options={(["start", "center", "end", "auto"] as const).map((a) => ({ value: a, label: a }))}
              data-testid="jump-align"
            />
          </label>
          <Button type="submit" variant="secondary" data-testid="jump">이동</Button>
        </form>
        <VirtualList
          items={contacts}
          getKey={(c) => c.id}
          estimateSize={52}
          handleRef={contactsRef}
          aria-label="연락처"
          className="rounded-lg bg-surface ring"
          style={{ height: 320 }}
          data-testid="contacts"
        >
          {(c) => (
            <div className="flex items-center gap-3 border-b border-line px-4" style={{ height: 52 }}>
              <Avatar name={c.name} size="sm" />
              <span className="flex-1 text-sm">{c.name}</span>
              <Badge>{c.team}</Badge>
              <Button size="sm" variant="transparent">메시지</Button>
            </div>
          )}
        </VirtualList>
      </section>

      <section className="grid gap-3" aria-labelledby="h-comments">
        <h2 id="h-comments" className="text-title font-semibold">댓글 2,000개 (높이가 제각각)</h2>
        <p className="text-sm text-text-hint">추정 높이로 먼저 그리고, 그려진 뒤 잰 높이로 고칩니다. 보고 있는 위쪽 항목이 커져도 화면이 튀지 않습니다.</p>
        <VirtualList items={comments} getKey={(c) => c.id} estimateSize={64} aria-label="댓글" className="rounded-lg bg-surface ring" style={{ height: 360 }} data-testid="comments">
          {(c, i) => (
            <article className="grid gap-1 border-b border-line px-4 py-3">
              <strong className="text-sm">{c.who} <span className="font-normal text-text-hint">#{i + 1}</span></strong>
              <p className="text-sm">{c.text}</p>
            </article>
          )}
        </VirtualList>
      </section>

      <section className="grid gap-3" aria-labelledby="h-strip">
        <h2 id="h-strip" className="text-title font-semibold">사진 띠 (가로)</h2>
        <VirtualList items={photos} getKey={(p) => p.id} horizontal estimateSize={136} aria-label="사진" className="rounded-lg bg-surface ring" style={{ height: 152 }} data-testid="strip">
          {(p) => (
            <figure className="grid gap-1 p-2" style={{ width: 136 }}>
              <div className="rounded-md" style={{ height: 96, background: `oklch(0.78 0.08 ${p.hue})` }} aria-hidden />
              <figcaption className="text-xs text-text-hint">{p.label}</figcaption>
            </figure>
          )}
        </VirtualList>
      </section>

      <section className="grid gap-3" aria-labelledby="h-chat">
        <h2 id="h-chat" className="text-title font-semibold">대화 (아래에서 시작, 위로 더 불러오기)</h2>
        <VirtualList
          items={chat}
          getKey={(m) => m.id}
          estimateSize={56}
          initialAlign="end"
          follow="end"
          onStartReached={loadOlder}
          loading={olderLoading}
          aria-label="대화"
          className="rounded-lg bg-surface ring"
          style={{ height: 320 }}
          data-testid="chat"
        >
          {(m) => (
            <div className={m.mine ? "flex justify-end px-4 py-1.5" : "flex px-4 py-1.5"}>
              <p className={m.mine ? "rounded-lg bg-accent px-3 py-2 text-sm text-accent-text" : "rounded-lg bg-fill px-3 py-2 text-sm"} style={{ maxWidth: "75%" }}>{m.text}</p>
            </div>
          )}
        </VirtualList>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setChat((all) => [...all, msg(all.at(-1)!.id + 1)])} data-testid="chat-send">새 메시지</Button>
          <span className="text-sm text-text-hint" data-testid="chat-count">{chat.length}개</span>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="h-feed">
        <h2 id="h-feed" className="text-title font-semibold">끝에서 더 불러오기 (페이지 스크롤)</h2>
        <p className="text-sm text-text-hint">목록에 상자가 없고 페이지가 스크롤됩니다.</p>
        <VirtualList items={feed} getKey={(c) => c.id} estimateSize={44} window onEndReached={loadMore} loading={feedLoading} aria-label="새 가입자" className="rounded-lg bg-surface ring" data-testid="feed">
          {(c) => <div className="flex items-center justify-between border-b border-line px-4 py-3 text-sm"><span>{c.name}</span><span className="text-text-hint">{c.team}</span></div>}
        </VirtualList>
      </section>
    </div>
  );
}
