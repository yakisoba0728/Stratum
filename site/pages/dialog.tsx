import { useState } from "react";
import { Button, ConfirmDialog, Dialog, Field, Input, Select, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const controls = {
  kind: ctl.radio("컴포넌트", [{ value: "dialog", label: "Dialog" }, { value: "confirm", label: "ConfirmDialog" }], "dialog"),
  size: ctl.radio("size", ["md", "lg"], "md", { when: (v) => v.kind === "dialog" }),
  icon: ctl.select("Dialog.Icon tone", [{ value: "none", label: "없음" }, "default", "warning", "danger", "success"], "none", { when: (v) => v.kind === "dialog" }),
  long: ctl.bool("긴 본문(스크롤)", false, { when: (v) => v.kind === "dialog" }),
  tone: ctl.radio("tone", ["default", "warning", "danger"], "danger", { when: (v) => v.kind === "confirm" }),
  requireText: ctl.bool("requireText(문구 입력)", false, { when: (v) => v.kind === "confirm" }),
  async: ctl.bool("비동기 onConfirm", true, { when: (v) => v.kind === "confirm" }),
  fail: ctl.bool("작업 실패", false, { when: (v) => v.kind === "confirm" && !!v.async }),
  success: ctl.bool("success(완료 화면)", false, { when: (v) => v.kind === "confirm" }),
  dismissible: ctl.bool("dismissible", true, { description: "끄면 Esc·바깥 클릭·닫기 요청을 살짝 튕기며 거절합니다." }),
};
type V = Values<typeof controls>;

const TERMS = Array.from({ length: 8 }, (_, i) => `${i + 1}. 요금은 매월 1일에 청구되며, 좌석 수가 바뀌면 다음 청구서에 일할 계산되어 반영됩니다. 해지하면 남은 기간까지 사용할 수 있습니다.`);

function DialogDemo({ v }: { v: V }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen} size={v.size} dismissible={v.dismissible} trigger={<Button icon={I.users}>팀원 초대</Button>}>
      <Dialog.Body>
        {v.icon !== "none" && <Dialog.Icon tone={v.icon} />}
        <Dialog.Title>{v.long ? "Team 요금제 약관" : "팀원을 초대할까요?"}</Dialog.Title>
        <Dialog.Description>
          {v.long ? "초대하면 좌석이 하나 늘어납니다. 아래 약관을 확인하세요." : "haneul@acme.example 님에게 ‘웹사이트 개편’ 프로젝트 편집 권한으로 초대 메일을 보냅니다."}
        </Dialog.Description>
        {v.long && TERMS.map((t) => <p key={t} className="text-sm text-text-hint">{t}</p>)}
      </Dialog.Body>
      <Dialog.Actions>
        <Dialog.Close><Button variant="secondary">취소</Button></Dialog.Close>
        <Button onClick={() => { setOpen(false); toast("초대 메일을 보냈습니다", { tone: "success" }); }}>초대 보내기</Button>
      </Dialog.Actions>
    </Dialog>
  );
}

function ConfirmDemo({ v }: { v: V }) {
  return (
    <ConfirmDialog
      key={`${v.async}-${v.fail}-${v.success}`}
      trigger={<Button variant={v.tone === "danger" ? "danger" : "secondary"} icon={I.trash}>프로젝트 삭제</Button>}
      tone={v.tone}
      dismissible={v.dismissible}
      title="‘모바일 앱’ 프로젝트를 삭제할까요?"
      description="작업 128개와 파일 42개가 함께 지워지며 되돌릴 수 없습니다."
      confirmLabel="삭제"
      busyLabel={v.async ? "삭제하는 중…" : undefined}
      requireText={v.requireText ? "모바일 앱" : undefined}
      success={v.success ? { title: "삭제했습니다", description: "30일 동안 휴지통에서 복구할 수 있습니다." } : undefined}
      onConfirm={
        v.async
          ? async () => {
              await wait(1400);
              if (v.fail) throw new Error("서버에 연결하지 못했습니다. 잠시 뒤 다시 시도하세요.");
              if (!v.success) toast("프로젝트를 삭제했습니다", { tone: "success" });
            }
          : () => { if (!v.success) toast("프로젝트를 삭제했습니다", { tone: "success" }); }
      }
    />
  );
}

function dialogCode(v: V) {
  const body = [
    v.icon !== "none" ? jsx("Dialog.Icon", { tone: unless(v.icon, "default") }) : null,
    jsx("Dialog.Title", {}, v.long ? "Team 요금제 약관" : "팀원을 초대할까요?"),
    jsx("Dialog.Description", {}, v.long ? "초대하면 좌석이 하나 늘어납니다. 아래 약관을 확인하세요." : "haneul@acme.example 님에게 초대 메일을 보냅니다."),
    v.long ? "{terms.map((t) => <p key={t}>{t}</p>)}" : null,
  ];
  const dialog = jsx("Dialog", {
    open: raw("open"), onOpenChange: raw("setOpen"), size: unless(v.size, "md"), dismissible: v.dismissible ? undefined : raw("false"),
    trigger: raw("<Button>팀원 초대</Button>"),
  }, [
    jsx("Dialog.Body", {}, body),
    jsx("Dialog.Actions", {}, [
      "<Dialog.Close><Button variant=\"secondary\">취소</Button></Dialog.Close>",
      "<Button onClick={() => { setOpen(false); invite(); }}>초대 보내기</Button>",
    ]),
  ]);
  return snippet(["Button", "Dialog"], `const [open, setOpen] = useState(false);\n\n${dialog}`);
}

function confirmCode(v: V) {
  const onConfirm = !v.async
    ? "() => deleteProject()"
    : `async () => {\n  await deleteProject();${v.fail ? " // 거부되면 오류 문구를 보이고 다시 누를 수 있게" : ""}\n${v.success ? "" : "  toast(\"프로젝트를 삭제했습니다\", { tone: \"success\" });\n"}}`;
  return snippet(v.success || !v.async ? ["Button", "ConfirmDialog"] : ["Button", "ConfirmDialog", "toast"], jsx("ConfirmDialog", {
    trigger: raw(`<Button variant="${v.tone === "danger" ? "danger" : "secondary"}">프로젝트 삭제</Button>`),
    tone: unless(v.tone, "default"),
    dismissible: v.dismissible ? undefined : raw("false"),
    title: "‘모바일 앱’ 프로젝트를 삭제할까요?",
    description: "작업 128개와 파일 42개가 함께 지워지며 되돌릴 수 없습니다.",
    confirmLabel: "삭제",
    busyLabel: v.async ? "삭제하는 중…" : undefined,
    requireText: v.requireText ? "모바일 앱" : undefined,
    success: v.success ? raw("{ title: \"삭제했습니다\", description: \"30일 동안 휴지통에서 복구할 수 있습니다.\" }") : undefined,
    onConfirm: raw(onConfirm),
  }));
}

const ROLES = [{ value: "editor", label: "편집자" }, { value: "member", label: "멤버" }, { value: "guest", label: "게스트" }];

function InviteForm() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen} dismissible={!busy} trigger={<Button icon={I.plus}>팀원 초대</Button>}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const email = new FormData(e.currentTarget).get("email");
          setBusy(true);
          await wait(1000);
          setBusy(false);
          setOpen(false);
          toast(`${email} 님에게 초대 메일을 보냈습니다`, { tone: "success" });
        }}
      >
        <Dialog.Body>
          <Dialog.Title>팀원 초대</Dialog.Title>
          <Dialog.Description>초대받은 사람은 메일의 링크로 바로 들어올 수 있습니다.</Dialog.Description>
          <div className="grid gap-4">
            <Field label="이메일" required>
              <Input name="email" type="email" placeholder="name@company.com" autoComplete="off" data-autofocus />
            </Field>
            <Field label="역할">
              <Select name="role" defaultValue="editor" options={ROLES} />
            </Field>
          </div>
        </Dialog.Body>
        <Dialog.Actions>
          <Dialog.Close><Button variant="secondary" disabled={busy}>취소</Button></Dialog.Close>
          <Button type="submit" loading={busy}>초대 보내기</Button>
        </Dialog.Actions>
      </form>
    </Dialog>
  );
}

function Unsaved() {
  return (
    <Dialog trigger={<Button variant="secondary">편집기 닫기</Button>}>
      <Dialog.Body>
        <Dialog.Icon tone="warning" />
        <Dialog.Title>저장하지 않은 변경이 있습니다</Dialog.Title>
        <Dialog.Description>‘11월 정산 보고서’의 변경 3건이 아직 저장되지 않았습니다.</Dialog.Description>
      </Dialog.Body>
      <Dialog.Actions>
        <Dialog.Close><Button variant="transparent" onClick={() => toast("변경을 버렸습니다")}>버리기</Button></Dialog.Close>
        <Dialog.Close><Button variant="secondary">계속 편집</Button></Dialog.Close>
        <Dialog.Close><Button onClick={() => toast("저장했습니다", { tone: "success" })}>저장하고 닫기</Button></Dialog.Close>
      </Dialog.Actions>
    </Dialog>
  );
}

export default function DialogPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="열고 Esc·바깥 클릭·Tab으로 동작을 확인해 보세요. 폰 너비에서는 아래에서 올라오는 시트가 됩니다."
        render={(v) => (v.kind === "dialog" ? <DialogDemo v={v} /> : <ConfirmDemo v={v} />)}
        code={(v) => (v.kind === "dialog" ? dialogCode(v) : confirmCode(v))}
      />

      <Examples>
        <Example
          title="폼이 든 대화상자"
          description="<form>이 Body와 Actions를 함께 감쌀 수 있습니다. 보내는 동안 dismissible={!busy}로 닫기를 막고, data-autofocus로 첫 포커스를 정합니다."
          code={`function InviteDialog() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen} dismissible={!busy} trigger={<Button>팀원 초대</Button>}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await invite(new FormData(e.currentTarget));
          setBusy(false);
          setOpen(false);
          toast("초대 메일을 보냈습니다", { tone: "success" });
        }}
      >
        <Dialog.Body>
          <Dialog.Title>팀원 초대</Dialog.Title>
          <Dialog.Description>초대받은 사람은 메일의 링크로 바로 들어올 수 있습니다.</Dialog.Description>
          <div className="grid gap-4">
            <Field label="이메일" required>
              <Input name="email" type="email" placeholder="name@company.com" data-autofocus />
            </Field>
            <Field label="역할">
              <Select name="role" defaultValue="editor" options={roles} />
            </Field>
          </div>
        </Dialog.Body>
        <Dialog.Actions>
          <Dialog.Close><Button variant="secondary" disabled={busy}>취소</Button></Dialog.Close>
          <Button type="submit" loading={busy}>초대 보내기</Button>
        </Dialog.Actions>
      </form>
    </Dialog>
  );
}`}
        >
          <InviteForm />
        </Example>

        <Example
          title="이름을 입력해야 지울 수 있는 확인"
          description="requireText가 정확히 입력될 때까지 확인 버튼이 꺼져 있습니다. onConfirm이 Promise를 돌려주면 끝날 때까지 바쁜 상태로 열려 있습니다."
          code={`<ConfirmDialog
  trigger={<Button variant="danger">작업 공간 삭제</Button>}
  tone="danger"
  title="‘acme-web’ 작업 공간을 삭제할까요?"
  description="팀원 24명의 접근 권한과 모든 프로젝트가 사라집니다."
  requireText="acme-web"
  confirmLabel="영구 삭제"
  busyLabel="삭제하는 중…"
  onConfirm={async () => {
    await deleteWorkspace();
    toast("작업 공간을 삭제했습니다", { tone: "success" });
  }}
/>`}
        >
          <ConfirmDialog
            trigger={<Button variant="danger">작업 공간 삭제</Button>}
            tone="danger"
            title="‘acme-web’ 작업 공간을 삭제할까요?"
            description="팀원 24명의 접근 권한과 모든 프로젝트가 사라집니다."
            requireText="acme-web"
            confirmLabel="영구 삭제"
            busyLabel="삭제하는 중…"
            onConfirm={async () => {
              await wait(1200);
              toast("작업 공간을 삭제했습니다", { tone: "success" });
            }}
          />
        </Example>

        <Example
          title="세 갈래 선택"
          description="Dialog.Close로 감싼 버튼은 Esc와 같은 닫기 요청을 보내므로 상태 없이도 닫힙니다. 자기 onClick이 먼저 실행됩니다."
          code={`<Dialog trigger={<Button variant="secondary">편집기 닫기</Button>}>
  <Dialog.Body>
    <Dialog.Icon tone="warning" />
    <Dialog.Title>저장하지 않은 변경이 있습니다</Dialog.Title>
    <Dialog.Description>‘11월 정산 보고서’의 변경 3건이 아직 저장되지 않았습니다.</Dialog.Description>
  </Dialog.Body>
  <Dialog.Actions>
    <Dialog.Close><Button variant="transparent" onClick={discard}>버리기</Button></Dialog.Close>
    <Dialog.Close><Button variant="secondary">계속 편집</Button></Dialog.Close>
    <Dialog.Close><Button onClick={save}>저장하고 닫기</Button></Dialog.Close>
  </Dialog.Actions>
</Dialog>`}
        >
          <Unsaved />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Dialog"
          note="네이티브 <dialog>의 속성을 받습니다(open 제외). 열면 첫 [data-autofocus] 요소에, 없으면 브라우저가 고른 첫 요소에 포커스하고 닫으면 트리거(없으면 연 요소)로 돌려줍니다."
          rows={[
            { name: "trigger", type: "ReactElement | ((props: TriggerProps) => ReactNode)", description: "여는 버튼. aria-haspopup·aria-expanded·aria-controls가 붙습니다. 자기 onClick이 먼저 실행되고 preventDefault하면 열지 않습니다." },
            { name: "open", type: "boolean", description: "제어 모드. onOpenChange로 바꿉니다." },
            { name: "defaultOpen", type: "boolean", default: "false", description: "비제어 모드에서 처음부터 열기." },
            { name: "onOpenChange", type: "(open: boolean) => void", description: "Esc·바깥 클릭·Dialog.Close·<form method=\"dialog\">이면 false, trigger를 누르면 true." },
            { name: "size", type: '"md" | "lg"', default: '"md"', description: "너비 480px 또는 560px." },
            { name: "dismissible", type: "boolean", default: "true", description: "false면 Esc·바깥 클릭·닫기 요청을 살짝 튕기며 거절합니다(작업 중 등)." },
          ]}
        />
        <PropsTable
          title="Dialog의 부품"
          note="점 접근(Dialog.Title)과 이름 있는 export(DialogTitle) 둘 다 됩니다."
          rows={[
            { name: "Dialog.Body", type: "ComponentProps<\"div\">", description: "아이콘·제목·설명·내용. 넘치면 스크롤되고 위아래 가장자리가 흐려집니다." },
            { name: "Dialog.Title", type: "ComponentProps<\"h2\">", description: "대화상자의 이름(aria-labelledby)." },
            { name: "Dialog.Description", type: "ComponentProps<\"p\">", description: "설명(aria-describedby)." },
            { name: "Dialog.Actions", type: "ComponentProps<\"div\">", description: "아래쪽 버튼 줄. 폰에서는 세로로 쌓입니다." },
            { name: "Dialog.Icon", type: '{ tone?: "default" | "danger" | "warning" | "success"; children?: ReactNode }', default: 'tone="default"', description: "제목 위의 둥근 아이콘. children이 없으면 톤에 맞는 기본 아이콘." },
            { name: "Dialog.Close", type: "{ children: ReactElement }", description: "감싼 버튼이 Esc와 같은 닫기 요청을 보냅니다(dismissible을 따름). 자식 onClick에서 preventDefault하면 건너뜁니다." },
          ]}
        />
        <PropsTable
          title="ConfirmDialog"
          note="Dialog의 props(open·defaultOpen·onOpenChange·trigger·size·dismissible)를 모두 받습니다. role은 alertdialog입니다."
          rows={[
            { name: "title", type: "ReactNode", required: true, description: "묻는 문장." },
            { name: "description", type: "ReactNode", description: "결과 설명." },
            { name: "children", type: "ReactNode", description: "설명과 버튼 사이의 추가 내용(바뀌는 것 목록 등)." },
            { name: "tone", type: '"default" | "danger" | "warning"', default: '"default"', description: "danger·warning은 제목 위에 톤 아이콘을 둡니다. 확인 버튼은 danger면 danger, warning(되돌릴 수 있지만 주의할 동작)이면 primary." },
            { name: "confirmLabel", type: "ReactNode", default: '"확인"', description: "확인 버튼 문구." },
            { name: "cancelLabel", type: "ReactNode", default: '"취소"', description: "취소 버튼 문구." },
            { name: "busyLabel", type: "ReactNode", description: "onConfirm의 Promise가 도는 동안의 확인 버튼 문구(기본은 confirmLabel)." },
            { name: "onConfirm", type: "() => unknown", description: "Promise를 돌려주면 끝날 때까지 바쁜 상태로 열려 있고, 거부되면 그 오류 메시지를 보이고 다시 누를 수 있습니다." },
            { name: "requireText", type: "string", description: "이 문구를 정확히 입력할 때까지 확인 버튼이 꺼집니다(앞뒤 공백 무시)." },
            { name: "requireTextLabel", type: "ReactNode", default: "확인하려면 … 문구를 입력하세요", description: "문구 입력란의 레이블." },
            { name: "mismatchMessage", type: "ReactNode", default: '"입력한 문구가 일치하지 않습니다."', description: "틀린 문구로 Enter를 눌렀을 때의 오류." },
            { name: "errorMessage", type: "ReactNode", default: '"작업을 마치지 못했습니다. 다시 시도해 주세요."', description: "거부가 자기 Error 메시지를 갖지 않을 때." },
            { name: "success", type: "{ title; description?; children?; closeLabel? }", description: "주면 성공 뒤 닫는 대신 완료 화면으로 바뀝니다(닫기 버튼 기본 \"완료\")." },
          ]}
        />
      </Props>
    </>
  );
}
