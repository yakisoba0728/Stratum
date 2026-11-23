import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
// shortcut: imported from the folder (and its CSS by hand) until the lead adds fileupload to src/react/index.ts and components/index.css.
import { FileUpload, type FileStatus } from "../../src/react/fileupload";
import "../../src/css/components/fileupload.css";

export const title = "FileUpload";

const card = "grid gap-4 rounded-lg bg-surface p-5 shadow-[0_0_0_1px_var(--color-line)]";
const MB = 1024 * 1024;

/** A pretend upload: progress climbs every 300ms; a file whose name contains "실패" fails at 60% (retry starts it again). */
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

export default function FileUploadPage() {
  const [photos, setPhotos] = useState<File[]>([]);
  const [rejected, setRejected] = useState(0);
  const status = useFakeUpload(photos);
  const [sent, setSent] = useState("");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setSent(`보냄: ${data.getAll("receipt").map((f) => (f as File).name).join(", ")}`);
  };

  return (
    <div className="grid max-w-[640px] gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">FileUpload</h1>
        <p className="text-text-hint">
          눌러서 고르거나(Enter · Space도 됩니다) 파일을 끌어 놓습니다. 형식 · 크기 · 개수를 검사하고, 업로드는 앱이 하며 진행률만 넘겨줍니다.
        </p>
      </header>

      <section className={card} aria-labelledby="album-h">
        <h2 id="album-h" className="text-sm font-medium text-text-hint">여행 사진 공유</h2>
        <FileUpload
          multiple
          accept="image/*,.heic"
          maxSize={5 * MB}
          maxFiles={4}
          files={photos}
          onFilesChange={setPhotos}
          fileStatus={status}
          onReject={(r) => setRejected((n) => n + r.length)}
          hint="이미지 · 한 장에 5MB까지 · 최대 4장 (이름에 '실패'가 들어간 파일은 업로드가 실패합니다)"
          data-testid="photos"
        >
          사진을 끌어 놓거나 눌러서 고르세요
        </FileUpload>
        <p className="font-mono text-sm text-text-hint" data-testid="photos-count">{photos.length}장 · 거절 {rejected}건</p>
      </section>

      <section className={card} aria-labelledby="expense-h">
        <h2 id="expense-h" className="text-sm font-medium text-text-hint">경비 청구</h2>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="영수증" description="PDF나 이미지 한 개. 새로 고르면 바뀝니다." required>
            <FileUpload name="receipt" accept=".pdf,image/*" maxSize={10 * MB} hint="PDF · 이미지, 10MB까지" data-testid="receipt" />
          </Field>
          <div><Button type="submit" size="sm">청구하기</Button></div>
        </form>
        <p className="min-h-[18px] font-mono text-sm text-text-hint" aria-live="polite" data-testid="sent">{sent}</p>
      </section>

      <section className={card} aria-labelledby="locked-h">
        <h2 id="locked-h" className="text-sm font-medium text-text-hint">계약서 (마감됨)</h2>
        <FileUpload disabled hint="제출 기간이 끝났습니다." aria-label="계약서" />
      </section>
    </div>
  );
}
