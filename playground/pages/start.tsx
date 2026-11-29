import { useState } from "react";
import { Badge, Button, Switch } from "../../src/react";

export const title = "시작하기";

const INSTALL = "npm install @yakihyuk0728/stratum-ui react react-dom";
const CSS_ALL = `/* app.css — 토큰 + 최소 reset + 기본 스타일 + 컴포넌트 + 유틸리티 */
@import "@yakihyuk0728/stratum-ui/stratum.css";`;
const CSS_PARTS = `/* 컴포넌트 클래스 없이 토큰과 유틸리티만 */
@import "@yakihyuk0728/stratum-ui/tokens.css";
@import "@yakihyuk0728/stratum-ui/utilities.css";`;
const FONT = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />`;
const REACT = `import { useState } from "react";
import { Badge, Button, Switch } from "@yakihyuk0728/stratum-ui";
import "@yakihyuk0728/stratum-ui/stratum.css";

export function Example() {
  const [on, setOn] = useState(true);
  return (
    <div className="flex flex-wrap items-center gap-3 p-4 rounded-lg ring">
      <Switch label="알림 받기" checked={on} onCheckedChange={setOn} />
      <Badge tone={on ? "success" : "neutral"} dot>{on ? "켜짐" : "꺼짐"}</Badge>
      <Button variant="secondary" size="sm">설정</Button>
    </div>
  );
}`;

function Example() {
  const [on, setOn] = useState(true);
  return (
    <div className="flex flex-wrap items-center gap-3 p-4 rounded-lg ring" data-testid="example">
      <Switch label="알림 받기" checked={on} onCheckedChange={setOn} data-testid="example-switch" />
      <Badge tone={on ? "success" : "neutral"} dot data-testid="example-badge">{on ? "켜짐" : "꺼짐"}</Badge>
      <Button variant="secondary" size="sm">설정</Button>
    </div>
  );
}

function Code({ label, code, id }: { label: string; code: string; id: string }) {
  const [status, setStatus] = useState<"" | "ok" | "fail">("");
  const copy = () => navigator.clipboard.writeText(code).then(() => setStatus("ok"), () => setStatus("fail"));
  return (
    <div className="grid gap-1" data-testid={`code-${id}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-text-hint">{label}</span>
        <span className="flex items-center gap-2">
          <span role="status" className="text-xs text-text-hint">
            {status === "ok" ? "복사했습니다" : status === "fail" ? "복사하지 못했습니다. 직접 선택해 복사하세요." : ""}
          </span>
          <Button size="sm" variant="transparent" onClick={copy} aria-label={`${label} 복사`} data-testid={`copy-${id}`}>복사</Button>
        </span>
      </div>
      {/* A scrollable region: focusable so keyboard users can scroll it. */}
      <pre tabIndex={0} role="region" aria-label={label} className="m-0 overflow-x-auto rounded-md bg-surface p-4 font-mono ring text-sm"><code>{code}</code></pre>
    </div>
  );
}

export default function StartPage() {
  return (
    <div className="grid max-w-3xl gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">시작하기</h1>
        <p className="text-text-hint">
          Stratum은 CSS 토큰, 컴포넌트 클래스, 유틸리티 클래스, React 19 컴포넌트를 함께 제공합니다. 빌드 도구나 Tailwind 없이 CSS 파일 하나로 동작합니다.
        </p>
      </header>

      <section className="grid gap-3" aria-labelledby="start-install">
        <h2 id="start-install" className="text-title font-semibold">1. 설치</h2>
        <Code id="install" label="설치 명령" code={INSTALL} />
      </section>

      <section className="grid gap-3" aria-labelledby="start-css">
        <h2 id="start-css" className="text-title font-semibold">2. CSS 한 줄</h2>
        <p>앱의 CSS(또는 진입 JS에서 <code className="font-mono">import "@yakihyuk0728/stratum-ui/stratum.css"</code>)에서 한 번 불러옵니다.</p>
        <Code id="css" label="CSS 불러오기" code={CSS_ALL} />
        <p className="text-text-hint">컴포넌트 클래스가 필요 없으면 토큰과 유틸리티만 따로 불러올 수 있습니다.</p>
        <Code id="css-parts" label="토큰과 유틸리티만" code={CSS_PARTS} />
        <p className="text-text-hint">글꼴은 Pretendard를 권장합니다. 없으면 시스템 한글 글꼴을 씁니다.</p>
        <Code id="font" label="글꼴" code={FONT} />
      </section>

      <section className="grid gap-3" aria-labelledby="start-react">
        <h2 id="start-react" className="text-title font-semibold">3. React</h2>
        <Code id="react" label="React 예시" code={REACT} />
        <p className="text-text-hint">위 코드를 그대로 그린 결과입니다.</p>
        <Example />
      </section>

      <section className="grid gap-2" aria-labelledby="start-next">
        <h2 id="start-next" className="text-title font-semibold">다음</h2>
        <ul className="grid list-disc gap-1 pl-5">
          <li><a href="#theme" className="text-accent">테마</a>: <code className="font-mono">--color-accent</code> 하나로 강조색 바꾸기, 라이트·다크.</li>
          <li><a href="#utilities" className="text-accent">유틸리티</a>: 클래스 전체 목록과 반응형 접두사.</li>
        </ul>
      </section>
    </div>
  );
}
