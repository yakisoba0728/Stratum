import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Avatar, Button, Composer, IconButton, Message, MessageAttachment, MessageBubble, MessageDivider, MessageList, StreamingText, TypingIndicator, messageGroups,
  type MessageStatus,
} from "../../src/react";

export const title = "Chat";

type Row =
  | { kind: "day"; id: string; date: number }
  | { kind: "msg"; id: string; mine: boolean; text?: string; time: number; status?: MessageStatus; file?: { name: string; size: number; progress?: number; preview?: string } };

const MIN = 60_000, DAY = 86_400_000;
const lines = [
  "안녕하세요, 결제 관련해서 문의드려요.",
  "네, 안녕하세요! 어떤 점이 궁금하신가요?",
  "지난달 영수증이 두 번 발행된 것 같아요.",
  "확인해 보겠습니다. 주문 번호를 알려 주시겠어요?",
  "ORD-48213 입니다.",
  "확인했습니다. 중복 발행된 영수증은 취소해 두었어요. 다른 문의가 있으실까요?",
];
let seq = 0;
const id = () => `m${seq++}`;
function history(end: number, n: number): Row[] {
  const out: Row[] = [];
  let lastDay = "";
  for (let i = 0; i < n; i++) {
    const time = end - (n - i) * 37 * MIN;
    const day = new Date(time).toDateString();
    if (day !== lastDay) {
      out.push({ kind: "day", id: `day-${day}-${seq++}`, date: time });
      lastDay = day;
    }
    out.push({ kind: "msg", id: id(), mine: i % 2 === 0, text: lines[i % lines.length]!, time, status: i % 2 === 0 ? "read" : undefined });
  }
  return out;
}

const answer = "결제 영수증은 설정 → 결제 → 영수증에서 다시 받을 수 있습니다. 중복으로 발행된 영수증은 자동으로 취소되지 않으니, 고객센터에 주문 번호와 함께 알려 주세요. 처리는 보통 하루 안에 끝납니다.";

export default function ChatPage() {
  // ---- Support chat ----------------------------------------------------------------------------------------------
  const [rows, setRows] = useState<Row[]>(() => history(Date.now() - 2 * DAY + 3 * 60 * MIN, 24).concat(history(Date.now(), 8)));
  const [typing, setTyping] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const older = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  const patch = (rid: string, p: Partial<Extract<Row, { kind: "msg" }>>) => setRows((all) => all.map((r) => (r.id === rid ? ({ ...r, ...p } as Row) : r)));

  const loadOlder = useCallback(() => {
    if (older.current >= 3) return;
    setLoadingOlder(true);
    later(() => {
      older.current++;
      setRows((all) => {
        const first = all.find((r) => r.kind === "msg")!.time;
        return [...history(first - 2 * MIN, 12), ...all];
      });
      setLoadingOlder(false);
    }, 600);
  }, []);

  const send = (text: string) => {
    const rid = id();
    const fails = text.includes("실패");
    setRows((all) => [...all, { kind: "msg", id: rid, mine: true, text, time: Date.now(), status: "sending" }]);
    later(() => patch(rid, { status: fails ? "failed" : "sent" }), 500);
    if (fails) return;
    later(() => patch(rid, { status: "read" }), 1200);
    later(() => setTyping(true), 1300);
    later(() => {
      setTyping(false);
      setRows((all) => [...all, { kind: "msg", id: id(), mine: false, text: "확인했습니다. 잠시만 기다려 주세요.", time: Date.now() }]);
    }, 2600);
  };
  const retry = (rid: string) => {
    patch(rid, { status: "sending" });
    later(() => patch(rid, { status: "sent" }), 500);
  };
  const attach = () => {
    const rid = id();
    setRows((all) => [...all, { kind: "msg", id: rid, mine: true, time: Date.now(), status: "sending", file: { name: "영수증 사진.png", size: 482_113, progress: 0 } }]);
    for (let p = 20; p <= 100; p += 20) later(() => patch(rid, { file: { name: "영수증 사진.png", size: 482_113, progress: p === 100 ? undefined : p }, status: p === 100 ? "sent" : "sending" }), p * 12);
  };
  const incoming = () => setRows((all) => [...all, { kind: "msg", id: id(), mine: false, text: "추가로 확인할 내용이 있어 연락드렸어요.", time: Date.now() }]);

  const msgs = rows.filter((r): r is Extract<Row, { kind: "msg" }> => r.kind === "msg");
  const groups = useMemo(() => {
    const g = messageGroups(msgs, { author: (r) => (r.mine ? "me" : "agent"), time: (r) => r.time });
    return new Map(msgs.map((r, i) => [r.id, g[i]!]));
  }, [rows]);

  // ---- Assistant with streaming ----------------------------------------------------------------------------------
  const [qa, setQa] = useState<{ id: number; q: string; a: string; done: boolean }[]>([]);
  const stream = (q: string) => {
    const n = qa.length;
    setQa((all) => [...all, { id: n, q, a: "", done: false }]);
    let at = 0;
    const step = () => {
      at = Math.min(answer.length, at + 3 + Math.floor(Math.random() * 6));
      setQa((all) => all.map((x) => (x.id === n ? { ...x, a: answer.slice(0, at), done: at >= answer.length } : x)));
      if (at < answer.length) later(step, 60 + Math.random() * 90);
    };
    later(step, 300);
  };

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Chat</h1>
        <p className="text-text-hint">대화는 가장 최근 메시지에서 시작하고, 맨 아래에 있는 동안 새 메시지를 따라갑니다. 위로 올리면 멈추고 "새 메시지 N개" 단추가 나옵니다. "실패"가 들어간 메시지는 보내지 못한 것으로 바뀝니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-support">
        <h2 id="h-support" className="text-title font-semibold">고객 지원</h2>
        <div className="grid overflow-hidden rounded-lg bg-surface ring" style={{ height: 520, gridTemplateRows: "1fr auto" }}>
          <MessageList
            messages={rows}
            getKey={(r) => r.id}
            onLoadOlder={loadOlder}
            loadingOlder={loadingOlder}
            announce={(r) => (r.kind === "msg" && !r.mine ? `상담원: ${r.text}` : null)}
            footer={typing ? <TypingIndicator names={["상담원"]} avatar={<Avatar name="상담원" size="sm" />} /> : null}
            aria-label="고객 지원 대화"
            data-testid="support"
          >
            {(r) =>
              r.kind === "day" ? (
                <MessageDivider date={r.date} />
              ) : (
                <Message
                  data-id={r.id}
                  side={r.mine ? "sent" : "received"}
                  author={r.mine ? undefined : "상담원"}
                  avatar={<Avatar name="상담원" size="sm" />}
                  time={r.time}
                  status={r.status}
                  onRetry={() => retry(r.id)}
                  group={groups.get(r.id)}
                >
                  {r.file ? <MessageAttachment name={r.file.name} size={r.file.size} progress={r.file.progress} onCancel={() => setRows((all) => all.filter((x) => x.id !== r.id))} /> : <MessageBubble>{r.text}</MessageBubble>}
                </Message>
              )
            }
          </MessageList>
          <div className="border-t border-line p-3">
            <Composer
              onSend={send}
              leading={<IconButton size="sm" label="파일 첨부" onClick={attach} data-testid="attach" icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7" /></svg>} />}
              data-testid="composer"
            />
          </div>
        </div>
        <Button size="sm" variant="secondary" className="justify-self-start" onClick={incoming} data-testid="incoming">상담원 메시지 받기</Button>
      </section>

      <section className="grid gap-3" aria-labelledby="h-assistant">
        <h2 id="h-assistant" className="text-title font-semibold">도우미 (스트리밍 답)</h2>
        <div className="grid overflow-hidden rounded-lg bg-surface ring" style={{ height: 420, gridTemplateRows: "1fr auto" }}>
          <MessageList messages={qa} getKey={(x) => x.id} aria-label="도우미 대화" empty="무엇이든 물어보세요." data-testid="assistant">
            {(x) => (
              <>
                <Message side="sent">{x.q}</Message>
                <Message author="도우미">
                  <MessageBubble>
                    <StreamingText text={x.a} streaming={!x.done} data-testid={`answer-${x.id}`} />
                  </MessageBubble>
                </Message>
              </>
            )}
          </MessageList>
          <div className="border-t border-line p-3">
            <Composer onSend={stream} sendOn="mod-enter" placeholder="질문 입력 (⌘/Ctrl+Enter로 보내기)" data-testid="assistant-composer" />
          </div>
        </div>
      </section>
    </div>
  );
}
