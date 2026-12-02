import { useState } from "react";
import { Badge, Button, Field, IconButton, Input, Popover, RelativeTime, Switch, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const CLOSE = tr("닫기", "Close");
const CANCEL = tr("취소", "Cancel");
const SAVE = tr("저장", "Save");

const controls = {
  side: ctl.select("side", ["bottom", "top", "start", "end", "left", "right"], "bottom", { description: tr("자리가 모자라면 반대쪽으로 뒤집힙니다.", "Flips to the other side when there's no room.") }),
  align: ctl.radio("align", ["start", "center", "end"], "end"),
  sideOffset: ctl.number("sideOffset", 8, { min: 0, max: 32 }),
  alignOffset: ctl.number("alignOffset", 0, { min: -40, max: 40 }),
  arrow: ctl.bool("arrow", false),
  title: ctl.bool(tr("title(제목 줄과 닫기 버튼)", "title (header with a close button)"), true),
  footer: ctl.bool("footer", true),
  closeLabel: ctl.text("closeLabel", CLOSE, { when: (v) => !!v.title }),
  rtl: rtlControl,
};
type V = Values<typeof controls>;

const REMINDERS = tr("일정 알림", "Event reminders");
const SETTINGS = tr("알림 설정", "Reminders");
const BEFORE_10 = tr("시작 10분 전", "10 minutes before");
const DAY_BEFORE = tr("하루 전 오전 9시", "9 AM the day before");

function PopoverDemo({ v }: { v: V }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      side={v.side}
      align={v.align}
      sideOffset={v.sideOffset}
      alignOffset={v.alignOffset}
      arrow={v.arrow}
      title={v.title ? REMINDERS : undefined}
      aria-label={v.title ? undefined : REMINDERS}
      closeLabel={v.closeLabel}
      trigger={<Button variant="secondary" icon={I.calendar}>{SETTINGS}</Button>}
      content={
        <div className="grid gap-3">
          <Switch label={BEFORE_10} defaultChecked />
          <Switch label={DAY_BEFORE} />
          <Switch label={tr("일정이 바뀌면 알림", "When the event changes")} defaultChecked />
        </div>
      }
      footer={v.footer && (
        <>
          <Popover.Close><Button size="sm" variant="secondary">{CANCEL}</Button></Popover.Close>
          <Button size="sm" onClick={() => { setOpen(false); toast(tr("일정 알림을 저장했습니다", "Reminders saved"), { tone: "success" }); }}>{SAVE}</Button>
        </>
      )}
    />
  );
}

const code = (v: V) =>
  snippet(["Button", "Popover", "Switch"], `const [open, setOpen] = useState(false);\n\n${dirCode(v.rtl, jsx("Popover", {
    open: raw("open"), onOpenChange: raw("setOpen"), side: unless(v.side, "bottom"), align: unless(v.align, "end"),
    sideOffset: unless(v.sideOffset, 8), alignOffset: unless(v.alignOffset, 0), arrow: v.arrow,
    title: v.title ? REMINDERS : undefined, "aria-label": v.title ? undefined : REMINDERS,
    closeLabel: v.title ? unless(v.closeLabel, CLOSE) : undefined,
    trigger: raw(`<Button variant="secondary">${SETTINGS}</Button>`),
    content: raw(`\n  <div className="grid gap-3">\n    <Switch label="${BEFORE_10}" defaultChecked />\n    <Switch label="${DAY_BEFORE}" />\n  </div>\n`),
    footer: v.footer ? raw(`\n  <>\n    <Popover.Close><Button size="sm" variant="secondary">${CANCEL}</Button></Popover.Close>\n    <Button size="sm" onClick={() => { setOpen(false); save(); }}>${SAVE}</Button>\n  </>\n`) : undefined,
  }))}`);

const RENAME_TITLE = tr("프로젝트 이름 바꾸기", "Rename project");
const RENAME = tr("이름 바꾸기", "Rename");
const NAME = tr("이름", "Name");

function Rename() {
  const [name, setName] = useState(tr("웹사이트 개편", "Website redesign"));
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <span className="font-semibold">{name}</span>
      <Popover
        open={open}
        onOpenChange={setOpen}
        align="start"
        title={RENAME_TITLE}
        trigger={<IconButton label={RENAME} icon={I.edit} />}
        content={
          <form
            id="rename-form"
            onSubmit={(e) => {
              e.preventDefault();
              const next = String(new FormData(e.currentTarget).get("name") ?? "").trim();
              if (!next) return;
              setName(next);
              setOpen(false);
              toast(tr("이름을 바꿨습니다", "Renamed"), { tone: "success" });
            }}
          >
            <Field label={NAME} required>
              <Input name="name" defaultValue={name} data-autofocus maxLength={40} />
            </Field>
          </form>
        }
        footer={
          <>
            <Popover.Close><Button size="sm" variant="secondary">{CANCEL}</Button></Popover.Close>
            <Button size="sm" type="submit" form="rename-form">{SAVE}</Button>
          </>
        }
      />
    </div>
  );
}

const NOTES = tr([
  { who: "이도윤", what: "‘로그인 흐름 다시 보기’를 맡겼습니다", at: Date.now() - 4 * 60_000 },
  { who: "결제", what: "카드가 12월에 만료됩니다", at: Date.now() - 2 * 3600_000 },
  { who: "최유나", what: "‘가격 페이지 문구’에 댓글을 남겼습니다", at: Date.now() - 26 * 3600_000 },
], [
  { who: "Jordan Lee", what: "assigned you “Review the sign-in flow”", at: Date.now() - 4 * 60_000 },
  { who: "Billing", what: "your card expires in December", at: Date.now() - 2 * 3600_000 },
  { who: "Maya Brooks", what: "commented on “Pricing page copy”", at: Date.now() - 26 * 3600_000 },
]);
const INBOX = tr("알림", "Notifications");
const INBOX_BUTTON = tr("알림 3개", "3 notifications");
const MARK_READ = tr("모두 읽음", "Mark all read");

function Inbox() {
  return (
    <Popover
      aria-label={INBOX}
      trigger={<IconButton label={INBOX_BUTTON} icon={I.bell} />}
      content={
        <ul className="grid gap-3 list-none">
          {NOTES.map((n) => (
            <li key={n.what} className="grid gap-0.5">
              <span className="text-sm"><b className="font-medium">{n.who}</b> · {n.what}</span>
              <RelativeTime date={n.at} className="text-xs text-text-hint" />
            </li>
          ))}
        </ul>
      }
      footer={<Popover.Close><Button size="sm" variant="transparent" onClick={() => toast(tr("모두 읽음으로 표시했습니다", "Marked all as read"))}>{MARK_READ}</Button></Popover.Close>}
    />
  );
}

const MAU = tr("월간 활성 사용자", "Monthly active users");
const MAU_WHAT = tr("월간 활성 사용자란", "About monthly active users");
const MAU_BODY = tr("지난 30일 동안 한 번 이상 로그인한 사람 수입니다.", "People who signed in at least once in the last 30 days.");

function Hint() {
  return (
    <div className="flex items-center gap-1 text-sm">
      <span>{MAU}</span>
      <Popover
        side="end"
        align="center"
        arrow
        aria-label={MAU_WHAT}
        trigger={<IconButton size="xs" label={MAU_WHAT} icon={I.info} />}
        content={<p className="max-w-xs text-sm">{MAU_BODY} {tr("같은 사람이 여러 기기로 들어와도 한 번만 셉니다.", "Someone on several devices counts once.")}</p>}
      />
    </div>
  );
}

export default function PopoverPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("모달이 아닙니다. 바깥을 누르거나 Esc로 닫힙니다.", "Not modal. Closes on an outside click or Esc.")}
        render={(v) => <Dir rtl={v.rtl}><PopoverDemo v={v} /></Dir>}
        code={code}
      />

      <Examples>
        <Example
          title={tr("옆에 붙는 도움말", "Help beside a label")}
          description={tr("side=\"end\"는 LTR에서 오른쪽입니다. 폰에서는 아래 시트로.", "side=\"end\" is the right in LTR. On phones it opens as a bottom sheet.")}
          code={`<span>${MAU}</span>
<Popover
  side="end"
  align="center"
  arrow
  aria-label="${MAU_WHAT}"
  trigger={<IconButton size="xs" label="${MAU_WHAT}" icon={<InfoIcon />} />}
  content={<p className="max-w-xs text-sm">${MAU_BODY}</p>}
/>`}
        >
          <Hint />
        </Example>

        <Example
          title={tr("그 자리에서 이름 바꾸기", "Rename in place")}
          description={tr("footer의 submit 버튼은 form 속성으로 폼을 가리킵니다.", "The footer's submit button points at the form with its form attribute.")}
          code={`const [open, setOpen] = useState(false);

<Popover
  open={open}
  onOpenChange={setOpen}
  align="start"
  title="${RENAME_TITLE}"
  trigger={<IconButton label="${RENAME}" icon={<EditIcon />} />}
  content={
    <form id="rename-form" onSubmit={(e) => { e.preventDefault(); rename(e.currentTarget); setOpen(false); }}>
      <Field label="${NAME}" required>
        <Input name="name" defaultValue={name} data-autofocus />
      </Field>
    </form>
  }
  footer={
    <>
      <Popover.Close><Button size="sm" variant="secondary">${CANCEL}</Button></Popover.Close>
      <Button size="sm" type="submit" form="rename-form">${SAVE}</Button>
    </>
  }
/>`}
        >
          <Rename />
        </Example>

        <Example
          title={tr("알림함", "Notification inbox")}
          description={tr("제목이 없으면 aria-label로 이름을 줍니다. 트리거는 <button>이어야 합니다.", "Without a title, name it with aria-label. The trigger must be a <button>.")}
          code={`<Popover
  aria-label="${INBOX}"
  trigger={<IconButton label="${INBOX_BUTTON}" icon={<BellIcon />} />}
  content={
    <ul className="grid gap-3 list-none">
      {notes.map((n) => (
        <li key={n.id} className="grid gap-0.5">
          <span className="text-sm"><b>{n.who}</b> · {n.what}</span>
          <RelativeTime date={n.at} className="text-xs text-text-hint" />
        </li>
      ))}
    </ul>
  }
  footer={<Popover.Close><Button size="sm" variant="transparent" onClick={markAllRead}>${MARK_READ}</Button></Popover.Close>}
/>`}
        >
          <div className="flex items-center gap-2">
            <Inbox />
            <Badge tone="danger" count>3</Badge>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Popover"
          note={tr('네이티브 popover="auto" 패널(role="dialog")입니다. 다른 div 속성은 패널로 갑니다.', 'A native popover="auto" panel (role="dialog"). Other div attributes go to the panel.')}
          rows={[
            { name: "trigger", type: "ReactElement | ((props: TriggerProps) => ReactNode)", required: true, description: tr("패널을 여는 버튼. 요소면 popover 속성과 ref를 받고, 함수면 받은 props를 자기 요소에 펼칩니다.", "The button that opens the panel. An element gets the popover attributes and a ref; a function spreads the props it gets onto your element.") },
            { name: "content", type: "ReactNode", required: true, description: tr("패널 본문. 열 때 포커스를 받을 요소에 data-autofocus를 붙입니다(없으면 패널 자체).", "The panel's body. Mark the element to focus on open with data-autofocus (otherwise the panel itself).") },
            { name: "title", type: "ReactNode", description: tr("닫기 버튼이 있는 제목 줄이자 패널의 이름. 없으면 aria-label을 줍니다.", "A header with a close button, which also names the panel. Without it, give an aria-label.") },
            { name: "footer", type: "ReactNode", description: tr("본문 아래 동작 줄. Popover.Close로 감싼 버튼은 패널을 닫습니다.", "An action row under the body. Buttons wrapped in Popover.Close close the panel.") },
            { name: "side", type: '"top" | "bottom" | "start" | "end" | "left" | "right"', default: '"bottom"', description: tr("열 쪽. 자리가 모자라면 뒤집힙니다. start·end는 RTL에서 뒤바뀝니다.", "Which side it opens on. Flips when there's no room; start and end swap in RTL.") },
            { name: "align", type: '"start" | "center" | "end"', default: '"end"', description: tr("맞출 가장자리. 화면 밖으로 나가면 안으로 밀립니다.", "The edge to line up with. Pushed back on screen if it would overflow.") },
            { name: "sideOffset", type: "number", default: "8", description: tr("트리거와 패널 사이(px). arrow가 있으면 트리거와 화살표 끝 사이.", "Gap between trigger and panel (px); to the arrow's tip when there is one.") },
            { name: "alignOffset", type: "number", default: "0", description: tr("맞춘 가장자리에서 트리거 안쪽으로 옮기는 거리(px). center면 끝쪽으로.", "Shift inward from the aligned edge (px); toward the end when centered.") },
            { name: "arrow", type: "boolean", default: "false", description: tr("트리거 가운데를 가리키는 작은 화살표. 폰 시트에서는 숨습니다.", "A small arrow pointing at the trigger's center. Hidden in the phone sheet.") },
            { name: "closeLabel", type: "string", default: tr('"닫기"', '"Close"'), description: tr("제목 줄 닫기 버튼의 이름.", "The name of the header's close button.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: tr("제어·비제어 열림. onOpenChange는 사용자가(또는 브라우저가 바깥 클릭·Esc로) 바꿀 때만 불립니다.", "Controlled or uncontrolled open state. onOpenChange fires only for user changes (including the browser's outside click and Esc).") },
          ]}
        />
        <PropsTable
          title="Popover.Close"
          note={tr("이름 있는 export PopoverClose도 됩니다.", "Also available as the named export PopoverClose.")}
          rows={[
            { name: "children", type: "ReactElement", required: true, description: tr("감싼 버튼에 popoverTarget·popoverTargetAction=\"hide\"를 붙여, 누르면 패널이 닫힙니다.", "Adds popoverTarget and popoverTargetAction=\"hide\" to the wrapped button, so pressing it closes the panel.") },
          ]}
        />
      </Props>
    </>
  );
}
