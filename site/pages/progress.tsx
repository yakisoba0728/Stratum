import { useEffect, useState, type CSSProperties } from "react";
import { Button, Progress, Spinner } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

/** The library's default labels, so the snippet leaves them out. */
const SPINNER_DEFAULT = tr("불러오는 중", "Loading");
const PROGRESS_DEFAULT = tr("진행률", "Progress");

const controls = {
  kind: ctl.radio(tr("컴포넌트", "Component"), [{ value: "progress", label: "Progress" }, { value: "spinner", label: "Spinner" }], "progress"),
  variant: ctl.radio("variant", ["linear", "circle"], "linear", { when: (v) => v.kind === "progress" }),
  indeterminate: ctl.bool(tr("값 없음 (불확정)", "No value (indeterminate)"), false, { when: (v) => v.kind === "progress" }),
  value: ctl.number("value", 64, { min: 0, max: 100, step: 1, when: (v) => v.kind === "progress" && !v.indeterminate }),
  max: ctl.number("max", 100, { min: 1, step: 1, when: (v) => v.kind === "progress" }),
  size: ctl.radio("size", ["sm", "md", "lg"], "md", { when: (v) => v.kind === "spinner" }),
  ringSize: ctl.radio("size", ["sm", "md", "lg"], "lg", { when: (v) => v.kind === "progress" && v.variant === "circle", description: tr("고리 크기(Spinner와 같은 16·18·24px).", "Ring size (16, 18 or 24px, like Spinner).") }),
  label: ctl.text("label", tr("업로드 진행률", "Upload progress")),
};

const FILE = tr("디자인 시안_v3.fig", "design-mockup_v3.fig");
const UPLOAD_LABEL = tr(`${FILE} 업로드`, `Uploading ${FILE}`);

function UploadExample() {
  const [value, setValue] = useState<number | null>(null);
  useEffect(() => {
    if (value === null || value >= 100) return;
    const t = setTimeout(() => setValue((v) => Math.min(100, (v ?? 0) + 7)), 180);
    return () => clearTimeout(t);
  }, [value]);
  const done = value === 100;
  return (
    <div className="grid w-full max-w-sm gap-2 rounded-lg bg-surface p-4 ring">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate font-medium">{FILE}</span>
        <span className="tabular-nums text-text-hint">{value === null ? tr("대기", "Waiting") : done ? tr("완료", "Done") : `${value}%`}</span>
      </div>
      <Progress value={value ?? 0} label={UPLOAD_LABEL} />
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" onClick={() => setValue(0)} disabled={value !== null && !done}>
          {done ? tr("다시 올리기", "Upload again") : tr("올리기", "Upload")}
        </Button>
      </div>
    </div>
  );
}

const RINGS = {
  sync: tr("동기화", "Sync"),
  storage: tr("저장 공간", "Storage"),
  onboarding: tr("온보딩", "Onboarding"),
  syncing: tr("동기화 중", "Syncing"),
};
const SENDING = tr("메일 보내는 중", "Sending email");
const SENDING_TEXT = tr("초대 메일 3통을 보내는 중…", "Sending 3 invites…");

export default function ProgressPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) =>
          v.kind === "spinner" ? (
            <Spinner size={v.size} label={v.label} />
          ) : (
            <div className={v.variant === "linear" ? "w-full max-w-sm" : undefined}>
              <Progress variant={v.variant} value={v.indeterminate ? null : v.value} max={v.max} label={v.label} size={v.variant === "circle" ? v.ringSize : undefined} />
            </div>
          )
        }
        code={(v) =>
          v.kind === "spinner"
            ? snippet(["Spinner"], jsx("Spinner", { size: unless(v.size, "md"), label: unless(v.label, SPINNER_DEFAULT) }))
            : snippet(["Progress"], jsx("Progress", {
                variant: unless(v.variant, "linear"),
                value: v.indeterminate ? undefined : v.value,
                max: unless(v.max, 100),
                size: v.variant === "circle" ? unless(v.ringSize, "lg") : undefined,
                label: unless(v.label, PROGRESS_DEFAULT),
              }))
        }
      />

      <Examples>
        <Example
          title={tr("파일 업로드 진행", "File upload progress")}
          description={tr("100에 닿으면 data-state=\"complete\"가 됩니다.", "At 100 it gets data-state=\"complete\".")}
          code={`<div className="grid gap-2">
  <div className="flex justify-between text-sm">
    <span>${FILE}</span>
    <span className="tabular-nums text-text-hint">{value}%</span>
  </div>
  <Progress value={value} label="${UPLOAD_LABEL}" />
</div>`}
        >
          <UploadExample />
        </Example>

        <Example
          title={tr("원형 진행과 크기", "Circular progress and sizes")}
          description={tr("원형 기본은 24px(lg). 다른 크기는 --progress-size로.", "The circle is 24px (lg) by default. For other sizes, use --progress-size.")}
          code={`<Progress variant="circle" size="sm" value={45} label="${RINGS.sync}" />
<Progress variant="circle" value={30} label="${RINGS.storage}" />
<Progress variant="circle" value={72} label="${RINGS.onboarding}" style={{ "--progress-size": "40px" } as CSSProperties} />
<Progress variant="circle" label="${RINGS.syncing}" />`}
        >
          <div className="flex items-center gap-6">
            <Progress variant="circle" size="sm" value={45} label={RINGS.sync} />
            <Progress variant="circle" value={30} label={RINGS.storage} />
            <Progress variant="circle" value={72} label={RINGS.onboarding} style={{ "--progress-size": "40px" } as CSSProperties} />
            <Progress variant="circle" label={RINGS.syncing} />
          </div>
        </Example>

        <Example
          title={tr("글 안의 스피너", "A spinner in text")}
          code={`<p className="flex items-center gap-2 text-sm text-text-hint">
  <Spinner size="sm" label="${SENDING}" /> ${SENDING_TEXT}
</p>`}
        >
          <p className="flex items-center gap-2 text-sm text-text-hint">
            <Spinner size="sm" label={SENDING} /> {SENDING_TEXT}
          </p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Progress"
          note={tr("role=\"progressbar\"와 aria-valuenow를 답니다. <div>의 속성도 받습니다.", "Sets role=\"progressbar\" and aria-valuenow. Takes <div> attributes too.")}
          rows={[
            { name: "value", type: "number | null", description: tr("현재 값. 생략하거나 null이면 불확정.", "The current value. Omitted or null means indeterminate.") },
            { name: "max", type: "number", default: "100", description: tr("최댓값. 0 이하이면 1로 셉니다(<progress>와 같음).", "The maximum. 0 or below counts as 1 (like <progress>).") },
            { name: "variant", type: '"linear" | "circle"', default: '"linear"', description: tr("막대 또는 고리.", "A bar or a ring.") },
            { name: "label", type: "string", default: `"${PROGRESS_DEFAULT}"`, description: tr("접근 가능한 이름. aria-labelledby가 있으면 쓰지 않습니다.", "The accessible name. Not used with aria-labelledby.") },
            { name: "size", type: '"sm" | "md" | "lg"', default: '"lg"', description: tr("고리 크기(16·18·24px). 막대에서는 무시합니다.", "Ring size (16, 18 or 24px). Ignored for the bar.") },
          ]}
        />
        <PropsTable
          title="Spinner"
          note={tr("<span>의 속성도 받습니다.", "Takes <span> attributes too.")}
          rows={[
            { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "16px, 18px, 24px." },
            { name: "label", type: "string", default: `"${SPINNER_DEFAULT}"`, description: tr("접근 가능한 이름(불확정 progressbar).", "The accessible name (an indeterminate progressbar).") },
          ]}
        />
      </Props>
    </>
  );
}
