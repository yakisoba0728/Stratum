import { useState } from "react";
import { Avatar, Button, Card, IconButton, Menu, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  trigger: ctl.radio(tr("트리거", "Trigger"), [{ value: "button", label: "Button + Chevron" }, { value: "icon", label: "IconButton" }], "button"),
  side: ctl.select("side", ["bottom", "top", "start", "end", "left", "right"], "bottom", { description: tr("자리가 모자라면 반대쪽으로 뒤집힙니다.", "Flips to the other side when there's no room.") }),
  align: ctl.radio("align", ["start", "center", "end"], "start"),
  sideOffset: ctl.number("sideOffset", 8, { min: 0, max: 32, description: tr("트리거와 패널 사이(px).", "Gap between trigger and panel (px).") }),
  arrow: ctl.bool("arrow", false, { description: tr("폰 시트에서는 숨습니다.", "Hidden in the phone sheet.") }),
  icons: ctl.bool(tr("항목 icon", "Item icon"), true),
  shortcuts: ctl.bool(tr("항목 shortcut", "Item shortcut"), true),
  label: ctl.bool("Menu.Label", false),
  radio: ctl.bool("Menu.RadioGroup", false),
  checkbox: ctl.bool("Menu.CheckboxItem", false, { description: tr("토글해도 메뉴가 열려 있습니다.", "The menu stays open as you toggle.") }),
  sub: ctl.bool(tr("Menu.Sub (하위 메뉴)", "Menu.Sub (submenu)"), true),
  disabled: ctl.bool(tr("비활성 항목", "Disabled item"), false),
  danger: ctl.bool(tr('tone="danger" 항목', 'tone="danger" item'), true),
  rtl: rtlControl,
};
type V = Values<typeof controls>;

const say = (what: string) => () => toast(what);

/** The demo menu's text. */
const L = {
  file: tr("파일", "File"),
  fileActions: tr("파일 동작", "File actions"),
  fileName: tr("시안_v3.fig", "mockup_v3.fig"),
  open: tr("열기", "Open"),
  rename: tr("이름 바꾸기", "Rename"),
  duplicate: tr("복제", "Duplicate"),
  share: tr("공유", "Share"),
  move: tr("이동", "Move to"),
  design: tr("디자인", "Design"),
  marketing: tr("마케팅", "Marketing"),
  archive: tr("보관함", "Archive"),
  show: tr("표시", "Show"),
  hiddenFiles: tr("숨김 파일", "Hidden files"),
  extensions: tr("확장자", "File extensions"),
  view: tr("보기", "View"),
  list: tr("목록", "List"),
  grid: tr("격자", "Grid"),
  remove: tr("삭제", "Delete"),
};

function MenuDemo({ v }: { v: V }) {
  const [view, setView] = useState("list");
  const [hidden, setHidden] = useState(false);
  const [ext, setExt] = useState(true);
  return (
    <Menu
      side={v.side}
      align={v.align}
      sideOffset={v.sideOffset}
      arrow={v.arrow}
      trigger={v.trigger === "icon" ? <IconButton label={L.fileActions} icon={I.more} /> : <Button variant="secondary">{L.file}<Menu.Chevron /></Button>}
    >
      {v.label && <Menu.Label>{L.fileName}</Menu.Label>}
      <Menu.Item icon={v.icons ? I.eye : undefined} shortcut={v.shortcuts ? "↵" : undefined} onSelect={say(tr("열었습니다", "Opened"))}>{L.open}</Menu.Item>
      <Menu.Item icon={v.icons ? I.edit : undefined} shortcut={v.shortcuts ? "F2" : undefined} onSelect={say(tr("이름 바꾸기를 시작합니다", "Renaming"))}>{L.rename}</Menu.Item>
      <Menu.Item icon={v.icons ? I.copy : undefined} shortcut={v.shortcuts ? "⌘D" : undefined} onSelect={say(tr("복제했습니다", "Duplicated"))}>{L.duplicate}</Menu.Item>
      <Menu.Item icon={v.icons ? I.share : undefined} disabled={v.disabled} onSelect={say(tr("공유 창을 열었습니다", "Opened the share dialog"))}>{L.share}</Menu.Item>
      {v.sub && (
        <Menu.Sub>
          <Menu.SubTrigger icon={v.icons ? I.folder : undefined}>{L.move}</Menu.SubTrigger>
          <Menu.SubContent>
            <Menu.Item onSelect={say(tr("디자인 폴더로 옮겼습니다", "Moved to Design"))}>{L.design}</Menu.Item>
            <Menu.Item onSelect={say(tr("마케팅 폴더로 옮겼습니다", "Moved to Marketing"))}>{L.marketing}</Menu.Item>
            <Menu.Sub>
              <Menu.SubTrigger>{L.archive}</Menu.SubTrigger>
              <Menu.SubContent>
                <Menu.Item onSelect={say(tr("2025년 보관함으로 옮겼습니다", "Moved to Archive / 2025"))}>{tr("2025년", "2025")}</Menu.Item>
                <Menu.Item onSelect={say(tr("2024년 보관함으로 옮겼습니다", "Moved to Archive / 2024"))}>{tr("2024년", "2024")}</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.SubContent>
        </Menu.Sub>
      )}
      {v.checkbox && (
        <>
          <Menu.Separator />
          <Menu.Label>{L.show}</Menu.Label>
          <Menu.CheckboxItem checked={hidden} onCheckedChange={setHidden}>{L.hiddenFiles}</Menu.CheckboxItem>
          <Menu.CheckboxItem checked={ext} onCheckedChange={setExt}>{L.extensions}</Menu.CheckboxItem>
        </>
      )}
      {v.radio && (
        <>
          <Menu.Separator />
          <Menu.Label>{L.view}</Menu.Label>
          <Menu.RadioGroup value={view} onValueChange={(next) => { setView(next); toast(tr(`${next === "list" ? "목록" : "격자"} 보기로 바꿨습니다`, `Switched to ${next === "list" ? "list" : "grid"} view`)); }}>
            <Menu.RadioItem value="list">{L.list}</Menu.RadioItem>
            <Menu.RadioItem value="grid">{L.grid}</Menu.RadioItem>
          </Menu.RadioGroup>
        </>
      )}
      {v.danger && (
        <>
          <Menu.Separator />
          <Menu.Item tone="danger" icon={v.icons ? I.trash : undefined} shortcut={v.shortcuts ? "⌫" : undefined} onSelect={say(tr("휴지통으로 옮겼습니다", "Moved to trash"))}>{L.remove}</Menu.Item>
        </>
      )}
    </Menu>
  );
}

function code(v: V) {
  const item = (icon: string, shortcut: string, label: string, handler: string) =>
    jsx("Menu.Item", { icon: v.icons ? raw(`<${icon} />`) : undefined, shortcut: v.shortcuts ? shortcut : undefined, onSelect: raw(handler) }, label);
  const body = [
    v.label && `<Menu.Label>${L.fileName}</Menu.Label>`,
    item("EyeIcon", "↵", L.open, "open"),
    item("EditIcon", "F2", L.rename, "rename"),
    item("CopyIcon", "⌘D", L.duplicate, "duplicate"),
    jsx("Menu.Item", { icon: v.icons ? raw("<ShareIcon />") : undefined, disabled: v.disabled, onSelect: raw("share") }, L.share),
    v.sub && jsx("Menu.Sub", {}, [
      jsx("Menu.SubTrigger", { icon: v.icons ? raw("<FolderIcon />") : undefined }, L.move),
      jsx("Menu.SubContent", {}, [
        `<Menu.Item onSelect={() => move("design")}>${L.design}</Menu.Item>`,
        `<Menu.Item onSelect={() => move("marketing")}>${L.marketing}</Menu.Item>`,
      ]),
    ]),
    v.checkbox && `<Menu.Separator />\n<Menu.Label>${L.show}</Menu.Label>\n` + [
      `<Menu.CheckboxItem checked={hidden} onCheckedChange={setHidden}>${L.hiddenFiles}</Menu.CheckboxItem>`,
      `<Menu.CheckboxItem checked={ext} onCheckedChange={setExt}>${L.extensions}</Menu.CheckboxItem>`,
    ].join("\n"),
    v.radio && `<Menu.Separator />\n<Menu.Label>${L.view}</Menu.Label>\n` + jsx("Menu.RadioGroup", { value: raw("view"), onValueChange: raw("setView") }, [
      `<Menu.RadioItem value="list">${L.list}</Menu.RadioItem>`,
      `<Menu.RadioItem value="grid">${L.grid}</Menu.RadioItem>`,
    ]),
    v.danger && "<Menu.Separator />\n" + jsx("Menu.Item", { tone: "danger", icon: v.icons ? raw("<TrashIcon />") : undefined, shortcut: v.shortcuts ? "⌫" : undefined, onSelect: raw("remove") }, L.remove),
  ];
  const names = v.trigger === "icon" ? ["IconButton", "Menu"] : ["Button", "Menu"];
  return snippet(names, dirCode(v.rtl, jsx("Menu", {
    side: unless(v.side, "bottom"),
    align: unless(v.align, "start"),
    sideOffset: unless(v.sideOffset, 8),
    arrow: v.arrow,
    trigger: raw(v.trigger === "icon" ? `<IconButton label="${L.fileActions}" icon={<MoreIcon />} />` : `<Button variant="secondary">${L.file}<Menu.Chevron /></Button>`),
  }, body)));
}

const SORTS = [
  { value: "updated", label: tr("최근 수정순", "Last modified") },
  { value: "created", label: tr("만든 날짜순", "Date created") },
  { value: "name", label: tr("이름순", "Name") },
  { value: "due", label: tr("마감 임박순", "Due soonest") },
];

const V_ = {
  sortBy: tr("정렬 기준", "Sort by"),
  order: tr("방향", "Order"),
  asc: tr("오름차순", "Ascending"),
  desc: tr("내림차순", "Descending"),
  view: tr("보기", "View"),
  columns: tr("열", "Columns"),
  owner: tr("담당자", "Owner"),
  updated: tr("수정한 날", "Last modified"),
  size: tr("크기", "Size"),
  density: tr("밀도", "Density"),
  comfortable: tr("보통", "Comfortable"),
  compact: tr("좁게", "Compact"),
  reset: tr("기본값으로", "Reset to default"),
};

function SortMenu() {
  const [sort, setSort] = useState("updated");
  const [desc, setDesc] = useState("desc");
  return (
    <Menu trigger={<Button variant="secondary" size="sm">{SORTS.find((s) => s.value === sort)!.label}<Menu.Chevron /></Button>}>
      <Menu.Label>{V_.sortBy}</Menu.Label>
      <Menu.RadioGroup value={sort} onValueChange={setSort}>
        {SORTS.map((s) => <Menu.RadioItem key={s.value} value={s.value}>{s.label}</Menu.RadioItem>)}
      </Menu.RadioGroup>
      <Menu.Separator />
      <Menu.Label>{V_.order}</Menu.Label>
      <Menu.RadioGroup value={desc} onValueChange={setDesc}>
        <Menu.RadioItem value="asc">{V_.asc}</Menu.RadioItem>
        <Menu.RadioItem value="desc">{V_.desc}</Menu.RadioItem>
      </Menu.RadioGroup>
    </Menu>
  );
}

function ViewMenu() {
  const [cols, setCols] = useState({ owner: true, updated: true, size: false });
  const [density, setDensity] = useState("comfortable");
  const toggle = (k: keyof typeof cols) => (on: boolean) => setCols((c) => ({ ...c, [k]: on }));
  return (
    <Menu trigger={<Button variant="secondary" size="sm" icon={I.layout}>{V_.view}<Menu.Chevron /></Button>}>
      <Menu.Label>{V_.columns}</Menu.Label>
      <Menu.CheckboxItem checked={cols.owner} onCheckedChange={toggle("owner")}>{V_.owner}</Menu.CheckboxItem>
      <Menu.CheckboxItem checked={cols.updated} onCheckedChange={toggle("updated")}>{V_.updated}</Menu.CheckboxItem>
      <Menu.CheckboxItem checked={cols.size} onCheckedChange={toggle("size")}>{V_.size}</Menu.CheckboxItem>
      <Menu.Separator />
      <Menu.Sub>
        <Menu.SubTrigger>{V_.density}</Menu.SubTrigger>
        <Menu.SubContent>
          <Menu.RadioGroup value={density} onValueChange={setDensity}>
            <Menu.RadioItem value="comfortable" closeOnSelect={false}>{V_.comfortable}</Menu.RadioItem>
            <Menu.RadioItem value="compact" closeOnSelect={false}>{V_.compact}</Menu.RadioItem>
          </Menu.RadioGroup>
        </Menu.SubContent>
      </Menu.Sub>
      <Menu.Separator />
      <Menu.Item onSelect={() => { setCols({ owner: true, updated: true, size: false }); setDensity("comfortable"); toast(tr("기본 보기로 되돌렸습니다", "Reset to the default view")); }}>{V_.reset}</Menu.Item>
    </Menu>
  );
}

const PROJECT = { title: tr("모바일 앱 2.0", "Mobile app 2.0"), meta: tr("베타 테스트 중 · 팀원 6명", "In beta · 6 members"), actions: tr("프로젝트 동작", "Project actions"), invite: tr("팀원 초대", "Invite members"), archive: tr("보관", "Archive") };
const ACCOUNT = {
  name: tr("김하늘", "Avery Chen"),
  email: tr("haneul@acme.example", "avery@acme.example"),
  profile: tr("내 프로필", "Profile"),
  billing: tr("결제와 요금제", "Billing and plans"),
  settings: tr("설정", "Settings"),
  signOut: tr("로그아웃", "Sign out"),
};

export default function MenuPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("열고 글자를 쳐 보세요. 초성으로도 갑니다(ㅂ → 복제).", "Open it and type a letter to jump (d → Duplicate). Korean items also match by initial consonant.")}
        render={(v) => <Dir rtl={v.rtl}><MenuDemo v={v} /></Dir>}
        code={code}
      />

      <Examples>
        <Example
          title={tr("체크박스 항목과 하위 메뉴", "Checkbox items and a submenu")}
          description={tr("체크박스 항목은 눌러도 메뉴가 닫히지 않습니다. 하위 메뉴는 행에 머물면 열립니다.", "Checkbox items leave the menu open. A submenu opens when you rest on its row.")}
          code={`const [cols, setCols] = useState({ owner: true, updated: true, size: false });
const [density, setDensity] = useState("comfortable");

<Menu trigger={<Button variant="secondary" size="sm" icon={<LayoutIcon />}>${V_.view}<Menu.Chevron /></Button>}>
  <Menu.Label>${V_.columns}</Menu.Label>
  <Menu.CheckboxItem checked={cols.owner} onCheckedChange={(on) => setCols({ ...cols, owner: on })}>${V_.owner}</Menu.CheckboxItem>
  <Menu.CheckboxItem checked={cols.updated} onCheckedChange={(on) => setCols({ ...cols, updated: on })}>${V_.updated}</Menu.CheckboxItem>
  <Menu.CheckboxItem checked={cols.size} onCheckedChange={(on) => setCols({ ...cols, size: on })}>${V_.size}</Menu.CheckboxItem>
  <Menu.Separator />
  <Menu.Sub>
    <Menu.SubTrigger>${V_.density}</Menu.SubTrigger>
    <Menu.SubContent>
      <Menu.RadioGroup value={density} onValueChange={setDensity}>
        <Menu.RadioItem value="comfortable" closeOnSelect={false}>${V_.comfortable}</Menu.RadioItem>
        <Menu.RadioItem value="compact" closeOnSelect={false}>${V_.compact}</Menu.RadioItem>
      </Menu.RadioGroup>
    </Menu.SubContent>
  </Menu.Sub>
  <Menu.Separator />
  <Menu.Item onSelect={resetView}>${V_.reset}</Menu.Item>
</Menu>`}
        >
          <ViewMenu />
        </Example>

        <Example
          title={tr("카드의 더 보기 메뉴", "A card's more menu")}
          description={tr("IconButton 트리거에 align=\"end\".", "An IconButton trigger with align=\"end\".")}
          code={`<Card>
  <Card.Header>
    <div>
      <Card.Title>${PROJECT.title}</Card.Title>
      <Card.Description>${PROJECT.meta}</Card.Description>
    </div>
    <Menu align="end" trigger={<IconButton label="${PROJECT.actions}" icon={<MoreIcon />} />}>
      <Menu.Item icon={<EditIcon />} onSelect={rename}>${L.rename}</Menu.Item>
      <Menu.Item icon={<UsersIcon />} onSelect={invite}>${PROJECT.invite}</Menu.Item>
      <Menu.Item icon={<ArchiveIcon />} onSelect={archive}>${PROJECT.archive}</Menu.Item>
      <Menu.Separator />
      <Menu.Item tone="danger" icon={<TrashIcon />} onSelect={confirmDelete}>${L.remove}</Menu.Item>
    </Menu>
  </Card.Header>
</Card>`}
        >
          <Card className="w-full max-w-sm">
            <Card.Header>
              <div>
                <Card.Title>{PROJECT.title}</Card.Title>
                <Card.Description>{PROJECT.meta}</Card.Description>
              </div>
              <Menu align="end" trigger={<IconButton label={PROJECT.actions} icon={I.more} />}>
                <Menu.Item icon={I.edit} onSelect={say(tr("이름 바꾸기를 시작합니다", "Renaming"))}>{L.rename}</Menu.Item>
                <Menu.Item icon={I.users} onSelect={say(tr("초대 창을 열었습니다", "Opened the invite dialog"))}>{PROJECT.invite}</Menu.Item>
                <Menu.Item icon={I.archive} onSelect={say(tr("보관했습니다", "Archived"))}>{PROJECT.archive}</Menu.Item>
                <Menu.Separator />
                <Menu.Item tone="danger" icon={I.trash} onSelect={say(tr("삭제를 확인합니다", "Confirming delete"))}>{L.remove}</Menu.Item>
              </Menu>
            </Card.Header>
          </Card>
        </Example>

        <Example
          title={tr("정렬 메뉴", "Sort menu")}
          description={tr("Menu.Label이 바로 뒤 RadioGroup의 이름이 됩니다.", "A Menu.Label names the RadioGroup right after it.")}
          code={`const [sort, setSort] = useState("updated");
const [dir, setDir] = useState("desc");

<Menu trigger={<Button variant="secondary" size="sm">{labelOf(sort)}<Menu.Chevron /></Button>}>
  <Menu.Label>${V_.sortBy}</Menu.Label>
  <Menu.RadioGroup value={sort} onValueChange={setSort}>
    {sorts.map((s) => <Menu.RadioItem key={s.value} value={s.value}>{s.label}</Menu.RadioItem>)}
  </Menu.RadioGroup>
  <Menu.Separator />
  <Menu.Label>${V_.order}</Menu.Label>
  <Menu.RadioGroup value={dir} onValueChange={setDir}>
    <Menu.RadioItem value="asc">${V_.asc}</Menu.RadioItem>
    <Menu.RadioItem value="desc">${V_.desc}</Menu.RadioItem>
  </Menu.RadioGroup>
</Menu>`}
        >
          <SortMenu />
        </Example>

        <Example
          title={tr("렌더 함수 트리거: 계정 메뉴", "Render-function trigger: account menu")}
          description={tr("trigger 함수는 받은 props를 직접 만든 버튼에 펼칩니다.", "A trigger function spreads the props it gets onto your own button.")}
          code={`<Menu
  align="end"
  trigger={(props) => (
    <button {...props} className="flex items-center gap-2 rounded-md p-1">
      <Avatar name="${ACCOUNT.name}" size="sm" />
      <span className="text-sm font-medium">${ACCOUNT.name}</span>
      <Menu.Chevron />
    </button>
  )}
>
  <Menu.Label>${ACCOUNT.email}</Menu.Label>
  <Menu.Item icon={<UserIcon />} onSelect={openProfile}>${ACCOUNT.profile}</Menu.Item>
  <Menu.Item icon={<CardIcon />} onSelect={openBilling}>${ACCOUNT.billing}</Menu.Item>
  <Menu.Item icon={<SettingsIcon />} shortcut="⌘," onSelect={openSettings}>${ACCOUNT.settings}</Menu.Item>
  <Menu.Separator />
  <Menu.Item icon={<LogoutIcon />} onSelect={signOut}>${ACCOUNT.signOut}</Menu.Item>
</Menu>`}
        >
          <Menu
            align="end"
            trigger={(props) => (
              <button {...props} type="button" className="flex items-center gap-2 rounded-md p-1">
                <Avatar name={ACCOUNT.name} size="sm" />
                <span className="text-sm font-medium">{ACCOUNT.name}</span>
                <Menu.Chevron />
              </button>
            )}
          >
            <Menu.Label>{ACCOUNT.email}</Menu.Label>
            <Menu.Item icon={I.user} onSelect={say(tr("프로필로 이동합니다", "Opening your profile"))}>{ACCOUNT.profile}</Menu.Item>
            <Menu.Item icon={I.card} onSelect={say(tr("결제 화면으로 이동합니다", "Opening billing"))}>{ACCOUNT.billing}</Menu.Item>
            <Menu.Item icon={I.settings} shortcut="⌘," onSelect={say(tr("설정으로 이동합니다", "Opening settings"))}>{ACCOUNT.settings}</Menu.Item>
            <Menu.Separator />
            <Menu.Item icon={I.logout} onSelect={say(tr("로그아웃했습니다", "Signed out"))}>{ACCOUNT.signOut}</Menu.Item>
          </Menu>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Menu"
          note={tr('네이티브 popover="auto" 패널입니다. 나머지 div 속성은 패널로 가고, 폰에서는 아래 시트로 뜹니다.', 'A native popover="auto" panel. Other div attributes go to the panel; on phones it opens as a bottom sheet.')}
          rows={[
            { name: "trigger", type: "ReactElement | ((props: TriggerProps) => ReactNode)", required: true, description: tr("여는 버튼. 함수면 받은 props를 자기 요소에 펼칩니다.", "The button that opens it. As a function, spread the props it gets onto your element.") },
            { name: "children", type: "ReactNode", required: true, description: "Menu.Item · CheckboxItem · RadioGroup · Sub · Label · Separator." },
            { name: "side", type: '"top" | "bottom" | "start" | "end" | "left" | "right"', default: '"bottom"', description: tr("자리가 모자라면 반대쪽으로 뒤집힙니다. start·end는 RTL에서 뒤바뀝니다.", "Flips when there's no room. start and end swap in RTL.") },
            { name: "align", type: '"start" | "center" | "end"', default: '"start"', description: tr("트리거의 어느 가장자리에 맞출지. 화면 밖이면 안으로 밀립니다.", "Which edge of the trigger to line up with. Pushed back on screen if it would overflow.") },
            { name: "sideOffset", type: "number", default: "8", description: tr("트리거와 패널 사이(px). arrow가 있으면 화살표 끝까지.", "Gap between trigger and panel (px); to the arrow's tip when there is one.") },
            { name: "alignOffset", type: "number", default: "0", description: tr("맞춘 가장자리에서 트리거 안쪽으로 옮기는 거리(px).", "Shift inward from the aligned edge (px).") },
            { name: "arrow", type: "boolean", default: "false", description: tr("트리거 가운데를 가리키는 화살표. 폰 시트에서는 숨습니다.", "An arrow pointing at the trigger's center. Hidden in the phone sheet.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: tr("제어·비제어 열림.", "Controlled or uncontrolled open state.") },
          ]}
        />
        <PropsTable
          title="Menu.Item"
          note={tr("네이티브 <button>의 속성을 받습니다(onSelect 제외). disabled면 건너뜁니다.", "Takes native <button> attributes (except onSelect). Skipped when disabled.")}
          rows={[
            { name: "onSelect", type: "() => void", description: tr("메뉴가 닫히고 포커스가 트리거로 돌아간 뒤 실행됩니다.", "Runs after the menu closes and focus returns to the trigger.") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 아이콘(18px <svg>).", "A leading icon (18px <svg>).") },
            { name: "shortcut", type: "string", description: tr("단축키 표시(\"⌘E\")일 뿐입니다. 폰 시트에서는 숨습니다.", "A shortcut hint (\"⌘E\"), display only. Hidden in the phone sheet.") },
            { name: "tone", type: '"danger"', description: tr("위험한 동작을 붉게.", "Marks a destructive action in red.") },
          ]}
        />
        <PropsTable
          title="Menu.CheckboxItem"
          note={tr("켜고 끄는 행(menuitemcheckbox). 네이티브 <button>의 속성을 받습니다(onSelect 제외).", "A row that toggles (menuitemcheckbox). Takes native <button> attributes (except onSelect).")}
          rows={[
            { name: "checked / defaultChecked", type: "boolean", default: "false", description: tr("켜짐(제어·비제어).", "On state (controlled or uncontrolled).") },
            { name: "onCheckedChange", type: "(checked: boolean) => void", description: tr("누를 때마다.", "Called on each press.") },
            { name: "closeOnSelect", type: "boolean", default: "false", description: tr("누른 뒤 메뉴를 닫을지.", "Whether pressing it closes the menu.") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 아이콘.", "A leading icon.") },
          ]}
        />
        <PropsTable
          title="Menu.RadioGroup · Menu.RadioItem"
          rows={[
            { name: "RadioGroup value / defaultValue", type: "string", description: tr("고른 값(제어·비제어).", "The chosen value (controlled or uncontrolled).") },
            { name: "RadioGroup onValueChange", type: "(value: string) => void", description: tr("항목을 고를 때.", "Called when an item is chosen.") },
            { name: "RadioItem value", type: "string", required: true, description: tr("이 항목의 값(menuitemradio).", "This item's value (menuitemradio).") },
            { name: "RadioItem closeOnSelect", type: "boolean", default: "true", description: tr("고른 뒤 메뉴를 닫을지. false면 체크만 옮기고 열어 둡니다.", "Whether choosing closes the menu. false moves the check and keeps it open.") },
            { name: "RadioItem icon", type: "ReactNode", description: tr("앞쪽 아이콘.", "A leading icon.") },
          ]}
        />
        <PropsTable
          title="Menu.Sub · SubTrigger · SubContent"
          note={tr("Menu.Sub 안에 SubTrigger와 SubContent를 하나씩 둡니다. →로 열고 ←·Esc로 닫습니다(RTL에서는 방향 반대).", "Put one SubTrigger and one SubContent in a Menu.Sub. → opens it; ← or Esc closes it (reversed in RTL).")}
          rows={[
            { name: "Sub children", type: "ReactNode", required: true, description: tr("SubTrigger와 SubContent.", "A SubTrigger and a SubContent.") },
            { name: "SubTrigger icon", type: "ReactNode", description: tr("앞쪽 아이콘. 끝의 화살표는 열리는 쪽을 가리킵니다.", "A leading icon. The trailing arrow points where it opens.") },
            { name: "SubContent backLabel", type: "string", default: tr('"뒤로"', '"Back"'), description: tr("폰 시트 맨 위 '뒤로' 행의 문구.", "The text of the Back row at the top of the phone sheet.") },
            { name: "SubContent children", type: "ReactNode", description: tr("하위 메뉴의 행. 글자 찾기를 따로 합니다.", "The submenu's rows, with their own typeahead.") },
          ]}
        />
        <PropsTable
          title={tr("그 밖의 부품", "Other parts")}
          note={tr("이름 있는 export: MenuItem, MenuCheckboxItem, MenuRadioGroup, MenuRadioItem, MenuSub, MenuSubTrigger, MenuSubContent, MenuLabel, MenuSeparator, MenuChevron.", "Named exports: MenuItem, MenuCheckboxItem, MenuRadioGroup, MenuRadioItem, MenuSub, MenuSubTrigger, MenuSubContent, MenuLabel, MenuSeparator, MenuChevron.")}
          rows={[
            { name: "Menu.Label", type: "ComponentProps<\"div\">", description: tr("구역 제목. 바로 뒤의 RadioGroup 이름이 됩니다.", "A section heading. Names the RadioGroup right after it.") },
            { name: "Menu.Separator", type: "ComponentProps<\"div\">", description: tr("구분선(role=\"separator\").", "A divider (role=\"separator\").") },
            { name: "Menu.Chevron", type: "ComponentProps<\"svg\">", description: tr("트리거 안의 꺾쇠. 메뉴가 열리면 뒤집힙니다.", "The chevron inside a trigger. Flips while the menu is open.") },
          ]}
        />
      </Props>
    </>
  );
}
