import { useState } from "react";
import { Button, Field, TagInput, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const skills = tr(["디자인", "디자인 시스템", "데이터 분석", "마케팅", "번역", "사진", "영상 편집", "일정 관리", "고객 응대", "회계"], ["Design", "Design systems", "Data analysis", "Marketing", "Translation", "Photography", "Video editing", "Scheduling", "Customer support", "Accounting"]);
const email = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || tr(`${v}: 이메일 주소 형식이 아닙니다.`, `${v} isn't a valid email address.`);

const controls = {
  size: ctl.radio("size", ["md", "sm"], "md"),
  placeholder: ctl.text("placeholder", tr("라벨 추가", "Add label")),
  suggestions: ctl.bool("suggestions", false, { description: tr("입력하면 제안 목록이 뜹니다.", "Typing shows a list of suggestions.") }),
  max: ctl.number("max", 0, { min: 0, max: 10, description: tr("0이면 제한 없음.", "0 means no limit.") }),
  required: ctl.bool("required"),
  readOnly: ctl.bool("readOnly"),
  disabled: ctl.bool("disabled"),
  rtl: rtlControl,
};

function InviteExample() {
  const [emails, setEmails] = useState(["minji@example.com"]);
  return (
    <form
      className="grid w-full max-w-md gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        toast(tr(`${emails.length}명에게 초대장을 보냈습니다`, `Sent ${emails.length} ${emails.length === 1 ? "invite" : "invites"}`), { tone: "success" });
      }}
    >
      <Field label={tr("초대할 사람", "Invitees")} description={tr("이메일 주소를 쉼표로 나눠 붙여 넣어도 됩니다. 최대 4명.", "You can paste addresses separated by commas. Up to 4.")} required>
        <TagInput value={emails} onValueChange={setEmails} max={4} validate={email} placeholder={tr("이메일 주소", "Email address")} />
      </Field>
      <div><Button type="submit">{tr("초대 보내기", "Send invites")}</Button></div>
    </form>
  );
}

export default function TagInputPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Field label={tr("라벨", "Labels")} description={tr("Enter나 쉼표로 추가, 빈 칸에서 Backspace로 마지막 칩 삭제.", "Add with Enter or a comma; Backspace in an empty field removes the last chip.")} className="w-full max-w-md">
              <TagInput
                key={`${v.readOnly}-${v.disabled}`}
                size={v.size}
                placeholder={v.placeholder}
                suggestions={v.suggestions ? skills : undefined}
                max={v.max || undefined}
                required={v.required}
                readOnly={v.readOnly}
                disabled={v.disabled}
                defaultValue={tr(["긴급", "문서"], ["Urgent", "Docs"])}
              />
            </Field>
          </Dir>
        )}
        code={(v) =>
          snippet(["Field", "TagInput"], dirCode(v.rtl, jsx("Field", { label: tr("라벨", "Labels") }, jsx("TagInput", {
            value: raw("tags"), onValueChange: raw("setTags"), size: unless(v.size, "md"), placeholder: v.placeholder || undefined,
            suggestions: v.suggestions ? raw(tr('["디자인", "마케팅", "번역"]', '["Design", "Marketing", "Translation"]')) : undefined, max: v.max || undefined,
            required: v.required, readOnly: v.readOnly, disabled: v.disabled,
          }))))
        }
      />

      <Examples>
        <Example
          title={tr("초대할 이메일", "Emails to invite")}
          description={tr("validate가 문자열을 돌려주면 그 이유가 오류로 뜹니다.", "When validate returns a string, it shows as the error.")}
          stage="start"
          code={tr(`const email = (v: string) =>
  /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(v) || \`\${v}: 이메일 주소 형식이 아닙니다.\`;

<form onSubmit={invite}>
  <Field label="초대할 사람" description="최대 4명." required>
    <TagInput value={emails} onValueChange={setEmails} max={4} validate={email} placeholder="이메일 주소" />
  </Field>
  <Button type="submit">초대 보내기</Button>
</form>`, `const email = (v: string) =>
  /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(v) || \`\${v} isn't a valid email address.\`;

<form onSubmit={invite}>
  <Field label="Invitees" description="Up to 4." required>
    <TagInput value={emails} onValueChange={setEmails} max={4} validate={email} placeholder="Email address" />
  </Field>
  <Button type="submit">Send invites</Button>
</form>`)}
        >
          <InviteExample />
        </Example>

        <Example
          title={tr("제안 목록과 폼 제출", "Suggestions and form submission")}
          description={tr("name이 있으면 태그마다 숨은 input으로 제출됩니다.", "With a name, each tag is submitted through a hidden input.")}
          stage="start"
          code={tr(`<Field label="잘하는 일">
  <TagInput name="skills" suggestions={["디자인", "데이터 분석", "번역", "사진"]} placeholder="예: 사진" />
</Field>
// new FormData(form).getAll("skills") → ["디자인", "번역"]`, `<Field label="Skills">
  <TagInput name="skills" suggestions={["Design", "Data analysis", "Translation", "Photography"]} placeholder="e.g. Photography" />
</Field>
// new FormData(form).getAll("skills") → ["Design", "Translation"]`)}
        >
          <Field label={tr("잘하는 일", "Skills")} className="w-full max-w-md">
            <TagInput name="skills" suggestions={skills} defaultValue={tr(["번역"], ["Translation"])} placeholder={tr("예: 사진", "e.g. Photography")} />
          </Field>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="TagInput"
          note={tr("네이티브 <input> 속성도 받습니다.", "Also accepts native <input> props.")}
          rows={[
            { name: "value / defaultValue", type: "string[]", default: "[]", description: tr("태그 목록(제어·비제어).", "The tags (controlled or uncontrolled).") },
            { name: "onValueChange", type: "(tags: string[]) => void", description: tr("추가·삭제할 때.", "Called when tags are added or removed.") },
            { name: "suggestions", type: "string[]", description: tr("입력할 때 보여 줄 제안. ↓/↑로 고르고 Enter로 추가.", "Suggestions shown while typing. Pick with ↓/↑, add with Enter.") },
            { name: "required", type: "boolean", description: tr("하나 이상을 요구합니다.", "Requires at least one.") },
            { name: "requiredMessage", type: "string", default: tr('"하나 이상 입력하세요."', '"Enter at least one."'), description: tr("비었을 때 오류.", "The error when empty.") },
            { name: "max", type: "number", description: tr("최대 개수. 닿으면 입력란이 읽기 전용이 됩니다.", "The maximum count. Once reached, the field turns read-only.") },
            { name: "maxMessage", type: "(max: number) => string", default: tr('"최대 N개까지 입력할 수 있습니다."', '"You can enter up to N."'), description: tr("최대 안내.", "The limit notice.") },
            { name: "validate", type: "(value: string) => string | true", description: tr("새 값 검사. 문자열이면 거절 이유.", "Checks a new value. A string is the reason it's rejected.") },
            { name: "removeLabel", type: "(tag: string) => string", default: tr('"{tag} 삭제"', '"Remove {tag}"'), description: tr("칩 삭제 버튼의 이름.", "The name of a chip's remove button.") },
            { name: "addedMessage / removedMessage / duplicateMessage", type: "(…) => string", description: tr("polite 알림 문구.", "Polite announcement text.") },
            { name: "listLabel", type: "string", default: tr('"입력한 항목"', '"Entered items"'), description: tr("칩 목록의 이름.", "The name of the chip list.") },
            { name: "statusLabel", type: "(count: number) => string", default: tr('"제안 N개"', '"N suggestions"'), description: tr("제안 수 알림. \"\"이면 말하지 않습니다.", "Announces the suggestion count. \"\" announces nothing.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("컨트롤 높이.", "Control height.") },
          ]}
        />
      </Props>
    </>
  );
}
