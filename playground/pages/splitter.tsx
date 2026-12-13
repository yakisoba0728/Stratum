import { useState } from "react";
import { Splitter } from "../../src/react";

export const title = "Splitter";

const KEY = "pg-splitter-sizes";
const saved = (): number[] | undefined => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return Array.isArray(v) ? v : undefined;
  } catch {
    return undefined;
  }
};

const folders = ["받은편지함", "보낸편지함", "임시 보관함", "결제 알림", "팀 공지"];
const mails = ["3분기 예산 검토 요청", "디자인 리뷰 일정 변경", "결제 수단 만료 안내", "새 팀원 온보딩", "배포 체크리스트", "고객 인터뷰 정리"];

export default function SplitterPage() {
  const [live, setLive] = useState<number[]>([]);
  const [committed, setCommitted] = useState<number[]>([]);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Splitter</h1>
        <p className="text-text-hint">칸 사이 손잡이로 크기를 바꾸는 틀입니다. 손잡이에 포커스를 두고 화살표(Shift는 다섯 배), Home·End, Enter(접기·펴기), 두 번 눌러 기본값. 크기는 끝날 때 한 번 저장합니다(이 페이지는 localStorage).</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-mail">
        <h2 id="h-mail" className="text-title font-semibold">메일: 세 칸, 접히는 폴더</h2>
        <div className="overflow-hidden rounded-lg bg-surface ring" style={{ height: 320 }}>
          <Splitter
            data-testid="mail"
            defaultSizes={saved()}
            onSizesChange={setLive}
            onSizesCommit={(s) => {
              setCommitted(s);
              try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
            }}
          >
            <Splitter.Panel label="폴더" defaultSize={22} minSize={14} maxSize={35} collapsible onCollapsedChange={setCollapsed} data-testid="folders">
              <ul className="grid gap-1 p-3 text-sm">{folders.map((f) => <li key={f} className="truncate rounded-md px-2 py-1.5 hover:bg-hover">{f}</li>)}</ul>
            </Splitter.Panel>
            <Splitter.Panel label="메일 목록" minSize={20} data-testid="list">
              <ul className="grid p-3 text-sm">{mails.map((m) => <li key={m} className="truncate border-b border-line px-2 py-2">{m}</li>)}</ul>
            </Splitter.Panel>
            <Splitter.Panel defaultSize={45} minSize={25} data-testid="body">
              <article className="grid gap-2 p-5">
                <h3 className="text-md font-semibold">3분기 예산 검토 요청</h3>
                <p className="text-sm text-text-hint">다음 주 화요일까지 각 팀의 3분기 예산안을 검토해 주세요. 공유 폴더에 초안이 있습니다.</p>
              </article>
            </Splitter.Panel>
          </Splitter>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div><dt className="text-text-hint">바뀌는 중</dt><dd className="font-mono" data-testid="live">{live.join(" / ") || "—"}</dd></div>
          <div><dt className="text-text-hint">저장한 크기</dt><dd className="font-mono" data-testid="committed">{committed.join(" / ") || "—"}</dd></div>
          <div><dt className="text-text-hint">폴더</dt><dd data-testid="collapsed">{collapsed ? "접힘" : "펼침"}</dd></div>
        </dl>
      </section>

      <section className="grid gap-3" aria-labelledby="h-ide">
        <h2 id="h-ide" className="text-title font-semibold">편집기: 중첩, 세로</h2>
        <div className="overflow-hidden rounded-lg bg-surface ring" style={{ height: 300 }}>
          <Splitter data-testid="ide">
            <Splitter.Panel label="파일" defaultSize={25} minSize={15}>
              <p className="p-3 text-sm">src/<br />README.md<br />package.json</p>
            </Splitter.Panel>
            <Splitter.Panel>
              <Splitter orientation="vertical" data-testid="ide-v">
                <Splitter.Panel label="편집기" defaultSize={70} minSize={30}>
                  <pre className="p-3 font-mono text-sm">{"export function greet(name) {\n  return `안녕하세요, ${name}님`;\n}"}</pre>
                </Splitter.Panel>
                <Splitter.Panel minSize={10} collapsible>
                  <pre className="p-3 font-mono text-sm text-text-hint">$ npm test{"\n"}✓ 12 passed</pre>
                </Splitter.Panel>
              </Splitter>
            </Splitter.Panel>
          </Splitter>
        </div>
      </section>
    </div>
  );
}
