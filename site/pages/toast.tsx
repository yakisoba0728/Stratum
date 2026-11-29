import { useRef, useState } from "react";
import { Button, toast, type ToastHandle, type ToastTone } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const TONES = ["neutral", "success", "info", "warning", "danger", "loading"] as const;

const controls = {
  message: ctl.text("메시지", "초대 메일을 보냈습니다"),
  tone: ctl.select("tone", TONES, "neutral", { description: "기본은 아이콘 없는 neutral입니다. 성공을 뜻하면 success를 명시하세요." }),
  action: ctl.bool("action (실행 취소 버튼)"),
  duration: ctl.select("duration", [
    { value: "default", label: "기본 (5초, 동작 있으면 8초)" },
    { value: "2000", label: "2000" },
    { value: "10000", label: "10000" },
    { value: "Infinity", label: "Infinity (직접 닫을 때까지)" },
  ], "default"),
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function UndoExample() {
  const [files, setFiles] = useState(["분기 보고서.pdf", "회의록_1121.md", "시안_v3.fig"]);
  const remove = (name: string) => {
    const before = files;
    setFiles((f) => f.filter((x) => x !== name));
    toast(`'${name}'을 휴지통으로 옮겼습니다`, { action: { label: "실행 취소", onClick: () => setFiles(before) } });
  };
  return (
    <ul className="grid w-full max-w-sm gap-1 list-none p-0 m-0">
      {files.map((f) => (
        <li key={f} className="flex items-center justify-between gap-2 rounded-md bg-surface px-3 py-1.5 ring">
          <span className="truncate text-sm">{f}</span>
          <Button size="sm" variant="transparent" onClick={() => remove(f)}>삭제</Button>
        </li>
      ))}
      {files.length === 0 && <li className="text-sm text-text-hint">파일이 없습니다. 실행 취소로 되돌려 보세요.</li>}
    </ul>
  );
}

function PromiseExample() {
  const [fail, setFail] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <Button
        onClick={() => {
          const job = wait(1600).then(() => {
            setFail((f) => !f);
            if (fail) throw new Error("network");
            return 3;
          });
          toast.promise(job, {
            loading: "결제 내역을 내보내는 중…",
            success: (n) => `CSV 파일 ${n}개를 만들었습니다`,
            error: "내보내지 못했습니다. 다시 시도하세요",
          });
        }}
      >
        결제 내역 내보내기
      </Button>
      <span className="text-sm text-text-hint">{fail ? "다음 번은 실패합니다" : "다음 번은 성공합니다"}</span>
    </div>
  );
}

function UpdateExample() {
  const handle = useRef<ToastHandle | null>(null);
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <Button
        variant="secondary"
        onClick={async () => {
          handle.current = toast("동기화하는 중…", { tone: "loading" });
          await wait(1200);
          handle.current.update("일정 12개를 동기화했습니다", { tone: "success" });
        }}
      >
        캘린더 동기화
      </Button>
      <Button variant="transparent" onClick={() => handle.current?.dismiss()}>이 토스트 닫기</Button>
      <Button variant="transparent" onClick={() => toast.dismiss()}>모두 닫기</Button>
    </div>
  );
}

const dur = (d: string) => (d === "default" ? undefined : d === "Infinity" ? Infinity : Number(d));

const TONE_DEMO: [ToastTone, string, string][] = [
  ["neutral", "neutral", "보관함으로 옮겼습니다"],
  ["success", "success", "변경 사항을 저장했습니다"],
  ["info", "info", "새 버전이 있습니다. 새로 고치면 적용됩니다"],
  ["warning", "warning", "저장 공간이 90% 찼습니다"],
  ["danger", "danger", "결제에 실패했습니다"],
];

export default function ToastPage() {
  return (
    <>
      <Playground
        description="toast()는 어디서나 부를 수 있는 함수입니다. 화면에는 앱에 하나 둔 <Toaster />가 그립니다(이 사이트에도 이미 있습니다)."
        controls={controls}
        render={(v) => (
          <Button
            onClick={() =>
              toast(v.message, {
                tone: v.tone as ToastTone,
                duration: dur(v.duration),
                action: v.action ? { label: "실행 취소", onClick: () => toast("되돌렸습니다") } : undefined,
              })
            }
          >
            토스트 띄우기
          </Button>
        )}
        code={(v) => {
          const opts = [
            v.tone !== "neutral" && `tone: "${v.tone}"`,
            v.duration !== "default" && `duration: ${v.duration}`,
            v.action && `action: { label: "실행 취소", onClick: undo }`,
          ].filter(Boolean);
          const call = `toast(${JSON.stringify(v.message)}${opts.length ? `, { ${opts.join(", ")} }` : ""})`;
          return snippet(["Button", "Toaster", "toast"], `// 앱 루트에 한 번\n<Toaster />\n\n${jsx("Button", { onClick: raw(`() => ${call}`) }, "토스트 띄우기")}`);
        }}
      />

      <Examples>
        <Example
          title="톤"
          description="톤 없는 toast(message)는 아이콘 없는 neutral입니다. warning은 주의가 필요하지만 급하지 않은 알림이라 polite로, danger만 assertive로 읽습니다."
          code={`toast("보관함으로 옮겼습니다");                         // neutral (기본)
toast("변경 사항을 저장했습니다", { tone: "success" });
toast("새 버전이 있습니다. 새로 고치면 적용됩니다", { tone: "info" });
toast("저장 공간이 90% 찼습니다", { tone: "warning" });
toast("결제에 실패했습니다", { tone: "danger" });`}
        >
          <div className="flex flex-wrap justify-center gap-2">
            {TONE_DEMO.map(([tone, label, msg]) => (
              <Button key={tone} size="sm" variant="secondary" onClick={() => toast(msg, tone === "neutral" ? undefined : { tone })}>{label}</Button>
            ))}
          </div>
        </Example>

        <Example
          title="실행 취소가 있는 삭제"
          description="되돌릴 수 있는 동작은 확인 대화상자 대신 바로 실행하고 토스트에 '실행 취소'를 둡니다. 동작이 있으면 기본 8초 동안 머뭅니다."
          code={`function Files() {
  const [files, setFiles] = useState(initialFiles);
  const remove = (name: string) => {
    const before = files;
    setFiles((f) => f.filter((x) => x !== name));
    toast(\`'\${name}'을 휴지통으로 옮겼습니다\`, {
      action: { label: "실행 취소", onClick: () => setFiles(before) },
    });
  };
  return files.map((f) => (
    <Button key={f} size="sm" variant="transparent" onClick={() => remove(f)}>삭제</Button>
  ));
}`}
        >
          <UndoExample />
        </Example>

        <Example
          title="toast.promise: 진행에서 결과로"
          description="loading 토스트가 같은 자리에서 성공이나 실패로 바뀝니다. success·error는 값을 받는 함수여도 됩니다."
          code={`toast.promise(exportPayments(), {
  loading: "결제 내역을 내보내는 중…",
  success: (n) => \`CSV 파일 \${n}개를 만들었습니다\`,
  error: "내보내지 못했습니다. 다시 시도하세요",
});`}
        >
          <PromiseExample />
        </Example>

        <Example
          title="핸들로 바꾸고 닫기"
          description="toast()는 핸들을 돌려줍니다. update()는 톤을 주지 않으면 지금 톤을 유지하되 loading은 neutral이 되어(멈추지 않는 스피너 대신 시간이 흐르는 결과) 사라집니다. dismiss()는 그 토스트만, toast.dismiss()는 전부 닫습니다."
          code={`const handle = toast("동기화하는 중…", { tone: "loading" });
await syncCalendar();
handle.update("일정 12개를 동기화했습니다", { tone: "success" });

handle.dismiss();   // 이 토스트만
toast.dismiss();    // 전부`}
        >
          <UpdateExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="toast(message, options?)"
          note="돌려주는 값은 ToastHandle { id, update(message, options?), dismiss() }입니다. toast.promise(promise, { loading, success, error })와 toast.dismiss(id?)도 있습니다."
          rows={[
            { name: "message", type: "ReactNode", required: true, description: "보여 줄 내용." },
            { name: "tone", type: '"neutral" | "success" | "info" | "warning" | "danger" | "loading"', default: '"neutral"', description: "아이콘과 색. neutral은 아이콘이 없습니다. danger만 assertive로, 나머지(warning 포함)는 polite로 읽습니다. loading은 시간 없이 갱신될 때까지 남습니다. update()에서 생략하면 지금 톤을 유지하고, loading이면 neutral이 됩니다." },
            { name: "action", type: "{ label: string; onClick: () => void }", description: "카드의 버튼(실행 취소, 다시 시도…). 누르면 onClick을 부르고 닫힙니다." },
            { name: "duration", type: "number", default: "5000 (action이 있으면 8000)", description: "보이는 시간(ms). Infinity면 닫을 때까지 남습니다. 포인터를 올리거나 포커스가 들어가면 멈춥니다." },
          ]}
        />
        <PropsTable
          title="Toaster"
          note="앱에 하나만 둡니다. <section>의 속성도 받습니다."
          rows={[
            { name: "label", type: "string", default: '"알림"', description: "알림 영역의 접근 가능한 이름." },
            { name: "closeLabel", type: "string", default: '"닫기"', description: "각 카드 닫기 버튼의 이름." },
            { name: "hotkey", type: "string | false", default: '"Alt+T"', description: "가장 최근 토스트의 첫 버튼으로 포커스를 옮기는 키(Mac은 ⌥T). 그동안 시간이 멈춥니다. false면 끕니다." },
          ]}
        />
      </Props>
    </>
  );
}
