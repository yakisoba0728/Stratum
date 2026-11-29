import { useState } from "react";
import { Badge, Button, Field, IconButton, Input, Popover, RelativeTime, Switch, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  align: ctl.radio("align", ["start", "end"], "end"),
  title: ctl.bool("title(제목 줄과 닫기 버튼)", true),
  footer: ctl.bool("footer", true),
  closeLabel: ctl.text("closeLabel", "닫기", { when: (v) => !!v.title }),
};
type V = Values<typeof controls>;

function PopoverDemo({ v }: { v: V }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align={v.align}
      title={v.title ? "일정 알림" : undefined}
      aria-label={v.title ? undefined : "일정 알림"}
      closeLabel={v.closeLabel}
      trigger={<Button variant="secondary" icon={I.calendar}>알림 설정</Button>}
      content={
        <div className="grid gap-3">
          <Switch label="시작 10분 전" defaultChecked />
          <Switch label="하루 전 오전 9시" />
          <Switch label="일정이 바뀌면 알림" defaultChecked />
        </div>
      }
      footer={v.footer && (
        <>
          <Popover.Close><Button size="sm" variant="secondary">취소</Button></Popover.Close>
          <Button size="sm" onClick={() => { setOpen(false); toast("일정 알림을 저장했습니다", { tone: "success" }); }}>저장</Button>
        </>
      )}
    />
  );
}

const code = (v: V) =>
  snippet(["Button", "Popover", "Switch"], `const [open, setOpen] = useState(false);\n\n${jsx("Popover", {
    open: raw("open"), onOpenChange: raw("setOpen"), align: unless(v.align, "end"),
    title: v.title ? "일정 알림" : undefined, "aria-label": v.title ? undefined : "일정 알림",
    closeLabel: v.title ? unless(v.closeLabel, "닫기") : undefined,
    trigger: raw("<Button variant=\"secondary\">알림 설정</Button>"),
    content: raw(`\n  <div className="grid gap-3">\n    <Switch label="시작 10분 전" defaultChecked />\n    <Switch label="하루 전 오전 9시" />\n  </div>\n`),
    footer: v.footer ? raw(`\n  <>\n    <Popover.Close><Button size="sm" variant="secondary">취소</Button></Popover.Close>\n    <Button size="sm" onClick={() => { setOpen(false); save(); }}>저장</Button>\n  </>\n`) : undefined,
  })}`);

function Rename() {
  const [name, setName] = useState("웹사이트 개편");
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <span className="font-semibold">{name}</span>
      <Popover
        open={open}
        onOpenChange={setOpen}
        align="start"
        title="프로젝트 이름 바꾸기"
        trigger={<IconButton label="이름 바꾸기" icon={I.edit} />}
        content={
          <form
            id="rename-form"
            onSubmit={(e) => {
              e.preventDefault();
              const next = String(new FormData(e.currentTarget).get("name") ?? "").trim();
              if (!next) return;
              setName(next);
              setOpen(false);
              toast("이름을 바꿨습니다", { tone: "success" });
            }}
          >
            <Field label="이름" required>
              <Input name="name" defaultValue={name} data-autofocus maxLength={40} />
            </Field>
          </form>
        }
        footer={
          <>
            <Popover.Close><Button size="sm" variant="secondary">취소</Button></Popover.Close>
            <Button size="sm" type="submit" form="rename-form">저장</Button>
          </>
        }
      />
    </div>
  );
}

const NOTES = [
  { who: "이도윤", what: "‘로그인 흐름 다시 보기’를 맡겼습니다", at: Date.now() - 4 * 60_000 },
  { who: "결제", what: "카드가 12월에 만료됩니다", at: Date.now() - 2 * 3600_000 },
  { who: "최유나", what: "‘가격 페이지 문구’에 댓글을 남겼습니다", at: Date.now() - 26 * 3600_000 },
];

function Inbox() {
  return (
    <Popover
      aria-label="알림"
      trigger={<IconButton label="알림 3개" icon={I.bell} />}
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
      footer={<Popover.Close><Button size="sm" variant="transparent" onClick={() => toast("모두 읽음으로 표시했습니다")}>모두 읽음</Button></Popover.Close>}
    />
  );
}

export default function PopoverPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="Popover는 모달이 아닙니다. 바깥을 누르거나 Esc를 누르면 닫히고, 포커스는 열 때 패널로 들어갔다 닫을 때 트리거로 돌아옵니다."
        render={(v) => <PopoverDemo v={v} />}
        code={code}
      />

      <Examples>
        <Example
          title="그 자리에서 이름 바꾸기"
          description="content 안의 폼을 footer의 submit 버튼이 form 속성으로 가리킵니다. data-autofocus가 열릴 때 포커스를 받습니다."
          code={`const [open, setOpen] = useState(false);

<Popover
  open={open}
  onOpenChange={setOpen}
  align="start"
  title="프로젝트 이름 바꾸기"
  trigger={<IconButton label="이름 바꾸기" icon={<EditIcon />} />}
  content={
    <form id="rename-form" onSubmit={(e) => { e.preventDefault(); rename(e.currentTarget); setOpen(false); }}>
      <Field label="이름" required>
        <Input name="name" defaultValue={name} data-autofocus />
      </Field>
    </form>
  }
  footer={
    <>
      <Popover.Close><Button size="sm" variant="secondary">취소</Button></Popover.Close>
      <Button size="sm" type="submit" form="rename-form">저장</Button>
    </>
  }
/>`}
        >
          <Rename />
        </Example>

        <Example
          title="알림함"
          description="제목 없이 aria-label로 이름을 줍니다. 트리거 요소는 popovertarget을 받으므로 <button>(Button·IconButton)이어야 합니다."
          code={`<Popover
  aria-label="알림"
  trigger={<IconButton label="알림 3개" icon={<BellIcon />} />}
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
  footer={<Popover.Close><Button size="sm" variant="transparent" onClick={markAllRead}>모두 읽음</Button></Popover.Close>}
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
          note='네이티브 popover="auto" 패널(role="dialog")입니다. 다른 div 속성은 패널로 갑니다.'
          rows={[
            { name: "trigger", type: "ReactElement | ((props: TriggerProps) => ReactNode)", required: true, description: "패널을 여는 버튼. 요소면 popover 속성과 ref를 받고, 함수면 받은 props를 자기 요소에 펼칩니다." },
            { name: "content", type: "ReactNode", required: true, description: "패널 본문. 열 때 포커스를 받을 요소에 data-autofocus를 붙입니다(없으면 패널 자체)." },
            { name: "title", type: "ReactNode", description: "닫기 버튼이 있는 제목 줄. 패널의 이름도 됩니다. 없으면 aria-label을 주세요(그것도 없으면 트리거가 이름)." },
            { name: "footer", type: "ReactNode", description: "본문 아래 동작 줄. Popover.Close로 감싼 버튼은 패널을 닫습니다." },
            { name: "align", type: '"start" | "end"', default: '"end"', description: "트리거의 어느 가장자리에 맞출지. 자리가 없으면 뒤집힙니다." },
            { name: "closeLabel", type: "string", default: '"닫기"', description: "제목 줄 닫기 버튼의 이름." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: "제어·비제어 열림. onOpenChange는 사용자가(또는 브라우저가 바깥 클릭·Esc로) 바꿀 때만 불립니다." },
          ]}
        />
        <PropsTable
          title="Popover.Close"
          note="이름 있는 export PopoverClose도 됩니다."
          rows={[
            { name: "children", type: "ReactElement", required: true, description: "감싼 버튼에 popoverTarget·popoverTargetAction=\"hide\"를 붙여, 누르면 패널이 닫힙니다." },
          ]}
        />
      </Props>
    </>
  );
}
