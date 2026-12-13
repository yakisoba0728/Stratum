import { useRef, useState } from "react";
import { Button, useVirtualizer, VirtualList, type VirtualListHandle } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const NAMES = tr(["김하나", "이도윤", "박서연", "최지호", "정민준", "강수아"], ["Hana Kim", "Doyun Lee", "Seoyeon Park", "Jiho Choi", "Minjun Jung", "Sua Kang"]);
const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i, name: `${NAMES[i % NAMES.length]} ${i + 1}` }));
const LINES = tr(
  ["좋아요.", "다음 주 회의 전에 한 번 더 볼게요.", "배포 뒤에 결제 화면의 버튼 간격이 조금 넓어 보입니다. 모바일에서 확인해 주실 수 있나요? 스크린숏은 스레드에 올려 두었습니다.", "확인했습니다. 수정본을 올렸어요."],
  ["Sounds good.", "I'll take another look before next week's meeting.", "After the deploy the buttons on the checkout screen look a little far apart. Could you check on mobile? Screenshots are in the thread.", "Checked. I've pushed a fix."],
);

const controls = {
  count: ctl.number(tr("항목 수", "Items"), 10000, { min: 0, max: 100000, step: 1000 }),
  horizontal: ctl.bool("horizontal"),
  rtl: rtlControl,
};

function JumpExample() {
  const handle = useRef<VirtualListHandle>(null);
  const items = people(5000);
  return (
    <div className="grid w-full max-w-md gap-2">
      <div className="flex flex-wrap gap-2">
        {(["start", "center", "end"] as const).map((align) => (
          <Button key={align} size="sm" variant="secondary" onClick={() => handle.current?.scrollToIndex(2499, { align, behavior: "smooth" })}>
            {tr(`2500번으로 (${align})`, `To 2500 (${align})`)}
          </Button>
        ))}
      </div>
      <VirtualList items={items} getKey={(p) => p.id} estimateSize={40} handleRef={handle} aria-label={tr("사람", "People")} className="rounded-lg bg-surface ring" style={{ height: 240 }}>
        {(p) => <div className="flex items-center border-b border-line px-4 text-sm" style={{ height: 40 }}>{p.name}</div>}
      </VirtualList>
    </div>
  );
}

function ChatExample() {
  const [msgs, setMsgs] = useState(() => Array.from({ length: 30 }, (_, i) => ({ id: i, text: LINES[i % LINES.length]! })));
  const [loading, setLoading] = useState(false);
  const older = () => {
    if (loading || msgs[0]!.id <= -90) return;
    setLoading(true);
    setTimeout(() => {
      setMsgs((all) => [...Array.from({ length: 20 }, (_, i) => ({ id: all[0]!.id - 20 + i, text: LINES[Math.abs(all[0]!.id - 20 + i) % LINES.length]! })), ...all]);
      setLoading(false);
    }, 500);
  };
  return (
    <div className="grid w-full max-w-md gap-2">
      <VirtualList
        items={msgs}
        getKey={(m) => m.id}
        estimateSize={52}
        initialAlign="end"
        follow="end"
        onStartReached={older}
        loading={loading}
        aria-label={tr("대화", "Conversation")}
        className="rounded-lg bg-surface ring"
        style={{ height: 280 }}
      >
        {(m) => <p className="mx-3 my-1.5 rounded-lg bg-fill px-3 py-2 text-sm">{m.text}</p>}
      </VirtualList>
      <Button size="sm" variant="secondary" onClick={() => setMsgs((all) => [...all, { id: all.at(-1)!.id + 1, text: LINES[(all.at(-1)!.id + 1) % LINES.length]! }])}>
        {tr("새 메시지", "New message")}
      </Button>
    </div>
  );
}

function MoreExample() {
  const [items, setItems] = useState(() => people(20));
  const [loading, setLoading] = useState(false);
  return (
    <VirtualList
      items={items}
      getKey={(p) => p.id}
      estimateSize={44}
      loading={loading}
      onEndReached={() => {
        if (items.length >= 200) return;
        setLoading(true);
        setTimeout(() => {
          setItems((all) => people(all.length + 20));
          setLoading(false);
        }, 500);
      }}
      aria-label={tr("새 가입자", "New members")}
      className="w-full max-w-md rounded-lg bg-surface ring"
      style={{ height: 240 }}
    >
      {(p) => <div className="border-b border-line px-4 py-3 text-sm">{p.name}</div>}
    </VirtualList>
  );
}

function HookExample() {
  const rows = people(3000);
  const v = useVirtualizer({ count: rows.length, estimateSize: 36, getItemKey: (i) => rows[i]!.id });
  return (
    <div ref={v.scrollRef} tabIndex={0} role="group" aria-label={tr("사람", "People")} className="w-full max-w-md rounded-lg bg-surface ring" style={{ height: 216, overflow: "auto", overflowAnchor: "none" }}>
      <ul ref={v.listRef} style={{ paddingBlockStart: v.before, paddingBlockEnd: v.after }}>
        {v.items.map((it) => (
          <li key={it.key} ref={v.measureElement} data-index={it.index} aria-setsize={rows.length} aria-posinset={it.index + 1} className="flex items-center border-b border-line px-4 text-sm" style={{ height: 36 }}>
            {rows[it.index]!.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function VirtualListPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "보이는 곳 근처의 항목만 그립니다. 높이는 추정값으로 먼저 그리고, 그려진 뒤 ResizeObserver로 잰 값으로 고칩니다. 위쪽 항목의 크기가 바뀌어도 보던 자리가 움직이지 않습니다.",
          "Only the items near the view are rendered. They are laid out by an estimate first and corrected with ResizeObserver once drawn; when an item above the view changes size, what you were looking at stays put.",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <VirtualList
              items={people(v.count)}
              getKey={(p) => p.id}
              horizontal={v.horizontal}
              estimateSize={v.horizontal ? 140 : 40}
              empty={tr("항목이 없습니다", "No items")}
              aria-label={tr("사람", "People")}
              className="w-full max-w-md rounded-lg bg-surface ring"
              style={{ height: v.horizontal ? 96 : 280 }}
            >
              {(p) =>
                v.horizontal ? (
                  <div className="grid h-full place-items-center border-e border-line px-3 text-sm" style={{ width: 140 }}>{p.name}</div>
                ) : (
                  <div className="flex items-center border-b border-line px-4 text-sm" style={{ height: 40 }}>{p.name}</div>
                )
              }
            </VirtualList>
          </Dir>
        )}
        code={(v) => snippet(["VirtualList"], dirCode(v.rtl, jsx("VirtualList", {
          items: raw("people"), getKey: raw("(p) => p.id"), horizontal: v.horizontal || undefined, estimateSize: v.horizontal ? 140 : 40,
          "aria-label": tr("사람", "People"), style: raw(`{ height: ${v.horizontal ? 96 : 280} }`),
        }, "{(p) => <Row person={p} />}")))}
      />

      <Examples>
        <Example
          title={tr("자리로 이동", "Scroll to an item")}
          description={tr("handleRef의 scrollToIndex: start·center·end, 또는 auto(필요한 만큼만). 추정 높이로 간 뒤 잰 높이로 한 번 더 맞춥니다.", "scrollToIndex on handleRef: start, center, end, or auto (only as far as needed). It goes by the estimates, then once more to where the item really is.")}
          code={`const list = useRef<VirtualListHandle>(null);
list.current?.scrollToIndex(2499, { align: "center", behavior: "smooth" });

<VirtualList items={people} handleRef={list} estimateSize={40}>…</VirtualList>`}
        >
          <JumpExample />
        </Example>

        <Example
          title={tr("아래에서 시작, 위로 더 불러오기", "Start at the end, load older above")}
          description={tr(
            "initialAlign=\"end\"는 마지막 항목부터 보여 줍니다. 위에 항목이 붙어도 보던 메시지가 제자리에 있고, follow=\"end\"면 맨 아래에 있는 동안 새 항목을 따라갑니다.",
            "initialAlign=\"end\" opens at the last item. Items added above leave the message you were reading where it was, and follow=\"end\" keeps up with new items while you're at the bottom.",
          )}
          code={`<VirtualList
  items={messages}
  getKey={(m) => m.id}
  initialAlign="end"
  follow="end"
  onStartReached={loadOlder}
  loading={loadingOlder}
>
  {(m) => <Bubble message={m} />}
</VirtualList>`}
        >
          <ChatExample />
        </Example>

        <Example
          title={tr("끝에서 더 불러오기", "Load more at the end")}
          description={tr("마지막 항목 근처에 오면 onEndReached가 길이마다 한 번 불립니다. loading 동안 끝에 상태 줄이 나옵니다.", "Near the last item onEndReached is called, once per length. While loading, a status row shows at the end.")}
          code={`<VirtualList items={items} onEndReached={loadMore} loading={loading}>…</VirtualList>`}
        >
          <MoreExample />
        </Example>

        <Example
          title={tr("직접 그리기: useVirtualizer", "Your own markup: useVirtualizer")}
          description={tr("표, 그리드처럼 마크업을 직접 정해야 하면 훅을 씁니다. 그릴 항목과 앞뒤 여백을 돌려줍니다.", "For markup of your own (a table, a grid), use the hook: it returns the items to render and the space before and after them.")}
          code={`const v = useVirtualizer({ count: rows.length, estimateSize: 36, getItemKey: (i) => rows[i].id });

<div ref={v.scrollRef} style={{ height: 320, overflow: "auto", overflowAnchor: "none" }}>
  <ul ref={v.listRef} style={{ paddingBlockStart: v.before, paddingBlockEnd: v.after }}>
    {v.items.map((it) => (
      <li key={it.key} ref={v.measureElement} data-index={it.index}
          aria-setsize={rows.length} aria-posinset={it.index + 1}>
        {rows[it.index].name}
      </li>
    ))}
  </ul>
</div>`}
        >
          <HookExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="VirtualList"
          note={tr(
            "네이티브 속성·ref는 스크롤하는 바깥 <div>로 갑니다(window면 목록 상자). 이름을 주면 바깥 상자가 group이 되고 Tab으로 들어가 키보드로 스크롤합니다. 항목은 role=\"listitem\"과 aria-setsize·aria-posinset을 받습니다. 서버와 첫 렌더에서는 처음 initialCount개만 그립니다.",
            "Native attributes and ref go to the scrolling outer <div> (the list's box with window). Named, the outer box is a group and a Tab stop for scrolling by keyboard. Items get role=\"listitem\" with aria-setsize and aria-posinset. On the server and in the first render only the first initialCount items are drawn.",
          )}
          rows={[
            { name: "items", type: "readonly T[]", required: true, description: tr("데이터.", "The data.") },
            { name: "children", type: "(item, index, virtual) => ReactNode", required: true, description: tr("항목 하나의 내용.", "One item's content.") },
            { name: "getKey", type: "(item, index) => string | number", description: tr("안정된 키(id). 크기와 보던 항목이 이 키를 따라갑니다.", "A stable key (an id): sizes and the item in view follow it.") },
            { name: "estimateSize", type: "number | (index) => number", default: "40", description: tr("재기 전 크기(px).", "The size before it is measured (px).") },
            { name: "horizontal", type: "boolean", description: tr("가로로 늘어놓기(RTL 포함).", "Lay items out in a row (right to left too).") },
            { name: "overscan", type: "number", default: "4", description: tr("보이는 곳 앞뒤로 더 그릴 항목 수.", "Extra items rendered beyond each end of the view.") },
            { name: "window", type: "boolean", description: tr("자기 상자 대신 페이지가 스크롤합니다.", "Scroll the page instead of its own box.") },
            { name: "initialAlign", type: '"start" | "end"', default: '"start"', description: tr("end면 마지막 항목부터 보여 줍니다(대화, 로그).", "end opens at the last item (a chat, a log).") },
            { name: "follow", type: '"start" | "end" | false', description: tr("그 끝에 있는 동안 새 항목과 커지는 항목을 따라갑니다.", "While at that edge, keep up with new and growing items.") },
            { name: "onStartReached / onEndReached", type: "() => void", description: tr("처음·마지막 항목 근처에 왔을 때(길이마다 한 번).", "The first or last items came near the view (once per length).") },
            { name: "loading", type: "boolean", description: tr("끝(initialAlign=\"end\"면 처음)에 불러오는 중 줄.", "A loading row at the end (the start with initialAlign=\"end\").") },
            { name: "empty", type: "ReactNode", description: tr("항목이 없을 때.", "Shown when there are no items.") },
            { name: "header / footer", type: "ReactNode", description: tr("항목 앞뒤, 스크롤 상자 안.", "Before and after the items, inside the scroller.") },
            { name: "listRole / itemRole", type: "string", default: '"list"', description: tr("목록과 항목의 역할(feed면 article).", "The roles of the list and its items (article for a feed).") },
            { name: "initialCount / initialRect", type: "number / { width, height }", default: "10", description: tr("재기 전(서버) 그릴 항목 수, 또는 가정할 상자 크기.", "Items to render before measuring (the server), or the box size to assume.") },
            { name: "handleRef", type: "Ref<VirtualListHandle>", description: tr("scrollToIndex·scrollToOffset·scrollToStart·scrollToEnd·visibleRange.", "scrollToIndex, scrollToOffset, scrollToStart, scrollToEnd, visibleRange.") },
          ]}
        />
        <PropsTable
          title="useVirtualizer"
          note={tr("돌려주는 값: items(index·key·start·size), before·after(여백), totalSize, atStart·atEnd, scrollRef·listRef·measureElement, scrollTo*, visibleRange.", "Returns items (index, key, start, size), before and after (the spacers), totalSize, atStart and atEnd, scrollRef, listRef and measureElement, scrollTo*, visibleRange.")}
          rows={[
            { name: "count", type: "number", required: true, description: tr("항목 수.", "How many items.") },
            { name: "getItemKey", type: "(index) => string | number", description: tr("인덱스의 안정된 키.", "A stable key per index.") },
            { name: "keepMounted", type: "number[]", description: tr("범위 밖이어도 그릴 인덱스(포커스를 가진 항목).", "Indices rendered wherever the view is (the focused item).") },
            { name: "edgeThreshold / reachThreshold", type: "number", default: "24 / 2", description: tr("끝에 있다고 볼 거리(px) / 끝에 닿았다고 볼 항목 수.", "How close (px) counts as at an edge / how many items before an end counts as reaching it.") },
            { name: "enabled", type: "boolean", default: "true", description: tr("false면 모두 그립니다.", "false renders every item.") },
          ]}
        />
      </Props>
    </>
  );
}
