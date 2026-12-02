import { useRef, useState } from "react";
import { Button, toast, type ToastHandle, type ToastTone } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const TONES = ["neutral", "success", "info", "warning", "danger", "loading"] as const;

const controls = {
  message: ctl.text(tr("메시지", "Message"), tr("초대 메일을 보냈습니다", "Invitation sent")),
  tone: ctl.select("tone", TONES, "neutral", { description: tr("기본은 아이콘 없는 neutral. 성공이면 success를 주세요.", "Defaults to neutral, with no icon. Use success for successes.") }),
  action: ctl.bool(tr("action (실행 취소 버튼)", "action (Undo button)")),
  duration: ctl.select("duration", [
    { value: "default", label: tr("기본 (5초, 동작 있으면 8초)", "Default (5s, 8s with an action)") },
    { value: "2000", label: "2000" },
    { value: "10000", label: "10000" },
    { value: "Infinity", label: tr("Infinity (직접 닫을 때까지)", "Infinity (until dismissed)") },
  ], "default"),
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function UndoExample() {
  const [files, setFiles] = useState(tr(["분기 보고서.pdf", "회의록_1121.md", "시안_v3.fig"], ["Q3 report.pdf", "meeting-notes_1121.md", "mockup_v3.fig"]));
  const remove = (name: string) => {
    const before = files;
    setFiles((f) => f.filter((x) => x !== name));
    toast(tr(`'${name}'을 휴지통으로 옮겼습니다`, `Moved "${name}" to the trash`), { action: { label: tr("실행 취소", "Undo"), onClick: () => setFiles(before) } });
  };
  return (
    <ul className="grid w-full max-w-sm gap-1 list-none p-0 m-0">
      {files.map((f) => (
        <li key={f} className="flex items-center justify-between gap-2 rounded-md bg-surface px-3 py-1.5 ring">
          <span className="truncate text-sm">{f}</span>
          <Button size="sm" variant="transparent" onClick={() => remove(f)}>{tr("삭제", "Delete")}</Button>
        </li>
      ))}
      {files.length === 0 && <li className="text-sm text-text-hint">{tr("파일이 없습니다. 실행 취소로 되돌려 보세요.", "No files. Try Undo to bring them back.")}</li>}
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
            loading: tr("결제 내역을 내보내는 중…", "Exporting payments…"),
            success: (n) => tr(`CSV 파일 ${n}개를 만들었습니다`, `Created ${n} CSV files`),
            error: tr("내보내지 못했습니다. 다시 시도하세요", "Couldn't export. Try again"),
          });
        }}
      >
        {tr("결제 내역 내보내기", "Export payments")}
      </Button>
      <span className="text-sm text-text-hint">{fail ? tr("다음 번은 실패합니다", "The next one will fail") : tr("다음 번은 성공합니다", "The next one will succeed")}</span>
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
          handle.current = toast(tr("동기화하는 중…", "Syncing…"), { tone: "loading" });
          await wait(1200);
          handle.current.update(tr("일정 12개를 동기화했습니다", "Synced 12 events"), { tone: "success" });
        }}
      >
        {tr("캘린더 동기화", "Sync calendar")}
      </Button>
      <Button variant="transparent" onClick={() => handle.current?.dismiss()}>{tr("이 토스트 닫기", "Dismiss this toast")}</Button>
      <Button variant="transparent" onClick={() => toast.dismiss()}>{tr("모두 닫기", "Dismiss all")}</Button>
    </div>
  );
}

const dur = (d: string) => (d === "default" ? undefined : d === "Infinity" ? Infinity : Number(d));

const TONE_DEMO: [ToastTone, string, string][] = [
  ["neutral", "neutral", tr("보관함으로 옮겼습니다", "Moved to archive")],
  ["success", "success", tr("변경 사항을 저장했습니다", "Changes saved")],
  ["info", "info", tr("새 버전이 있습니다. 새로 고치면 적용됩니다", "A new version is available. Refresh to update")],
  ["warning", "warning", tr("저장 공간이 90% 찼습니다", "Storage is 90% full")],
  ["danger", "danger", tr("결제에 실패했습니다", "Payment failed")],
];

export default function ToastPage() {
  return (
    <>
      <Playground
        description={tr("toast()는 어디서나 부릅니다. 그리는 쪽은 앱에 하나 둔 <Toaster />.", "Call toast() from anywhere. A single <Toaster /> in your app renders them.")}
        controls={controls}
        render={(v) => (
          <Button
            onClick={() =>
              toast(v.message, {
                tone: v.tone as ToastTone,
                duration: dur(v.duration),
                action: v.action ? { label: tr("실행 취소", "Undo"), onClick: () => toast(tr("되돌렸습니다", "Undone")) } : undefined,
              })
            }
          >
            {tr("토스트 띄우기", "Show toast")}
          </Button>
        )}
        code={(v) => {
          const opts = [
            v.tone !== "neutral" && `tone: "${v.tone}"`,
            v.duration !== "default" && `duration: ${v.duration}`,
            v.action && tr(`action: { label: "실행 취소", onClick: undo }`, `action: { label: "Undo", onClick: undo }`),
          ].filter(Boolean);
          const call = `toast(${JSON.stringify(v.message)}${opts.length ? `, { ${opts.join(", ")} }` : ""})`;
          return snippet(["Button", "Toaster", "toast"], `${tr("// 앱 루트에 한 번", "// once, at the app root")}\n<Toaster />\n\n${jsx("Button", { onClick: raw(`() => ${call}`) }, tr("토스트 띄우기", "Show toast"))}`);
        }}
      />

      <Examples>
        <Example
          title={tr("톤", "Tones")}
          description={tr("스크린 리더는 danger만 assertive로 읽습니다.", "Screen readers announce only danger as assertive.")}
          code={tr(`toast("보관함으로 옮겼습니다");                         // neutral (기본)
toast("변경 사항을 저장했습니다", { tone: "success" });
toast("새 버전이 있습니다. 새로 고치면 적용됩니다", { tone: "info" });
toast("저장 공간이 90% 찼습니다", { tone: "warning" });
toast("결제에 실패했습니다", { tone: "danger" });`, `toast("Moved to archive");                         // neutral (default)
toast("Changes saved", { tone: "success" });
toast("A new version is available. Refresh to update", { tone: "info" });
toast("Storage is 90% full", { tone: "warning" });
toast("Payment failed", { tone: "danger" });`)}
        >
          <div className="flex flex-wrap justify-center gap-2">
            {TONE_DEMO.map(([tone, label, msg]) => (
              <Button key={tone} size="sm" variant="secondary" onClick={() => toast(msg, tone === "neutral" ? undefined : { tone })}>{label}</Button>
            ))}
          </div>
        </Example>

        <Example
          title={tr("실행 취소가 있는 삭제", "Delete with undo")}
          description={tr("되돌릴 수 있으면 확인 대신 실행 취소를. action이 있으면 8초 머뭅니다.", "When it can be undone, offer Undo instead of a confirmation. With an action, it stays 8 seconds.")}
          code={tr(`function Files() {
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
}`, `function Files() {
  const [files, setFiles] = useState(initialFiles);
  const remove = (name: string) => {
    const before = files;
    setFiles((f) => f.filter((x) => x !== name));
    toast(\`Moved "\${name}" to the trash\`, {
      action: { label: "Undo", onClick: () => setFiles(before) },
    });
  };
  return files.map((f) => (
    <Button key={f} size="sm" variant="transparent" onClick={() => remove(f)}>Delete</Button>
  ));
}`)}
        >
          <UndoExample />
        </Example>

        <Example
          title={tr("toast.promise: 진행에서 결과로", "toast.promise: from progress to result")}
          description={tr("success·error에 함수를 주면 결과 값을 받습니다.", "Pass functions to success and error to receive the result.")}
          code={tr(`toast.promise(exportPayments(), {
  loading: "결제 내역을 내보내는 중…",
  success: (n) => \`CSV 파일 \${n}개를 만들었습니다\`,
  error: "내보내지 못했습니다. 다시 시도하세요",
});`, `toast.promise(exportPayments(), {
  loading: "Exporting payments…",
  success: (n) => \`Created \${n} CSV files\`,
  error: "Couldn't export. Try again",
});`)}
        >
          <PromiseExample />
        </Example>

        <Example
          title={tr("핸들로 바꾸고 닫기", "Update and dismiss with the handle")}
          description={tr("update()에서 tone을 빼면 톤을 유지하고, loading이면 neutral이 됩니다.", "Leaving tone out of update() keeps the tone; loading becomes neutral.")}
          code={tr(`const handle = toast("동기화하는 중…", { tone: "loading" });
await syncCalendar();
handle.update("일정 12개를 동기화했습니다", { tone: "success" });

handle.dismiss();   // 이 토스트만
toast.dismiss();    // 전부`, `const handle = toast("Syncing…", { tone: "loading" });
await syncCalendar();
handle.update("Synced 12 events", { tone: "success" });

handle.dismiss();   // just this toast
toast.dismiss();    // all of them`)}
        >
          <UpdateExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="toast(message, options?)"
          note={tr("ToastHandle { id, update(message, options?), dismiss() }을 돌려줍니다. toast.promise(promise, { loading, success, error })와 toast.dismiss(id?)도 있습니다.", "Returns a ToastHandle { id, update(message, options?), dismiss() }. There's also toast.promise(promise, { loading, success, error }) and toast.dismiss(id?).")}
          rows={[
            { name: "message", type: "ReactNode", required: true, description: tr("보여 줄 내용.", "What to show.") },
            { name: "tone", type: '"neutral" | "success" | "info" | "warning" | "danger" | "loading"', default: '"neutral"', description: tr("아이콘과 색. danger만 assertive로 읽고, loading은 갱신될 때까지 남습니다.", "Icon and color. Only danger is announced assertively; loading stays until updated.") },
            { name: "action", type: "{ label: string; onClick: () => void }", description: tr("카드 안의 버튼. 누르면 onClick을 부르고 닫힙니다.", "A button in the card. Pressing it calls onClick and dismisses the toast.") },
            { name: "duration", type: "number", default: tr("5000 (action이 있으면 8000)", "5000 (8000 with an action)"), description: tr("보이는 시간(ms). Infinity면 닫을 때까지. hover·포커스 동안 멈춥니다.", "How long it shows (ms). Infinity: until dismissed. Pauses on hover and focus.") },
          ]}
        />
        <PropsTable
          title="Toaster"
          note={tr("앱에 하나만 둡니다. <section>의 속성도 받습니다.", "Render just one in your app. Also accepts <section> props.")}
          rows={[
            { name: "label", type: "string", default: tr('"알림"', '"Notifications"'), description: tr("알림 영역의 접근 가능한 이름.", "The accessible name of the notification region.") },
            { name: "closeLabel", type: "string", default: tr('"닫기"', '"Close"'), description: tr("각 카드 닫기 버튼의 이름.", "The name of each card's close button.") },
            { name: "hotkey", type: "string | false", default: '"Alt+T"', description: tr("최근 토스트로 포커스를 옮기는 키(Mac은 ⌥T). false면 끕니다.", "The key that moves focus to the latest toast (⌥T on Mac). false turns it off.") },
          ]}
        />
      </Props>
    </>
  );
}
