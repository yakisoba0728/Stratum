import { useState } from "react";
import { Avatar, Button, Card, IconButton, Menu, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  trigger: ctl.radio("트리거", [{ value: "button", label: "Button + Chevron" }, { value: "icon", label: "IconButton" }], "button"),
  align: ctl.radio("align", ["start", "end"], "start"),
  icons: ctl.bool("항목 icon", true),
  shortcuts: ctl.bool("항목 shortcut", true),
  label: ctl.bool("Menu.Label", false),
  radio: ctl.bool("Menu.RadioGroup", false),
  disabled: ctl.bool("비활성 항목", false),
  danger: ctl.bool('tone="danger" 항목', true),
};
type V = Values<typeof controls>;

const say = (what: string) => () => toast(what);

function MenuDemo({ v }: { v: V }) {
  const [view, setView] = useState("list");
  return (
    <Menu
      align={v.align}
      trigger={v.trigger === "icon" ? <IconButton label="파일 동작" icon={I.more} /> : <Button variant="secondary">파일<Menu.Chevron /></Button>}
    >
      {v.label && <Menu.Label>시안_v3.fig</Menu.Label>}
      <Menu.Item icon={v.icons ? I.eye : undefined} shortcut={v.shortcuts ? "↵" : undefined} onSelect={say("열었습니다")}>열기</Menu.Item>
      <Menu.Item icon={v.icons ? I.edit : undefined} shortcut={v.shortcuts ? "F2" : undefined} onSelect={say("이름 바꾸기를 시작합니다")}>이름 바꾸기</Menu.Item>
      <Menu.Item icon={v.icons ? I.copy : undefined} shortcut={v.shortcuts ? "⌘D" : undefined} onSelect={say("복제했습니다")}>복제</Menu.Item>
      <Menu.Item icon={v.icons ? I.share : undefined} disabled={v.disabled} onSelect={say("공유 창을 열었습니다")}>공유</Menu.Item>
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
    v.radio && "<Menu.Separator />\n<Menu.Label>보기</Menu.Label>\n" + jsx("Menu.RadioGroup", { value: raw("view"), onValueChange: raw("setView") }, [
      '<Menu.RadioItem value="list">목록</Menu.RadioItem>',
      '<Menu.RadioItem value="grid">격자</Menu.RadioItem>',
    ]),
    v.danger && "<Menu.Separator />\n" + jsx("Menu.Item", { tone: "danger", icon: v.icons ? raw("<TrashIcon />") : undefined, shortcut: v.shortcuts ? "⌫" : undefined, onSelect: raw("remove") }, "삭제"),
  ];
  const names = v.trigger === "icon" ? ["IconButton", "Menu"] : ["Button", "Menu"];
  return snippet(names, jsx("Menu", {
    align: unless(v.align, "start"),
    trigger: raw(v.trigger === "icon" ? '<IconButton label="파일 동작" icon={<MoreIcon />} />' : '<Button variant="secondary">파일<Menu.Chevron /></Button>'),
  }, body));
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

export default function MenuPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="열고 ↑/↓·Home/End로 움직이거나, 글자(한글 초성 포함, 예: ㅂ → 복제)를 쳐서 바로 가 보세요. 고르면 강조가 깜박인 뒤 닫히고 포커스가 트리거로 돌아옵니다."
        render={(v) => <MenuDemo v={v} />}
        code={code}
      />

      <Examples>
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
            { name: "children", type: "ReactNode", required: true, description: "Menu.Item·Label·Separator·RadioGroup." },
            { name: "align", type: '"start" | "end"', default: '"start"', description: "트리거의 어느 가장자리에 맞출지." },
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
          title="Menu.RadioGroup · Menu.RadioItem"
          rows={[
            { name: "RadioGroup value / defaultValue", type: "string", description: "고른 값(제어·비제어)." },
            { name: "RadioGroup onValueChange", type: "(value: string) => void", description: "항목을 고를 때." },
            { name: "RadioItem value", type: "string", required: true, description: "이 항목의 값. 고르면 체크 표시가 붙습니다(menuitemradio)." },
            { name: "RadioItem icon", type: "ReactNode", description: "앞쪽 아이콘." },
          ]}
        />
        <PropsTable
          title="그 밖의 부품"
          note="이름 있는 export: MenuItem, MenuLabel, MenuSeparator, MenuRadioGroup, MenuRadioItem, MenuChevron."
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
