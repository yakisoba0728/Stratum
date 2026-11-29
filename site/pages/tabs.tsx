import { useState } from "react";
import { Badge, SegmentedControl, Tabs } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  kind: ctl.radio("모양", [{ value: "tabs", label: "Tabs.List" }, { value: "segmented", label: "SegmentedControl" }], "tabs"),
  icons: ctl.bool("icon"),
  badge: ctl.bool("badge (팀원 수)", true, { when: (v) => v.kind === "tabs" }),
  disabled: ctl.bool("마지막 탭 disabled"),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind === "segmented" }),
};

const PANELS: Record<string, string[]> = {
  overview: ["웹사이트 개편 · 12월 20일 출시 예정", "진행률 68% · 남은 작업 14개"],
  members: ["김하늘 · 관리자", "이도윤 · 편집자", "박서준 · 멤버"],
  files: ["시안_v3.fig · 12.4 MB", "요구사항.pdf · 820 KB", "회의록_1121.md · 4 KB", "로고_최종.svg · 18 KB"],
  settings: ["보관 처리된 프로젝트는 설정을 바꿀 수 없습니다."],
};

function Panel({ value }: { value: string }) {
  return (
    <Tabs.Panel value={value}>
      <ul className="m-0 grid list-none gap-1 p-0 pt-3">
        {PANELS[value]!.map((t) => <li key={t} className="rounded-md bg-surface px-3 py-2 text-sm ring">{t}</li>)}
      </ul>
    </Tabs.Panel>
  );
}

function Demo(v: { kind: string; icons: boolean; badge: boolean; disabled: boolean; size: "md" | "sm" }) {
  const [badge, setBadge] = useState(3);
  const tabs = [
    { value: "overview", label: "개요", icon: I.chart },
    { value: "members", label: "팀원", icon: I.users },
    { value: "files", label: "파일", icon: I.file },
    { value: "settings", label: "설정", icon: I.settings, disabled: v.disabled },
  ];
  return (
    <div className="w-full max-w-md">
      <Tabs defaultValue="overview">
        {v.kind === "tabs" ? (
          <Tabs.List aria-label="프로젝트 보기">
            {tabs.map((t) => (
              <Tabs.Tab key={t.value} value={t.value} icon={v.icons ? t.icon : undefined} disabled={t.disabled}
                badge={v.badge && t.value === "members" ? badge : undefined}>
                {t.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        ) : (
          <SegmentedControl aria-label="프로젝트 보기" size={v.size} options={tabs.map((t) => ({ ...t, icon: v.icons ? t.icon : undefined }))} />
        )}
        <Tabs.Panels>
          {tabs.map((t) => <Panel key={t.value} value={t.value} />)}
        </Tabs.Panels>
      </Tabs>
      {v.kind === "tabs" && v.badge && (
        <button type="button" className="link mt-3 text-sm" onClick={() => setBadge((b) => b + 1)}>팀원 한 명 더 초대 (배지 숫자 바꾸기)</button>
      )}
    </div>
  );
}

function FilterExample() {
  const [range, setRange] = useState("week");
  const counts: Record<string, number> = { day: 4, week: 23, month: 96 };
  return (
    <div className="grid justify-items-start gap-3">
      <SegmentedControl
        aria-label="기간"
        size="sm"
        value={range}
        onValueChange={setRange}
        options={[{ value: "day", label: "오늘" }, { value: "week", label: "이번 주" }, { value: "month", label: "이번 달" }]}
      />
      <p className="text-sm">완료한 작업 <strong className="tabular-nums">{counts[range]}</strong>개</p>
    </div>
  );
}

export default function TabsPage() {
  return (
    <>
      <Playground
        description="Tabs 안에 Tabs.List나 SegmentedControl을 탭 줄로 두고, Tabs.Panels 안에 패널을 둡니다. ←/→로 탭을 옮기고 패널 높이는 부드럽게 따라갑니다."
        stage="start"
        controls={controls}
        render={(v) => <Demo {...v} />}
        code={(v) => {
          const labels = [["overview", "개요", "ChartIcon"], ["members", "팀원", "UsersIcon"], ["files", "파일", "FileIcon"], ["settings", "설정", "SettingsIcon"]] as const;
          const list = v.kind === "tabs"
            ? jsx("Tabs.List", { "aria-label": "프로젝트 보기" }, labels.map(([val, label, icon]) => jsx("Tabs.Tab", {
                value: val, icon: v.icons ? raw(`<${icon} />`) : undefined, badge: v.badge && val === "members" ? raw("memberCount") : undefined,
                disabled: v.disabled && val === "settings",
              }, label)))
            : jsx("SegmentedControl", {
                "aria-label": "프로젝트 보기", size: unless(v.size, "md"),
                options: raw(`[\n${labels.map(([val, label, icon]) => `  { value: "${val}", label: "${label}"${v.icons ? `, icon: <${icon} />` : ""}${v.disabled && val === "settings" ? ", disabled: true" : ""} },`).join("\n")}\n]`),
              });
          const panels = jsx("Tabs.Panels", {}, labels.map(([val, label]) => jsx("Tabs.Panel", { value: val }, `{/* ${label} */}`)));
          return snippet(["Tabs", ...(v.kind === "segmented" ? ["SegmentedControl"] : [])], jsx("Tabs", { defaultValue: "overview" }, [list, panels]));
        }}
      />

      <Examples>
        <Example
          title="제어하는 탭"
          description="value·onValueChange로 주소나 상태와 묶습니다. 패널은 숨겨져도 마운트된 채라 입력한 값이 남습니다."
          stage="start"
          code={`const [tab, setTab] = useState("account");

<Tabs value={tab} onValueChange={setTab}>
  <Tabs.List aria-label="설정">
    <Tabs.Tab value="account">계정</Tabs.Tab>
    <Tabs.Tab value="billing">결제</Tabs.Tab>
    <Tabs.Tab value="alerts" badge={<Badge tone="danger" count>2</Badge>}>알림</Tabs.Tab>
  </Tabs.List>
  <Tabs.Panels>
    <Tabs.Panel value="account">…</Tabs.Panel>
    <Tabs.Panel value="billing">…</Tabs.Panel>
    <Tabs.Panel value="alerts">…</Tabs.Panel>
  </Tabs.Panels>
</Tabs>
<p>지금 탭: {tab}</p>`}
        >
          <Controlled />
        </Example>

        <Example
          title="탭 없이 쓰는 SegmentedControl"
          description="Tabs 밖에서는 aria-pressed 버튼 묶음(role=&quot;group&quot;)입니다. 필터나 기간 전환에 씁니다."
          stage="start"
          code={`const [range, setRange] = useState("week");

<SegmentedControl
  aria-label="기간"
  size="sm"
  value={range}
  onValueChange={setRange}
  options={[
    { value: "day", label: "오늘" },
    { value: "week", label: "이번 주" },
    { value: "month", label: "이번 달" },
  ]}
/>`}
        >
          <FilterExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Tabs"
          note="선택 상태를 가진 뿌리(<div>). 값이 없으면 첫 번째 활성 탭이 선택됩니다."
          rows={[
            { name: "value", type: "string", description: "선택된 탭(제어)." },
            { name: "defaultValue", type: "string", description: "비제어일 때 처음 탭. 없으면 첫 활성 탭." },
            { name: "onValueChange", type: "(value: string) => void", description: "다른 탭을 고를 때. 선택된 탭이 사라지면 첫 활성 탭으로 알립니다." },
          ]}
        />
        <PropsTable
          title="Tabs.List"
          note="밑줄이 미끄러지는 탭 줄(role=&quot;tablist&quot;). 넘치면 옆으로 스크롤됩니다."
          rows={[{ name: "aria-label", type: "string", description: "탭 묶음의 이름." }]}
        />
        <PropsTable
          title="Tabs.Tab"
          note="<button>의 속성도 받습니다(disabled 등)."
          rows={[
            { name: "value", type: "string", required: true, description: "이 탭의 값(같은 값의 Panel과 짝)." },
            { name: "icon", type: "ReactNode", description: "앞쪽 아이콘. 선택되면 강조색." },
            { name: "badge", type: "ReactNode", description: "글자 뒤의 개수나 짧은 표시. 숫자는 지역 형식으로, 바뀌면 살짝 올라옵니다." },
          ]}
        />
        <PropsTable
          title="Tabs.Panels · Tabs.Panel"
          note="Tabs.Panels는 패널 높이 사이를 부드럽게 잇는 틀(<div>)입니다. 패널은 직접 자식일 때만 움직입니다."
          rows={[{ name: "value", type: "string", required: true, description: "Tabs.Panel: 짝이 되는 탭의 값. 숨겨져도 마운트된 채입니다." }]}
        />
        <PropsTable
          title="SegmentedControl"
          note="Tabs 안에서는 탭 줄, 밖에서는 aria-pressed 버튼 묶음입니다. <div>의 속성도 받습니다."
          rows={[
            { name: "options", type: "{ value: string; label: ReactNode; icon?: ReactNode; disabled?: boolean }[]", required: true, description: "칸들." },
            { name: "value", type: "string", description: "선택된 값(Tabs 밖에서 제어)." },
            { name: "defaultValue", type: "string", default: "첫 활성 칸", description: "비제어일 때 처음 값." },
            { name: "onValueChange", type: "(value: string) => void", description: "다른 칸을 고를 때(Tabs 안에서는 Tabs의 것)." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "높이 34px 또는 28px." },
          ]}
        />
      </Props>
    </>
  );
}

function Controlled() {
  const [tab, setTab] = useState("account");
  return (
    <div className="w-full max-w-md">
      <Tabs value={tab} onValueChange={setTab}>
        <Tabs.List aria-label="설정">
          <Tabs.Tab value="account">계정</Tabs.Tab>
          <Tabs.Tab value="billing">결제</Tabs.Tab>
          <Tabs.Tab value="alerts" badge={<Badge tone="danger" count>2</Badge>}>알림</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panels>
          <Tabs.Panel value="account"><p className="pt-3 text-sm">이름, 이메일, 프로필 사진을 바꿉니다.</p></Tabs.Panel>
          <Tabs.Panel value="billing"><p className="pt-3 text-sm">Team 요금제 · 다음 결제일 12월 1일</p></Tabs.Panel>
          <Tabs.Panel value="alerts"><p className="pt-3 text-sm">읽지 않은 알림 2개가 있습니다.</p></Tabs.Panel>
        </Tabs.Panels>
      </Tabs>
      <p className="mt-3 text-sm text-text-hint">지금 탭: <code className="font-mono">{tab}</code></p>
    </div>
  );
}
