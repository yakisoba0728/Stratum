import { useState } from "react";
import { Editable, Field, Switch } from "../../src/react";

export const title = "Editable";

/** A save that takes a moment, and fails when the text says so (to show the revert). */
const save = (v: string) => new Promise<void>((resolve, reject) => setTimeout(() => (v.includes("실패") ? reject(new Error("서버 오류")) : resolve()), 900));

export default function EditablePage() {
  const [title, setTitle] = useState("3분기 로드맵");
  const [error, setError] = useState("");
  const [blur, setBlur] = useState(true);
  return (
    <div className="grid max-w-2xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Editable</h1>
        <p className="text-text-hint">글자를 누르면(또는 Enter) 그 자리에서 입력으로 바뀝니다. Enter 확인, Esc 취소, 밖을 누르면 확인. 저장이 실패하면 이전 값으로 돌아갑니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-title">
        <h2 id="h-title" className="text-title font-semibold">문서 제목 (비동기 저장)</h2>
        <div className="text-headline font-semibold">
          <Editable
            aria-label="문서 제목"
            value={title}
            onValueChange={setTitle}
            onSubmit={save}
            onSubmitError={(e) => setError(String((e as Error).message))}
            placeholder="제목 없음"
            data-testid="title"
          />
        </div>
        <p className="text-sm text-text-hint">"실패"가 들어간 제목은 저장에 실패합니다. <output data-testid="title-error">{error}</output></p>
      </section>

      <section className="grid gap-4" aria-labelledby="h-field">
        <h2 id="h-field" className="text-title font-semibold">설정 (Field 검증)</h2>
        <Field label="팀 이름" description="두 글자 이상" validate={(v) => v.trim().length < 2 && "두 글자 이상 쓰세요."}>
          <Editable defaultValue="디자인" required name="team" data-testid="team" />
        </Field>
        <Field label="알림 메일">
          <Editable defaultValue="alerts@example.com" inputProps={{ type: "email" }} showControls data-testid="mail" />
        </Field>
        <Field label="프로젝트 설명">
          <Editable multiline defaultValue={"고객 인터뷰를 정리하고\n다음 분기 우선순위를 정합니다."} showControls data-testid="desc" />
        </Field>
      </section>

      <section className="grid gap-3" aria-labelledby="h-list">
        <h2 id="h-list" className="text-title font-semibold">목록 안 (두 번 눌러 편집, 작게)</h2>
        <Switch label="밖을 누르면 확인" checked={blur} onCheckedChange={setBlur} />
        <ul className="grid gap-1">
          {["보고서.pdf", "회의록.docx", "예산.xlsx"].map((f) => (
            <li key={f} className="rounded-md px-2 hover:bg-hover">
              <Editable aria-label="파일 이름" defaultValue={f} size="sm" activationMode="dblclick" submitOnBlur={blur} data-testid={`file-${f}`} />
            </li>
          ))}
        </ul>
        <Editable aria-label="담당자" defaultValue="김하나" readOnly />
      </section>
    </div>
  );
}
