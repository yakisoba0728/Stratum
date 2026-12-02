import { useEffect, useRef, useState } from "react";
import { Button, Field, FileUpload, acceptsFile, formatBytes, toast, type FileStatus } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const MB = 1024 * 1024;

/** The word that makes a pretend upload fail. */
const FAIL = tr("실패", "fail");

/** A pretend upload: progress climbs every 300ms; a file whose name contains FAIL fails at 60% (retry starts it over). */
function useFakeUpload(files: File[]) {
  const [status, setStatus] = useState(() => new Map<File, FileStatus>());
  const timers = useRef(new Map<File, number>());
  const start = (f: File) => {
    clearInterval(timers.current.get(f));
    setStatus((m) => new Map(m).set(f, { progress: 0 }));
    timers.current.set(f, window.setInterval(() => {
      setStatus((m) => {
        const p = (m.get(f)?.progress ?? 0) + 20;
        const failed = f.name.toLowerCase().includes(FAIL) && p >= 60;
        if (failed || p >= 100) clearInterval(timers.current.get(f));
        return new Map(m).set(f, failed ? { progress: p, error: tr("연결이 끊겨 올리지 못했습니다.", "Connection lost. Upload failed.") } : { progress: Math.min(p, 100) });
      });
    }, 300));
  };
  useEffect(() => {
    for (const f of files) if (!timers.current.has(f)) start(f);
    for (const [f, t] of timers.current) if (!files.includes(f)) (clearInterval(t), timers.current.delete(f));
  }, [files]);
  useEffect(() => () => timers.current.forEach((t) => clearInterval(t)), []);
  return (f: File): FileStatus | undefined => {
    const s = status.get(f);
    return s?.error ? { ...s, action: <Button variant="transparent" size="sm" onClick={() => start(f)}>{tr("다시 시도", "Retry")}</Button> } : s;
  };
}

const ACCEPT = { any: "", images: "image/*", docs: ".pdf,.docx,.xlsx" } as const;
const DROP_TITLE = tr("파일을 끌어 놓거나 눌러서 고르세요", "Drop files here or click to browse");

const controls = {
  accept: ctl.select("accept", [{ value: "any", label: tr("제한 없음", "Any") }, { value: "images", label: "image/*" }, { value: "docs", label: ".pdf,.docx,.xlsx" }], "any"),
  multiple: ctl.bool("multiple", true),
  maxFiles: ctl.number("maxFiles", 3, { min: 1, max: 10, when: (v) => !!v.multiple }),
  maxSize: ctl.number("maxSize (MB)", 5, { min: 1, max: 100, description: tr("formatBytes(maxSize)로 안내합니다.", "Shown with formatBytes(maxSize).") }),
  progress: ctl.bool(tr("fileStatus: 가짜 업로드", "fileStatus: fake upload"), true, { description: tr("이름에 \"실패\"가 들어간 파일은 60%에서 실패합니다.", "Files with \"fail\" in the name fail at 60%.") }),
  title: ctl.text(tr("children (제목)", "children (title)"), DROP_TITLE),
  disabled: ctl.bool("disabled"),
};

function Preview({ v }: { v: { accept: keyof typeof ACCEPT; multiple: boolean; maxFiles: number; maxSize: number; progress: boolean; title: string; disabled: boolean } }) {
  const [files, setFiles] = useState<File[]>([]);
  const status = useFakeUpload(v.progress ? files : []);
  const accept = ACCEPT[v.accept];
  const total = formatBytes(files.reduce((n, f) => n + f.size, 0));
  return (
    <div className="grid w-full max-w-lg gap-2">
      <FileUpload
        files={files}
        onFilesChange={setFiles}
        accept={accept || undefined}
        multiple={v.multiple}
        maxFiles={v.multiple ? v.maxFiles : undefined}
        maxSize={v.maxSize * MB}
        fileStatus={v.progress ? status : undefined}
        onReject={(r) => toast(tr(`${r.length}개 파일을 받지 않았습니다`, `${r.length} ${r.length === 1 ? "file was" : "files were"} rejected`), { tone: "warning" })}
        hint={tr(
          `${accept || "모든 형식"} · ${formatBytes(v.maxSize * MB)}까지${v.multiple ? ` · 최대 ${v.maxFiles}개` : ""}`,
          `${accept || "Any type"} · Up to ${formatBytes(v.maxSize * MB)}${v.multiple ? ` · Max ${v.maxFiles} files` : ""}`,
        )}
        disabled={v.disabled}
      >
        {v.title}
      </FileUpload>
      <p className="font-mono text-sm text-text-hint">{tr(`${files.length}개 · 합계 ${total}`, `${files.length} ${files.length === 1 ? "file" : "files"} · ${total} total`)}</p>
    </div>
  );
}

function ReceiptExample() {
  return (
    <form
      className="grid w-full max-w-lg gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const file = new FormData(e.currentTarget).get("receipt") as File;
        toast(tr(`${file.name} 영수증으로 경비를 청구했습니다`, `Expense submitted with ${file.name}`), { tone: "success" });
      }}
    >
      <Field label={tr("영수증", "Receipt")} description={tr("PDF나 이미지 한 개. 새로 고르면 바뀝니다.", "One PDF or image. Choosing another replaces it.")} required>
        <FileUpload name="receipt" accept=".pdf,image/*" maxSize={10 * MB} hint={tr("PDF · 이미지, 10MB까지", "PDF or image, up to 10 MB")} />
      </Field>
      <div><Button type="submit">{tr("경비 청구", "Submit expense")}</Button></div>
    </form>
  );
}

function AcceptsExample() {
  const samples = [
    new File(["x"], tr("계약서.pdf", "contract.pdf"), { type: "application/pdf" }),
    new File(["x"], tr("로고.png", "logo.png"), { type: "image/png" }),
    new File(["x".repeat(2400)], tr("회의록.md", "meeting-notes.md"), { type: "text/markdown" }),
  ];
  const accept = ".pdf,image/*";
  return (
    <ul className="grid w-full max-w-md gap-1 font-mono text-sm">
      {samples.map((f) => (
        <li key={f.name} className="flex justify-between gap-4">
          <span className="truncate">{f.name} · {formatBytes(f.size)}</span>
          <span className={acceptsFile(f, accept) ? "text-success" : "text-danger"}>{acceptsFile(f, accept) ? tr("받음", "Accepted") : tr("거절", "Rejected")}</span>
        </li>
      ))}
    </ul>
  );
}

export default function FileUploadPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        render={(v) => <Preview key={`${v.multiple}-${v.accept}`} v={v} />}
        code={(v) => {
          const accept = ACCEPT[v.accept];
          return snippet(["FileUpload", "formatBytes"], `const [files, setFiles] = useState<File[]>([]);
${v.progress ? "const status = useUpload(files); // (file) => ({ progress, error, action })\n" : ""}
${jsx("FileUpload", {
            files: raw("files"), onFilesChange: raw("setFiles"), accept: accept || undefined, multiple: v.multiple,
            maxFiles: v.multiple ? v.maxFiles : undefined, maxSize: raw(`${v.maxSize} * 1024 * 1024`),
            fileStatus: v.progress ? raw("status") : undefined,
            hint: raw(tr(`\`\${formatBytes(${v.maxSize} * 1024 * 1024)}까지\``, `\`Up to \${formatBytes(${v.maxSize} * 1024 * 1024)}\``)), disabled: v.disabled,
          }, unless(v.title, DROP_TITLE))}`);
        }}
      />

      <Examples>
        <Example
          title={tr("업로드 진행률", "Upload progress")}
          description={tr("업로드는 앱이 하고, 상태는 fileStatus로 넘깁니다.", "Your app does the upload and reports each file's state through fileStatus.")}
          stage="start"
          code={`const [files, setFiles] = useState<File[]>([]);
const [status, setStatus] = useState(new Map<File, FileStatus>());

<FileUpload
  multiple
  accept="image/*,.heic"
  maxSize={5 * 1024 * 1024}
  maxFiles={4}
  files={files}
  onFilesChange={(next) => { setFiles(next); next.forEach(upload); }}
  fileStatus={(file) => {
    const s = status.get(file);
    return s?.error
      ? { ...s, action: <Button variant="transparent" size="sm" onClick={() => upload(file)}>${tr("다시 시도", "Retry")}</Button> }
      : s;
  }}
  hint="${tr("이미지 · 한 장에 5MB까지 · 최대 4장", "Images · Up to 5 MB each · Max 4")}"
>
  ${tr("사진을 끌어 놓거나 눌러서 고르세요", "Drop photos here or click to browse")}
</FileUpload>`}
        >
          <Preview v={{ accept: "images", multiple: true, maxFiles: 4, maxSize: 5, progress: true, title: tr("사진을 끌어 놓거나 눌러서 고르세요", "Drop photos here or click to browse"), disabled: false }} />
        </Example>

        <Example
          title={tr("평범한 폼 제출", "A plain form submit")}
          description={tr("name과 required가 네이티브 폼에서 그대로 동작합니다.", "name and required work as usual in a native form.")}
          stage="start"
          code={tr(`<form onSubmit={(e) => { e.preventDefault(); const file = new FormData(e.currentTarget).get("receipt"); }}>
  <Field label="영수증" description="PDF나 이미지 한 개." required>
    <FileUpload name="receipt" accept=".pdf,image/*" maxSize={10 * 1024 * 1024} hint="PDF · 이미지, 10MB까지" />
  </Field>
  <Button type="submit">경비 청구</Button>
</form>`, `<form onSubmit={(e) => { e.preventDefault(); const file = new FormData(e.currentTarget).get("receipt"); }}>
  <Field label="Receipt" description="One PDF or image." required>
    <FileUpload name="receipt" accept=".pdf,image/*" maxSize={10 * 1024 * 1024} hint="PDF or image, up to 10 MB" />
  </Field>
  <Button type="submit">Submit expense</Button>
</form>`)}
        >
          <ReceiptExample />
        </Example>

        <Example
          title="acceptsFile · formatBytes"
          description={tr("서버에서도 부를 수 있습니다.", "Safe to call on the server too.")}
          stage="start"
          code={`import { acceptsFile, formatBytes } from "@yakihyuk0728/stratum-ui";

acceptsFile(file, ".pdf,image/*"); // ${tr("확장자, \"image/*\", \"text/csv\"", "extensions, \"image/*\", \"text/csv\"")}
formatBytes(2400); // "2.3 KB"
formatBytes(5 * 1024 * 1024); // "5 MB"`}
        >
          <AcceptsExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="FileUpload"
          note={tr("네이티브 input 속성은 input으로, className과 style은 바깥 상자로 갑니다.", "Native input attributes go to the input; className and style go to the outer box.")}
          rows={[
            { name: "files / defaultFiles", type: "File[]", default: "[]", description: tr("목록의 파일(제어·비제어).", "The files in the list (controlled or uncontrolled).") },
            { name: "onFilesChange", type: "(files: File[]) => void", description: tr("추가·삭제할 때.", "Called when files are added or removed.") },
            { name: "accept", type: "string", description: tr("받을 형식(\".pdf\", \"image/*\"). 맞지 않는 파일은 거절됩니다.", "Accepted types (\".pdf\", \"image/*\"). Other files are rejected.") },
            { name: "multiple", type: "boolean", description: tr("여러 개. 없으면 한 개이고 새 파일이 바꿉니다.", "Allows several. Without it there's one, and a new file replaces it.") },
            { name: "maxSize", type: "number", description: tr("파일 하나의 최대 바이트.", "The largest size per file, in bytes.") },
            { name: "maxFiles", type: "number", default: "multiple ? Infinity : 1", description: tr("목록의 최대 개수.", "The most files the list holds.") },
            { name: "fileStatus", type: "(file: File) => FileStatus | undefined", description: tr("파일마다 { progress?, error?, action? }.", "{ progress?, error?, action? } for each file.") },
            { name: "onReject", type: "(rejections: FileRejection[]) => void", description: tr("거절된 파일과 이유(type·size·count).", "Rejected files and why (type, size or count).") },
            { name: "children", type: "ReactNode", default: tr('"파일을 끌어 놓거나 눌러서 고르세요"', '"Drop files here or click to browse"'), description: tr("드롭존 제목.", "The drop zone's title.") },
            { name: "hint", type: "ReactNode", description: tr("드롭존 둘째 줄(형식, 크기 제한).", "The drop zone's second line (types, size limit).") },
            { name: "messages", type: "Partial<FileUploadMessages>", description: tr("type·size·count·remove·progress 문구 함수.", "Text functions for type, size, count, remove and progress.") },
          ]}
        />
        <PropsTable
          title={tr("함수", "Functions")}
          rows={[
            { name: "acceptsFile", type: "(file: File, accept?: string) => boolean", description: tr("accept 목록과 맞는지(네이티브 선택 창과 같은 규칙).", "Whether the file matches an accept list (same rules as the native picker).") },
            { name: "formatBytes", type: "(n: number) => string", description: "\"1.4 MB\", \"820 KB\", \"12 B\"." },
          ]}
        />
      </Props>
    </>
  );
}
