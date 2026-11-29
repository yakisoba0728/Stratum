import { StrictMode, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Button, ConfirmDialog, SegmentedControl, Toaster, toast } from "../src/react/index.js";
import "./styles.css";
import "./decide.css";

// The open decisions, each as A (what Stratum does now) next to B (the alternative). Picks are kept in this browser
// and summed up at the bottom so they can be pasted back in one go.
type Pick = "A" | "B" | "";
const KEY = "stratum-decisions";
const load = (): Record<string, Pick> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
};

// Shown inside the iframes: the bare page, no playground chrome around it.
const bare = ".pg-nav{display:none}.pg-shell{display:block}.pg-shell>main{padding:0}.pg-shell-frame{margin:0!important}";
const frame = (css: string, hash: string) => `/?style=${encodeURIComponent(bare + css)}#${hash}`;

interface Decision { id: string; title: string; question: string; a: string; b: string }
const decisions: Decision[] = [
  { id: "toast", title: "토스트 폭", question: "알림 카드 폭을 고정할까요, 내용에 맞출까요?", a: "420px 고정 (지금)", b: "내용에 맞춤 280–600px (PgBase)" },
  { id: "delete", title: "삭제 방식", question: "목록에서 지울 때 바로 지우고 되돌리기를 줄까요, 먼저 물어볼까요?", a: "바로 삭제 + 실행 취소 (지금)", b: "확인 창 먼저 (PgBase)" },
  { id: "phone", title: "폰 서랍·상단 바", question: "폰 화면의 서랍 폭, 상단 바 높이, 메뉴 줄 높이", a: "280px · 56px · 44px (지금)", b: "240px · 64px · 38px (PgBase)" },
  { id: "split", title: "SplitView 기본 폭", question: "오른쪽 상세 패널이 처음 열리는 폭", a: "540px (지금)", b: "520px (PgBase)" },
  { id: "pgnotes", title: "Pen의 PgBase 비교 메모", question: "디자인 파일의 \"PgBase 이후 추가\" 같은 비교 메모", a: "남겨 둠", b: "지움" },
  { id: "license", title: "라이선스", question: "공개한다면 어떤 라이선스로?", a: "MIT", b: "비공개 유지 (UNLICENSED, 지금)" },
  { id: "publish", title: "npm 배포", question: "`stratum-ui` 이름으로 npm에 올릴까요?", a: "올림 (0.1.0)", b: "아직 안 올림 (지금)" },
  { id: "remote", title: "GitHub 원격", question: "GitHub 저장소를 만들어 push할까요? (CI가 처음으로 실행됩니다)", a: "만듦 (비공개)", b: "아직 로컬만 (지금)" },
];

function Choice({ d, pick, onPick, stack, children }: { d: Decision; pick: Pick; onPick: (p: Pick) => void; stack?: boolean; children?: [ReactNode, ReactNode] }) {
  return (
    <section className="dc-section" aria-labelledby={`dc-${d.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id={`dc-${d.id}`} className="text-title font-semibold">{d.title}</h2>
          <p className="mt-1 text-sm text-text-hint">{d.question}</p>
        </div>
        <SegmentedControl
          aria-label={`${d.title} 선택`}
          value={pick || "none"}
          onValueChange={(v) => onPick(v === "none" ? "" : (v as Pick))}
          options={[{ value: "A", label: `A · ${d.a}` }, { value: "B", label: `B · ${d.b}` }, { value: "none", label: "미정" }]}
        />
      </div>
      {children && (
        <div className="dc-ab" data-stack={stack || undefined}>
          {(["A", "B"] as const).map((k, i) => (
            <div key={k} className="dc-option" data-picked={pick === k || undefined}>
              <span className="dc-tag" style={{ justifySelf: "start" }}>{k} · {k === "A" ? d.a : d.b}</span>
              {children[i]}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const Info = () => (
  <span className="toast-icon">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>
  </span>
);
const messages = ["저장했습니다.", "초대를 보냈습니다. 수락하면 알려 드릴게요.", "결제에 실패했습니다. 카드 정보를 확인하고 다시 시도하세요. 같은 문제가 계속되면 고객센터로 문의해 주세요."];
// The tone each sample message is fired with.
const tones = ["success", "info", "danger"] as const;
const ToastSample = ({ w }: { w: "fixed" | "fit" }) => (
  <div className="dc-toasts">
    {messages.map((m) => (
      <div key={m} className="toast dc-toast" data-w={w}>
        <div className="toast-body"><Info /><p className="toast-message">{m}</p></div>
      </div>
    ))}
    <div className="dc-ruler" style={{ width: w === "fixed" ? 420 : 600, maxWidth: "100%" }} title={w === "fixed" ? "420px" : "600px"} />
  </div>
);

const people = ["김하늘 · 디자이너", "이도윤 · 개발자", "박서준 · 기획자", "최민지 · 마케터"];
function DeleteDemo({ mode }: { mode: "undo" | "confirm" }) {
  const [rows, setRows] = useState(people);
  const [asking, setAsking] = useState<string | null>(null);
  const remove = (name: string) => {
    const at = rows.indexOf(name);
    setRows((r) => r.filter((x) => x !== name));
    if (mode === "undo") toast(`${name.split(" · ")[0]} 님을 내보냈습니다.`, { tone: "success", action: { label: "실행 취소", onClick: () => setRows((r) => r.includes(name) ? r : [...r.slice(0, at), name, ...r.slice(at)]) } });
    else toast(`${name.split(" · ")[0]} 님을 내보냈습니다.`, { tone: "success" });
  };
  return (
    <>
      <ul className="dc-rows" aria-label={mode === "undo" ? "팀원 (바로 삭제)" : "팀원 (확인 후 삭제)"}>
        {rows.map((name) => (
          <li key={name}>
            <span className="flex-1 text-sm">{name}</span>
            <Button size="sm" variant="transparent" onClick={() => (mode === "undo" ? remove(name) : setAsking(name))}>내보내기</Button>
          </li>
        ))}
      </ul>
      <Button size="sm" variant="secondary" style={{ justifySelf: "start" }} onClick={() => setRows(people)}>처음 상태로</Button>
      {mode === "confirm" && (
        <ConfirmDialog
          open={asking != null}
          onOpenChange={(o) => !o && setAsking(null)}
          tone="danger"
          title={`${asking?.split(" · ")[0] ?? ""} 님을 내보낼까요?`}
          description="팀 프로젝트와 일정에 더 이상 접근할 수 없습니다."
          confirmLabel="내보내기"
          onConfirm={() => { if (asking) remove(asking); setAsking(null); }}
        />
      )}
    </>
  );
}

function App() {
  const [picks, setPicks] = useState<Record<string, Pick>>(load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(picks)); } catch { /* private mode: picks just aren't kept */ } }, [picks]);
  const pick = (id: string) => (p: Pick) => setPicks((s) => ({ ...s, [id]: p }));
  const byId = Object.fromEntries(decisions.map((d) => [d.id, d]));
  const summary = decisions.map((d) => `- ${d.title}: ${picks[d.id] === "A" ? d.a : picks[d.id] === "B" ? d.b : "미정"}`).join("\n");
  const [copied, setCopied] = useState(false);

  return (
    <main className="dc-page">
      <h1 className="text-display font-semibold">결정할 것</h1>
      <p className="mt-2 text-sm text-text-hint">항목마다 A는 지금 Stratum, B는 다른 방식입니다. 직접 눌러 보고 고르면 맨 아래에 요약이 모입니다. 고른 값은 이 브라우저에 저장됩니다.</p>

      <Choice d={byId.toast!} pick={picks.toast ?? ""} onPick={pick("toast")} stack>
        {[
          <><ToastSample w="fixed" /><p className="text-sm text-text-hint">짧은 문구도 같은 폭이라 쌓였을 때 가장자리가 가지런하고, 펼칠 때 줄바꿈이 바뀌지 않습니다. 짧은 알림은 좀 휑해 보입니다.</p><Button size="sm" variant="secondary" style={{ justifySelf: "start" }} onClick={() => messages.forEach((m, i) => setTimeout(() => toast(m, { tone: tones[i] }), i * 250))}>실제로 3개 띄워 보기</Button></>,
          <><ToastSample w="fit" /><p className="text-sm text-text-hint">짧은 알림은 작게, 긴 알림은 600px까지 넓게. 대신 쌓이면 카드 폭이 제각각이라 뒤 카드가 옆으로 삐져나오고, 맞추려면 쌓임 계산을 다시 만들어야 합니다(지금은 그림으로만 비교).</p></>,
        ]}
      </Choice>

      <Choice d={byId.delete!} pick={picks.delete ?? ""} onPick={pick("delete")}>
        {[
          <><DeleteDemo mode="undo" /><p className="text-sm text-text-hint">빠르고 흐름이 끊기지 않습니다. 실수는 토스트의 "실행 취소"로 되돌립니다(8초). 되돌릴 수 없는 삭제(서버에서 바로 지워지는 것)에는 맞지 않습니다.</p></>,
          <><DeleteDemo mode="confirm" /><p className="text-sm text-text-hint">실수할 여지가 없지만 매번 한 번 더 눌러야 합니다. 여러 개를 자주 지우는 화면에서는 번거롭습니다.</p></>,
        ]}
      </Choice>

      <Choice d={byId.phone!} pick={picks.phone ?? ""} onPick={pick("phone")}>
        {[
          <><iframe title="A 폰 화면" className="dc-phone" src={frame("", "shell")} /><p className="text-sm text-text-hint">왼쪽 위 메뉴 버튼으로 서랍을 열어 보세요. 서랍이 넓어 긴 메뉴 이름이 잘리지 않고, 메뉴 줄이 44px로 손가락으로 누르기 쉽습니다(iOS 권장 최소 44px).</p></>,
          <><iframe title="B 폰 화면" className="dc-phone" src={frame(".shell-sidebar{width:min(240px,85vw)!important}.shell-bar{height:64px!important}.nav-item{height:38px!important}", "shell")} /><p className="text-sm text-text-hint">서랍 뒤 본문이 더 많이 보이고 메뉴가 촘촘합니다. 상단 바는 데스크톱 헤더와 같은 64px입니다. 메뉴 줄 38px는 손가락으로는 조금 작습니다.</p></>,
        ]}
      </Choice>

      <Choice d={byId.split!} pick={picks.split ?? ""} onPick={pick("split")}>
        {[
          <><iframe title="A SplitView" className="dc-wide" src={frame("", "splitview")} /><p className="text-sm text-text-hint">목록에서 항목을 눌러 패널을 여세요. 차이는 20px라 크지 않습니다. 어느 쪽이든 사용자가 경계를 끌어 바꿀 수 있습니다.</p></>,
          <><iframe title="B SplitView" className="dc-wide" src={frame(":root{--peek-w:520px}", "splitview")} /><p className="text-sm text-text-hint">목록이 20px 더 넓게 남습니다.</p></>,
        ]}
      </Choice>

      {["pgnotes", "license", "publish", "remote"].map((id) => <Choice key={id} d={byId[id]!} pick={picks[id] ?? ""} onPick={pick(id)} />)}

      <div className="dc-summary" role="region" aria-label="결정 요약">
        <div className="flex items-center justify-between gap-3">
          <strong>요약 (복사해서 붙여 넣으세요)</strong>
          <Button size="sm" onClick={() => navigator.clipboard?.writeText(summary).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {})}>{copied ? "복사했습니다" : "복사"}</Button>
        </div>
        <pre>{summary}</pre>
      </div>
      <Toaster />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
