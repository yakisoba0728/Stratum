import { useEffect, useRef, useState } from "react";
import { Button, Field, FileUpload, acceptsFile, formatBytes, toast, type FileStatus } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const MB = 1024 * 1024;

/** A pretend upload: progress climbs every 300ms; a file whose name contains "실패" fails at 60% (retry starts it over). */
function useFakeUpload(files: File[]) {
  const [status, setStatus] = useState(() => new Map<File, FileStatus>());
  const timers = useRef(new Map<File, number>());
  const start = (f: File) => {
    clearInterval(timers.current.get(f));
    setStatus((m) => new Map(m).set(f, { progress: 0 }));
    timers.current.set(f, window.setInterval(() => {
      setStatus((m) => {
        const p = (m.get(f)?.progress ?? 0) + 20;
        const failed = f.name.includes("실패") && p >= 60;
        if (failed || p >= 100) clearInterval(timers.current.get(f));
        return new Map(m).set(f, failed ? { progress: p, error: "연결이 끊겨 올리지 못했습니다." } : { progress: Math.min(p, 100) });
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
    return s?.error ? { ...s, action: <Button variant="transparent" size="sm" onClick={() => start(f)}>다시 시도</Button> } : s;
  };
}

const ACCEPT = { any: "", images: "image/*", docs: ".pdf,.docx,.xlsx" } as const;

const controls = {
  accept: ctl.select("accept", [{ value: "any", label: "제한 없음" }, { value: "images", label: "image/*" }, { value: "docs", label: ".pdf,.docx,.xlsx" }], "any"),
  multiple: ctl.bool("multiple", true),
  maxFiles: ctl.number("maxFiles", 3, { min: 1, max: 10, when: (v) => !!v.multiple }),
  maxSize: ctl.number("maxSize (MB)", 5, { min: 1, max: 100, description: "formatBytes(maxSize)로 안내합니다." }),
  progress: ctl.bool("fileStatus: 가짜 업로드", true, { description: "이름에 \"실패\"가 들어간 파일은 60%에서 실패합니다." }),
  title: ctl.text("children (제목)", "파일을 끌어 놓거나 눌러서 고르세요"),
  disabled: ctl.bool("disabled"),
};

function Preview({ v }: { v: { accept: keyof typeof ACCEPT; multiple: boolean; maxFiles: number; maxSize: number; progress: boolean; title: string; disabled: boolean } }) {
  const [files, setFiles] = useState<File[]>([]);
  const status = useFakeUpload(v.progress ? files : []);
  const accept = ACCEPT[v.accept];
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
        onReject={(r) => toast(`${r.length}개 파일을 받지 않았습니다`, { tone: "warning" })}
        hint={`${accept || "모든 형식"} · ${formatBytes(v.maxSize * MB)}까지${v.multiple ? ` · 최대 ${v.maxFiles}개` : ""}`}
        disabled={v.disabled}
      >
        {v.title}
      </FileUpload>
      <p className="font-mono text-sm text-text-hint">{files.length}개 · 합계 {formatBytes(files.reduce((n, f) => n + f.size, 0))}</p>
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
        toast(`${file.name} 영수증으로 경비를 청구했습니다`, { tone: "success" });
      }}
    >
      <Field label="영수증" description="PDF나 이미지 한 개. 새로 고르면 바뀝니다." required>
        <FileUpload name="receipt" accept=".pdf,image/*" maxSize={10 * MB} hint="PDF · 이미지, 10MB까지" />
      </Field>
      <div><Button type="submit">경비 청구</Button></div>
    </form>
  );
}

function AcceptsExample() {
  const samples = [
    new File(["x"], "계약서.pdf", { type: "application/pdf" }),
    new File(["x"], "로고.png", { type: "image/png" }),
    new File(["x".repeat(2400)], "회의록.md", { type: "text/markdown" }),
  ];
  const accept = ".pdf,image/*";
  return (
    <ul className="grid w-full max-w-md gap-1 font-mono text-sm">
      {samples.map((f) => (
        <li key={f.name} className="flex justify-between gap-4">
          <span className="truncate">{f.name} · {formatBytes(f.size)}</span>
          <span className={acceptsFile(f, accept) ? "text-success" : "text-danger"}>{acceptsFile(f, accept) ? "받음" : "거절"}</span>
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
            fileStatus: v.progress ? raw("status") : undefined, hint: raw(`\`\${formatBytes(${v.maxSize} * 1024 * 1024)}까지\``), disabled: v.disabled,
          }, unless(v.title, "파일을 끌어 놓거나 눌러서 고르세요"))}`);
        }}
      />

      <Examples>
        <Example
          title="진행률·오류·다시 시도"
          description="FileUpload는 직접 올리지 않습니다. 앱이 올리면서 fileStatus로 파일마다 진행률, 오류, 추가 버튼을 넘깁니다. 위 미리보기에서 이름에 '실패'가 들어간 파일을 올려 보세요."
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
      ? { ...s, action: <Button variant="transparent" size="sm" onClick={() => upload(file)}>다시 시도</Button> }
      : s;
  }}
  hint="이미지 · 한 장에 5MB까지 · 최대 4장"
>
  사진을 끌어 놓거나 눌러서 고르세요
</FileUpload>`}
        >
          <Preview v={{ accept: "images", multiple: true, maxFiles: 4, maxSize: 5, progress: true, title: "사진을 끌어 놓거나 눌러서 고르세요", disabled: false }} />
        </Example>

        <Example
          title="평범한 폼 제출"
          description="입력의 files를 목록과 맞춰 두어 name과 required가 네이티브 폼에서 그대로 동작합니다."
          stage="start"
          code={`<form onSubmit={(e) => { e.preventDefault(); const file = new FormData(e.currentTarget).get("receipt"); }}>
  <Field label="영수증" description="PDF나 이미지 한 개." required>
    <FileUpload name="receipt" accept=".pdf,image/*" maxSize={10 * 1024 * 1024} hint="PDF · 이미지, 10MB까지" />
  </Field>
  <Button type="submit">경비 청구</Button>
</form>`}
        >
          <ReceiptExample />
        </Example>

        <Example
          title="acceptsFile · formatBytes"
          description="네이티브 선택 창과 같은 규칙으로 형식을 검사하고, 크기를 읽기 좋게 씁니다. 서버에서도 부를 수 있습니다."
          stage="start"
          code={`import { acceptsFile, formatBytes } from "@yakihyuk0728/stratum-ui";

acceptsFile(file, ".pdf,image/*"); // 확장자, "image/*", "text/csv"
formatBytes(2400); // "2.3 KB"
formatBytes(5 * 1024 * 1024); // "5 MB"`}
        >
          <AcceptsExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="FileUpload"
          note="네이티브 파일 input의 속성(accept, multiple, name, required, disabled, aria-*)은 input으로, className과 style은 바깥 상자로 갑니다."
          rows={[
            { name: "files / defaultFiles", type: "File[]", default: "[]", description: "목록의 파일(제어·비제어)." },
            { name: "onFilesChange", type: "(files: File[]) => void", description: "추가·삭제할 때." },
            { name: "accept", type: "string", description: "받을 형식(\".pdf\", \"image/*\"). 맞지 않는 파일은 거절됩니다." },
            { name: "multiple", type: "boolean", description: "여러 개. 없으면 한 개이고 새 파일이 바꿉니다." },
            { name: "maxSize", type: "number", description: "파일 하나의 최대 바이트." },
            { name: "maxFiles", type: "number", default: "multiple ? Infinity : 1", description: "목록의 최대 개수." },
            { name: "fileStatus", type: "(file: File) => FileStatus | undefined", description: "파일마다 { progress?, error?, action? }." },
            { name: "onReject", type: "(rejections: FileRejection[]) => void", description: "거절된 파일과 이유(type·size·count). 메시지는 드롭존 아래에도 뜹니다." },
            { name: "children", type: "ReactNode", default: '"파일을 끌어 놓거나 눌러서 고르세요"', description: "드롭존 제목." },
            { name: "hint", type: "ReactNode", description: "드롭존 둘째 줄(형식, 크기 제한)." },
            { name: "messages", type: "Partial<FileUploadMessages>", description: "type·size·count·remove·progress 문구 함수." },
          ]}
        />
        <PropsTable
          title="함수"
          rows={[
            { name: "acceptsFile", type: "(file: File, accept?: string) => boolean", description: "accept 목록과 맞는지(네이티브 선택 창과 같은 규칙)." },
            { name: "formatBytes", type: "(n: number) => string", description: "\"1.4 MB\", \"820 KB\", \"12 B\"." },
          ]}
        />
      </Props>
    </>
  );
}
