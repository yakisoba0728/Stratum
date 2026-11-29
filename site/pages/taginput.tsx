import { useState } from "react";
import { Button, Field, TagInput, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const skills = ["디자인", "디자인 시스템", "데이터 분석", "마케팅", "번역", "사진", "영상 편집", "일정 관리", "고객 응대", "회계"];
const email = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || `${v}: 이메일 주소 형식이 아닙니다.`;

const controls = {
  size: ctl.radio("size", ["md", "sm"], "md"),
  placeholder: ctl.text("placeholder", "라벨 추가"),
  suggestions: ctl.bool("suggestions", false, { description: "입력하면 제안 목록이 뜹니다." }),
  max: ctl.number("max", 0, { min: 0, max: 10, description: "0이면 제한 없음." }),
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
        toast(`${emails.length}명에게 초대장을 보냈습니다`, { tone: "success" });
      }}
    >
      <Field label="초대할 사람" description="이메일 주소를 쉼표로 나눠 붙여 넣어도 됩니다. 최대 4명." required>
        <TagInput value={emails} onValueChange={setEmails} max={4} validate={email} placeholder="이메일 주소" />
      </Field>
      <div><Button type="submit">초대 보내기</Button></div>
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
            <Field label="라벨" description="Enter나 쉼표로 추가, 빈 칸에서 Backspace로 마지막 칩 삭제." className="w-full max-w-md">
              <TagInput
                key={`${v.readOnly}-${v.disabled}`}
                size={v.size}
                placeholder={v.placeholder}
                suggestions={v.suggestions ? skills : undefined}
                max={v.max || undefined}
                required={v.required}
                readOnly={v.readOnly}
                disabled={v.disabled}
                defaultValue={["긴급", "문서"]}
              />
            </Field>
          </Dir>
        )}
        code={(v) =>
          snippet(["Field", "TagInput"], dirCode(v.rtl, jsx("Field", { label: "라벨" }, jsx("TagInput", {
            value: raw("tags"), onValueChange: raw("setTags"), size: unless(v.size, "md"), placeholder: v.placeholder || undefined,
            suggestions: v.suggestions ? raw('["디자인", "마케팅", "번역"]') : undefined, max: v.max || undefined,
            required: v.required, readOnly: v.readOnly, disabled: v.disabled,
          }))))
        }
      />

      <Examples>
        <Example
          title="초대할 이메일"
          description="validate가 문자열을 돌려주면 칩이 되지 않고 이유가 오류로 뜹니다. max에 닿으면 입력란이 잠깁니다."
          stage="start"
          code={`const email = (v: string) =>
  /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(v) || \`\${v}: 이메일 주소 형식이 아닙니다.\`;

<form onSubmit={invite}>
  <Field label="초대할 사람" description="최대 4명." required>
    <TagInput value={emails} onValueChange={setEmails} max={4} validate={email} placeholder="이메일 주소" />
  </Field>
  <Button type="submit">초대 보내기</Button>
</form>`}
        >
          <InviteExample />
        </Example>

        <Example
          title="제안 목록과 폼 제출"
          description="suggestions를 주면 입력할 때 목록이 뜹니다. name이 있으면 태그마다 숨은 input으로 제출됩니다."
          stage="start"
          code={`<Field label="잘하는 일">
  <TagInput name="skills" suggestions={["디자인", "데이터 분석", "번역", "사진"]} placeholder="예: 사진" />
</Field>
// new FormData(form).getAll("skills") → ["디자인", "번역"]`}
        >
          <Field label="잘하는 일" className="w-full max-w-md">
            <TagInput name="skills" suggestions={skills} defaultValue={["번역"]} placeholder="예: 사진" />
          </Field>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="TagInput"
          note="네이티브 <input>의 속성(placeholder, name, readOnly, disabled …)도 받습니다."
          rows={[
            { name: "value / defaultValue", type: "string[]", default: "[]", description: "태그 목록(제어·비제어)." },
            { name: "onValueChange", type: "(tags: string[]) => void", description: "추가·삭제할 때." },
            { name: "suggestions", type: "string[]", description: "입력하며 보여 줄 제안. ↓/↑로 고르고 Enter로 추가." },
            { name: "required", type: "boolean", description: "하나 이상을 요구합니다." },
            { name: "requiredMessage", type: "string", default: '"하나 이상 입력하세요."', description: "비었을 때 오류." },
            { name: "max", type: "number", description: "최대 개수. 닿으면 입력란이 읽기 전용이 되고 안내가 뜹니다." },
            { name: "maxMessage", type: "(max: number) => string", default: '"최대 N개까지 입력할 수 있습니다."', description: "최대 안내." },
            { name: "validate", type: "(value: string) => string | true", description: "새 값 검사. 문자열이면 거절 이유." },
            { name: "removeLabel", type: "(tag: string) => string", default: '"{tag} 삭제"', description: "칩 삭제 버튼의 이름." },
            { name: "addedMessage / removedMessage / duplicateMessage", type: "(…) => string", description: "polite 알림 문구." },
            { name: "listLabel", type: "string", default: '"입력한 항목"', description: "칩 목록의 이름." },
            { name: "statusLabel", type: "(count: number) => string", default: '"제안 N개"', description: "제안 수 알림. \"\"이면 말하지 않습니다." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "컨트롤 높이." },
          ]}
        />
      </Props>
    </>
  );
}
