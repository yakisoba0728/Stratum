import { useRef, useState } from "react";
import { TableOfContents } from "../../src/react/tableofcontents";

export const title = "TableOfContents";

const guide = [
  { h: "시작하기", body: ["워크스페이스를 만들고 팀원을 초대합니다. 초대받은 사람은 메일의 링크로 들어옵니다.", "처음 들어오면 프로필과 알림 설정을 마칩니다."] },
  { h: "프로젝트 만들기", sub: ["템플릿 고르기", "권한 정하기"], body: ["프로젝트는 문서·작업·파일을 한데 묶습니다. 템플릿에서 시작하면 단계와 보드가 미리 들어 있습니다."] },
  { h: "작업 관리", sub: ["담당자와 마감", "반복 작업"], body: ["작업마다 담당자와 마감일을 둡니다. 마감이 가까우면 알림이 갑니다."] },
  { h: "연동", body: ["캘린더·메신저·저장소를 연결합니다. 연결한 서비스는 설정의 연동 탭에서 끊을 수 있습니다."] },
  { h: "결제와 요금제", sub: ["영수증 받기"], body: ["요금제는 언제든 바꿀 수 있고, 남은 기간은 일할 계산됩니다."] },
];

const settings = [
  { id: "s-profile", label: "프로필" },
  { id: "s-notify", label: "알림" },
  { id: "s-email", label: "메일 알림", level: 3 },
  { id: "s-push", label: "푸시 알림", level: 3 },
  { id: "s-security", label: "보안" },
  { id: "s-danger", label: "계정 삭제" },
];

function Paragraphs({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((l, i) => (
        <p key={i} className="text-text-hint" style={{ margin: "0 0 12px" }}>{l}</p>
      ))}
    </>
  );
}

export default function TableOfContentsPage() {
  const article = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [extra, setExtra] = useState(false);

  return (
    <div className="grid max-w-4xl gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">TableOfContents</h1>
        <p className="text-text-hint">문서 옆 목차입니다. 읽는 자리를 따라 표시선이 미끄러지고, 누르면 그 제목으로 부드럽게 스크롤합니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-guide">
        <div className="flex items-center justify-between gap-3">
          <h2 id="h-guide" className="text-base font-semibold">도움말 문서</h2>
          <button type="button" className="btn btn-secondary btn-sm" data-testid="toc-add" onClick={() => setExtra((v) => !v)}>
            {extra ? "자주 묻는 질문 빼기" : "자주 묻는 질문 넣기"}
          </button>
        </div>
        <div className="grid gap-6 rounded-lg bg-surface p-5 ring" style={{ gridTemplateColumns: "minmax(0, 1fr) 180px" }}>
          {/* A scroll box with nothing focusable inside: a named region in the Tab order, so the keys can scroll it. */}
          <div ref={article} data-testid="article" role="region" aria-label="도움말 본문" tabIndex={0} style={{ height: 360, overflowY: "auto", paddingInlineEnd: 8 }}>
            {guide.map((g) => (
              <section key={g.h}>
                <h3 className="text-title font-semibold" style={{ margin: "8px 0" }}>{g.h}</h3>
                <Paragraphs lines={g.body} />
                {g.sub?.map((s) => (
                  <div key={s}>
                    <h4 className="font-semibold" style={{ margin: "8px 0" }}>{s}</h4>
                    <Paragraphs lines={["설정 화면의 오른쪽 위에서 바꿉니다. 바꾼 내용은 바로 저장되고, 팀원에게도 곧 보입니다.", "되돌리려면 기록 탭에서 이전 상태를 고릅니다."]} />
                  </div>
                ))}
              </section>
            ))}
            {extra && (
              <section>
                <h3 className="text-title font-semibold" style={{ margin: "8px 0" }}>자주 묻는 질문</h3>
                <Paragraphs lines={["찾는 답이 없으면 고객 센터에 문의하세요."]} />
              </section>
            )}
            <div style={{ height: 200 }} />
          </div>
          <TableOfContents
            data-testid="guide-toc"
            title="이 문서"
            root={() => article.current}
            selector="h3, h4"
            scrollContainer={article}
            onActiveChange={setCurrent}
            style={{ alignSelf: "start" }}
          />
        </div>
        <p className="text-sm text-text-hint">지금 읽는 곳: <output data-testid="toc-current">{current ?? "없음"}</output></p>
      </section>

      <section className="grid gap-3" aria-labelledby="h-settings">
        <h2 id="h-settings" className="text-base font-semibold">설정 (머리글이 붙은 패널)</h2>
        <div className="grid gap-6 rounded-lg bg-surface ring" style={{ gridTemplateColumns: "160px minmax(0, 1fr)" }}>
          <TableOfContents aria-label="설정 목차" items={settings} scrollContainer={panel} offset={48} data-testid="settings-toc" style={{ padding: "16px 0 16px 16px" }} />
          <div ref={panel} data-testid="settings" role="region" aria-label="계정 설정" tabIndex={0} style={{ height: 320, overflowY: "auto", position: "relative" }}>
            <div className="bg-surface" style={{ position: "sticky", top: 0, zIndex: 1, height: 48, display: "flex", alignItems: "center", paddingInline: 16, borderBottom: "1px solid var(--color-line)" }}>
              <strong>계정 설정</strong>
            </div>
            <div style={{ padding: "0 16px 160px" }}>
              {settings.map((s) => {
                const Tag = s.level === 3 ? "h4" : "h3";
                return (
                  <div key={s.id} style={{ minHeight: 140 }}>
                    <Tag id={s.id} className="font-semibold" style={{ margin: "16px 0 8px" }}>{s.label}</Tag>
                    <Paragraphs lines={[`${s.label} 항목을 바꿉니다. 저장 버튼 없이 바로 반영됩니다.`]} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
