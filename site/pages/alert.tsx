import { useState } from "react";
import { Alert, Button } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  tone: ctl.select("tone", ["neutral", "info", "success", "warning", "danger"], "warning"),
  title: ctl.text("title", "결제 카드가 곧 만료됩니다"),
  level: ctl.select("level", [{ value: "", label: "(없음: <p>)" }, "2", "3", "4", "5", "6"], "", { description: "title을 이 수준의 머리글로." }),
  text: ctl.text("내용", "12월 1일 결제 전에 새 카드를 등록하지 않으면 Team 요금제가 일시 정지됩니다."),
  icon: ctl.radio("icon", [{ value: "tone", label: "톤 기본" }, { value: "custom", label: "직접" }, { value: "none", label: "null" }], "tone"),
  action: ctl.bool("action"),
  dismiss: ctl.bool("onDismiss (닫기 버튼)"),
  live: ctl.radio("live", [{ value: "off", label: "없음" }, { value: "polite", label: "polite" }, { value: "assertive", label: "assertive" }], "off"),
};

function DismissExample() {
  const [shown, setShown] = useState(true);
  if (!shown) return <Button variant="secondary" size="sm" onClick={() => setShown(true)}>안내 다시 보기</Button>;
  return (
    <Alert tone="info" title="새 일정 보기가 나왔습니다" onDismiss={() => setShown(false)} className="w-full">
      주간 보기에서 팀원의 일정을 한눈에 비교할 수 있습니다.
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
            action={v.action ? <><Button size="sm">카드 등록</Button><Button size="sm" variant="transparent">나중에</Button></> : undefined}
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
            action: v.action ? raw(`<>\n  <Button size="sm">카드 등록</Button>\n  <Button size="sm" variant="transparent">나중에</Button>\n</>`) : undefined,
            onDismiss: v.dismiss ? raw("() => setShown(false)") : undefined,
            live: v.live === "off" ? undefined : v.live,
          }, v.text))
        }
      />

      <Examples>
        <Example
          title="폼 제출 실패"
          description="제목과 목록은 Alert.Title·Alert.Description으로 직접 짤 수 있습니다. 제출 응답으로 새로 나타나는 오류라면 live=&quot;assertive&quot;를 더해 바로 읽게 합니다."
          stage="fill"
          code={`<Alert tone="danger">
  <Alert.Title>팀원을 초대하지 못했습니다</Alert.Title>
  <Alert.Description>
    <ul className="m-0 list-disc pl-4">
      <li>haneul@acme 은 올바른 이메일 주소가 아닙니다</li>
      <li>남은 좌석이 없습니다 (24 / 24)</li>
    </ul>
  </Alert.Description>
  <Alert.Actions>
    <Button size="sm" variant="secondary">좌석 추가</Button>
  </Alert.Actions>
</Alert>`}
        >
          <Alert tone="danger">
            <Alert.Title>팀원을 초대하지 못했습니다</Alert.Title>
            <Alert.Description>
              <ul className="m-0 list-disc pl-4">
                <li>haneul@acme 은 올바른 이메일 주소가 아닙니다</li>
                <li>남은 좌석이 없습니다 (24 / 24)</li>
              </ul>
            </Alert.Description>
            <Alert.Actions>
              <Button size="sm" variant="secondary">좌석 추가</Button>
            </Alert.Actions>
          </Alert>
        </Example>

        <Example
          title="닫을 수 있는 안내"
          description="Alert는 스스로 사라지지 않습니다. onDismiss에서 상태를 바꿔 직접 지웁니다."
          stage="fill"
          code={`const [shown, setShown] = useState(true);

{shown && (
  <Alert tone="info" title="새 일정 보기가 나왔습니다" onDismiss={() => setShown(false)}>
    주간 보기에서 팀원의 일정을 한눈에 비교할 수 있습니다.
  </Alert>
)}`}
        >
          <DismissExample />
        </Example>

        <Example
          title="톤 모아 보기"
          stage="fill"
          code={`<Alert>초안은 7일 동안 보관됩니다.</Alert>
<Alert tone="success" title="백업 완료">어제 23:00에 파일 1,204개를 백업했습니다.</Alert>
<Alert tone="warning" icon={null}>저장 공간의 92%를 쓰고 있습니다.</Alert>`}
        >
          <div className="grid gap-3">
            <Alert>초안은 7일 동안 보관됩니다.</Alert>
            <Alert tone="success" title="백업 완료">어제 23:00에 파일 1,204개를 백업했습니다.</Alert>
            <Alert tone="warning" icon={null}>저장 공간의 92%를 쓰고 있습니다.</Alert>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Alert"
          note="<div>의 속성도 받습니다. 하위 부품 Alert.Title(<p>, level을 주면 머리글), Alert.Description(<div>), Alert.Actions(<div>)는 그 밖에 className 등 네이티브 속성을 받습니다."
          rows={[
            { name: "tone", type: '"neutral" | "info" | "success" | "warning" | "danger"', default: '"neutral"', description: "색과 기본 아이콘." },
            { name: "title", type: "ReactNode", description: "굵은 첫 줄. 더 세밀하게는 children에 Alert.Title." },
            { name: "level", type: "2 | 3 | 4 | 5 | 6", description: "title을 이 수준의 머리글(h2–h6)로(문서 개요에 맞출 때). 없으면 <p>. Alert.Title도 같은 prop을 받습니다." },
            { name: "icon", type: "ReactNode", default: "톤의 아이콘", description: "직접 줄 <svg>. null이면 아이콘을 숨깁니다." },
            { name: "action", type: "ReactNode", description: "내용 아래의 버튼·링크(Alert.Actions와 같음)." },
            { name: "onDismiss", type: "() => void", description: "주면 닫기 버튼이 생깁니다. 숨기는 일은 여기서 직접 합니다." },
            { name: "dismissLabel", type: "string", default: '"닫기"', description: "닫기 버튼의 이름." },
            { name: "live", type: '"polite" | "assertive"', description: "화면 낭독기에 알림: polite는 role=\"status\", assertive는 role=\"alert\". 처음부터 있던 안내에는 두지 않습니다." },
          ]}
        />
      </Props>
    </>
  );
}
