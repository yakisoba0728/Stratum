import { useState } from "react";
import { Button, ConfirmDialog, Dialog, Field, Input, Select, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const controls = {
  kind: ctl.radio(tr("컴포넌트", "Component"), [{ value: "dialog", label: "Dialog" }, { value: "confirm", label: "ConfirmDialog" }], "dialog"),
  size: ctl.radio("size", ["md", "lg"], "md", { when: (v) => v.kind === "dialog" }),
  icon: ctl.select("Dialog.Icon tone", [{ value: "none", label: tr("없음", "None") }, "default", "warning", "danger", "success"], "none", { when: (v) => v.kind === "dialog" }),
  long: ctl.bool(tr("긴 본문(스크롤)", "Long body (scrolls)"), false, { when: (v) => v.kind === "dialog" }),
  tone: ctl.radio("tone", ["default", "warning", "danger"], "danger", { when: (v) => v.kind === "confirm" }),
  requireText: ctl.bool(tr("requireText(문구 입력)", "requireText (type to confirm)"), false, { when: (v) => v.kind === "confirm" }),
  async: ctl.bool(tr("비동기 onConfirm", "Async onConfirm"), true, { when: (v) => v.kind === "confirm" }),
  fail: ctl.bool(tr("작업 실패", "Action fails"), false, { when: (v) => v.kind === "confirm" && !!v.async }),
  success: ctl.bool(tr("success(완료 화면)", "success (done screen)"), false, { when: (v) => v.kind === "confirm" }),
  dismissible: ctl.bool("dismissible", true, { description: tr("끄면 Esc나 바깥 클릭을 튕기며 거절합니다.", "When off, Esc and outside clicks are refused with a bounce.") }),
};
type V = Values<typeof controls>;

const TERMS = Array.from({ length: 8 }, (_, i) => tr(
  `${i + 1}. 요금은 매월 1일에 청구되며, 좌석 수가 바뀌면 다음 청구서에 일할 계산되어 반영됩니다. 해지하면 남은 기간까지 사용할 수 있습니다.`,
  `${i + 1}. You're billed on the 1st of each month; seat changes are prorated on the next invoice. If you cancel, you keep access until the period ends.`,
));

const D = {
  invite: tr("팀원 초대", "Invite teammates"),
  cancel: tr("취소", "Cancel"),
  send: tr("초대 보내기", "Send invite"),
  sent: tr("초대 메일을 보냈습니다", "Invite sent"),
  termsTitle: tr("Team 요금제 약관", "Team plan terms"),
  inviteTitle: tr("팀원을 초대할까요?", "Invite this teammate?"),
  termsDesc: tr("초대하면 좌석이 하나 늘어납니다. 아래 약관을 확인하세요.", "Inviting adds a seat. Please review the terms below."),
  deleteProject: tr("프로젝트 삭제", "Delete project"),
  confirmTitle: tr("‘모바일 앱’ 프로젝트를 삭제할까요?", "Delete the “Mobile app” project?"),
  confirmDesc: tr("작업 128개와 파일 42개가 함께 지워지며 되돌릴 수 없습니다.", "Its 128 tasks and 42 files will be deleted too. This can't be undone."),
  remove: tr("삭제", "Delete"),
  deleting: tr("삭제하는 중…", "Deleting…"),
  projectName: tr("모바일 앱", "Mobile app"),
  deleted: tr("삭제했습니다", "Deleted"),
  restore: tr("30일 동안 휴지통에서 복구할 수 있습니다.", "You can restore it from the trash for 30 days."),
  projectDeleted: tr("프로젝트를 삭제했습니다", "Project deleted"),
  formDesc: tr("초대받은 사람은 메일의 링크로 바로 들어올 수 있습니다.", "Invitees can join right away from the link in the email."),
  email: tr("이메일", "Email"),
  role: tr("역할", "Role"),
  deleteWs: tr("작업 공간 삭제", "Delete workspace"),
  wsTitle: tr("‘acme-web’ 작업 공간을 삭제할까요?", "Delete the “acme-web” workspace?"),
  wsDesc: tr("팀원 24명의 접근 권한과 모든 프로젝트가 사라집니다.", "All projects and access for 24 teammates will be removed."),
  forever: tr("영구 삭제", "Delete forever"),
  wsDeleted: tr("작업 공간을 삭제했습니다", "Workspace deleted"),
  closeEditor: tr("편집기 닫기", "Close editor"),
  unsavedTitle: tr("저장하지 않은 변경이 있습니다", "You have unsaved changes"),
  unsavedDesc: tr("‘11월 정산 보고서’의 변경 3건이 아직 저장되지 않았습니다.", "3 changes to “November settlement report” haven't been saved."),
  discard: tr("버리기", "Discard"),
  keep: tr("계속 편집", "Keep editing"),
  saveClose: tr("저장하고 닫기", "Save and close"),
};

function DialogDemo({ v }: { v: V }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen} size={v.size} dismissible={v.dismissible} trigger={<Button icon={I.users}>{D.invite}</Button>}>
      <Dialog.Body>
        {v.icon !== "none" && <Dialog.Icon tone={v.icon} />}
        <Dialog.Title>{v.long ? D.termsTitle : D.inviteTitle}</Dialog.Title>
        <Dialog.Description>
          {v.long ? D.termsDesc : tr("haneul@acme.example 님에게 ‘웹사이트 개편’ 프로젝트 편집 권한으로 초대 메일을 보냅니다.", "We'll email olivia@acme.example an invite to edit the “Website redesign” project.")}
        </Dialog.Description>
        {v.long && TERMS.map((t) => <p key={t} className="text-sm text-text-hint">{t}</p>)}
      </Dialog.Body>
      <Dialog.Actions>
        <Dialog.Close><Button variant="secondary">{D.cancel}</Button></Dialog.Close>
        <Button onClick={() => { setOpen(false); toast(D.sent, { tone: "success" }); }}>{D.send}</Button>
      </Dialog.Actions>
    </Dialog>
  );
}

function ConfirmDemo({ v }: { v: V }) {
  return (
    <ConfirmDialog
      key={`${v.async}-${v.fail}-${v.success}`}
      trigger={<Button variant={v.tone === "danger" ? "danger" : "secondary"} icon={I.trash}>{D.deleteProject}</Button>}
      tone={v.tone}
      dismissible={v.dismissible}
      title={D.confirmTitle}
      description={D.confirmDesc}
      confirmLabel={D.remove}
      busyLabel={v.async ? D.deleting : undefined}
      requireText={v.requireText ? D.projectName : undefined}
      success={v.success ? { title: D.deleted, description: D.restore } : undefined}
      onConfirm={
        v.async
          ? async () => {
              await wait(1400);
              if (v.fail) throw new Error(tr("서버에 연결하지 못했습니다. 잠시 뒤 다시 시도하세요.", "Couldn't reach the server. Try again in a moment."));
              if (!v.success) toast(D.projectDeleted, { tone: "success" });
            }
          : () => { if (!v.success) toast(D.projectDeleted, { tone: "success" }); }
      }
    />
  );
}

function dialogCode(v: V) {
  const body = [
    v.icon !== "none" ? jsx("Dialog.Icon", { tone: unless(v.icon, "default") }) : null,
    jsx("Dialog.Title", {}, v.long ? D.termsTitle : D.inviteTitle),
    jsx("Dialog.Description", {}, v.long ? D.termsDesc : tr("haneul@acme.example 님에게 초대 메일을 보냅니다.", "We'll email olivia@acme.example an invite.")),
    v.long ? "{terms.map((t) => <p key={t}>{t}</p>)}" : null,
  ];
  const dialog = jsx("Dialog", {
    open: raw("open"), onOpenChange: raw("setOpen"), size: unless(v.size, "md"), dismissible: v.dismissible ? undefined : raw("false"),
    trigger: raw(`<Button>${D.invite}</Button>`),
  }, [
    jsx("Dialog.Body", {}, body),
    jsx("Dialog.Actions", {}, [
      `<Dialog.Close><Button variant="secondary">${D.cancel}</Button></Dialog.Close>`,
      `<Button onClick={() => { setOpen(false); invite(); }}>${D.send}</Button>`,
    ]),
  ]);
  return snippet(["Button", "Dialog"], `const [open, setOpen] = useState(false);\n\n${dialog}`);
}

function confirmCode(v: V) {
  const onConfirm = !v.async
    ? "() => deleteProject()"
    : `async () => {\n  await deleteProject();${v.fail ? ` // ${tr("거부되면 오류 문구를 보이고 다시 누를 수 있게", "if it rejects, the error shows and it can be retried")}` : ""}\n${v.success ? "" : `  toast("${D.projectDeleted}", { tone: "success" });\n`}}`;
  return snippet(v.success || !v.async ? ["Button", "ConfirmDialog"] : ["Button", "ConfirmDialog", "toast"], jsx("ConfirmDialog", {
    trigger: raw(`<Button variant="${v.tone === "danger" ? "danger" : "secondary"}">${D.deleteProject}</Button>`),
    tone: unless(v.tone, "default"),
    dismissible: v.dismissible ? undefined : raw("false"),
    title: D.confirmTitle,
    description: D.confirmDesc,
    confirmLabel: D.remove,
    busyLabel: v.async ? D.deleting : undefined,
    requireText: v.requireText ? D.projectName : undefined,
    success: v.success ? raw(`{ title: "${D.deleted}", description: "${D.restore}" }`) : undefined,
    onConfirm: raw(onConfirm),
  }));
}

const ROLES = [{ value: "editor", label: tr("편집자", "Editor") }, { value: "member", label: tr("멤버", "Member") }, { value: "guest", label: tr("게스트", "Guest") }];

function InviteForm() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen} dismissible={!busy} trigger={<Button icon={I.plus}>{D.invite}</Button>}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const email = new FormData(e.currentTarget).get("email");
          setBusy(true);
          await wait(1000);
          setBusy(false);
          setOpen(false);
          toast(tr(`${email} 님에게 초대 메일을 보냈습니다`, `Invite sent to ${email}`), { tone: "success" });
        }}
      >
        <Dialog.Body>
          <Dialog.Title>{D.invite}</Dialog.Title>
          <Dialog.Description>{D.formDesc}</Dialog.Description>
          <div className="grid gap-4">
            <Field label={D.email} required>
              <Input name="email" type="email" placeholder="name@company.com" autoComplete="off" data-autofocus />
            </Field>
            <Field label={D.role}>
              <Select name="role" defaultValue="editor" options={ROLES} />
            </Field>
          </div>
        </Dialog.Body>
        <Dialog.Actions>
          <Dialog.Close><Button variant="secondary" disabled={busy}>{D.cancel}</Button></Dialog.Close>
          <Button type="submit" loading={busy}>{D.send}</Button>
        </Dialog.Actions>
      </form>
    </Dialog>
  );
}

function Unsaved() {
  return (
    <Dialog trigger={<Button variant="secondary">{D.closeEditor}</Button>}>
      <Dialog.Body>
        <Dialog.Icon tone="warning" />
        <Dialog.Title>{D.unsavedTitle}</Dialog.Title>
        <Dialog.Description>{D.unsavedDesc}</Dialog.Description>
      </Dialog.Body>
      <Dialog.Actions>
        <Dialog.Close><Button variant="transparent" onClick={() => toast(tr("변경을 버렸습니다", "Changes discarded"))}>{D.discard}</Button></Dialog.Close>
        <Dialog.Close><Button variant="secondary">{D.keep}</Button></Dialog.Close>
        <Dialog.Close><Button onClick={() => toast(tr("저장했습니다", "Saved"), { tone: "success" })}>{D.saveClose}</Button></Dialog.Close>
      </Dialog.Actions>
    </Dialog>
  );
}

export default function DialogPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("열고 Esc나 바깥 클릭을 해 보세요. 폰에서는 아래 시트로.", "Open it, then press Esc or click outside. On phones it's a bottom sheet.")}
        render={(v) => (v.kind === "dialog" ? <DialogDemo v={v} /> : <ConfirmDemo v={v} />)}
        code={(v) => (v.kind === "dialog" ? dialogCode(v) : confirmCode(v))}
      />

      <Examples>
        <Example
          title={tr("폼이 든 대화상자", "Dialog with a form")}
          description={tr("보내는 동안 dismissible={!busy}로 닫기를 막습니다. 첫 포커스는 data-autofocus로.", "dismissible={!busy} blocks closing while sending. Set first focus with data-autofocus.")}
          code={`function InviteDialog() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen} dismissible={!busy} trigger={<Button>${D.invite}</Button>}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await invite(new FormData(e.currentTarget));
          setBusy(false);
          setOpen(false);
          toast("${D.sent}", { tone: "success" });
        }}
      >
        <Dialog.Body>
          <Dialog.Title>${D.invite}</Dialog.Title>
          <Dialog.Description>${D.formDesc}</Dialog.Description>
          <div className="grid gap-4">
            <Field label="${D.email}" required>
              <Input name="email" type="email" placeholder="name@company.com" data-autofocus />
            </Field>
            <Field label="${D.role}">
              <Select name="role" defaultValue="editor" options={roles} />
            </Field>
          </div>
        </Dialog.Body>
        <Dialog.Actions>
          <Dialog.Close><Button variant="secondary" disabled={busy}>${D.cancel}</Button></Dialog.Close>
          <Button type="submit" loading={busy}>${D.send}</Button>
        </Dialog.Actions>
      </form>
    </Dialog>
  );
}`}
        >
          <InviteForm />
        </Example>

        <Example
          title={tr("이름을 입력해야 지울 수 있는 확인", "Type the name to confirm deletion")}
          description={tr("onConfirm이 Promise면 끝날 때까지 열려 있습니다.", "If onConfirm returns a Promise, the dialog stays open until it settles.")}
          code={`<ConfirmDialog
  trigger={<Button variant="danger">${D.deleteWs}</Button>}
  tone="danger"
  title="${D.wsTitle}"
  description="${D.wsDesc}"
  requireText="acme-web"
  confirmLabel="${D.forever}"
  busyLabel="${D.deleting}"
  onConfirm={async () => {
    await deleteWorkspace();
    toast("${D.wsDeleted}", { tone: "success" });
  }}
/>`}
        >
          <ConfirmDialog
            trigger={<Button variant="danger">{D.deleteWs}</Button>}
            tone="danger"
            title={D.wsTitle}
            description={D.wsDesc}
            requireText="acme-web"
            confirmLabel={D.forever}
            busyLabel={D.deleting}
            onConfirm={async () => {
              await wait(1200);
              toast(D.wsDeleted, { tone: "success" });
            }}
          />
        </Example>

        <Example
          title={tr("세 갈래 선택", "Three-way choice")}
          description={tr("Dialog.Close로 감싸면 상태 없이도 닫힙니다.", "Wrapping buttons in Dialog.Close closes the dialog without state.")}
          code={`<Dialog trigger={<Button variant="secondary">${D.closeEditor}</Button>}>
  <Dialog.Body>
    <Dialog.Icon tone="warning" />
    <Dialog.Title>${D.unsavedTitle}</Dialog.Title>
    <Dialog.Description>${D.unsavedDesc}</Dialog.Description>
  </Dialog.Body>
  <Dialog.Actions>
    <Dialog.Close><Button variant="transparent" onClick={discard}>${D.discard}</Button></Dialog.Close>
    <Dialog.Close><Button variant="secondary">${D.keep}</Button></Dialog.Close>
    <Dialog.Close><Button onClick={save}>${D.saveClose}</Button></Dialog.Close>
  </Dialog.Actions>
</Dialog>`}
        >
          <Unsaved />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Dialog"
          note={tr("네이티브 <dialog> 속성을 받습니다(open 제외). 열면 [data-autofocus]에 포커스하고, 닫으면 트리거로 돌려줍니다.", "Takes native <dialog> attributes (except open). Focuses [data-autofocus] on open and returns focus to the trigger on close.")}
          rows={[
            { name: "trigger", type: "ReactElement | ((props: TriggerProps) => ReactNode)", description: tr("여는 버튼. onClick에서 preventDefault하면 열지 않습니다.", "The opening button. preventDefault in its onClick keeps it closed.") },
            { name: "open", type: "boolean", description: tr("제어 모드. onOpenChange로 바꿉니다.", "Controlled mode; update it from onOpenChange.") },
            { name: "defaultOpen", type: "boolean", default: "false", description: tr("비제어 모드에서 처음부터 열기.", "Starts open in uncontrolled mode.") },
            { name: "onOpenChange", type: "(open: boolean) => void", description: tr("닫기 요청이면 false, trigger를 누르면 true.", "false on a close request, true when the trigger is pressed.") },
            { name: "size", type: '"md" | "lg"', default: '"md"', description: tr("너비 480px 또는 560px.", "480px or 560px wide.") },
            { name: "dismissible", type: "boolean", default: "true", description: tr("false면 닫기 요청을 튕기며 거절합니다(작업 중 등).", "When false, close requests are refused with a bounce (while busy, say).") },
          ]}
        />
        <PropsTable
          title={tr("Dialog의 부품", "Dialog parts")}
          note={tr("점 접근(Dialog.Title)과 이름 있는 export(DialogTitle) 둘 다 됩니다.", "Use dot access (Dialog.Title) or named exports (DialogTitle).")}
          rows={[
            { name: "Dialog.Body", type: "ComponentProps<\"div\">", description: tr("본문. 넘치면 스크롤되고 가장자리가 흐려집니다.", "The body. Scrolls when it overflows, with faded edges.") },
            { name: "Dialog.Title", type: "ComponentProps<\"h2\">", description: tr("대화상자의 이름(aria-labelledby).", "The dialog's name (aria-labelledby).") },
            { name: "Dialog.Description", type: "ComponentProps<\"p\">", description: tr("설명(aria-describedby).", "Description (aria-describedby).") },
            { name: "Dialog.Actions", type: "ComponentProps<\"div\">", description: tr("아래쪽 버튼 줄. 폰에서는 세로로 쌓입니다.", "The bottom button row. Stacks vertically on phones.") },
            { name: "Dialog.Icon", type: '{ tone?: "default" | "danger" | "warning" | "success"; children?: ReactNode }', default: 'tone="default"', description: tr("제목 위 둥근 아이콘. children이 없으면 톤의 기본 아이콘.", "A round icon above the title. Without children, the tone's default icon.") },
            { name: "Dialog.Close", type: "{ children: ReactElement }", description: tr("감싼 버튼이 Esc와 같은 닫기 요청을 보냅니다(dismissible을 따름).", "The wrapped button sends the same close request as Esc (respects dismissible).") },
          ]}
        />
        <PropsTable
          title="ConfirmDialog"
          note={tr("Dialog의 props를 모두 받습니다. role은 alertdialog입니다.", "Takes all of Dialog's props. Its role is alertdialog.")}
          rows={[
            { name: "title", type: "ReactNode", required: true, description: tr("묻는 문장.", "The question.") },
            { name: "description", type: "ReactNode", description: tr("결과 설명.", "Explains the consequences.") },
            { name: "children", type: "ReactNode", description: tr("설명과 버튼 사이의 추가 내용.", "Extra content between the description and the buttons.") },
            { name: "tone", type: '"default" | "danger" | "warning"', default: '"default"', description: tr("danger·warning은 톤 아이콘을 둡니다. 확인 버튼은 danger면 danger, warning이면 primary.", "danger and warning add a tone icon. The confirm button is danger for danger, primary for warning.") },
            { name: "confirmLabel", type: "ReactNode", default: tr('"확인"', '"Confirm"'), description: tr("확인 버튼 문구.", "Confirm button text.") },
            { name: "cancelLabel", type: "ReactNode", default: tr('"취소"', '"Cancel"'), description: tr("취소 버튼 문구.", "Cancel button text.") },
            { name: "busyLabel", type: "ReactNode", description: tr("onConfirm이 도는 동안의 확인 버튼 문구(기본 confirmLabel).", "Confirm button text while onConfirm runs (defaults to confirmLabel).") },
            { name: "onConfirm", type: "() => unknown", description: tr("Promise면 끝날 때까지 열려 있고, 거부되면 오류를 보입니다.", "With a Promise, stays open until it settles and shows an error if it rejects.") },
            { name: "requireText", type: "string", description: tr("이 문구를 입력해야 확인 버튼이 켜집니다(앞뒤 공백 무시).", "The confirm button enables only once this text is typed (surrounding spaces ignored).") },
            { name: "requireTextLabel", type: "ReactNode", default: tr("확인하려면 … 문구를 입력하세요", "Type … to confirm"), description: tr("문구 입력란의 레이블.", "Label of the text field.") },
            { name: "mismatchMessage", type: "ReactNode", default: tr('"입력한 문구가 일치하지 않습니다."', '"The text doesn\'t match."'), description: tr("틀린 문구로 Enter를 눌렀을 때의 오류.", "Error when Enter is pressed with the wrong text.") },
            { name: "errorMessage", type: "ReactNode", default: tr('"작업을 마치지 못했습니다. 다시 시도해 주세요."', '"Something went wrong. Please try again."'), description: tr("거부가 자기 Error 메시지를 갖지 않을 때.", "Used when the rejection has no Error message of its own.") },
            { name: "success", type: "{ title; description?; children?; closeLabel? }", description: tr("주면 성공 뒤 닫지 않고 완료 화면으로 바뀝니다.", "When given, success switches to a done screen instead of closing.") },
          ]}
        />
      </Props>
    </>
  );
}
