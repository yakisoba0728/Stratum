import { useId, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { mergeRefs } from "../internal/refs.js";
import { useControllable } from "../internal/controllable.js";
import { hasContent } from "../internal/content.js";
import { IconButton } from "../button/Button.js";
import { Reveal, shake, useFieldContext, useFieldControl } from "../form/Field.js";

/** What the app knows about one file's upload; FileUpload never uploads by itself. */
export interface FileStatus {
  /** Progress 0–100. While it is set the row shows a bar; 100 reads as done. */
  progress?: number;
  /** An upload error under the name; the row turns to the danger colour. */
  error?: ReactNode;
  /** Extra controls before the remove button, e.g. a retry button. */
  action?: ReactNode;
}

export interface FileRejection { file: File; reason: "type" | "size" | "count"; message: string }

export interface FileUploadMessages {
  type: (file: File) => string;
  size: (file: File, maxSize: number) => string;
  count: (file: File, maxFiles: number) => string;
  /** The remove button's accessible name. */
  remove: (file: File) => string;
  /** The progress bar's accessible name. */
  progress: (file: File) => string;
}

/** Native file-input props (accept, multiple, name, required, disabled, aria-*) go to the input; className and style to the root. */
export interface FileUploadProps extends Omit<ComponentProps<"input">, "type" | "value" | "defaultValue" | "onChange" | "size" | "children"> {
  files?: File[];
  defaultFiles?: File[];
  onFilesChange?: (files: File[]) => void;
  /** Largest accepted file, in bytes. */
  maxSize?: number;
  /** Most files in the list. Without `multiple` it is 1 and a new file replaces the old one. */
  maxFiles?: number;
  /** Progress, error and extra actions per file (by identity), from whatever does the uploading. */
  fileStatus?: (file: File) => FileStatus | undefined;
  /** Files turned away by `accept`, `maxSize` or `maxFiles`; their messages also show under the drop zone. */
  onReject?: (rejections: FileRejection[]) => void;
  /** The drop zone's title. */
  children?: ReactNode;
  /** A second line in the drop zone (allowed types, size limit). */
  hint?: ReactNode;
  messages?: Partial<FileUploadMessages>;
}

/** "1.4 MB", "820 KB", "12 B". */
export function formatBytes(n: number) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  for (; n >= 1024 && i < units.length - 1; i++) n /= 1024;
  return `${i && n < 10 ? n.toFixed(1).replace(/\.0$/, "") : Math.round(n)} ${units[i]}`;
}

/** Whether a file matches an `accept` list the way the native picker filters (".pdf", "image/*", "text/csv"). */
export function acceptsFile(file: File, accept?: string) {
  if (!accept?.trim()) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return accept.split(",").some((raw) => {
    const t = raw.trim().toLowerCase();
    if (!t) return false;
    if (t.startsWith(".")) return name.endsWith(t);
    if (t.endsWith("/*")) return type.startsWith(t.slice(0, -1));
    return type === t;
  });
}

const defaults: FileUploadMessages = {
  type: (f) => `${f.name}: 받을 수 없는 형식입니다.`,
  size: (f, max) => `${f.name}: ${formatBytes(max)}보다 큽니다.`,
  count: (f, max) => `${f.name}: 최대 ${max}개까지 올릴 수 있습니다.`,
  remove: (f) => `${f.name} 삭제`,
  progress: (f) => `${f.name} 업로드`,
};
const same = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;
const hasFiles = (e: DragEvent) => [...e.dataTransfer.types].includes("Files");
const keys = new WeakMap<File, string>();
let nextKey = 0;
const keyOf = (f: File) => {
  if (!keys.has(f)) keys.set(f, `f${nextKey++}`);
  return keys.get(f)!;
};

const upIcon = (
  <svg className="dropzone-icon" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5" /><path d="M4 14v3a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-3" />
  </svg>
);
const fileIcon = (
  <svg className="upload-item-icon" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4" />
  </svg>
);
const xIcon = (
  <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M7 7l10 10M17 7 7 17" /></svg>
);

/**
 * A drop zone over a native file input, and the list of chosen files. Click, Enter or Space opens the picker; dragging
 * files over it lights it up. Files are checked against `accept`, `maxSize` and `maxFiles` (rejections are announced under
 * the zone), and the input's own `files` are kept in step with the list, so `name` and `required` work in a plain form.
 */
export function FileUpload({
  files: filesProp, defaultFiles = [], onFilesChange, maxSize, maxFiles, fileStatus, onReject, children, hint, messages,
  className, style, ref, multiple, accept, ...input
}: FileUploadProps) {
  const field = useFieldControl(input);
  const fieldLabel = useFieldContext()?.labelId;
  const msg = { ...defaults, ...messages };
  const uid = useId();
  const [files, setFiles] = useControllable(filesProp, defaultFiles, onFilesChange);
  const [errors, setErrors] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const el = useRef<HTMLInputElement>(null);
  const zone = useRef<HTMLLabelElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const focusAt = useRef<number | null>(null);
  const off = !!field.disabled;

  // The input holds what the list holds (after a pick, a drop or a removal), so form data and `required` follow it.
  useLayoutEffect(() => {
    const node = el.current;
    if (!node || typeof DataTransfer === "undefined") return;
    const cur = [...(node.files ?? [])];
    if (cur.length === files.length && cur.every((f, i) => same(f, files[i]))) return;
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(f);
    node.files = dt.files;
  });
  // After a removal, focus goes to the next row's remove button (or the previous one, or back to the input).
  useLayoutEffect(() => {
    if (focusAt.current == null) return;
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>(".upload-remove");
    (buttons?.[Math.min(focusAt.current, buttons.length - 1)] ?? el.current)?.focus();
    focusAt.current = null;
  });

  const add = (incoming: File[]) => {
    const limit = multiple ? (maxFiles ?? Infinity) : 1;
    let next = multiple ? [...files] : [];
    const rejected: FileRejection[] = [];
    for (const f of incoming) {
      if (!acceptsFile(f, accept)) rejected.push({ file: f, reason: "type", message: msg.type(f) });
      else if (maxSize != null && f.size > maxSize) rejected.push({ file: f, reason: "size", message: msg.size(f, maxSize) });
      else if (next.some((g) => same(f, g))) continue;
      else if (next.length >= limit) rejected.push({ file: f, reason: "count", message: msg.count(f, limit) });
      else next.push(f);
    }
    if (!multiple && !next.length) next = files; // nothing usable: keep the file already chosen
    setErrors(rejected.map((r) => r.message));
    if (rejected.length) onReject?.(rejected);
    if (next.length !== files.length || next.some((f, i) => f !== files[i])) setFiles(next);
  };
  const remove = (f: File) => {
    focusAt.current = files.indexOf(f);
    setFiles(files.filter((g) => g !== f));
  };

  const titleId = `${uid}t`;
  const hintId = hasContent(hint) ? `${uid}h` : undefined;
  const errorId = `${uid}e`;

  return (
    <div className={cx("upload", className)} style={style}>
      <label
        ref={zone}
        className="dropzone"
        data-over={over || undefined}
        data-disabled={off || undefined}
        // Drops are always taken (also while disabled), so a missed file never makes the browser open it instead.
        onDragEnter={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          depth.current++;
          if (!off) setOver(true);
        }}
        onDragOver={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = off ? "none" : "copy";
        }}
        onDragLeave={(e) => {
          if (!hasFiles(e)) return;
          if (--depth.current > 0) return;
          depth.current = 0;
          setOver(false);
        }}
        onDrop={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          depth.current = 0;
          setOver(false);
          if (!off) add([...e.dataTransfer.files]);
        }}
      >
        <input
          {...input}
          {...field}
          ref={mergeRefs(el, ref)}
          type="file"
          className="dropzone-input"
          accept={accept}
          multiple={multiple}
          aria-labelledby={input["aria-labelledby"] ?? (input["aria-label"] ? undefined : cx(fieldLabel, titleId))}
          aria-describedby={cx(field["aria-describedby"], hintId, errors.length > 0 && errorId) || undefined}
          onChange={(e) => add([...(e.currentTarget.files ?? [])])}
          onInvalid={(e) => { shake(zone.current); input.onInvalid?.(e); }}
        />
        {upIcon}
        <span id={titleId} className="dropzone-title">{children ?? "파일을 끌어 놓거나 눌러서 고르세요"}</span>
        {hasContent(hint) && <span id={hintId} className="dropzone-hint">{hint}</span>}
      </label>
      <Reveal open={errors.length > 0} tone="danger" id={errorId} role="alert">{errors.join("\n")}</Reveal>
      {files.length > 0 && (
        <ul ref={list} className="upload-list">
          {files.map((f) => {
            const st = fileStatus?.(f);
            const p = st?.progress == null ? null : Math.min(100, Math.max(0, st.progress));
            const bad = hasContent(st?.error);
            return (
              <li key={keyOf(f)} className="upload-item" data-state={bad ? "error" : p === 100 ? "done" : p != null ? "progress" : undefined}>
                {fileIcon}
                <div className="upload-item-main">
                  <div className="upload-item-row">
                    <span className="upload-item-name" title={f.name}>{f.name}</span>
                    <span className="upload-item-meta">{formatBytes(f.size)}{p != null && !bad ? ` · ${Math.round(p)}%` : ""}</span>
                  </div>
                  {p != null && (
                    <div className="upload-progress" role="progressbar" aria-label={msg.progress(f)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)}>
                      <span style={{ "--v": `${p}%` } as CSSProperties} />
                    </div>
                  )}
                  {bad && <p className="upload-item-error" role="alert">{st!.error}</p>}
                </div>
                {st?.action}
                <IconButton className="upload-remove" size="xs" label={msg.remove(f)} icon={xIcon} disabled={off} onClick={() => remove(f)} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
