import { useState } from "react";
import { Card, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  element: ctl.radio("요소", [{ value: "a", label: "<a>" }, { value: "button", label: "<button>" }], "a"),
  size: ctl.select("주변 글자 크기", [{ value: "text-sm", label: "text-sm (13px)" }, { value: "text-base", label: "text-base (14px)" }, { value: "text-title", label: "text-title (18px)" }], "text-base"),
  label: ctl.text("링크 글자", "결제 내역"),
  external: ctl.bool("새 탭에서 열기", false, { when: (v) => v.element === "a" }),
};

function ResendExample() {
  const [sent, setSent] = useState(0);
  return (
    <p className="max-w-md text-sm text-text-hint">
      메일을 받지 못했나요?{" "}
      <button type="button" className="link" onClick={() => { setSent((n) => n + 1); toast("인증 메일을 다시 보냈습니다", { tone: "success" }); }}>
        다시 보내기
      </button>
      {sent > 0 && <span> · {sent}번 보냄</span>}
    </p>
  );
}

export default function LinkPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => (
          <p className={`max-w-md ${v.size}`}>
            이번 달 청구 금액은 ₩432,000입니다. 자세한 항목은{" "}
            {v.element === "a" ? (
              <a className="link" href="#/link" target={v.external ? "_blank" : undefined} rel={v.external ? "noreferrer" : undefined} onClick={(e) => e.preventDefault()}>
                {v.label}
              </a>
            ) : (
              <button type="button" className="link" onClick={() => toast(`${v.label}을(를) 열었습니다`)}>{v.label}</button>
            )}
            에서 확인하세요.
          </p>
        )}
        code={(v) =>
          jsx("p", { className: v.size }, [
            "이번 달 청구 금액은 ₩432,000입니다. 자세한 항목은{\" \"}",
            v.element === "a"
              ? jsx("a", { className: "link", href: "/billing", target: v.external ? "_blank" : undefined, rel: v.external ? "noreferrer" : undefined }, v.label)
              : jsx("button", { type: "button", className: "link", onClick: raw("openBilling") }, v.label),
            "에서 확인하세요.",
          ])
        }
      />

      <Examples>
        <Example
          title="동작을 하는 링크 모양 버튼"
          description="이동하지 않는 동작에는 <button className=&quot;link&quot;>를 씁니다."
          code={`<p className="text-sm text-text-hint">
  메일을 받지 못했나요?{" "}
  <button type="button" className="link" onClick={resend}>
    다시 보내기
  </button>
</p>`}
        >
          <ResendExample />
        </Example>

        <Example
          title="카드 속 안내 문단"
          description="밑줄이 있어 색만으로 구분하지 않습니다."
          code={`<Card>
  <p className="text-sm">
    팀원 초대 링크는 7일 동안 유효합니다. 만료되면{" "}
    <a className="link" href="/team/invites">초대 목록</a>에서 다시 보내거나{" "}
    <a className="link" href="/help/roles">역할과 권한 안내</a>를 읽어 보세요.
  </p>
</Card>`}
        >
          <Card className="max-w-md">
            <p className="text-sm">
              팀원 초대 링크는 7일 동안 유효합니다. 만료되면{" "}
              <a className="link" href="#/link">초대 목록</a>에서 다시 보내거나{" "}
              <a className="link" href="#/link">역할과 권한 안내</a>를 읽어 보세요.
            </p>
          </Card>
        </Example>
      </Examples>

      <Props description="CSS 클래스입니다. 라우터 링크에도 className으로 붙입니다.">
        <PropsTable
          title=".link"
          rows={[
            { name: "<a className=\"link\">", type: "HTML", description: "강조색 글자와 1px 밑줄(3px 아래). 포커스에는 2px 고리." },
            { name: "<button className=\"link\">", type: "HTML", description: "링크처럼 보이는 버튼. 이동하지 않는 동작에." },
            { name: ":visited", type: "CSS", description: "방문한 링크도 같은 색." },
            { name: "forced-colors", type: "CSS", description: "고대비 모드에서는 모든 상태가 시스템 LinkText 색." },
          ]}
        />
      </Props>
    </>
  );
}
