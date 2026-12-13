import { useState } from "react";
import { Editable, Field, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  multiline: ctl.bool("multiline", false, { description: tr("Enter는 줄바꿈, ⌘/Ctrl+Enter가 확인.", "Enter adds a line; ⌘/Ctrl+Enter confirms.") }),
  submitOnBlur: ctl.bool("submitOnBlur", true, { description: tr("밖을 누르면 확인(끄면 취소).", "Leaving confirms (off: cancels).") }),
  showControls: ctl.bool("showControls", false),
  activationMode: ctl.radio("activationMode", ["click", "dblclick"], "click"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  disabled: ctl.bool("disabled", false),
  rtl: rtlControl,
};

const TITLE = tr("3분기 로드맵", "Q3 roadmap");
const save = (v: string) => new Promise<void>((resolve, reject) => setTimeout(() => (/fail|실패/i.test(v) ? reject(new Error()) : resolve()), 900));

function AsyncTitle() {
  const [title, setTitle] = useState(TITLE);
  return (
    <div className="w-full max-w-md text-headline font-semibold">
      <Editable
        aria-label={tr("문서 제목", "Document title")}
        value={title}
        onValueChange={setTitle}
        onSubmit={save}
        onSubmitError={() => toast(tr("제목을 저장하지 못했습니다", "Couldn't save the title"), { tone: "danger" })}
        placeholder={tr("제목 없음", "Untitled")}
      />
    </div>
  );
}

export default function EditablePage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "글자를 누르면(또는 Enter) 그 자리에서 입력으로 바뀝니다. Enter 확인, Esc 취소. 확인·취소 뒤 포커스는 글자로 돌아옵니다.",
          "Press the text (or Enter on it) to edit it in place. Enter confirms, Escape cancels; focus comes back to the text after either.",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full max-w-sm">
              <Editable
                key={String(v.multiline)}
                aria-label={tr("프로젝트 이름", "Project name")}
                defaultValue={v.multiline ? tr("고객 인터뷰 정리\n다음 분기 우선순위", "Customer interview notes\nNext quarter's priorities") : TITLE}
                multiline={v.multiline}
                submitOnBlur={v.submitOnBlur}
                showControls={v.showControls}
                activationMode={v.activationMode}
                size={v.size}
                disabled={v.disabled}
              />
            </div>
          </Dir>
        )}
        code={(v) => snippet(["Editable"], dirCode(v.rtl, jsx("Editable", {
          "aria-label": tr("프로젝트 이름", "Project name"), defaultValue: v.multiline ? undefined : TITLE, multiline: v.multiline,
          submitOnBlur: v.submitOnBlur ? undefined : raw("false"), showControls: v.showControls, activationMode: unless(v.activationMode, "click"),
          size: unless(v.size, "md"), disabled: v.disabled,
        })))}
      />

      <Examples>
        <Example
          title={tr("서버에 저장", "Saving to a server")}
          description={tr("onSubmit이 promise를 돌려주면 저장 중에는 새 글이 스피너와 함께 보이고, 실패하면 이전 글로 돌아갑니다. \"실패\"를 넣어 보세요.", "When onSubmit returns a promise the new text shows with a spinner meanwhile, and the old one comes back if it fails. Try a title with \"fail\".")}
          code={`<Editable
  aria-label="${tr("문서 제목", "Document title")}"
  value={title}
  onValueChange={setTitle}
  onSubmit={(v) => api.rename(doc.id, v)}
  onSubmitError={() => toast("${tr("제목을 저장하지 못했습니다", "Couldn't save the title")}", { tone: "danger" })}
  placeholder="${tr("제목 없음", "Untitled")}"
/>`}
        >
          <AsyncTitle />
        </Example>

        <Example
          title={tr("Field 검증", "Field validation")}
          description={tr("Field 안에서는 레이블·힌트·오류를 받고, 저장 전에 required·pattern과 Field의 validate를 검사합니다. 틀리면 입력이 열린 채 메시지가 뜹니다.", "Inside a Field it takes the label, hint and error, and checks required, pattern and the Field's validate before saving. An invalid text keeps the input open with the message.")}
          code={`<Field label="${tr("팀 이름", "Team name")}" validate={(v) => v.trim().length < 2 && "${tr("두 글자 이상 쓰세요.", "Use at least two characters.")}"}>
  <Editable name="team" defaultValue="${tr("디자인", "Design")}" required />
</Field>`}
        >
          <div className="w-full max-w-sm">
            <Field label={tr("팀 이름", "Team name")} validate={(v) => v.trim().length < 2 && tr("두 글자 이상 쓰세요.", "Use at least two characters.")}>
              <Editable name="team" defaultValue={tr("디자인", "Design")} required />
            </Field>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Editable"
          note={tr("네이티브 속성은 바깥 <div>로 가고, aria-label·aria-labelledby는 미리보기 버튼과 입력의 이름이 됩니다. 미리보기 이름은 \"레이블 + 글\"입니다.", "Native attributes go to the outer <div>; aria-label and aria-labelledby name the preview button and the input. The preview is named \"label + text\".")}
          rows={[
            { name: "value · defaultValue", type: "string", default: '""', description: tr("저장된 글(제어/비제어).", "The saved text (controlled or not).") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("저장된 글이 바뀔 때(비동기면 성공 뒤).", "When the saved text changes (after success, when async).") },
            { name: "onSubmit", type: "(value: string) => void | Promise", description: tr("확인할 때. promise면 저장 중 상태, 실패하면 되돌림.", "On confirm. A promise shows a saving state; a rejection reverts.") },
            { name: "onSubmitError", type: "(error, value) => void", description: tr("저장 promise가 실패할 때.", "When the save's promise rejects.") },
            { name: "onCancel", type: "() => void", description: tr("Esc·취소 버튼·(submitOnBlur=false면) 밖 누름.", "Escape, the cancel button, or a blur with submitOnBlur={false}.") },
            { name: "editing · defaultEditing · onEditingChange", type: "boolean · boolean · (editing) => void", description: tr("입력이 열려 있는지(제어/비제어).", "Whether the input is open (controlled or not).") },
            { name: "placeholder", type: "ReactNode", default: tr('"비어 있음"', '"Empty"'), description: tr("빈 글일 때 보이는 것. 문자열이면 입력의 placeholder도.", "Shown while empty; a string is also the input's placeholder.") },
            { name: "multiline", type: "boolean", default: "false", description: tr("textarea. Enter 줄바꿈, ⌘/Ctrl+Enter 확인.", "A textarea: Enter adds a line, ⌘/Ctrl+Enter confirms.") },
            { name: "submitOnBlur", type: "boolean", default: "true", description: tr("밖을 누르면 확인(false면 취소).", "Leaving confirms (false: cancels).") },
            { name: "selectOnFocus", type: "boolean", default: "true", description: tr("열릴 때 글 전체 선택(아니면 끝에 캐럿).", "Selects the text on open (else the caret goes to the end).") },
            { name: "activationMode", type: '"click" | "dblclick"', default: '"click"', description: tr("여는 방법. dblclick은 한 번 누름을 행 선택에 남깁니다(Enter는 그대로).", "How it opens. dblclick leaves a single click to a row (Enter still opens it).") },
            { name: "showControls", type: "boolean", default: "false", description: tr("입력 옆 확인(✓)·취소(✕) 버튼.", "Confirm (✓) and cancel (✕) buttons beside the input.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("상자 높이.", "Box height.") },
            { name: "disabled · readOnly · required", type: "boolean", description: tr("비활성 / 읽기만 / 필수(빈 글로 폼 제출 시 입력을 엽니다).", "Disabled / read-only / required (a form submit with no text opens the input).") },
            { name: "name", type: "string", description: tr("폼에 저장된 글을 이 이름으로 보냅니다.", "Submits the saved text with a form under this name.") },
            { name: "inputProps", type: "input·textarea props", description: tr("입력에 줄 네이티브 속성(maxLength, pattern, type…).", "Native props for the input (maxLength, pattern, type…).") },
            { name: "renderPreview", type: "(value: string) => ReactNode", description: tr("미리보기에 그릴 것(기본은 글 그대로).", "What the preview draws (the plain text by default).") },
            { name: "submitLabel · cancelLabel", type: "string", default: tr('"저장" · "취소"', '"Save" · "Cancel"'), description: tr("확인·취소 버튼 이름.", "The confirm and cancel buttons' names.") },
          ]}
        />
      </Props>
    </>
  );
}
