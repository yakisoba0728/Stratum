import { useState } from "react";
import { Alert, Button } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";

const controls = {
  tone: ctl.select("tone", ["neutral", "info", "success", "warning", "danger"], "warning"),
  title: ctl.text("title", tr("결제 카드가 곧 만료됩니다", "Your payment card expires soon")),
  level: ctl.select("level", [{ value: "", label: tr("(없음: <p>)", "(none: <p>)") }, "2", "3", "4", "5", "6"], "", { description: tr("title을 이 수준의 머리글로.", "Renders title as a heading of this level.") }),
  text: ctl.text(tr("내용", "Content"), tr("12월 1일 결제 전에 새 카드를 등록하지 않으면 Team 요금제가 일시 정지됩니다.", "Add a new card before the December 1 charge, or your Team plan will be paused.")),
  icon: ctl.radio("icon", [{ value: "tone", label: tr("톤 기본", "Tone default") }, { value: "custom", label: tr("직접", "Custom") }, { value: "none", label: "null" }], "tone"),
  action: ctl.bool("action"),
  dismiss: ctl.bool(tr("onDismiss (닫기 버튼)", "onDismiss (close button)")),
  live: ctl.radio("live", [{ value: "off", label: tr("없음", "None") }, { value: "polite", label: "polite" }, { value: "assertive", label: "assertive" }], "off"),
};

function DismissExample() {
  const [shown, setShown] = useState(true);
  if (!shown) return <Button variant="secondary" size="sm" onClick={() => setShown(true)}>{tr("안내 다시 보기", "Show notice again")}</Button>;
  return (
    <Alert tone="info" title={tr("새 일정 보기가 나왔습니다", "Meet the new schedule view")} onDismiss={() => setShown(false)} className="w-full">
      {tr("주간 보기에서 팀원의 일정을 한눈에 비교할 수 있습니다.", "Compare your team's schedules at a glance in week view.")}
    </Alert>
  );
}

export default function AlertPage() {
  return (
    <>
      <Playground
        stage="fill"
        controls={controls}
        render={(v) => (
          <Alert
            key={v.live}
            tone={v.tone}
            title={v.title || undefined}
            level={v.level ? (Number(v.level) as 2 | 3 | 4 | 5 | 6) : undefined}
            icon={v.icon === "none" ? null : v.icon === "custom" ? I.card : undefined}
            action={v.action ? <><Button size="sm">{tr("카드 등록", "Add card")}</Button><Button size="sm" variant="transparent">{tr("나중에", "Later")}</Button></> : undefined}
            onDismiss={v.dismiss ? () => {} : undefined}
            live={v.live === "off" ? undefined : v.live}
          >
            {v.text}
          </Alert>
        )}
        code={(v) =>
          snippet(["Alert", ...(v.action ? ["Button"] : [])], jsx("Alert", {
            tone: unless(v.tone, "neutral"),
            title: v.title || undefined,
            level: v.level ? Number(v.level) : undefined,
            icon: v.icon === "none" ? raw("null") : v.icon === "custom" ? raw("<CardIcon />") : undefined,
            action: v.action ? raw(`<>\n  <Button size="sm">${tr("카드 등록", "Add card")}</Button>\n  <Button size="sm" variant="transparent">${tr("나중에", "Later")}</Button>\n</>`) : undefined,
            onDismiss: v.dismiss ? raw("() => setShown(false)") : undefined,
            live: v.live === "off" ? undefined : v.live,
          }, v.text))
        }
      />

      <Examples>
        <Example
          title={tr("폼 제출 실패", "Failed form submission")}
          description={tr("제출 뒤에 나타나는 오류는 live=\"assertive\"로 바로 읽게 합니다.", "Errors that appear after submitting use live=\"assertive\" so they're read right away.")}
          stage="fill"
          code={`<Alert tone="danger">
  <Alert.Title>${tr("팀원을 초대하지 못했습니다", "Couldn't invite teammates")}</Alert.Title>
  <Alert.Description>
    <ul className="m-0 list-disc pl-4">
      <li>${tr("haneul@acme 은 올바른 이메일 주소가 아닙니다", "jordan@acme is not a valid email address")}</li>
      <li>${tr("남은 좌석이 없습니다 (24 / 24)", "No seats left (24 / 24)")}</li>
    </ul>
  </Alert.Description>
  <Alert.Actions>
    <Button size="sm" variant="secondary">${tr("좌석 추가", "Add seats")}</Button>
  </Alert.Actions>
</Alert>`}
        >
          <Alert tone="danger">
            <Alert.Title>{tr("팀원을 초대하지 못했습니다", "Couldn't invite teammates")}</Alert.Title>
            <Alert.Description>
              <ul className="m-0 list-disc pl-4">
                <li>{tr("haneul@acme 은 올바른 이메일 주소가 아닙니다", "jordan@acme is not a valid email address")}</li>
                <li>{tr("남은 좌석이 없습니다 (24 / 24)", "No seats left (24 / 24)")}</li>
              </ul>
            </Alert.Description>
            <Alert.Actions>
              <Button size="sm" variant="secondary">{tr("좌석 추가", "Add seats")}</Button>
            </Alert.Actions>
          </Alert>
        </Example>

        <Example
          title={tr("닫을 수 있는 안내", "Dismissible notice")}
          description={tr("스스로 사라지지 않습니다. onDismiss에서 직접 지웁니다.", "It never hides itself; remove it in onDismiss.")}
          stage="fill"
          code={`const [shown, setShown] = useState(true);

{shown && (
  <Alert tone="info" title="${tr("새 일정 보기가 나왔습니다", "Meet the new schedule view")}" onDismiss={() => setShown(false)}>
    ${tr("주간 보기에서 팀원의 일정을 한눈에 비교할 수 있습니다.", "Compare your team's schedules at a glance in week view.")}
  </Alert>
)}`}
        >
          <DismissExample />
        </Example>

        <Example
          title={tr("톤 모아 보기", "All tones")}
          stage="fill"
          code={`<Alert>${tr("초안은 7일 동안 보관됩니다.", "Drafts are kept for 7 days.")}</Alert>
<Alert tone="success" title="${tr("백업 완료", "Backup complete")}">${tr("어제 23:00에 파일 1,204개를 백업했습니다.", "Backed up 1,204 files yesterday at 11:00 PM.")}</Alert>
<Alert tone="warning" icon={null}>${tr("저장 공간의 92%를 쓰고 있습니다.", "You're using 92% of your storage.")}</Alert>`}
        >
          <div className="grid gap-3">
            <Alert>{tr("초안은 7일 동안 보관됩니다.", "Drafts are kept for 7 days.")}</Alert>
            <Alert tone="success" title={tr("백업 완료", "Backup complete")}>{tr("어제 23:00에 파일 1,204개를 백업했습니다.", "Backed up 1,204 files yesterday at 11:00 PM.")}</Alert>
            <Alert tone="warning" icon={null}>{tr("저장 공간의 92%를 쓰고 있습니다.", "You're using 92% of your storage.")}</Alert>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Alert"
          note={tr("<div> 속성도 받습니다. Alert.Title 같은 하위 부품도 네이티브 속성을 받습니다.", "Also takes <div> attributes. Parts like Alert.Title take their native attributes too.")}
          rows={[
            { name: "tone", type: '"neutral" | "info" | "success" | "warning" | "danger"', default: '"neutral"', description: tr("색과 기본 아이콘.", "Color and default icon.") },
            { name: "title", type: "ReactNode", description: tr("굵은 첫 줄. 직접 짜려면 children에 Alert.Title.", "Bold first line. To compose it yourself, put Alert.Title in children.") },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", description: tr("title을 h2–h6 머리글로. 없으면 <p>. Alert.Title도 받습니다.", "Renders title as an h2–h6 heading; a <p> without it. Alert.Title takes it too.") },
            { name: "icon", type: "ReactNode", default: tr("톤의 아이콘", "Tone's icon"), description: tr("직접 줄 <svg>. null이면 아이콘을 숨깁니다.", "Your own <svg>. null hides the icon.") },
            { name: "action", type: "ReactNode", description: tr("내용 아래의 버튼·링크(Alert.Actions와 같음).", "Buttons or links below the content (same as Alert.Actions).") },
            { name: "onDismiss", type: "() => void", description: tr("주면 닫기 버튼이 생깁니다. 숨기는 일은 직접 합니다.", "Adds a close button. Hiding the alert is up to you.") },
            { name: "dismissLabel", type: "string", default: tr('"닫기"', '"Close"'), description: tr("닫기 버튼의 이름.", "Accessible name of the close button.") },
            { name: "live", type: '"polite" | "assertive"', description: tr("polite는 role=\"status\", assertive는 role=\"alert\". 처음부터 있던 안내에는 두지 않습니다.", "polite sets role=\"status\", assertive sets role=\"alert\". Leave it off alerts present from the start.") },
          ]}
        />
      </Props>
    </>
  );
}
