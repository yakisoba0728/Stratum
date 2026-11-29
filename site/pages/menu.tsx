import { useState } from "react";
import { Avatar, Button, Card, IconButton, Menu, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  trigger: ctl.radio("트리거", [{ value: "button", label: "Button + Chevron" }, { value: "icon", label: "IconButton" }], "button"),
  side: ctl.select("side", ["bottom", "top", "start", "end", "left", "right"], "bottom", { description: "자리가 모자라면 반대쪽으로 뒤집힙니다." }),
  align: ctl.radio("align", ["start", "center", "end"], "start"),
  sideOffset: ctl.number("sideOffset", 8, { min: 0, max: 32, description: "트리거와 패널 사이(px)." }),
  arrow: ctl.bool("arrow", false, { description: "트리거 가운데를 가리키는 화살표. 폰 시트에서는 숨습니다." }),
  icons: ctl.bool("항목 icon", true),
  shortcuts: ctl.bool("항목 shortcut", true),
  label: ctl.bool("Menu.Label", false),
  radio: ctl.bool("Menu.RadioGroup", false),
  checkbox: ctl.bool("Menu.CheckboxItem", false, { description: "토글해도 메뉴가 열려 있습니다." }),
  sub: ctl.bool("Menu.Sub (하위 메뉴)", true),
  disabled: ctl.bool("비활성 항목", false),
  danger: ctl.bool('tone="danger" 항목', true),
  rtl: rtlControl,
};
type V = Values<typeof controls>;

const say = (what: string) => () => toast(what);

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
      trigger={v.trigger === "icon" ? <IconButton label="파일 동작" icon={I.more} /> : <Button variant="secondary">파일<Menu.Chevron /></Button>}
    >
      {v.label && <Menu.Label>시안_v3.fig</Menu.Label>}
      <Menu.Item icon={v.icons ? I.eye : undefined} shortcut={v.shortcuts ? "↵" : undefined} onSelect={say("열었습니다")}>열기</Menu.Item>
      <Menu.Item icon={v.icons ? I.edit : undefined} shortcut={v.shortcuts ? "F2" : undefined} onSelect={say("이름 바꾸기를 시작합니다")}>이름 바꾸기</Menu.Item>
      <Menu.Item icon={v.icons ? I.copy : undefined} shortcut={v.shortcuts ? "⌘D" : undefined} onSelect={say("복제했습니다")}>복제</Menu.Item>
      <Menu.Item icon={v.icons ? I.share : undefined} disabled={v.disabled} onSelect={say("공유 창을 열었습니다")}>공유</Menu.Item>
      {v.sub && (
        <Menu.Sub>
          <Menu.SubTrigger icon={v.icons ? I.folder : undefined}>이동</Menu.SubTrigger>
          <Menu.SubContent>
            <Menu.Item onSelect={say("디자인 폴더로 옮겼습니다")}>디자인</Menu.Item>
            <Menu.Item onSelect={say("마케팅 폴더로 옮겼습니다")}>마케팅</Menu.Item>
            <Menu.Sub>
              <Menu.SubTrigger>보관함</Menu.SubTrigger>
              <Menu.SubContent>
                <Menu.Item onSelect={say("2025년 보관함으로 옮겼습니다")}>2025년</Menu.Item>
                <Menu.Item onSelect={say("2024년 보관함으로 옮겼습니다")}>2024년</Menu.Item>
              </Menu.SubContent>
            </Menu.Sub>
          </Menu.SubContent>
        </Menu.Sub>
      )}
      {v.checkbox && (
        <>
          <Menu.Separator />
          <Menu.Label>표시</Menu.Label>
          <Menu.CheckboxItem checked={hidden} onCheckedChange={setHidden}>숨김 파일</Menu.CheckboxItem>
          <Menu.CheckboxItem checked={ext} onCheckedChange={setExt}>확장자</Menu.CheckboxItem>
        </>
      )}
      {v.radio && (
        <>
          <Menu.Separator />
          <Menu.Label>보기</Menu.Label>
          <Menu.RadioGroup value={view} onValueChange={(next) => { setView(next); toast(`${next === "list" ? "목록" : "격자"} 보기로 바꿨습니다`); }}>
            <Menu.RadioItem value="list">목록</Menu.RadioItem>
            <Menu.RadioItem value="grid">격자</Menu.RadioItem>
          </Menu.RadioGroup>
        </>
      )}
      {v.danger && (
        <>
          <Menu.Separator />
          <Menu.Item tone="danger" icon={v.icons ? I.trash : undefined} shortcut={v.shortcuts ? "⌫" : undefined} onSelect={say("휴지통으로 옮겼습니다")}>삭제</Menu.Item>
        </>
      )}
    </Menu>
  );
}

function code(v: V) {
  const item = (icon: string, shortcut: string, label: string, handler: string) =>
    jsx("Menu.Item", { icon: v.icons ? raw(`<${icon} />`) : undefined, shortcut: v.shortcuts ? shortcut : undefined, onSelect: raw(handler) }, label);
  const body = [
    v.label && "<Menu.Label>시안_v3.fig</Menu.Label>",
    item("EyeIcon", "↵", "열기", "open"),
    item("EditIcon", "F2", "이름 바꾸기", "rename"),
    item("CopyIcon", "⌘D", "복제", "duplicate"),
    jsx("Menu.Item", { icon: v.icons ? raw("<ShareIcon />") : undefined, disabled: v.disabled, onSelect: raw("share") }, "공유"),
    v.sub && jsx("Menu.Sub", {}, [
      jsx("Menu.SubTrigger", { icon: v.icons ? raw("<FolderIcon />") : undefined }, "이동"),
      jsx("Menu.SubContent", {}, [
        '<Menu.Item onSelect={() => move("design")}>디자인</Menu.Item>',
        '<Menu.Item onSelect={() => move("marketing")}>마케팅</Menu.Item>',
      ]),
    ]),
    v.checkbox && "<Menu.Separator />\n<Menu.Label>표시</Menu.Label>\n" + [
      '<Menu.CheckboxItem checked={hidden} onCheckedChange={setHidden}>숨김 파일</Menu.CheckboxItem>',
      '<Menu.CheckboxItem checked={ext} onCheckedChange={setExt}>확장자</Menu.CheckboxItem>',
    ].join("\n"),
    v.radio && "<Menu.Separator />\n<Menu.Label>보기</Menu.Label>\n" + jsx("Menu.RadioGroup", { value: raw("view"), onValueChange: raw("setView") }, [
      '<Menu.RadioItem value="list">목록</Menu.RadioItem>',
      '<Menu.RadioItem value="grid">격자</Menu.RadioItem>',
    ]),
    v.danger && "<Menu.Separator />\n" + jsx("Menu.Item", { tone: "danger", icon: v.icons ? raw("<TrashIcon />") : undefined, shortcut: v.shortcuts ? "⌫" : undefined, onSelect: raw("remove") }, "삭제"),
  ];
  const names = v.trigger === "icon" ? ["IconButton", "Menu"] : ["Button", "Menu"];
  return snippet(names, dirCode(v.rtl, jsx("Menu", {
    side: unless(v.side, "bottom"),
    align: unless(v.align, "start"),
    sideOffset: unless(v.sideOffset, 8),
    arrow: v.arrow,
    trigger: raw(v.trigger === "icon" ? '<IconButton label="파일 동작" icon={<MoreIcon />} />' : '<Button variant="secondary">파일<Menu.Chevron /></Button>'),
  }, body)));
}

const SORTS = [
  { value: "updated", label: "최근 수정순" },
  { value: "created", label: "만든 날짜순" },
  { value: "name", label: "이름순" },
  { value: "due", label: "마감 임박순" },
];

function SortMenu() {
  const [sort, setSort] = useState("updated");
  const [desc, setDesc] = useState("desc");
  return (
    <Menu trigger={<Button variant="secondary" size="sm">{SORTS.find((s) => s.value === sort)!.label}<Menu.Chevron /></Button>}>
      <Menu.Label>정렬 기준</Menu.Label>
      <Menu.RadioGroup value={sort} onValueChange={setSort}>
        {SORTS.map((s) => <Menu.RadioItem key={s.value} value={s.value}>{s.label}</Menu.RadioItem>)}
      </Menu.RadioGroup>
      <Menu.Separator />
      <Menu.Label>방향</Menu.Label>
      <Menu.RadioGroup value={desc} onValueChange={setDesc}>
        <Menu.RadioItem value="asc">오름차순</Menu.RadioItem>
        <Menu.RadioItem value="desc">내림차순</Menu.RadioItem>
      </Menu.RadioGroup>
    </Menu>
  );
}

function ViewMenu() {
  const [cols, setCols] = useState({ owner: true, updated: true, size: false });
  const [density, setDensity] = useState("comfortable");
  const toggle = (k: keyof typeof cols) => (on: boolean) => setCols((c) => ({ ...c, [k]: on }));
  return (
    <Menu trigger={<Button variant="secondary" size="sm" icon={I.layout}>보기<Menu.Chevron /></Button>}>
      <Menu.Label>열</Menu.Label>
      <Menu.CheckboxItem checked={cols.owner} onCheckedChange={toggle("owner")}>담당자</Menu.CheckboxItem>
      <Menu.CheckboxItem checked={cols.updated} onCheckedChange={toggle("updated")}>수정한 날</Menu.CheckboxItem>
      <Menu.CheckboxItem checked={cols.size} onCheckedChange={toggle("size")}>크기</Menu.CheckboxItem>
      <Menu.Separator />
      <Menu.Sub>
        <Menu.SubTrigger>밀도</Menu.SubTrigger>
        <Menu.SubContent>
          <Menu.RadioGroup value={density} onValueChange={setDensity}>
            <Menu.RadioItem value="comfortable" closeOnSelect={false}>보통</Menu.RadioItem>
            <Menu.RadioItem value="compact" closeOnSelect={false}>좁게</Menu.RadioItem>
          </Menu.RadioGroup>
        </Menu.SubContent>
      </Menu.Sub>
      <Menu.Separator />
      <Menu.Item onSelect={() => { setCols({ owner: true, updated: true, size: false }); setDensity("comfortable"); toast("기본 보기로 되돌렸습니다"); }}>기본값으로</Menu.Item>
    </Menu>
  );
}

export default function MenuPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="열고 ↑/↓·Home/End로 움직이거나, 글자(한글 초성 포함, 예: ㅂ → 복제)를 쳐서 바로 가 보세요. 고르면 강조가 깜박인 뒤 닫히고 포커스가 트리거로 돌아옵니다. '이동'은 →·Enter로 열고 ←·Esc로 닫는 하위 메뉴입니다(RTL에서는 반대)."
        render={(v) => <Dir rtl={v.rtl}><MenuDemo v={v} /></Dir>}
        code={code}
      />

      <Examples>
        <Example
          title="체크박스 항목과 하위 메뉴"
          description="Menu.CheckboxItem은 menuitemcheckbox라 눌러도 메뉴가 열린 채 남아 여러 개를 이어서 켜고 끕니다(closeOnSelect로 닫게). 하위 메뉴는 Menu.Sub 안에 SubTrigger(이 메뉴의 행)와 SubContent(그 행들)를 둡니다. 행에 머물면 열리고, 대각선으로 옮겨 가도 닫히지 않으며, 폰에서는 '뒤로' 행이 있는 시트입니다. RadioItem의 closeOnSelect={false}는 체크만 옮기고 열어 둡니다."
          code={`const [cols, setCols] = useState({ owner: true, updated: true, size: false });
const [density, setDensity] = useState("comfortable");

<Menu trigger={<Button variant="secondary" size="sm" icon={<LayoutIcon />}>보기<Menu.Chevron /></Button>}>
  <Menu.Label>열</Menu.Label>
  <Menu.CheckboxItem checked={cols.owner} onCheckedChange={(on) => setCols({ ...cols, owner: on })}>담당자</Menu.CheckboxItem>
  <Menu.CheckboxItem checked={cols.updated} onCheckedChange={(on) => setCols({ ...cols, updated: on })}>수정한 날</Menu.CheckboxItem>
  <Menu.CheckboxItem checked={cols.size} onCheckedChange={(on) => setCols({ ...cols, size: on })}>크기</Menu.CheckboxItem>
  <Menu.Separator />
  <Menu.Sub>
    <Menu.SubTrigger>밀도</Menu.SubTrigger>
    <Menu.SubContent>
      <Menu.RadioGroup value={density} onValueChange={setDensity}>
        <Menu.RadioItem value="comfortable" closeOnSelect={false}>보통</Menu.RadioItem>
        <Menu.RadioItem value="compact" closeOnSelect={false}>좁게</Menu.RadioItem>
      </Menu.RadioGroup>
    </Menu.SubContent>
  </Menu.Sub>
  <Menu.Separator />
  <Menu.Item onSelect={resetView}>기본값으로</Menu.Item>
</Menu>`}
        >
          <ViewMenu />
        </Example>

        <Example
          title="카드의 더 보기 메뉴"
          description="IconButton 트리거와 align=&quot;end&quot;로 카드 오른쪽 위에 붙입니다."
          code={`<Card>
  <Card.Header>
    <div>
      <Card.Title>모바일 앱 2.0</Card.Title>
      <Card.Description>베타 테스트 중 · 팀원 6명</Card.Description>
    </div>
    <Menu align="end" trigger={<IconButton label="프로젝트 동작" icon={<MoreIcon />} />}>
      <Menu.Item icon={<EditIcon />} onSelect={rename}>이름 바꾸기</Menu.Item>
      <Menu.Item icon={<UsersIcon />} onSelect={invite}>팀원 초대</Menu.Item>
      <Menu.Item icon={<ArchiveIcon />} onSelect={archive}>보관</Menu.Item>
      <Menu.Separator />
      <Menu.Item tone="danger" icon={<TrashIcon />} onSelect={confirmDelete}>삭제</Menu.Item>
    </Menu>
  </Card.Header>
</Card>`}
        >
          <Card className="w-full max-w-sm">
            <Card.Header>
              <div>
                <Card.Title>모바일 앱 2.0</Card.Title>
                <Card.Description>베타 테스트 중 · 팀원 6명</Card.Description>
              </div>
              <Menu align="end" trigger={<IconButton label="프로젝트 동작" icon={I.more} />}>
                <Menu.Item icon={I.edit} onSelect={say("이름 바꾸기를 시작합니다")}>이름 바꾸기</Menu.Item>
                <Menu.Item icon={I.users} onSelect={say("초대 창을 열었습니다")}>팀원 초대</Menu.Item>
                <Menu.Item icon={I.archive} onSelect={say("보관했습니다")}>보관</Menu.Item>
                <Menu.Separator />
                <Menu.Item tone="danger" icon={I.trash} onSelect={say("삭제를 확인합니다")}>삭제</Menu.Item>
              </Menu>
            </Card.Header>
          </Card>
        </Example>

        <Example
          title="정렬 메뉴"
          description="Menu.Label이 바로 뒤 RadioGroup의 이름이 됩니다. 트리거 문구가 현재 값을 보여 줍니다."
          code={`const [sort, setSort] = useState("updated");
const [dir, setDir] = useState("desc");

<Menu trigger={<Button variant="secondary" size="sm">{labelOf(sort)}<Menu.Chevron /></Button>}>
  <Menu.Label>정렬 기준</Menu.Label>
  <Menu.RadioGroup value={sort} onValueChange={setSort}>
    {sorts.map((s) => <Menu.RadioItem key={s.value} value={s.value}>{s.label}</Menu.RadioItem>)}
  </Menu.RadioGroup>
  <Menu.Separator />
  <Menu.Label>방향</Menu.Label>
  <Menu.RadioGroup value={dir} onValueChange={setDir}>
    <Menu.RadioItem value="asc">오름차순</Menu.RadioItem>
    <Menu.RadioItem value="desc">내림차순</Menu.RadioItem>
  </Menu.RadioGroup>
</Menu>`}
        >
          <SortMenu />
        </Example>

        <Example
          title="렌더 함수 트리거: 계정 메뉴"
          description="trigger에 함수를 주면 받은 props(ref·id·popovertarget·aria-*)를 직접 만든 버튼에 펼칩니다."
          code={`<Menu
  align="end"
  trigger={(props) => (
    <button {...props} className="flex items-center gap-2 rounded-md p-1">
      <Avatar name="김하늘" size="sm" />
      <span className="text-sm font-medium">김하늘</span>
      <Menu.Chevron />
    </button>
  )}
>
  <Menu.Label>haneul@acme.example</Menu.Label>
  <Menu.Item icon={<UserIcon />} onSelect={openProfile}>내 프로필</Menu.Item>
  <Menu.Item icon={<CardIcon />} onSelect={openBilling}>결제와 요금제</Menu.Item>
  <Menu.Item icon={<SettingsIcon />} shortcut="⌘," onSelect={openSettings}>설정</Menu.Item>
  <Menu.Separator />
  <Menu.Item icon={<LogoutIcon />} onSelect={signOut}>로그아웃</Menu.Item>
</Menu>`}
        >
          <Menu
            align="end"
            trigger={(props) => (
              <button {...props} type="button" className="flex items-center gap-2 rounded-md p-1">
                <Avatar name="김하늘" size="sm" />
                <span className="text-sm font-medium">김하늘</span>
                <Menu.Chevron />
              </button>
            )}
          >
            <Menu.Label>haneul@acme.example</Menu.Label>
            <Menu.Item icon={I.user} onSelect={say("프로필로 이동합니다")}>내 프로필</Menu.Item>
            <Menu.Item icon={I.card} onSelect={say("결제 화면으로 이동합니다")}>결제와 요금제</Menu.Item>
            <Menu.Item icon={I.settings} shortcut="⌘," onSelect={say("설정으로 이동합니다")}>설정</Menu.Item>
            <Menu.Separator />
            <Menu.Item icon={I.logout} onSelect={say("로그아웃했습니다")}>로그아웃</Menu.Item>
          </Menu>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Menu"
          note='버튼마다 네이티브 popover="auto" 패널 하나(WAI-ARIA menu 패턴). 다른 div 속성은 패널로 갑니다. 폰에서는 아래 시트로 뜹니다.'
          rows={[
            { name: "trigger", type: "ReactElement | ((props: TriggerProps) => ReactNode)", required: true, description: "여는 버튼. 요소면 props와 ref를 받고, 함수면 받은 props를 자기 요소에 펼칩니다." },
            { name: "children", type: "ReactNode", required: true, description: "Menu.Item·CheckboxItem·RadioGroup·Sub·Label·Separator." },
            { name: "side", type: '"top" | "bottom" | "start" | "end" | "left" | "right"', default: '"bottom"', description: "트리거의 어느 쪽에 열지. 자리가 모자라면 반대쪽으로 뒤집힙니다. start·end는 RTL에서 뒤바뀌고 left·right는 그대로." },
            { name: "align", type: '"start" | "center" | "end"', default: '"start"', description: "트리거의 어느 가장자리(또는 가운데)에 맞출지. 화면 밖으로 나가면 안으로 밀립니다." },
            { name: "sideOffset", type: "number", default: "8", description: "트리거와 패널 사이(px). arrow가 있으면 화살표 끝까지." },
            { name: "alignOffset", type: "number", default: "0", description: "맞춘 가장자리에서 트리거 안쪽으로 옮기는 거리(px)." },
            { name: "arrow", type: "boolean", default: "false", description: "트리거 가운데를 가리키는 작은 화살표. 폰 시트에서는 숨습니다." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: "제어·비제어 열림." },
          ]}
        />
        <PropsTable
          title="Menu.Item"
          note="네이티브 <button>의 속성을 받습니다(onSelect 제외). disabled면 건너뜁니다."
          rows={[
            { name: "onSelect", type: "() => void", description: "메뉴가 닫히고 포커스가 트리거로 돌아간 뒤 실행됩니다." },
            { name: "icon", type: "ReactNode", description: "앞쪽 아이콘(18px <svg>)." },
            { name: "shortcut", type: "string", description: "오른쪽 단축키 표시(\"⌘E\"). 표시만 하며 폰 시트에서는 숨습니다." },
            { name: "tone", type: '"danger"', description: "위험한 동작(삭제 등)을 붉게." },
          ]}
        />
        <PropsTable
          title="Menu.CheckboxItem"
          note="켜고 끄는 행(menuitemcheckbox). 네이티브 <button>의 속성을 받습니다(onSelect 제외)."
          rows={[
            { name: "checked / defaultChecked", type: "boolean", default: "false", description: "켜짐(제어·비제어)." },
            { name: "onCheckedChange", type: "(checked: boolean) => void", description: "누를 때마다." },
            { name: "closeOnSelect", type: "boolean", default: "false", description: "누른 뒤 메뉴를 닫을지. 기본은 열린 채라 여러 개를 이어서 바꿉니다." },
            { name: "icon", type: "ReactNode", description: "앞쪽 아이콘." },
          ]}
        />
        <PropsTable
          title="Menu.RadioGroup · Menu.RadioItem"
          rows={[
            { name: "RadioGroup value / defaultValue", type: "string", description: "고른 값(제어·비제어)." },
            { name: "RadioGroup onValueChange", type: "(value: string) => void", description: "항목을 고를 때." },
            { name: "RadioItem value", type: "string", required: true, description: "이 항목의 값. 고르면 체크 표시가 붙습니다(menuitemradio)." },
            { name: "RadioItem closeOnSelect", type: "boolean", default: "true", description: "고른 뒤 메뉴를 닫을지. false면 체크만 옮기고 열어 둡니다." },
            { name: "RadioItem icon", type: "ReactNode", description: "앞쪽 아이콘." },
          ]}
        />
        <PropsTable
          title="Menu.Sub · SubTrigger · SubContent"
          note="Menu.Sub 안에 SubTrigger와 SubContent를 하나씩 둡니다. 하위 메뉴는 행 옆 끝쪽(RTL에서는 왼쪽)에 열리고 자리가 없으면 반대쪽으로. →(RTL ←)·Enter·Space·클릭·머물기로 열고 ←(RTL →)·Esc로 닫습니다. 하위 메뉴 안에 Sub를 또 둘 수 있습니다."
          rows={[
            { name: "Sub children", type: "ReactNode", required: true, description: "SubTrigger와 SubContent." },
            { name: "SubTrigger icon", type: "ReactNode", description: "앞쪽 아이콘. 끝의 화살표는 하위 메뉴가 열리는 쪽을 가리킵니다(aria-haspopup=\"menu\")." },
            { name: "SubContent backLabel", type: "string", default: '"뒤로"', description: "폰 시트 맨 위 '뒤로' 행의 문구." },
            { name: "SubContent children", type: "ReactNode", description: "하위 메뉴의 행. 강조·키·글자 찾기를 따로 가집니다." },
          ]}
        />
        <PropsTable
          title="그 밖의 부품"
          note="이름 있는 export: MenuItem, MenuCheckboxItem, MenuRadioGroup, MenuRadioItem, MenuSub, MenuSubTrigger, MenuSubContent, MenuLabel, MenuSeparator, MenuChevron."
          rows={[
            { name: "Menu.Label", type: "ComponentProps<\"div\">", description: "구역 제목. 바로 뒤의 RadioGroup 이름이 됩니다." },
            { name: "Menu.Separator", type: "ComponentProps<\"div\">", description: "구분선(role=\"separator\")." },
            { name: "Menu.Chevron", type: "ComponentProps<\"svg\">", description: "트리거 안에 두는 꺾쇠. 메뉴가 열리면(aria-expanded) 뒤집힙니다." },
          ]}
        />
      </Props>
    </>
  );
}
