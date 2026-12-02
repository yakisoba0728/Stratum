import { useState } from "react";
import { Card, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  element: ctl.radio(tr("요소", "Element"), [{ value: "a", label: "<a>" }, { value: "button", label: "<button>" }], "a"),
  size: ctl.select(tr("주변 글자 크기", "Surrounding text size"), [{ value: "text-sm", label: "text-sm (13px)" }, { value: "text-base", label: "text-base (14px)" }, { value: "text-title", label: "text-title (18px)" }], "text-base"),
  label: ctl.text(tr("링크 글자", "Link text"), tr("결제 내역", "billing history")),
  external: ctl.bool(tr("새 탭에서 열기", "Open in a new tab"), false, { when: (v) => v.element === "a" }),
};

const BEFORE = tr("이번 달 청구 금액은 ₩432,000입니다. 자세한 항목은", "This month's bill is $329.00. See your");
const AFTER = tr("에서 확인하세요.", " for the details.");

function ResendExample() {
  const [sent, setSent] = useState(0);
  return (
    <p className="max-w-md text-sm text-text-hint">
      {tr("메일을 받지 못했나요?", "Didn't get the email?")}{" "}
      <button type="button" className="link" onClick={() => { setSent((n) => n + 1); toast(tr("인증 메일을 다시 보냈습니다", "Verification email sent again"), { tone: "success" }); }}>
        {tr("다시 보내기", "Resend")}
      </button>
      {sent > 0 && <span> · {tr(`${sent}번 보냄`, `Sent ${sent === 1 ? "once" : `${sent} times`}`)}</span>}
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
            {BEFORE}{" "}
            {v.element === "a" ? (
              <a className="link" href="#/link" target={v.external ? "_blank" : undefined} rel={v.external ? "noreferrer" : undefined} onClick={(e) => e.preventDefault()}>
                {v.label}
              </a>
            ) : (
              <button type="button" className="link" onClick={() => toast(tr(`${v.label}을(를) 열었습니다`, `Opened ${v.label}`))}>{v.label}</button>
            )}
            {AFTER}
          </p>
        )}
        code={(v) =>
          jsx("p", { className: v.size }, [
            `${BEFORE}{" "}`,
            v.element === "a"
              ? jsx("a", { className: "link", href: "/billing", target: v.external ? "_blank" : undefined, rel: v.external ? "noreferrer" : undefined }, v.label)
              : jsx("button", { type: "button", className: "link", onClick: raw("openBilling") }, v.label),
            tr(AFTER, `{" "}${AFTER.trimStart()}`),
          ])
        }
      />

      <Examples>
        <Example
          title={tr("동작을 하는 링크 모양 버튼", "A link-styled button for actions")}
          description={tr("이동하지 않는 동작에는 <button className=\"link\">를 씁니다.", "For actions that don't navigate, use <button className=\"link\">.")}
          code={tr(`<p className="text-sm text-text-hint">
  메일을 받지 못했나요?{" "}
  <button type="button" className="link" onClick={resend}>
    다시 보내기
  </button>
</p>`, `<p className="text-sm text-text-hint">
  Didn't get the email?{" "}
  <button type="button" className="link" onClick={resend}>
    Resend
  </button>
</p>`)}
        >
          <ResendExample />
        </Example>

        <Example
          title={tr("카드 속 안내 문단", "A help paragraph in a card")}
          description={tr("밑줄이 있어 색만으로 구분하지 않습니다.", "The underline means links never rely on color alone.")}
          code={tr(`<Card>
  <p className="text-sm">
    팀원 초대 링크는 7일 동안 유효합니다. 만료되면{" "}
    <a className="link" href="/team/invites">초대 목록</a>에서 다시 보내거나{" "}
    <a className="link" href="/help/roles">역할과 권한 안내</a>를 읽어 보세요.
  </p>
</Card>`, `<Card>
  <p className="text-sm">
    Invite links are valid for 7 days. Once one expires, resend it from{" "}
    <a className="link" href="/team/invites">pending invites</a> or read{" "}
    <a className="link" href="/help/roles">roles and permissions</a>.
  </p>
</Card>`)}
        >
          <Card className="max-w-md">
            {tr(
              <p className="text-sm">
                팀원 초대 링크는 7일 동안 유효합니다. 만료되면{" "}
                <a className="link" href="#/link">초대 목록</a>에서 다시 보내거나{" "}
                <a className="link" href="#/link">역할과 권한 안내</a>를 읽어 보세요.
              </p>,
              <p className="text-sm">
                Invite links are valid for 7 days. Once one expires, resend it from{" "}
                <a className="link" href="#/link">pending invites</a> or read{" "}
                <a className="link" href="#/link">roles and permissions</a>.
              </p>,
            )}
          </Card>
        </Example>
      </Examples>

      <Props description={tr("CSS 클래스입니다. 라우터 링크에도 className으로 붙입니다.", "A CSS class. Add it to router links with className too.")}>
        <PropsTable
          title=".link"
          rows={[
            { name: "<a className=\"link\">", type: "HTML", description: tr("강조색 글자와 1px 밑줄(3px 아래). 포커스에는 2px 고리.", "Accent text with a 1px underline (3px below). A 2px ring on focus.") },
            { name: "<button className=\"link\">", type: "HTML", description: tr("링크처럼 보이는 버튼. 이동하지 않는 동작에.", "A button that looks like a link, for actions that don't navigate.") },
            { name: ":visited", type: "CSS", description: tr("방문한 링크도 같은 색.", "Visited links keep the same color.") },
            { name: "forced-colors", type: "CSS", description: tr("고대비 모드에서는 모든 상태가 시스템 LinkText 색.", "In high-contrast mode, every state uses the system LinkText color.") },
          ]}
        />
      </Props>
    </>
  );
}
