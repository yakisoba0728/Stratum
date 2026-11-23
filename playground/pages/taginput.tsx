import { useState } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
import { TagInput } from "../../src/react/taginput";

export const title = "TagInput";

const email = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) || `${v}: 이메일 주소 형식이 아닙니다.`;
const skills = ["디자인", "디자인 시스템", "데이터 분석", "마케팅", "번역", "사진", "영상 편집", "일정 관리", "고객 응대", "회계"];

export default function TagInputPage() {
  const [labels, setLabels] = useState(["긴급", "문서", "다음 주"]);
  const [sent, setSent] = useState("");

  return (
    <div className="grid gap-8" style={{ maxWidth: 560, paddingBottom: "40vh" }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">TagInput</h1>
        <p className="text-text-hint">
          <kbd>Enter</kbd>나 쉼표로 추가하고, 빈 칸에서 <kbd>Backspace</kbd>를 누르면 마지막 항목을 지웁니다. 입력 칸 맨 앞에서 <kbd>←</kbd>를 누르면
          칩으로 들어가 <kbd>←</kbd>·<kbd>→</kbd>로 옮기고 <kbd>Delete</kbd>로 지웁니다. 같은 값은 다시 들어가지 않고 원래 칩이 흔들립니다.
          개수 제한(<code>max</code>)에 닿으면 입력 칸이 잠기고 아래에 안내가 뜨며, 검사(<code>validate</code>)에 걸린 값은 칩이 되지 않고 이유가 오류로 표시됩니다.
        </p>
      </header>

      <Field label="라벨" description="쉼표로 나눈 목록을 붙여 넣어도 됩니다.">
        <TagInput value={labels} onValueChange={setLabels} placeholder="라벨 추가" data-testid="labels" />
      </Field>

      <Field label="초대할 사람" description="이메일 주소를 쉼표로 나눠 붙여 넣어도 됩니다. 최대 4명.">
        <TagInput max={4} validate={email} defaultValue={["minji@example.com"]} placeholder="이메일 주소" data-testid="invite" />
      </Field>

      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setSent(new FormData(e.currentTarget).getAll("skills").join(", ") || "(없음)");
        }}
      >
        <Field label="잘하는 일" description="입력하면 제안이 뜹니다. ↓로 골라 Enter." required>
          <TagInput name="skills" suggestions={skills} defaultValue={["번역"]} placeholder="예: 사진" data-testid="skills" />
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit" data-testid="submit">보내기</Button>
          <span className="font-mono text-sm text-text-hint" data-testid="sent">{sent}</span>
        </div>
      </form>

      <Field label="받는 사람(작게)">
        <TagInput size="sm" defaultValue={["minji@example.com"]} placeholder="이메일" />
      </Field>

      <Field label="잠긴 칸" disabled>
        <TagInput defaultValue={["읽기 전용", "보관함"]} />
      </Field>

      <p className="font-mono text-sm text-text-hint" data-testid="log">라벨={JSON.stringify(labels)}</p>
    </div>
  );
}
