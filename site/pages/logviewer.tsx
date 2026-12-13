import { useEffect, useState } from "react";
import { Button, LogViewer, useLogBuffer, type LogSelection } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const E = "\x1b";
const BUILD = [
  `${E}[36m›${E}[0m npm run build`,
  `${E}[2mvite v6.0.0 building for production...${E}[0m`,
  `${E}[32m✓${E}[0m 1342 modules transformed.`,
  `WARN ${E}[33m(!) Some chunks are larger than 500 kB after minification.${E}[0m`,
  `dist/assets/index.js  ${E}[1m512.08 kB${E}[0m`,
  `${E}[36m›${E}[0m npm test`,
  ` ${E}[32m✓${E}[0m src/cart.test.ts ${E}[2m(14 tests)${E}[0m`,
  ` ${E}[31m×${E}[0m src/payment.test.ts ${E}[2m(1 failed)${E}[0m`,
  `ERROR ${E}[31mAssertionError: expected 4999 to be 5000${E}[0m`,
  `INFO retrying flaky tests (1/3)`,
];
const SERVER = ["INFO GET /v1/orders 200 18ms", "DEBUG cache hit key=user:4821", "WARN slow query 1240ms: SELECT * FROM invoices WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 50", "ERROR payment provider timeout after 3 retries", "INFO job sync-ledger finished in 2.1s"];
const big = (n: number) => Array.from({ length: n }, (_, i) => `${SERVER[(i * 3) % SERVER.length]} #${i + 1}`);

const controls = {
  lines: ctl.select(tr("줄 수", "Lines"), ["100", "10000", "100000"], "10000"),
  defaultWrap: ctl.bool("defaultWrap"),
  lineNumbers: ctl.bool("lineNumbers", true),
  toolbar: ctl.bool("toolbar", true),
};

function StreamExample() {
  const log = useLogBuffer<string>({ limit: 50_000, initial: BUILD.slice(0, 4) });
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!on) return;
    let i = 4;
    const id = setInterval(() => log.append(BUILD[i++ % BUILD.length]!), 400);
    return () => clearInterval(id);
  }, [on, log.append]);
  return (
    <LogViewer
      lines={log.lines}
      firstLineNumber={log.dropped + 1}
      aria-label={tr("빌드 로그", "Build log")}
      className="w-full"
      style={{ height: 280 }}
      actions={<Button size="sm" variant="secondary" onClick={() => setOn((o) => !o)}>{on ? tr("멈춤", "Pause") : tr("실행", "Run")}</Button>}
    />
  );
}

function SelectExample() {
  const [sel, setSel] = useState<LogSelection | null>(null);
  return (
    <div className="grid w-full gap-2">
      <LogViewer lines={big(200)} follow={false} onLineSelect={setSel} aria-label={tr("서버 로그", "Server log")} style={{ height: 240 }} />
      <p className="text-sm text-text-hint">{sel ? tr(`${sel.start + 1}–${sel.end + 1}번 줄`, `Lines ${sel.start + 1}–${sel.end + 1}`) : tr("줄 번호를 눌러 보세요(Shift로 범위).", "Press a line number (Shift for a range).")}</p>
    </div>
  );
}

export default function LogViewerPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "가상 스크롤 위의 로그입니다. 줄 번호, 단계(색과 표시와 숨은 글자), ANSI 색, 찾기(영역 안에서 ⌘F / Ctrl+F, Enter·Shift+Enter), 줄 선택과 복사. 맨 아래에 있으면 새 줄을 따라갑니다.",
          "A log on virtual scrolling: line numbers, levels (colour, a mark and hidden text), ANSI colours, search (⌘F / Ctrl+F inside it, Enter and Shift+Enter), line selection and copy. At the bottom it follows new lines.",
        )}
        render={(v) => (
          <LogViewer
            key={`${v.lines}-${v.defaultWrap}`}
            lines={big(Number(v.lines))}
            defaultWrap={v.defaultWrap}
            lineNumbers={v.lineNumbers}
            toolbar={v.toolbar}
            aria-label={tr("서버 로그", "Server log")}
            className="w-full"
            style={{ height: 320 }}
          />
        )}
        code={(v) => snippet(["LogViewer"], jsx("LogViewer", {
          lines: raw("lines"), defaultWrap: v.defaultWrap || undefined, lineNumbers: v.lineNumbers ? undefined : false, toolbar: v.toolbar ? undefined : false,
          "aria-label": tr("서버 로그", "Server log"), style: raw("{ height: 320 }"),
        }))}
      />

      <Examples>
        <Example
          title={tr("스트리밍: useLogBuffer", "Streaming: useLogBuffer")}
          description={tr(
            "append는 초에 수천 번 불러도 됩니다. 다음 애니메이션 프레임에 한꺼번에 붙고, limit을 넘은 오래된 줄은 버립니다. 위로 올리면 따라가기가 멈추고 \"맨 아래로\"에 새 줄 수가 나옵니다. 새 줄은 몇 초에 한 번 개수로만 읽어 줍니다.",
            "append may be called thousands of times a second: lines are added together at the next animation frame, and the oldest past limit are dropped. Scroll up and following pauses; \"Jump to end\" counts the new lines. New lines are announced only as a count, every few seconds.",
          )}
          code={`const log = useLogBuffer({ limit: 100_000 });
socket.onmessage = (e) => log.append(e.data);

<LogViewer lines={log.lines} firstLineNumber={log.dropped + 1} aria-label="빌드 로그" style={{ height: 360 }} />`}
          stage="fill"
        >
          <StreamExample />
        </Example>

        <Example
          title={tr("줄 선택", "Selecting lines")}
          description={tr("줄 번호를 누르면 선택, Shift는 범위. 키보드는 번호 열이 Tab 한 번이고 ↑/↓·Page Up/Down·Home/End로 옮기며 Shift를 더하면 선택합니다. 복사 단추는 선택한 줄(없으면 전체)을 복사합니다.", "A line number selects its line, Shift a range. From the keyboard the numbers are one Tab stop; ↑/↓, Page Up/Down and Home/End move, with Shift they select. The copy button copies the selection (or everything).")}
          code={`<LogViewer lines={lines} follow={false} onLineSelect={(sel, lines) => setSelection(sel)} />`}
          stage="fill"
        >
          <SelectExample />
        </Example>

        <Example
          title={tr("시각 열과 직접 준 단계", "Timestamps and given levels")}
          description={tr("줄을 { text, level, time }으로 주면 단계는 글에서 읽지 않고, 시각 열이 생깁니다.", "Give lines as { text, level, time }: the level isn't read from the text, and a timestamp column appears.")}
          code={`<LogViewer lines={[{ text: "결제 대기열로 넘김", level: "warn", time: Date.now() }]} />`}
          stage="fill"
        >
          <LogViewer
            lines={[
              { text: tr("서버 시작", "Server started"), level: "info", time: Date.UTC(2024, 4, 14, 9, 0, 0, 12) },
              { text: tr("결제 대기열로 넘김", "Sent payment to the queue"), level: "warn", time: Date.UTC(2024, 4, 14, 9, 0, 1, 480) },
              { text: tr("웹훅 서명이 맞지 않음", "Webhook signature mismatch"), level: "error", time: Date.UTC(2024, 4, 14, 9, 0, 2, 903) },
            ]}
            follow={false}
            formatTime={(d) => d.toISOString().slice(11, 23)}
            aria-label={tr("결제 로그", "Payment log")}
            className="w-full"
            style={{ height: 160 }}
          />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="LogViewer"
          note={tr(
            "네이티브 속성은 바깥 <div>로 갑니다(높이를 주세요). 줄이 있는 곳은 role=\"log\"이지만 aria-live=\"off\"라 줄을 하나하나 읽지 않고, 새 줄 수만 숨은 상태 영역이 읽습니다. 서버와 첫 렌더에서는 마지막 몇십 줄만 그립니다.",
            "Native attributes go to the outer <div> (give it a height). The lines are in a role=\"log\" with aria-live=\"off\", so they are not read one by one; a hidden status region reads only the count of new lines. On the server and in the first render only the last few dozen lines are drawn.",
          )}
          rows={[
            { name: "lines", type: "readonly (string | { text, level?, time? })[]", required: true, description: tr("줄들. 오래된 것부터.", "The lines, oldest first.") },
            { name: "getLevel", type: "(line, text) => LogLevel | undefined", description: tr("단계를 정하는 함수. 기본은 글 앞쪽의 INFO·WARN·ERROR·DEBUG·level=….", "Decides a line's level. Default: INFO, WARN, ERROR, DEBUG or level=… near the start.") },
            { name: "firstLineNumber", type: "number", default: "1", description: tr("첫 줄의 번호(앞 줄을 버렸을 때).", "The first line's number (after older lines were dropped).") },
            { name: "lineNumbers", type: "boolean", default: "true", description: tr("줄 번호 열(선택하는 단추).", "The line number column (buttons that select).") },
            { name: "wrap / defaultWrap / onWrapChange", type: "boolean", default: "false", description: tr("긴 줄을 접기(끄면 가로 스크롤, 번호는 고정).", "Wrap long lines (off: they scroll sideways, the numbers stay).") },
            { name: "ansi / defaultAnsi / onAnsiChange", type: "boolean", default: "true", description: tr("ANSI SGR 색과 굵기. 끄면 이스케이프만 지웁니다.", "ANSI SGR colours and weights; off, the escapes are only removed.") },
            { name: "timestamps / defaultTimestamps", type: "boolean", description: tr("시각 열. 첫 줄에 time이 있으면 기본으로 켜집니다.", "The timestamp column; on by default when the first line has a time.") },
            { name: "formatTime", type: "(date) => string", description: tr("시각 표기. 기본은 로캘의 24시간 시:분:초.밀리초.", "Formats a time. Default the locale's 24-hour h:m:s.ms.") },
            { name: "follow", type: "boolean", default: "true", description: tr("맨 아래에서 새 줄을 따라가기. 위로 올리면 멈춥니다.", "Follow new lines at the bottom; scrolling up pauses.") },
            { name: "selection / defaultSelection / onLineSelect", type: "{ start, end } | null", description: tr("선택한 줄(인덱스, 양끝 포함)과 그 줄들.", "The selected lines (indices, both ends included), and the lines.") },
            { name: "searchable / defaultQuery", type: "boolean / string", default: "true", description: tr("도구 막대의 찾기(대소문자, 정규식).", "Search in the toolbar (case, regular expressions).") },
            { name: "toolbar / actions", type: "boolean / ReactNode", default: "true", description: tr("도구 막대, 그 끝에 붙일 단추.", "The toolbar, and controls to add at its end.") },
            { name: "announce / announceInterval", type: "boolean / number", default: "true / 5000", description: tr("새 줄 수 알림과 그 최소 간격(ms).", "Announcing new line counts, and how often at most (ms).") },
            { name: "handleRef", type: "Ref<LogViewerHandle>", description: tr("scrollToLine(index, { select })·scrollToEnd·focusSearch.", "scrollToLine(index, { select }), scrollToEnd, focusSearch.") },
          ]}
        />
        <PropsTable
          title="useLogBuffer"
          note={tr("돌려주는 값: lines, append(...lines), clear(), dropped(버린 줄 수).", "Returns lines, append(...lines), clear() and dropped (lines dropped so far).")}
          rows={[
            { name: "limit", type: "number", default: "100000", description: tr("남길 줄 수.", "Lines kept.") },
            { name: "initial", type: "T[]", description: tr("처음 줄들.", "Lines to start with.") },
          ]}
        />
      </Props>
    </>
  );
}
