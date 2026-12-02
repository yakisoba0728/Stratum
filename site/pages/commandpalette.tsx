import { useState } from "react";
import { Button, CommandPalette, Kbd, toast, type CommandItem } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";

const PLACEHOLDER = tr("명령 검색", "Search commands");
const EMPTY = tr("일치하는 명령이 없습니다", "No matching commands");
const OPEN_PALETTE = tr("명령 팔레트 열기", "Open command palette");

const controls = {
  groups: ctl.bool(tr("group(묶음 제목)", "group (headings)"), true),
  icons: ctl.bool("icon", true),
  shortcuts: ctl.bool(tr("shortcut 표시", "Show shortcut"), true),
  descriptions: ctl.bool("description", false),
  disabled: ctl.bool(tr("비활성 항목", "Disabled item"), false),
  pages: ctl.bool(tr("children(하위 페이지)", "children (subpage)"), true, { description: tr("‘테마 바꾸기…’를 고르면 그 안의 목록으로 들어갑니다.", "Choosing “Change theme…” opens its own list.") }),
  recent: ctl.bool(tr("defaultRecent(최근)", "defaultRecent (recent)"), true),
  hints: ctl.bool(tr("hints(아래 키 안내)", "hints (key guide)"), true),
  placeholder: ctl.text("placeholder", PLACEHOLDER),
  emptyLabel: ctl.text("emptyLabel", EMPTY),
};
type V = Values<typeof controls>;

const run = (what: string) => () => toast(what);

const CREATE = tr("만들기", "Create");
const GO = tr("이동", "Go to");
const WORKSPACE = tr("작업 공간", "Workspace");

function items(v: V): CommandItem[] {
  const base: (CommandItem & { icon_: keyof typeof I })[] = [
    { id: "new-project", label: tr("새 프로젝트", "New project"), group: CREATE, icon_: "plus", shortcut: "Mod+Shift+P", description: tr("빈 프로젝트를 만듭니다", "Creates an empty project"), keywords: tr(["프로젝트", "추가"], ["create", "add"]), onSelect: run(tr("새 프로젝트를 만들었습니다", "Project created")) },
    { id: "invite", label: tr("팀원 초대", "Invite teammates"), group: CREATE, icon_: "users", shortcut: "Mod+I", description: tr("메일로 초대 링크를 보냅니다", "Sends an invite link by email"), keywords: tr(["멤버", "초대"], ["member", "add"]), onSelect: run(tr("초대 창을 열었습니다", "Opened the invite dialog")) },
    { id: "event", label: tr("일정 추가", "Add event"), group: CREATE, icon_: "calendar", description: tr("팀 캘린더에 일정을 더합니다", "Adds an event to the team calendar"), onSelect: run(tr("일정 추가 창을 열었습니다", "Opened the new event dialog")) },
    { id: "billing", label: tr("결제와 요금제", "Billing and plans"), group: GO, icon_: "card", description: tr("청구서, 결제 수단, 좌석", "Invoices, payment methods, seats"), keywords: tr(["청구서", "요금"], ["invoice", "pricing"]), onSelect: run(tr("결제 화면으로 이동합니다", "Going to billing")) },
    { id: "alerts", label: tr("알림 설정", "Notification settings"), group: GO, icon_: "bell", shortcut: "Mod+,", onSelect: run(tr("알림 설정으로 이동합니다", "Going to notification settings")) },
    { id: "files", label: tr("공유된 파일", "Shared files"), group: GO, icon_: "folder", onSelect: run(tr("파일 목록으로 이동합니다", "Going to files")) },
    { id: "export", label: tr("데이터 내보내기", "Export data"), group: WORKSPACE, icon_: "download", description: tr("Team 요금제부터 쓸 수 있습니다", "Available on Team and up"), disabled: v.disabled, onSelect: run(tr("내보내기를 시작했습니다", "Export started")) },
    { id: "logout", label: tr("로그아웃", "Log out"), group: WORKSPACE, icon_: "logout", onSelect: run(tr("로그아웃했습니다", "Logged out")) },
  ];
  const list: CommandItem[] = base.map(({ icon_, ...it }) => ({
    ...it,
    group: v.groups ? it.group : undefined,
    icon: v.icons ? I[icon_] : undefined,
    shortcut: v.shortcuts ? it.shortcut : undefined,
    description: v.descriptions ? it.description : undefined,
  }));
  if (v.pages) {
    list.splice(6, 0, {
      id: "theme", label: tr("테마 바꾸기…", "Change theme…"), group: v.groups ? WORKSPACE : undefined, icon: v.icons ? I.sun : undefined, keywords: tr(["다크 모드", "theme"], ["dark mode", "appearance"]),
      description: v.descriptions ? tr("라이트·다크·시스템", "Light, dark, system") : undefined,
      children: [
        { id: "theme-light", label: tr("라이트", "Light"), icon: v.icons ? I.sun : undefined, onSelect: run(tr("라이트 테마로 바꿨습니다", "Switched to light theme")) },
        { id: "theme-dark", label: tr("다크", "Dark"), icon: v.icons ? I.moon : undefined, onSelect: run(tr("다크 테마로 바꿨습니다", "Switched to dark theme")) },
        { id: "theme-system", label: tr("시스템 설정", "System"), icon: v.icons ? I.monitor : undefined, onSelect: run(tr("시스템 설정을 따릅니다", "Following the system setting")) },
      ],
    });
  }
  return list;
}

function Demo({ v }: { v: V }) {
  return (
    <>
      <CommandPalette
        key={String(v.recent)}
        items={items(v)}
        trigger={<Button variant="secondary" icon={I.search}>{OPEN_PALETTE}</Button>}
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
    `{ id: "new-project", label: "${tr("새 프로젝트", "New project")}"${v.groups ? `, group: "${CREATE}"` : ""}${v.icons ? ", icon: <PlusIcon />" : ""}${v.shortcuts ? ', shortcut: "Mod+Shift+P"' : ""}${v.descriptions ? `, description: "${tr("빈 프로젝트를 만듭니다", "Creates an empty project")}"` : ""}, keywords: ${tr('["프로젝트", "추가"]', '["create", "add"]')}, onSelect: createProject },`,
    `{ id: "invite", label: "${tr("팀원 초대", "Invite teammates")}"${v.groups ? `, group: "${CREATE}"` : ""}${v.icons ? ", icon: <UsersIcon />" : ""}${v.shortcuts ? ', shortcut: "Mod+I"' : ""}, onSelect: openInvite },`,
    `{ id: "billing", label: "${tr("결제와 요금제", "Billing and plans")}"${v.groups ? `, group: "${GO}"` : ""}${v.icons ? ", icon: <CardIcon />" : ""}, keywords: ${tr('["청구서"]', '["invoice"]')}, onSelect: () => navigate("/billing") },`,
    `{ id: "export", label: "${tr("데이터 내보내기", "Export data")}"${v.groups ? `, group: "${WORKSPACE}"` : ""}${v.disabled ? ", disabled: true" : ""}, onSelect: exportData },`,
    v.pages && `{ id: "theme", label: "${tr("테마 바꾸기…", "Change theme…")}", children: [
    { id: "theme-light", label: "${tr("라이트", "Light")}", onSelect: () => setTheme("light") },
    { id: "theme-dark", label: "${tr("다크", "Dark")}", onSelect: () => setTheme("dark") },
  ] },`,
    "// …",
  ].filter(Boolean) as string[];
  return snippet(["Button", "CommandPalette", "type CommandItem"], `const items: CommandItem[] = [\n${lines.map((l) => `  ${l}`).join("\n")}\n];\n\n${jsx("CommandPalette", {
    items: raw("items"),
    trigger: raw(`<Button variant="secondary">${OPEN_PALETTE}</Button>`),
    shortcut: raw("false"),
    defaultRecent: v.recent ? raw('["invite", "billing"]') : undefined,
    hints: v.hints ? undefined : raw("null"),
    placeholder: unless(v.placeholder, PLACEHOLDER),
    emptyLabel: unless(v.emptyLabel, EMPTY),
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

const PEOPLE: CommandItem[] = tr(
  ["김하늘", "이도윤", "박서준", "최유나", "정민재", "한지우"],
  ["Olivia Chen", "Daniel Park", "Maya Patel", "Ethan Brooks", "Sofia Rossi", "Liam Carter"],
).map((name, i) => ({
  id: `person-${i}`, label: name, group: tr("팀원", "Teammates"), icon: I.user, description: tr(["관리자", "편집자", "멤버", "게스트"], ["Admin", "Editor", "Member", "Guest"])[i % 4],
  onSelect: () => toast(tr(`${name} 님의 프로필로 이동합니다`, `Going to ${name}'s profile`)),
}));
const FIND_PEOPLE = tr("팀원 찾기", "Find teammates");
const PEOPLE_PLACEHOLDER = tr("이름 검색 (초성도 됩니다: ㄱㅎㄴ)", "Search by name");
const PEOPLE_RECENT = tr("최근에 찾은 팀원", "Recently found");
const NO_PEOPLE = tr("찾는 팀원이 없습니다", "No teammates found");

function RememberedRecent() {
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState(readRecent);
  return (
    <>
      <Button variant="secondary" icon={I.users} onClick={() => setOpen(true)}>{FIND_PEOPLE}</Button>
      <CommandPalette
        items={PEOPLE}
        open={open}
        onOpenChange={setOpen}
        shortcut={false}
        label={FIND_PEOPLE}
        placeholder={PEOPLE_PLACEHOLDER}
        recent={recent}
        onRecentChange={(ids) => {
          setRecent(ids);
          try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* storage blocked: remember for this visit only */ }
        }}
        recentLimit={3}
        recentLabel={PEOPLE_RECENT}
        statusLabel={(n) => (n ? tr(`팀원 ${n}명`, `${n} teammates`) : NO_PEOPLE)}
        emptyLabel={NO_PEOPLE}
        hints={null}
      />
    </>
  );
}

/** A pretend server: answers after a short wait, unless a newer search aborted it. */
const DOCS = tr(
  ["배포 설정", "도메인 연결", "환경 변수", "팀 권한", "결제 수단 바꾸기", "API 토큰", "웹훅", "감사 로그", "SSO 설정", "데이터 내보내기"],
  ["Deployment settings", "Connect a domain", "Environment variables", "Team permissions", "Change payment method", "API tokens", "Webhooks", "Audit log", "SSO settings", "Export data"],
);
const DOCS_GROUP = tr("문서", "Docs");
const SEARCH_DOCS = tr("문서 검색", "Search docs");
const LOADING_DOCS = tr("문서를 찾는 중…", "Searching docs…");
function searchDocs(q: string, signal: AbortSignal): Promise<CommandItem[]> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(
      DOCS.filter((d) => d.toLowerCase().includes(q.toLowerCase())).map((d) => ({ id: `doc-${d}`, label: d, group: DOCS_GROUP, icon: I.file, onSelect: () => toast(tr(`'${d}' 문서를 엽니다`, `Opening “${d}”`)) })),
    ), 700);
    signal.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); });
  });
}
const LOCAL: CommandItem[] = [
  { id: "go-dash", label: tr("대시보드로 이동", "Go to dashboard"), group: GO, icon: I.home, onSelect: run(tr("대시보드로 이동합니다", "Going to the dashboard")) },
  { id: "go-settings", label: tr("설정으로 이동", "Go to settings"), group: GO, icon: I.settings, onSelect: run(tr("설정으로 이동합니다", "Going to settings")) },
];

function AsyncSearch() {
  return (
    <CommandPalette
      items={LOCAL}
      trigger={<Button variant="secondary" icon={I.file}>{SEARCH_DOCS}</Button>}
      shortcut={false}
      label={SEARCH_DOCS}
      placeholder={tr("문서 제목 (예: 설정)", "Doc title (e.g. settings)")}
      onSearch={(q, { signal }) => (q ? searchDocs(q, signal) : [])}
      searchDelay={250}
      loadingLabel={LOADING_DOCS}
    />
  );
}

const SCORED: CommandItem[] = tr(
  ["프로젝트 만들기", "프로젝트 보관", "보관함 열기", "팀 만들기", "프로필 편집"],
  ["Create project", "Open archive", "Archive project", "Create team", "Edit profile"],
).map((label, i) => ({
  id: `s${i}`, label, onSelect: run(tr(`'${label}' 실행`, `Ran “${label}”`)),
}));
/** Starts-with beats contains; hidden otherwise. Ignores case (a no-op for Korean). */
const prefixFirst = (item: CommandItem, q: string) => {
  const label = item.label.toLowerCase();
  const s = q.toLowerCase();
  return label.startsWith(s) ? 2 : label.includes(s) ? 1 : 0;
};
const SORT_BY_SCORE = tr("점수로 정렬", "Sort by score");

function ScoredSearch() {
  return (
    <CommandPalette
      items={SCORED}
      filter={prefixFirst}
      trigger={<Button variant="secondary" icon={I.filter}>{SORT_BY_SCORE}</Button>}
      shortcut={false}
      placeholder={tr("‘보관’을 쳐 보세요", "Type “archive”")}
      hints={null}
    />
  );
}

export default function CommandPalettePage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("데모는 shortcut={false}라 버튼으로만 열립니다. 하위 페이지에서는 Backspace로 돌아옵니다.", "The demo uses shortcut={false}, so only the button opens it. In a subpage, Backspace goes back.")}
        render={(v) => <Demo v={v} />}
        code={code}
      />

      <Examples>
        <Example
          title={tr("서버 검색: onSearch", "Server search: onSearch")}
          description={tr("결과는 맞는 항목 뒤에 붙습니다. 이전 검색은 signal로 취소됩니다.", "Results are appended after the matching items. Earlier searches are canceled through signal.")}
          code={`<CommandPalette
  items={localCommands}
  trigger={<Button variant="secondary">${SEARCH_DOCS}</Button>}
  shortcut={false}
  label="${SEARCH_DOCS}"
  onSearch={async (q, { signal }) => {
    if (!q) return [];
    const res = await fetch(\`/api/docs?q=\${encodeURIComponent(q)}\`, { signal });
    const docs: { id: string; title: string }[] = await res.json();
    return docs.map((d) => ({ id: d.id, label: d.title, group: "${DOCS_GROUP}", onSelect: () => open(d) }));
  }}
  searchDelay={250}
  loadingLabel="${LOADING_DOCS}"
/>`}
        >
          <AsyncSearch />
        </Example>

        <Example
          title={tr("점수로 거르기: filter", "Scored filtering: filter")}
          description={tr("점수가 0이나 false면 숨기고, 높을수록 위로 올립니다.", "A score of 0 or false hides an item; higher scores rank higher.")}
          code={`${tr(`const prefixFirst: CommandFilter = (item, q) =>
  item.label.startsWith(q) ? 2 : item.label.includes(q) ? 1 : 0;`, `const prefixFirst: CommandFilter = (item, q) => {
  const label = item.label.toLowerCase();
  const s = q.toLowerCase();
  return label.startsWith(s) ? 2 : label.includes(s) ? 1 : 0;
};`)}

<CommandPalette items={commands} filter={prefixFirst} trigger={<Button variant="secondary">${SORT_BY_SCORE}</Button>} />`}
        >
          <ScoredSearch />
        </Example>

        <Example
          title={tr("최근 항목 기억", "Remembering recent items")}
          description={tr("recent를 저장해 두면 다음 방문에도 남습니다. 초성으로 찾아 보세요.", "Save recent and it's still there on the next visit.")}
          code={`const [recent, setRecent] = useState(() => JSON.parse(localStorage.getItem("recent") ?? "[]"));

<CommandPalette
  items={people}
  open={open}
  onOpenChange={setOpen}
  shortcut={false}
  label="${FIND_PEOPLE}"
  placeholder="${PEOPLE_PLACEHOLDER}"
  recent={recent}
  onRecentChange={(ids) => {
    setRecent(ids);
    localStorage.setItem("recent", JSON.stringify(ids));
  }}
  recentLimit={3}
  recentLabel="${PEOPLE_RECENT}"
  statusLabel={(n) => (n ? ${tr("`팀원 ${n}명`", "`${n} teammates`")} : "${NO_PEOPLE}")}
  emptyLabel="${NO_PEOPLE}"
  hints={null}
/>`}
        >
          <RememberedRecent />
        </Example>

        <Example
          title={tr("이 사이트의 팔레트", "This site's palette")}
          description={tr("shortcut은 페이지에 하나만 켭니다. ⌘K로 열어 보세요.", "Turn shortcut on for only one palette per page. Open it with ⌘K.")}
          code={`const commands: CommandItem[] = [
  { id: "home", label: "${tr("소개", "Introduction")}", group: "${tr("시작", "Get started")}", icon: <HomeIcon />, onSelect: () => navigate("") },
  ...pages.map((p) => ({
    id: p.id,
    label: p.title,
    group: p.category,
    description: p.exports.join(", "),
    keywords: [...p.exports, ...p.keywords],
    onSelect: () => navigate(p.id),
  })),
  { id: "theme-dark", label: "${tr("테마: 다크", "Theme: Dark")}", group: "${tr("설정", "Settings")}", onSelect: () => setTheme("dark") },
];

<CommandPalette items={commands} open={open} onOpenChange={setOpen} placeholder="${tr("컴포넌트나 명령 검색", "Search components or commands")}" />`}
        >
          <Button
            variant="secondary"
            icon={I.search}
            onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }))}
          >
            {tr("사이트 검색 열기", "Open site search")} <Kbd keys="Mod+K" />
          </Button>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="CommandPalette"
          note={tr("Dialog(size=\"lg\") 위의 모달입니다. 다른 <dialog> 속성은 그대로 전달됩니다.", "A modal built on Dialog (size=\"lg\"). Other <dialog> attributes pass through.")}
          rows={[
            { name: "items", type: "CommandItem[]", required: true, description: tr("명령 목록. 같은 group끼리 처음 나온 순서대로 묶입니다.", "The commands. Items with the same group are gathered in order of first appearance.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen=false", description: tr("제어·비제어 열림.", "Controlled or uncontrolled open state.") },
            { name: "trigger", type: "ReactElement | ((props: TriggerProps) => ReactNode)", description: tr("여는 버튼(Dialog와 같은 모양). 닫으면 포커스가 여기로 돌아옵니다.", "The opening button (same shape as Dialog). Focus returns here on close.") },
            { name: "shortcut", type: "boolean", default: "true", description: tr("⌘K / Ctrl+K로 열고 닫습니다. 페이지에 하나만 켜 두세요.", "Opens and closes with ⌘K / Ctrl+K. Keep it on for one palette per page.") },
            { name: "search / onSearchChange", type: "string / (search: string) => void", description: tr("검색어 제어. 열 때마다 빈 검색으로 시작합니다.", "Controls the search text. Starts empty on each open.") },
            { name: "filter", type: "CommandFilter | false", default: tr("이름·keywords 부분 일치 + 초성", "Substring on label and keywords + Korean initials"), description: tr("(item, search) => number | boolean. 0·false면 숨기고 높을수록 위. false를 주면 거르지 않습니다.", "(item, search) => number | boolean. 0 or false hides; higher ranks higher. Pass false to skip filtering.") },
            { name: "loading", type: "boolean", description: tr("목록 아래에 불러오는 줄을 보입니다(aria-busy).", "Shows a loading row below the list (aria-busy).") },
            { name: "loadingLabel", type: "string", default: tr('"불러오는 중…"', '"Loading…"'), description: tr("불러오는 줄의 문구.", "Text of the loading row.") },
            { name: "onSearch", type: "(search: string, context: CommandSearchContext) => Promise<CommandItem[]> | CommandItem[]", description: tr("검색어나 페이지가 바뀌면 부르고, 결과를 맞는 항목 뒤에 붙입니다. 이전 호출은 signal로 취소됩니다.", "Called when the search or page changes; results are appended after matching items. Earlier calls are canceled through signal.") },
            { name: "searchDelay", type: "number", default: "200", description: tr("입력이 멈춘 뒤 onSearch를 부르기까지 ms.", "Milliseconds after typing stops before onSearch is called.") },
            { name: "backLabel", type: "string", default: tr('"뒤로"', '"Back"'), description: tr("하위 페이지 안 뒤로 버튼의 이름.", "Accessible name of the back button in a subpage.") },
            { name: "recent / defaultRecent", type: "string[]", default: "defaultRecent=[]", description: tr("최근 실행한 항목 id(최신 먼저). 검색어가 비었을 때 맨 위에 보입니다.", "Ids of recently run items (newest first). Shown at the top when the search is empty.") },
            { name: "onRecentChange", type: "(ids: string[]) => void", description: tr("항목을 실행해 최근 목록이 바뀔 때.", "Called when running an item changes the recent list.") },
            { name: "recentLimit", type: "number", default: "5", description: tr("최근 항목 수.", "How many recent items to keep.") },
            { name: "recentLabel", type: "string", default: tr('"최근"', '"Recent"'), description: tr("최근 묶음 제목.", "Heading of the recent group.") },
            { name: "label", type: "string", default: tr('"명령 팔레트"', '"Command palette"'), description: tr("대화상자와 검색란의 접근 가능한 이름.", "Accessible name of the dialog and search field.") },
            { name: "placeholder", type: "string", default: tr('"명령 검색"', '"Search commands"'), description: tr("검색란 자리 문구.", "Placeholder of the search field.") },
            { name: "emptyLabel", type: "ReactNode", default: tr('"일치하는 명령이 없습니다"', '"No matching commands"'), description: tr("결과가 없을 때.", "Shown when nothing matches.") },
            { name: "statusLabel", type: "(count: number) => string", default: tr("n ? `명령 ${n}개` : \"결과 없음\"", "n ? `${n} commands` : \"No results\""), description: tr("결과 수를 읽어 주는 문구(polite).", "Announces the result count (polite).") },
            { name: "hints", type: "ReactNode", default: tr("↑↓ 이동 · ↵ 실행 · esc 닫기", "↑↓ navigate · ↵ run · esc close"), description: tr("목록 아래 키 안내. null이면 숨깁니다.", "Key guide below the list. null hides it.") },
          ]}
        />
        <PropsTable
          title="CommandItem"
          rows={[
            { name: "id", type: "string", required: true, description: tr("고유 값. 최근 목록이 저장하는 값.", "Unique value; what the recent list stores.") },
            { name: "label", type: "string", required: true, description: tr("보이는 이름이자 검색 대상(대소문자 무시, 한글 초성).", "Visible name and search target (case-insensitive, Korean initials).") },
            { name: "group", type: "string", description: tr("묶음 제목.", "Group heading.") },
            { name: "keywords", type: "string[]", description: tr("다른 이름으로도 찾게(\"설정\"으로 \"환경설정\").", "Other names to match (\"prefs\" finds \"Settings\").") },
            { name: "description", type: "string", description: tr("이름 아래 한 줄 설명(검색 대상은 아님).", "One-line description under the name (not searched).") },
            { name: "shortcut", type: "string", description: tr("오른쪽 단축키 표시(\"Mod+Shift+N\"). 동작은 붙지 않습니다.", "Shortcut shown on the right (\"Mod+Shift+N\"). Display only; no binding.") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 아이콘(18px).", "Leading icon (18px).") },
            { name: "disabled", type: "boolean", description: tr("보이지만 고를 수 없습니다.", "Visible but not selectable.") },
            { name: "onSelect", type: "() => void", description: tr("팔레트가 닫히고 포커스가 돌아간 뒤 실행됩니다.", "Runs after the palette closes and focus returns.") },
            { name: "children", type: "CommandItem[]", description: tr("하위 페이지의 항목. 고르면 onSelect 대신 그 목록으로 들어갑니다.", "Items of a subpage. Choosing the item opens that list instead of calling onSelect.") },
          ]}
        />
      </Props>
    </>
  );
}
