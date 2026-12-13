import { useEffect, useRef, useState } from "react";
import {
  Avatar, Button, Composer, Message, MessageAttachment, MessageBubble, MessageDivider, MessageList, StreamingText, TypingIndicator, messageGroups,
  type MessageStatus,
} from "@yakihyuk0728/stratum-ui";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

type Msg = { id: number; mine: boolean; text: string; time: number; status?: MessageStatus };
const MIN = 60_000;
const SCRIPT = tr(
  ["안녕하세요, 결제 관련해서 문의드려요.", "네, 어떤 점이 궁금하신가요?", "지난달 영수증이 두 번 발행됐어요.", "주문 번호를 알려 주시겠어요?", "ORD-48213 입니다.", "확인했습니다. 중복 영수증은 취소해 두었어요."],
  ["Hi, I have a question about billing.", "Sure, what would you like to know?", "Last month's receipt was issued twice.", "Could you tell me the order number?", "It's ORD-48213.", "Thanks. I've cancelled the duplicate receipt."],
);
const AGENT = tr("상담원", "Support");
const start = Date.now();
const seed: Msg[] = Array.from({ length: 12 }, (_, i) => ({ id: i, mine: i % 2 === 0, text: SCRIPT[i % SCRIPT.length]!, time: start - (12 - i) * 3 * MIN, status: i % 2 === 0 ? "read" : undefined }));

const controls = {
  sendOn: ctl.radio("sendOn", ["enter", "mod-enter"], "enter"),
  typing: ctl.bool(tr("상대가 입력 중", "Other side typing")),
};

function Conversation({ sendOn, typing }: { sendOn: "enter" | "mod-enter"; typing: boolean }) {
  const [msgs, setMsgs] = useState(seed);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const groups = messageGroups(msgs, { author: (m) => (m.mine ? "me" : "agent"), time: (m) => m.time });
  const send = (text: string) => {
    const id = msgs.length;
    setMsgs((all) => [...all, { id, mine: true, text, time: Date.now(), status: "sending" }]);
    timers.current.push(setTimeout(() => setMsgs((all) => all.map((m) => (m.id === id ? { ...m, status: "read" } : m))), 700));
  };
  return (
    <div className="grid w-full max-w-lg overflow-hidden rounded-lg bg-surface ring" style={{ height: 460, gridTemplateRows: "1fr auto" }}>
      <MessageList
        messages={msgs}
        getKey={(m) => m.id}
        announce={(m) => (m.mine ? null : `${AGENT}: ${m.text}`)}
        footer={typing ? <TypingIndicator names={[AGENT]} avatar={<Avatar name={AGENT} size="sm" />} /> : null}
        aria-label={tr("고객 지원 대화", "Support conversation")}
      >
        {(m, i) => (
          <>
            {i === 0 && <MessageDivider date={m.time} />}
            <Message side={m.mine ? "sent" : "received"} author={m.mine ? undefined : AGENT} avatar={<Avatar name={AGENT} size="sm" />} time={m.time} status={m.status} group={groups[i]}>
              {m.text}
            </Message>
          </>
        )}
      </MessageList>
      <div className="border-t border-line p-3">
        <Composer onSend={send} sendOn={sendOn} />
      </div>
    </div>
  );
}

const ANSWER = tr(
  "영수증은 설정 → 결제 → 영수증에서 다시 받을 수 있습니다. 중복으로 발행된 영수증은 자동으로 취소되지 않으니, 주문 번호와 함께 알려 주세요. 처리는 보통 하루 안에 끝납니다.",
  "You can download receipts again under Settings → Billing → Receipts. Duplicates aren't cancelled automatically, so send us the order number. It usually takes less than a day.",
);
function StreamExample() {
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = () => {
    clearTimeout(timer.current);
    setText("");
    setStreaming(true);
    let at = 0;
    const step = () => {
      at = Math.min(ANSWER.length, at + 2 + Math.floor(Math.random() * 7));
      setText(ANSWER.slice(0, at));
      if (at < ANSWER.length) timer.current = setTimeout(step, 50 + Math.random() * 120);
      else setStreaming(false);
    };
    step();
  };
  return (
    <div className="grid w-full max-w-md gap-3">
      <Button size="sm" variant="secondary" className="justify-self-start" onClick={run}>{tr("답 받기", "Get an answer")}</Button>
      <Message author={tr("도우미", "Assistant")}>
        <MessageBubble><StreamingText text={text} streaming={streaming} /></MessageBubble>
      </Message>
    </div>
  );
}

export default function ChatPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "대화는 가장 최근 메시지에서 열리고, 맨 아래에 있는 동안 새 메시지를 따라갑니다. 위로 올려 읽는 동안에는 화면이 그대로이고 \"새 메시지 N개\" 단추가 나옵니다. 이전 메시지를 위에 불러와도 보던 자리가 움직이지 않습니다.",
          "A conversation opens at the newest message and follows new ones while you're at the bottom. Scrolled up, the view holds still and a \"N new messages\" button appears. Loading older messages above doesn't move what you're reading.",
        )}
        render={(v) => <Conversation sendOn={v.sendOn} typing={v.typing} />}
        code={() => `<MessageList messages={messages} getKey={(m) => m.id} onLoadOlder={loadOlder} footer={typing && <TypingIndicator names={["상담원"]} />}>
  {(m, i) => (
    <Message side={m.mine ? "sent" : "received"} author={m.author} avatar={<Avatar name={m.author} />}
             time={m.time} status={m.status} group={groups[i]}>
      {m.text}
    </Message>
  )}
</MessageList>
<Composer onSend={send} />`}
      />

      <Examples>
        <Example
          title={tr("묶음과 상태", "Runs and status")}
          description={tr("messageGroups가 같은 사람의 이어진 메시지를 묶습니다. 묶음에서는 아바타·이름·시각이 한 번만 나오고 맞닿은 모서리가 각집니다. 보낸 메시지는 보내는 중·보냄·전달됨·읽음·실패(다시 보내기)를 보여 줍니다.", "messageGroups joins consecutive messages from one author: the avatar, name and time show once per run, and the corners where bubbles meet are squared. Sent messages show sending, sent, delivered, read, or failed (with retry).")}
          code={`const groups = messageGroups(messages, { author: (m) => m.authorId, time: (m) => m.time });
<Message side="sent" status="failed" onRetry={resend} group={groups[i]}>…</Message>`}
        >
          <div className="grid w-full max-w-md gap-0">
            <Message author={AGENT} avatar={<Avatar name={AGENT} size="sm" />} group="first">{SCRIPT[1]}</Message>
            <Message author={AGENT} avatar={<Avatar name={AGENT} size="sm" />} group="last" time={start - 2 * MIN}>{SCRIPT[3]}</Message>
            <Message side="sent" group="first">{SCRIPT[4]}</Message>
            <Message side="sent" group="last" status="failed" onRetry={() => {}} time={start}>{tr("영수증 사진도 보낼게요.", "I'll send a photo of the receipt.")}</Message>
          </div>
        </Example>

        <Example
          title={tr("첨부와 올리기", "Attachments and uploads")}
          description={tr("파일 카드(이름, 크기)나 이미지 미리보기. 올리는 동안 진행 막대와 취소, 실패하면 이유를 보여 줍니다. Composer의 attachments 자리에 onRemove와 함께 둡니다.", "A file card (name, size) or an image preview; a progress bar and cancel while uploading, the reason when it failed. In the Composer's attachments slot, with onRemove.")}
          code={`<MessageAttachment name="보고서.pdf" size={1_258_291} href="/files/42" />
<MessageAttachment name="사진.png" preview={url} progress={40} onCancel={cancel} />`}
        >
          <div className="grid w-full max-w-md gap-3">
            <MessageAttachment name={tr("보고서.pdf", "report.pdf")} size={1_258_291} href="#" />
            <MessageAttachment name={tr("회의록.docx", "minutes.docx")} progress={64} onCancel={() => {}} />
            <Composer onSend={() => {}} canSend attachments={<MessageAttachment name={tr("예산.xlsx", "budget.xlsx")} size={20_480} onRemove={() => {}} />} />
          </div>
        </Example>

        <Example
          title={tr("스트리밍 답", "A streamed answer")}
          description={tr("조각으로 오는 글을 몇 글자씩 따라잡으며 보여 줍니다(동작 줄이기에서는 오는 대로). 스크린리더에는 숨은 log로 끝난 문장만 몇 개씩 읽어 줍니다.", "Text that arrives in pieces is shown catching up a few characters at a time (as it comes under reduced motion). Screen readers hear finished sentences, a few at a time, through a hidden log.")}
          code={`<StreamingText text={partial} streaming={!done} />`}
        >
          <StreamExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="MessageList"
          note={tr("메시지는 role=\"log\"(aria-live=\"off\": 스크롤하면 행이 새로 붙기 때문)이고 도착은 announce가 돌려준 글로 읽어 줍니다. 여러 개가 한꺼번에 오면 개수로 읽습니다. 가상 스크롤이라 긴 기록도 가볍습니다.", "Messages are in a role=\"log\" (aria-live=\"off\": rows also mount as you scroll); arrivals are read with the text announce returns, several at once as a count. Virtualized, so long histories stay light.")}
          rows={[
            { name: "messages", type: "readonly T[]", required: true, description: tr("오래된 것부터.", "Oldest first.") },
            { name: "getKey", type: "(message, index) => string | number", required: true, description: tr("안정된 키.", "A stable key.") },
            { name: "children", type: "(message, index) => ReactNode", required: true, description: tr("한 행(Message, MessageDivider…).", "One row (Message, MessageDivider…).") },
            { name: "onLoadOlder / loadingOlder", type: "() => void / boolean", description: tr("위 끝에서 이전 메시지 불러오기.", "Load older messages at the top.") },
            { name: "announce", type: "(message) => string | null", description: tr("도착한 메시지를 읽을 글(내가 보낸 것은 null).", "What to read for an arriving message (null for your own).") },
            { name: "footer", type: "ReactNode", description: tr("메시지 뒤(TypingIndicator). 맨 아래에 있으면 보이게 둡니다.", "After the messages (a TypingIndicator), kept in view at the bottom.") },
            { name: "estimateSize / empty / handleRef", type: "number / ReactNode / Ref", default: "64", description: tr("재기 전 높이, 빈 대화, scrollToEnd·scrollToMessage.", "Height before measuring, the empty state, scrollToEnd and scrollToMessage.") },
          ]}
        />
        <PropsTable
          title="Message"
          rows={[
            { name: "side", type: '"received" | "sent"', default: '"received"', description: tr("받은 쪽(시작)·보낸 쪽(끝).", "Received (start) or sent (end).") },
            { name: "author / avatar", type: "ReactNode", description: tr("묶음의 첫 메시지에 이름, 마지막에 아바타. 이름은 늘 숨은 글자로 읽습니다.", "The name on a run's first message, the avatar by its last; the name is always read out.") },
            { name: "time / timeZone", type: "DateInput / string", description: tr("묶음의 마지막 아래 시:분(제목에 전체 날짜).", "Hours and minutes under a run's last bubble (the full date in its title).") },
            { name: "status / onRetry", type: '"sending" | "sent" | "delivered" | "read" | "failed"', description: tr("보낸 메시지의 상태, 실패하면 다시 보내기.", "A sent message's status; retry when failed.") },
            { name: "group", type: '"single" | "first" | "middle" | "last"', default: '"single"', description: tr("messageGroups가 정한 묶음 자리.", "Its place in a run (from messageGroups).") },
          ]}
        />
        <PropsTable
          title="Composer"
          note={tr("나머지 속성은 textarea로 갑니다(name이면 폼과 함께 제출, 폼 초기화로 비워짐, Field 안에서 이름·설명 연결). 한글 조합을 끝내는 Enter로는 보내지 않습니다.", "Other props go to the textarea (with name it submits with a form, a form reset empties it, inside a Field it takes the label and description). The Enter that ends an IME composition never sends.")}
          rows={[
            { name: "onSend", type: "(text) => void | boolean | Promise", required: true, description: tr("보내기. false면 글을 남기고, Promise면 끝날 때까지 기다립니다.", "Send. false keeps the text; a promise waits for it.") },
            { name: "sendOn", type: '"enter" | "mod-enter"', default: '"enter"', description: tr("Enter로 보내기 / ⌘·Ctrl+Enter로 보내기.", "Enter sends / ⌘ or Ctrl+Enter sends.") },
            { name: "value / defaultValue / onValueChange", type: "string", description: tr("글.", "The text.") },
            { name: "attachments / leading / actions", type: "ReactNode", description: tr("첨부 줄, 앞쪽 단추, 보내기 앞 단추.", "The attachment row, a leading button, buttons before send.") },
            { name: "canSend / sendLabel / maxRows", type: "boolean / string / number", default: "– / 보내기 / 6", description: tr("보낼 것이 있는지, 보내기 단추 이름, 늘어나는 최대 줄 수.", "Whether there is something to send, the send button's name, the most rows it grows to.") },
          ]}
        />
        <PropsTable
          title="MessageAttachment · TypingIndicator · MessageDivider · StreamingText"
          rows={[
            { name: "MessageAttachment", type: "name, size, preview, href, progress, onCancel, error, onRemove", description: tr("파일·이미지, 올리는 중, 실패, 빼기.", "A file or image, uploading, failed, remove.") },
            { name: "TypingIndicator", type: "names, label, showLabel, avatar", description: tr("세 점(동작 줄이기에서는 멈춤)과 polite status.", "Three dots (still under reduced motion) and a polite status.") },
            { name: "MessageDivider", type: "date, now, timeZone, children", description: tr("오늘·어제·날짜, 또는 아무 글.", "Today, yesterday, a date, or any text.") },
            { name: "StreamingText", type: "text, streaming, announce, announceDelay", description: tr("부드럽게 따라잡는 글, 문장 단위 낭독.", "Text that catches up smoothly, read out by sentence.") },
          ]}
        />
      </Props>
    </>
  );
}
