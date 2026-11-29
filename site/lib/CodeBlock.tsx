import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconButton, Tooltip, toast } from "@yakihyuk0728/stratum-ui";
import { I } from "./icons";

// A small TSX/CSS/shell highlighter: comments, strings, tag names, attribute names and keywords. Colours are tokens.
const TOKEN =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|^#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(<\/?)([A-Za-z][\w.]*)|\b(import|from|export|default|const|let|function|return|async|await|new|true|false|null|undefined|if|else|type|interface)\b|([A-Za-z_][\w-]*)(?==(?![=>]))/gm;

function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0, k = 0;
  for (const m of code.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push(code.slice(last, at));
    const [all, comment, string, lt, tag, keyword, attr] = m;
    if (comment) out.push(<span key={k++} className="site-tok-comment">{comment}</span>);
    else if (string) out.push(<span key={k++} className="site-tok-string">{string}</span>);
    else if (tag) out.push(lt, <span key={k++} className="site-tok-tag">{tag}</span>);
    else if (keyword) out.push(<span key={k++} className="site-tok-keyword">{keyword}</span>);
    else if (attr) out.push(<span key={k++} className="site-tok-attr">{attr}</span>);
    else out.push(all);
    last = at + all.length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

/** Copies text and says so with a toast (success, or how to copy by hand when the clipboard is refused). */
export async function copyText(text: string, what = "코드") {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what}를 복사했습니다`, { tone: "success" });
    return true;
  } catch {
    toast("클립보드에 쓸 수 없습니다. 직접 선택해 복사하세요", { tone: "danger" });
    return false;
  }
}

export interface CodeBlockProps {
  code: string;
  /** Shown in the bar above the code ("tsx", "css", "bash"). */
  language?: string;
  /** Accessible name of the scrollable code region. */
  label?: string;
  className?: string;
}

/** Code in a scrollable, keyboard-focusable box with a copy button. */
export function CodeBlock({ code, language = "tsx", label = "코드", className }: CodeBlockProps) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className={`site-code ${className ?? ""}`}>
      <div className="flex items-center justify-between gap-2 border-b py-1 pl-4 pr-1">
        <span className="font-mono text-xs text-text-hint">{language}</span>
        <Tooltip content={done ? "복사했습니다" : "코드 복사"}>
          <IconButton
            size="xs"
            label="코드 복사"
            icon={done ? I.check : I.copy}
            onClick={async () => {
              if (!(await copyText(code))) return;
              setDone(true);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => setDone(false), 1600);
            }}
          />
        </Tooltip>
      </div>
      {/* Focusable so a keyboard can scroll a long line sideways. */}
      <pre tabIndex={0} role="region" aria-label={label} className="site-code-pre"><code>{highlight(code)}</code></pre>
    </div>
  );
}
