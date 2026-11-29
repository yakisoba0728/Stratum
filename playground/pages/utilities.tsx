import { useMemo, useState } from "react";
import css from "../../src/css/utilities.css?raw";
import { SearchInput } from "../../src/react";
import "./utilities.css";

export const title = "유틸리티";

type Row = { name: string; selector: string; decl: string; prefixes: string[] };

// One rule per line in the generated file: `.name { decl; }`, responsive ones indented inside `@media … {`.
function parse(text: string) {
  const rows: Row[] = [];
  const byName = new Map<string, Row>();
  const media: { prefix: string; query: string }[] = [];
  let query = "";
  for (const line of text.split("\n")) {
    const m = line.match(/^@media (.+) \{$/);
    if (m) { query = m[1]!; continue; }
    if (line === "}") { query = ""; continue; }
    const r = line.match(/^\s*\.(\S+)(.*?) \{ (.*); \}$/);
    if (!r) continue;
    const name = r[1]!.replace(/\\/g, "");
    if (query) {
      const i = name.indexOf(":");
      const prefix = name.slice(0, i);
      if (!media.some((x) => x.prefix === prefix)) media.push({ prefix, query });
      byName.get(name.slice(i + 1))?.prefixes.push(prefix);
      continue;
    }
    const row = { name, selector: "." + name + r[2], decl: r[3]!, prefixes: [] };
    rows.push(row);
    byName.set(name, row);
  }
  return { rows, media };
}

const GROUPS: [string, RegExp][] = [
  ["간격", /^(padding|margin|gap|column-gap|row-gap)\b/],
  ["레이아웃", /^(display|flex|align-|justify-|grid-)/],
  ["크기", /^(width|height|min-|max-)/],
  ["글자", /^(font|line-height|letter-spacing|text-align|text-transform|text-decoration|white-space|overflow-wrap)|text-overflow/],
  ["위치·넘침", /^(position|inset|top|right|bottom|left|overflow)/],
  ["색", /^(color|background-color|border-color):/],
  ["테두리·그림자", /^(border|box-shadow)/],
];
const group = (r: Row) => (r.name === "sr-only" ? "기타" : GROUPS.find(([, re]) => re.test(r.decl))?.[0] ?? "기타");

export default function UtilitiesPage() {
  const { rows, media } = useMemo(() => parse(css), []);
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle ? rows.filter((r) => r.name.includes(needle) || r.decl.toLowerCase().includes(needle)) : rows;
  const groups = [...GROUPS.map(([g]) => g), "기타"].map((g) => [g, shown.filter((r) => group(r) === g)] as const).filter(([, list]) => list.length);
  const variants = rows.reduce((n, r) => n + r.prefixes.length, 0);

  return (
    <div className="grid max-w-4xl gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">유틸리티</h1>
        <p className="text-text-hint">
          <code className="font-mono">stratum.css</code>(또는 <code className="font-mono">utilities.css</code>)에 들어 있는 클래스 전부입니다. 이름은 Tailwind와 비슷하고 값은 Stratum 토큰입니다.
          간격은 4px 격자(<code className="font-mono">p-1</code> = 4px, <code className="font-mono">gap-2.5</code> = 10px), 색은 토큰 이름(<code className="font-mono">text-text-hint</code>, <code className="font-mono">bg-surface-2</code>)입니다.
          임의값(<code className="font-mono">p-[13px]</code>)과 상태 변형(<code className="font-mono">hover:</code>, <code className="font-mono">focus:</code>)은 없습니다. 그런 것은 자기 CSS나 <code className="font-mono">style</code>로 씁니다.
          유틸리티는 컴포넌트 클래스를 이기고, 레이어 밖의 앱 CSS는 둘 다 이깁니다.
        </p>
      </header>

      <section className="grid gap-3" aria-labelledby="util-responsive">
        <h2 id="util-responsive" className="text-title font-semibold">반응형 접두사</h2>
        <p>레이아웃 계열(표에서 "반응형" 열이 있는 클래스)에만 있습니다. <code className="font-mono">sm: md: lg: xl:</code>는 그 너비 이상, <code className="font-mono">max-sm: max-md:</code>는 그 너비 미만에서 적용됩니다.</p>
        <div className="overflow-x-auto rounded-lg ring" tabIndex={0} role="region" aria-label="반응형 접두사 표">
          <table className="pg-utilities-table w-full text-sm" data-testid="media">
            <thead><tr><th scope="col">접두사</th><th scope="col">미디어 쿼리</th></tr></thead>
            <tbody>{media.map((m) => <tr key={m.prefix}><td className="font-mono">{m.prefix}:</td><td className="font-mono">@media {m.query}</td></tr>)}</tbody>
          </table>
        </div>
        <pre tabIndex={0} role="region" aria-label="반응형 예시 코드" className="m-0 overflow-x-auto rounded-md bg-surface p-4 font-mono ring text-sm"><code>{`<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">…</div>
<span class="max-sm:hidden">넓은 화면에서만</span>`}</code></pre>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="responsive-demo">
          {["1", "2", "3", "4"].map((n) => <div key={n} className="rounded-md bg-accent-soft p-4 text-center">칸 {n}</div>)}
        </div>
        <p className="text-sm text-text-hint">
          창 너비를 바꿔 보세요: 640px 미만 1열, 640px 이상 2열, 1024px 이상 4열.
          <span className="max-sm:hidden" data-testid="wide-only"> (이 문장은 640px 이상에서만 보입니다.)</span>
        </p>
      </section>

      <section className="grid gap-3" aria-labelledby="util-list">
        <h2 id="util-list" className="text-title font-semibold">클래스 목록</h2>
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput aria-label="클래스 검색" placeholder="이름이나 선언으로 찾기 (예: gap, radius)" value={q} onChange={(e) => setQ(e.target.value)} className="flex-1" data-testid="search" />
          <span className="text-sm text-text-hint tabular-nums" role="status" data-testid="count">
            {needle ? `${shown.length}개 찾음` : `클래스 ${rows.length}개 · 반응형 변형 ${variants}개`}
          </span>
        </div>
        {groups.length === 0 && <p className="py-8 text-center text-text-hint" data-testid="empty">"{q}"에 맞는 클래스가 없습니다.</p>}
        {groups.map(([g, list]) => (
          <section key={g} className="grid gap-2" aria-label={g} data-testid="group">
            <h3 className="font-semibold">{g} <span className="text-sm font-normal text-text-hint">{list.length}</span></h3>
            <div className="overflow-x-auto rounded-lg ring" tabIndex={0} role="region" aria-label={`${g} 클래스 표`}>
              <table className="pg-utilities-table w-full text-sm">
                <thead><tr><th scope="col">클래스</th><th scope="col">선언</th><th scope="col">반응형</th></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.name} data-testid="row">
                      <td className="font-mono whitespace-nowrap" data-testid="name">{r.selector}</td>
                      <td className="font-mono">{r.decl}</td>
                      <td className="font-mono text-xs text-text-hint">{r.prefixes.join(" ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </section>
    </div>
  );
}
