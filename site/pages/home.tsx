import { Badge, Button, Card, Kbd } from "@yakihyuk0728/stratum-ui";
import { CodeBlock } from "../lib/CodeBlock";
import { Section } from "../lib/docs";
import { I } from "../lib/icons";
import { CATEGORIES, PAGES } from "../lib/registry";
import { href, navigate } from "../lib/router";
import { MiniApp } from "./home-app";

const HIGHLIGHTS = [
  { icon: I.layers, title: "CSS 파일 하나", text: "토큰·reset·컴포넌트 클래스·유틸리티가 stratum.css 하나에. Tailwind도, 앱 쪽 빌드 단계도 필요 없습니다." },
  { icon: I.pointer, title: "키보드와 스크린리더", text: "WAI-ARIA 패턴의 역할·이름·키보드, 포커스 이동과 복귀, 라이브 영역 알림이 들어 있습니다." },
  { icon: I.sparkles, title: "다듬은 모션", text: "미끄러지는 강조, 높이 따라가기, 퇴장은 더 빠르게. 동작 줄이기 설정에서는 페이드만 남습니다." },
];

const QUICKSTART = `import { useState } from "react";
import { Button, ConfirmDialog, Toaster, toast } from "@yakihyuk0728/stratum-ui";
import "@yakihyuk0728/stratum-ui/stratum.css";

export function App() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>프로젝트 삭제</Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        tone="danger"
        title="프로젝트를 삭제할까요?"
        description="삭제하면 되돌릴 수 없습니다."
        confirmLabel="삭제"
        onConfirm={async () => {
          await deleteProject();
          toast("삭제했습니다", { tone: "success" });
        }}
      />
      <Toaster />
    </>
  );
}`;

export default function Home() {
  return (
    <>
      <section aria-labelledby="home-intro" className="grid gap-6">
        <div className="grid max-w-3xl gap-3">
          <p className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">v0.3.0</Badge>
            <Badge dot tone="success">React 19</Badge>
            <Badge>Apache-2.0</Badge>
          </p>
          <h2 id="home-intro" className="text-display font-bold">만져 보며 고르는 컴포넌트</h2>
          <p className="text-text-hint">
            Stratum의 모든 컴포넌트를 이 사이트에서 직접 써 볼 수 있습니다. 페이지마다 미리보기 옆의 조절 패널로 props를 바꾸면
            코드가 함께 바뀌고, 복사해서 앱에 그대로 붙여 넣을 수 있습니다. 이 사이트도 Stratum만으로 만들었습니다.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button icon={I.box} onClick={() => navigate("button")}>컴포넌트 둘러보기</Button>
            <a className="btn btn-secondary" href="https://github.com/yakisoba0728/Stratum" target="_blank" rel="noreferrer">{I.github}GitHub</a>
            <span className="flex items-center gap-1.5 text-sm text-text-hint"><Kbd keys="Mod+K" /> 로 검색</span>
          </div>
        </div>
        <ul className="grid list-none gap-3 md:grid-cols-3" aria-label="특징">
          {HIGHLIGHTS.map((h) => (
            <li key={h.title} className="grid content-start gap-2 rounded-lg bg-surface-1 p-4">
              <span className="grid size-8 place-items-center rounded-md bg-accent-soft text-accent site-icon" aria-hidden>{h.icon}</span>
              <h3 className="font-semibold">{h.title}</h3>
              <p className="text-sm text-text-hint">{h.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <Section title="설치" description="React와 함께 설치하고, CSS를 한 번 불러옵니다.">
        <div className="grid gap-3 lg:grid-cols-2">
          <CodeBlock language="bash" label="설치 명령" code="npm install @yakihyuk0728/stratum-ui react react-dom" />
          <CodeBlock language="css" label="CSS 불러오기" code={`/* app.css: 토큰 + reset + 컴포넌트 + 유틸리티 */\n@import "@yakihyuk0728/stratum-ui/stratum.css";`} />
        </div>
        <CodeBlock code={QUICKSTART} label="첫 컴포넌트 예시" />
        <p className="text-sm text-text-hint">
          테마는 OS를 따르고 <code className="site-chip">&lt;html data-theme="dark"&gt;</code>로 고정합니다. 강조색은{" "}
          <code className="site-chip">--color-accent</code> 하나만 바꾸면 hover·soft·포커스 고리가 함께 따라옵니다.
        </p>
      </Section>

      <Section
        title="함께 쓰면"
        description="프로젝트 설정 화면 하나를 Stratum 부품만으로 만들었습니다. 폼을 바꿔 저장하고, 팀원을 초대·검색·정렬·선택해 내보내고, 메뉴로 복제·보관·삭제해 보세요. 모든 동작이 토스트로 답합니다."
      >
        <MiniApp />
        <p className="text-sm text-text-hint">
          쓰인 부품: Tabs, Field, Input, Textarea, DatePicker, Select, Switch, Button, useFormDirty, SearchInput, DataTable, SelectionBar,
          Avatar, AvatarGroup, Badge, RelativeTime, EmptyState, Menu, IconButton, Tooltip, Dialog, ConfirmDialog, Alert, Progress, toast.
        </p>
      </Section>

      <Section title="무엇이 들어 있나" description={`컴포넌트 페이지 ${PAGES.length}개. 각 페이지에 조절 패널, 코드, 실제 쓰임 예시, props 요약이 있습니다.`}>
        <div className="grid gap-8">
          {CATEGORIES.map((cat) => (
            <div key={cat} className="grid gap-3">
              <h3 className="text-sm font-semibold text-text-hint">{cat}</h3>
              <ul className="grid list-none gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PAGES.filter((p) => p.category === cat).map((p) => (
                  <li key={p.id} className="grid">
                    <Card interactive>
                      <Card.Header>
                        <Card.Title level={4}><a className="card-link" href={href(p.id)}>{p.title}</a></Card.Title>
                        <Card.Description>{p.summary}</Card.Description>
                      </Card.Header>
                    </Card>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
