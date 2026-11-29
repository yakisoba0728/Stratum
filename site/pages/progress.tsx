import { useEffect, useState, type CSSProperties } from "react";
import { Button, Progress, Spinner } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  kind: ctl.radio("컴포넌트", [{ value: "progress", label: "Progress" }, { value: "spinner", label: "Spinner" }], "progress"),
  variant: ctl.radio("variant", ["linear", "circle"], "linear", { when: (v) => v.kind === "progress" }),
  indeterminate: ctl.bool("값 없음 (불확정)", false, { when: (v) => v.kind === "progress" }),
  value: ctl.number("value", 64, { min: 0, max: 100, step: 1, when: (v) => v.kind === "progress" && !v.indeterminate }),
  max: ctl.number("max", 100, { min: 1, step: 1, when: (v) => v.kind === "progress" }),
  size: ctl.radio("size", ["sm", "md", "lg"], "md", { when: (v) => v.kind === "spinner" }),
  ringSize: ctl.radio("size", ["sm", "md", "lg"], "lg", { when: (v) => v.kind === "progress" && v.variant === "circle", description: "고리 크기(Spinner와 같은 16·18·24px)." }),
  label: ctl.text("label", "업로드 진행률"),
};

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
        <span className="truncate font-medium">디자인 시안_v3.fig</span>
        <span className="tabular-nums text-text-hint">{value === null ? "대기" : done ? "완료" : `${value}%`}</span>
      </div>
      <Progress value={value ?? 0} label="디자인 시안_v3.fig 업로드" />
      <div className="flex justify-end">
        <Button size="sm" variant="secondary" onClick={() => setValue(0)} disabled={value !== null && !done}>
          {done ? "다시 올리기" : "올리기"}
        </Button>
      </div>
    </div>
  );
}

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
            ? snippet(["Spinner"], jsx("Spinner", { size: unless(v.size, "md"), label: unless(v.label, "불러오는 중") }))
            : snippet(["Progress"], jsx("Progress", {
                variant: unless(v.variant, "linear"),
                value: v.indeterminate ? undefined : v.value,
                max: unless(v.max, 100),
                size: v.variant === "circle" ? unless(v.ringSize, "lg") : undefined,
                label: unless(v.label, "진행률"),
              }))
        }
      />

      <Examples>
        <Example
          title="파일 업로드 진행"
          description="값이 바뀔 때마다 채움이 부드럽게 이어집니다. 100에 닿으면 data-state=&quot;complete&quot;가 됩니다."
          code={`<div className="grid gap-2">
  <div className="flex justify-between text-sm">
    <span>디자인 시안_v3.fig</span>
    <span className="tabular-nums text-text-hint">{value}%</span>
  </div>
  <Progress value={value} label="디자인 시안_v3.fig 업로드" />
</div>`}
        >
          <UploadExample />
        </Example>

        <Example
          title="원형 진행과 크기"
          description="원형은 기본 24px(lg)이고 size=&quot;sm&quot;·&quot;md&quot;면 Spinner와 같은 16·18px입니다. 그 밖의 크기는 CSS 변수 --progress-size로."
          code={`<Progress variant="circle" size="sm" value={45} label="동기화" />
<Progress variant="circle" value={30} label="저장 공간" />
<Progress variant="circle" value={72} label="온보딩" style={{ "--progress-size": "40px" } as CSSProperties} />
<Progress variant="circle" label="동기화 중" />`}
        >
          <div className="flex items-center gap-6">
            <Progress variant="circle" size="sm" value={45} label="동기화" />
            <Progress variant="circle" value={30} label="저장 공간" />
            <Progress variant="circle" value={72} label="온보딩" style={{ "--progress-size": "40px" } as CSSProperties} />
            <Progress variant="circle" label="동기화 중" />
          </div>
        </Example>

        <Example
          title="글 안의 스피너"
          description="스피너는 currentColor 고리를 강조색으로 그립니다. 작은 상태 표시에 씁니다."
          code={`<p className="flex items-center gap-2 text-sm text-text-hint">
  <Spinner size="sm" label="메일 보내는 중" /> 초대 메일 3통을 보내는 중…
</p>`}
        >
          <p className="flex items-center gap-2 text-sm text-text-hint">
            <Spinner size="sm" label="메일 보내는 중" /> 초대 메일 3통을 보내는 중…
          </p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Progress"
          note="role=&quot;progressbar&quot;와 aria-valuenow를 답니다. <div>의 속성도 받습니다."
          rows={[
            { name: "value", type: "number | null", description: "현재 값. 생략하거나 null이면 불확정(흐르는 막대·도는 고리)." },
            { name: "max", type: "number", default: "100", description: "최댓값. 0 이하이면 1로 셉니다(<progress>와 같음)." },
            { name: "variant", type: '"linear" | "circle"', default: '"linear"', description: "너비를 채우는 막대 또는 고리." },
            { name: "label", type: "string", default: '"진행률"', description: "접근 가능한 이름. aria-labelledby가 있으면 쓰지 않습니다." },
            { name: "size", type: '"sm" | "md" | "lg"', default: '"lg"', description: "고리(circle)의 크기: Spinner와 같은 16·18·24px. 막대는 무시합니다." },
          ]}
        />
        <PropsTable
          title="Spinner"
          note="<span>의 속성도 받습니다."
          rows={[
            { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "16px, 18px, 24px." },
            { name: "label", type: "string", default: '"불러오는 중"', description: "접근 가능한 이름(불확정 progressbar)." },
          ]}
        />
      </Props>
    </>
  );
}
