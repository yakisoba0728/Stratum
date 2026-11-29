import { useState } from "react";
import { Button, CommandPalette, Kbd, toast, type CommandItem } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  groups: ctl.bool("group(묶음 제목)", true),
  icons: ctl.bool("icon", true),
  shortcuts: ctl.bool("shortcut 표시", true),
  descriptions: ctl.bool("description", false),
  disabled: ctl.bool("비활성 항목", false),
  recent: ctl.bool("defaultRecent(최근)", true),
  hints: ctl.bool("hints(아래 키 안내)", true),
  placeholder: ctl.text("placeholder", "명령 검색"),
  emptyLabel: ctl.text("emptyLabel", "일치하는 명령이 없습니다"),
};
type V = Values<typeof controls>;

const run = (what: string) => () => toast(what);

function items(v: V): CommandItem[] {
  const base: (CommandItem & { icon_: keyof typeof I })[] = [
    { id: "new-project", label: "새 프로젝트", group: "만들기", icon_: "plus", shortcut: "Mod+Shift+P", description: "빈 프로젝트를 만듭니다", keywords: ["프로젝트", "추가"], onSelect: run("새 프로젝트를 만들었습니다") },
    { id: "invite", label: "팀원 초대", group: "만들기", icon_: "users", shortcut: "Mod+I", description: "메일로 초대 링크를 보냅니다", keywords: ["멤버", "초대"], onSelect: run("초대 창을 열었습니다") },
    { id: "event", label: "일정 추가", group: "만들기", icon_: "calendar", description: "팀 캘린더에 일정을 더합니다", onSelect: run("일정 추가 창을 열었습니다") },
    { id: "billing", label: "결제와 요금제", group: "이동", icon_: "card", description: "청구서, 결제 수단, 좌석", keywords: ["청구서", "요금"], onSelect: run("결제 화면으로 이동합니다") },
    { id: "alerts", label: "알림 설정", group: "이동", icon_: "bell", shortcut: "Mod+,", onSelect: run("알림 설정으로 이동합니다") },
    { id: "files", label: "공유된 파일", group: "이동", icon_: "folder", onSelect: run("파일 목록으로 이동합니다") },
    { id: "export", label: "데이터 내보내기", group: "작업 공간", icon_: "download", description: "Team 요금제부터 쓸 수 있습니다", disabled: v.disabled, onSelect: run("내보내기를 시작했습니다") },
    { id: "logout", label: "로그아웃", group: "작업 공간", icon_: "logout", onSelect: run("로그아웃했습니다") },
  ];
  return base.map(({ icon_, ...it }) => ({
    ...it,
    group: v.groups ? it.group : undefined,
    icon: v.icons ? I[icon_] : undefined,
    shortcut: v.shortcuts ? it.shortcut : undefined,
    description: v.descriptions ? it.description : undefined,
  }));
}

function Demo({ v }: { v: V }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" icon={I.search} onClick={() => setOpen(true)}>명령 팔레트 열기</Button>
      <CommandPalette
        key={String(v.recent)}
        items={items(v)}
        open={open}
        onOpenChange={setOpen}
        shortcut={false}
        defaultRecent={v.recent ? ["invite", "billing"] : undefined}
        hints={v.hints ? undefined : null}
        placeholder={v.placeholder}
        emptyLabel={v.emptyLabel}
      />
    </>
  );
}

function code(v: V) {
  const lines = [
    `{ id: "new-project", label: "새 프로젝트"${v.groups ? ', group: "만들기"' : ""}${v.icons ? ", icon: <PlusIcon />" : ""}${v.shortcuts ? ', shortcut: "Mod+Shift+P"' : ""}${v.descriptions ? ', description: "빈 프로젝트를 만듭니다"' : ""}, keywords: ["프로젝트", "추가"], onSelect: createProject },`,
    `{ id: "invite", label: "팀원 초대"${v.groups ? ', group: "만들기"' : ""}${v.icons ? ", icon: <UsersIcon />" : ""}${v.shortcuts ? ', shortcut: "Mod+I"' : ""}, onSelect: openInvite },`,
    `{ id: "billing", label: "결제와 요금제"${v.groups ? ', group: "이동"' : ""}${v.icons ? ", icon: <CardIcon />" : ""}, keywords: ["청구서"], onSelect: () => navigate("/billing") },`,
    `{ id: "export", label: "데이터 내보내기"${v.groups ? ', group: "작업 공간"' : ""}${v.disabled ? ", disabled: true" : ""}, onSelect: exportData },`,
    "// …",
  ];
  return snippet(["Button", "CommandPalette", "type CommandItem"], `const items: CommandItem[] = [\n${lines.map((l) => `  ${l}`).join("\n")}\n];\n\nconst [open, setOpen] = useState(false);\n\n<Button onClick={() => setOpen(true)}>명령 팔레트 열기</Button>\n${jsx("CommandPalette", {
    items: raw("items"), open: raw("open"), onOpenChange: raw("setOpen"),
    shortcut: raw("false"),
    defaultRecent: v.recent ? raw('["invite", "billing"]') : undefined,
    hints: v.hints ? undefined : raw("null"),
    placeholder: unless(v.placeholder, "명령 검색"),
    emptyLabel: unless(v.emptyLabel, "일치하는 명령이 없습니다"),
  })}`);
}

const KEY = "stratum-site-recent-commands";
const readRecent = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};

const PEOPLE: CommandItem[] = ["김하늘", "이도윤", "박서준", "최유나", "정민재", "한지우"].map((name, i) => ({
  id: `person-${i}`, label: name, group: "팀원", icon: I.user, description: ["관리자", "편집자", "멤버", "게스트"][i % 4],
  onSelect: () => toast(`${name} 님의 프로필로 이동합니다`),
}));

function RememberedRecent() {
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState(readRecent);
  return (
    <>
      <Button variant="secondary" icon={I.users} onClick={() => setOpen(true)}>팀원 찾기</Button>
      <CommandPalette
        items={PEOPLE}
        open={open}
        onOpenChange={setOpen}
        shortcut={false}
        label="팀원 찾기"
        placeholder="이름 검색 (초성도 됩니다: ㄱㅎㄴ)"
        recent={recent}
        onRecentChange={(ids) => {
          setRecent(ids);
          try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* 저장소가 막힌 브라우저: 이번 방문만 기억 */ }
        }}
        recentLimit={3}
        recentLabel="최근에 찾은 팀원"
        statusLabel={(n) => (n ? `팀원 ${n}명` : "찾는 팀원이 없습니다")}
        emptyLabel="찾는 팀원이 없습니다"
        hints={null}
      />
    </>
  );
}

export default function CommandPalettePage() {
  return (
    <>
      <Playground
        controls={controls}
        description={<>이 사이트의 검색(<Kbd keys="Mod+K" />)이 실제로 쓰는 CommandPalette입니다. 여기 데모는 그것과 겹치지 않게 shortcut={"{false}"}로 두고 버튼으로 엽니다.</>}
        render={(v) => <Demo v={v} />}
        code={code}
      />

      <Examples>
        <Example
          title="최근 항목을 기억하는 팀원 찾기"
          description="recent를 제어하면 실행한 항목을 브라우저에 저장해 다음 방문에도 보여 줄 수 있습니다. 한글 초성으로도 찾습니다."
          code={`const [recent, setRecent] = useState(() => JSON.parse(localStorage.getItem("recent") ?? "[]"));

<CommandPalette
  items={people}
  open={open}
  onOpenChange={setOpen}
  shortcut={false}
  label="팀원 찾기"
  placeholder="이름 검색 (초성도 됩니다: ㄱㅎㄴ)"
  recent={recent}
  onRecentChange={(ids) => {
    setRecent(ids);
    localStorage.setItem("recent", JSON.stringify(ids));
  }}
  recentLimit={3}
  recentLabel="최근에 찾은 팀원"
  statusLabel={(n) => (n ? \`팀원 \${n}명\` : "찾는 팀원이 없습니다")}
  emptyLabel="찾는 팀원이 없습니다"
  hints={null}
/>`}
        >
          <RememberedRecent />
        </Example>

        <Example
          title="앱 전체 팔레트 (이 사이트의 것)"
          description="한 페이지에 하나만 두는 앱 팔레트는 shortcut을 기본값(true)으로 두어 ⌘K / Ctrl+K로 엽니다. 이 사이트는 페이지 목록과 테마 명령을 넣어 둡니다. 눌러서 열어 보세요."
          code={`const commands: CommandItem[] = [
  { id: "home", label: "소개", group: "시작", icon: <HomeIcon />, onSelect: () => navigate("") },
  ...pages.map((p) => ({
    id: p.id,
    label: p.title,
    group: p.category,
    description: p.exports.join(", "),
    keywords: [...p.exports, ...p.keywords],
    onSelect: () => navigate(p.id),
  })),
  { id: "theme-dark", label: "테마: 다크", group: "설정", onSelect: () => setTheme("dark") },
];

<CommandPalette items={commands} open={open} onOpenChange={setOpen} placeholder="컴포넌트나 명령 검색" />`}
        >
          <Button
            variant="secondary"
            icon={I.search}
            onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }))}
          >
            사이트 검색 열기 <Kbd keys="Mod+K" />
          </Button>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="CommandPalette"
          note="Dialog(size=&quot;lg&quot;) 위에 만든 모달입니다. Dialog처럼 trigger는 받지 않으니 open으로 열거나 단축키를 씁니다. 다른 <dialog> 속성은 그대로 전달됩니다."
          rows={[
            { name: "items", type: "CommandItem[]", required: true, description: "명령 목록. 같은 group끼리 처음 나온 순서대로 묶입니다." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen=false", description: "제어·비제어 열림." },
            { name: "shortcut", type: "boolean", default: "true", description: "어디서든 ⌘K / Ctrl+K로 열고 닫습니다. 페이지에 하나만 켜 두세요." },
            { name: "recent / defaultRecent", type: "string[]", default: "defaultRecent=[]", description: "최근 실행한 항목 id(최신 먼저). 검색어가 비었을 때 맨 위에 보입니다." },
            { name: "onRecentChange", type: "(ids: string[]) => void", description: "항목을 실행해 최근 목록이 바뀔 때." },
            { name: "recentLimit", type: "number", default: "5", description: "최근 항목 수." },
            { name: "recentLabel", type: "string", default: '"최근"', description: "최근 묶음 제목." },
            { name: "label", type: "string", default: '"명령 팔레트"', description: "대화상자와 검색란의 접근 가능한 이름." },
            { name: "placeholder", type: "string", default: '"명령 검색"', description: "검색란 자리 문구." },
            { name: "emptyLabel", type: "ReactNode", default: '"일치하는 명령이 없습니다"', description: "결과가 없을 때." },
            { name: "statusLabel", type: "(count: number) => string", default: "n ? `명령 ${n}개` : \"결과 없음\"", description: "결과 수를 정중하게(polite) 읽어 주는 문구." },
            { name: "hints", type: "ReactNode", default: "↑↓ 이동 · ↵ 실행 · esc 닫기", description: "목록 아래 키 안내. null이면 숨깁니다." },
          ]}
        />
        <PropsTable
          title="CommandItem"
          rows={[
            { name: "id", type: "string", required: true, description: "고유 값. 최근 목록이 저장하는 값." },
            { name: "label", type: "string", required: true, description: "보이는 이름이자 검색 대상(대소문자 무시, 한글 초성)." },
            { name: "group", type: "string", description: "묶음 제목." },
            { name: "keywords", type: "string[]", description: "다른 이름으로도 찾게(\"설정\"으로 \"환경설정\")." },
            { name: "description", type: "string", description: "이름 아래 한 줄 설명(검색 대상은 아님)." },
            { name: "shortcut", type: "string", description: "오른쪽 단축키 표시(\"Mod+Shift+N\": Mac은 ⌘, 그 밖은 Ctrl). 표시만 합니다." },
            { name: "icon", type: "ReactNode", description: "앞쪽 아이콘(18px)." },
            { name: "disabled", type: "boolean", description: "보이지만 고를 수 없습니다." },
            { name: "onSelect", type: "() => void", description: "팔레트가 닫히고 포커스가 돌아간 뒤 실행됩니다." },
          ]}
        />
      </Props>
    </>
  );
}
