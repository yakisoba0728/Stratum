import { useState } from "react";
import { ContextMenu, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const MENU_LABEL = tr("바로 가기 메뉴", "Context menu");
const FILE = tr("시안_v3.fig", "mockup_v3.fig");
const T = {
  open: tr("열기", "Open"),
  rename: tr("이름 바꾸기", "Rename"),
  duplicate: tr("복제", "Duplicate"),
  download: tr("내려받기", "Download"),
  share: tr("공유", "Share"),
  copyLink: tr("링크 복사", "Copy link"),
  mail: tr("메일로 보내기", "Send by email"),
  invite: tr("팀원 초대", "Invite teammates"),
  grid: tr("격자 보기", "Show grid"),
  rulers: tr("눈금자", "Rulers"),
  remove: tr("삭제", "Delete"),
  star: tr("별표", "Star"),
  boardMenu: tr("보드 메뉴", "Board menu"),
  addNote: tr("메모 추가", "Add note"),
  uploadImage: tr("이미지 올리기", "Upload image"),
  zoom: tr("배율", "Zoom"),
  fit: tr("화면에 맞춤", "Fit to screen"),
};

const controls = {
  label: ctl.text(tr("label(메뉴 이름)", "label (menu name)"), MENU_LABEL),
  icons: ctl.bool(tr("항목 icon", "Item icon"), true),
  shortcuts: ctl.bool(tr("항목 shortcut", "Item shortcut"), true),
  heading: ctl.bool("ContextMenu.Label", true),
  checkbox: ctl.bool("ContextMenu.CheckboxItem", false, { description: tr("토글해도 메뉴가 열려 있습니다.", "The menu stays open when toggled.") }),
  sub: ctl.bool(tr("ContextMenu.Sub (하위 메뉴)", "ContextMenu.Sub (submenu)"), true),
  danger: ctl.bool(tr('tone="danger" 항목', 'tone="danger" item'), true),
  rtl: { ...rtlControl, description: tr("RTL에서는 누른 곳 왼쪽으로 열립니다.", "In RTL it opens to the left of the pointer.") },
};
type V = Values<typeof controls>;

const say = (what: string) => () => toast(what);
const LINK_COPIED = tr("링크를 복사했습니다", "Link copied");
const AREA = "flex w-full max-w-md flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-surface p-8 text-center text-sm text-text-hint";

function Demo({ v }: { v: V }) {
  const [grid, setGrid] = useState(true);
  const [rulers, setRulers] = useState(false);
  return (
    <ContextMenu
      label={v.label || undefined}
      trigger={
        <div tabIndex={0} className={AREA}>
          <span className="text-accent" style={{ width: 24, height: 24 }}>{I.pointer}</span>
          <span>{tr("여기를 오른쪽 클릭하거나 길게 누르세요.", "Right-click or long-press here.")}</span>
          <span>{tr("키보드: 포커스한 뒤 Shift+F10", "Keyboard: focus, then Shift+F10")}</span>
        </div>
      }
    >
      {v.heading && <ContextMenu.Label>{FILE}</ContextMenu.Label>}
      <ContextMenu.Item icon={v.icons ? I.eye : undefined} shortcut={v.shortcuts ? "↵" : undefined} onSelect={say(tr("열었습니다", "Opened"))}>{T.open}</ContextMenu.Item>
      <ContextMenu.Item icon={v.icons ? I.edit : undefined} shortcut={v.shortcuts ? "F2" : undefined} onSelect={say(tr("이름 바꾸기를 시작합니다", "Renaming"))}>{T.rename}</ContextMenu.Item>
      <ContextMenu.Item icon={v.icons ? I.copy : undefined} shortcut={v.shortcuts ? "⌘D" : undefined} onSelect={say(tr("복제했습니다", "Duplicated"))}>{T.duplicate}</ContextMenu.Item>
      <ContextMenu.Item icon={v.icons ? I.download : undefined} onSelect={say(tr("내려받는 중입니다", "Downloading"))}>{T.download}</ContextMenu.Item>
      {v.sub && (
        <ContextMenu.Sub>
          <ContextMenu.SubTrigger icon={v.icons ? I.share : undefined}>{T.share}</ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Item icon={v.icons ? I.link : undefined} onSelect={say(LINK_COPIED)}>{T.copyLink}</ContextMenu.Item>
            <ContextMenu.Item icon={v.icons ? I.mail : undefined} onSelect={say(tr("메일 창을 열었습니다", "Opened a new email"))}>{T.mail}</ContextMenu.Item>
            <ContextMenu.Item icon={v.icons ? I.users : undefined} onSelect={say(tr("초대 창을 열었습니다", "Opened the invite dialog"))}>{T.invite}</ContextMenu.Item>
          </ContextMenu.SubContent>
        </ContextMenu.Sub>
      )}
      {v.checkbox && (
        <>
          <ContextMenu.Separator />
          <ContextMenu.CheckboxItem checked={grid} onCheckedChange={setGrid}>{T.grid}</ContextMenu.CheckboxItem>
          <ContextMenu.CheckboxItem checked={rulers} onCheckedChange={setRulers}>{T.rulers}</ContextMenu.CheckboxItem>
        </>
      )}
      {v.danger && (
        <>
          <ContextMenu.Separator />
          <ContextMenu.Item tone="danger" icon={v.icons ? I.trash : undefined} shortcut={v.shortcuts ? "⌫" : undefined} onSelect={say(tr("휴지통으로 옮겼습니다", "Moved to trash"))}>{T.remove}</ContextMenu.Item>
        </>
      )}
    </ContextMenu>
  );
}

function code(v: V) {
  const item = (icon: string, shortcut: string | undefined, label: string, handler: string, extra: { tone?: string } = {}) =>
    jsx("ContextMenu.Item", { tone: extra.tone, icon: v.icons ? raw(`<${icon} />`) : undefined, shortcut: v.shortcuts ? shortcut : undefined, onSelect: raw(handler) }, label);
  return snippet(["ContextMenu"], dirCode(v.rtl, jsx("ContextMenu", {
    label: unless(v.label, MENU_LABEL),
    trigger: raw(`<div tabIndex={0} className="rounded-lg border border-dashed p-8">${tr("여기를 오른쪽 클릭", "Right-click here")}</div>`),
  }, [
    v.heading && `<ContextMenu.Label>${FILE}</ContextMenu.Label>`,
    item("EyeIcon", "↵", T.open, "open"),
    item("EditIcon", "F2", T.rename, "rename"),
    item("CopyIcon", "⌘D", T.duplicate, "duplicate"),
    item("DownloadIcon", undefined, T.download, "download"),
    v.sub && jsx("ContextMenu.Sub", {}, [
      jsx("ContextMenu.SubTrigger", { icon: v.icons ? raw("<ShareIcon />") : undefined }, T.share),
      jsx("ContextMenu.SubContent", {}, [
        item("LinkIcon", undefined, T.copyLink, "copyLink"),
        item("MailIcon", undefined, T.mail, "sendMail"),
      ]),
    ]),
    v.checkbox && [
      "<ContextMenu.Separator />",
      `<ContextMenu.CheckboxItem checked={grid} onCheckedChange={setGrid}>${T.grid}</ContextMenu.CheckboxItem>`,
      `<ContextMenu.CheckboxItem checked={rulers} onCheckedChange={setRulers}>${T.rulers}</ContextMenu.CheckboxItem>`,
    ].join("\n"),
    v.danger && "<ContextMenu.Separator />\n" + item("TrashIcon", "⌫", T.remove, "remove", { tone: "danger" }),
  ])));
}

const FILES = tr([
  { name: "회의록_1121.md", size: "4 KB", owner: "박서준" },
  { name: "요구사항.pdf", size: "820 KB", owner: "이도윤" },
  { name: "시안_v3.fig", size: "12.4 MB", owner: "김하늘" },
], [
  { name: "meeting-notes_1121.md", size: "4 KB", owner: "Maya Patel" },
  { name: "requirements.pdf", size: "820 KB", owner: "Daniel Park" },
  { name: "mockup_v3.fig", size: "12.4 MB", owner: "Olivia Chen" },
]);

function FileList() {
  const [starred, setStarred] = useState<string[]>([]);
  return (
    <ul className="grid w-full max-w-md overflow-hidden rounded-lg bg-surface ring list-none divide-y">
      {FILES.map((f) => (
        <li key={f.name}>
          <ContextMenu
            label={tr(`${f.name} 메뉴`, `${f.name} menu`)}
            trigger={
              <div tabIndex={0} className="flex items-center gap-3 px-4 py-3">
                <span className="flex-none text-text-hint" style={{ width: 18, height: 18 }}>{starred.includes(f.name) ? I.star : I.file}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.name}</span>
                <span className="text-xs text-text-hint">{f.size} · {f.owner}</span>
              </div>
            }
          >
            <ContextMenu.Label>{f.name}</ContextMenu.Label>
            <ContextMenu.Item icon={I.eye} onSelect={say(tr(`${f.name}을(를) 열었습니다`, `Opened ${f.name}`))}>{T.open}</ContextMenu.Item>
            <ContextMenu.Item icon={I.star} onSelect={() => setStarred((s) => (s.includes(f.name) ? s.filter((n) => n !== f.name) : [...s, f.name]))}>
              {starred.includes(f.name) ? tr("별표 해제", "Unstar") : T.star}
            </ContextMenu.Item>
            <ContextMenu.Item icon={I.link} onSelect={say(LINK_COPIED)}>{T.copyLink}</ContextMenu.Item>
            <ContextMenu.Separator />
            <ContextMenu.Item tone="danger" icon={I.trash} onSelect={say(tr(`${f.name}을(를) 휴지통으로 옮겼습니다`, `Moved ${f.name} to trash`))}>{T.remove}</ContextMenu.Item>
          </ContextMenu>
        </li>
      ))}
    </ul>
  );
}

function Board() {
  const [zoom, setZoom] = useState("fit");
  return (
    <ContextMenu
      label={T.boardMenu}
      trigger={
        <div tabIndex={0} className={AREA}>
          <span className="font-medium text-text">{tr("2027 로드맵 보드", "2027 roadmap board")}</span>
          <span>{T.zoom}: {{ fit: T.fit, "100": "100%", "200": "200%" }[zoom]}</span>
        </div>
      }
    >
      <ContextMenu.Item icon={I.plus} shortcut="N" onSelect={say(tr("메모를 붙였습니다", "Note added"))}>{T.addNote}</ContextMenu.Item>
      <ContextMenu.Item icon={I.upload} onSelect={say(tr("이미지를 고르세요", "Choose an image"))}>{T.uploadImage}</ContextMenu.Item>
      <ContextMenu.Separator />
      <ContextMenu.Label>{T.zoom}</ContextMenu.Label>
      <ContextMenu.RadioGroup value={zoom} onValueChange={setZoom}>
        <ContextMenu.RadioItem value="fit">{T.fit}</ContextMenu.RadioItem>
        <ContextMenu.RadioItem value="100">100%</ContextMenu.RadioItem>
        <ContextMenu.RadioItem value="200">200%</ContextMenu.RadioItem>
      </ContextMenu.RadioGroup>
    </ContextMenu>
  );
}

export default function ContextMenuPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("오른쪽 클릭하거나 길게 눌러 보세요. 폰에서는 아래 시트로.", "Right-click or long-press. On phones it opens as a bottom sheet.")}
        render={(v) => <Dir rtl={v.rtl}><Demo v={v} /></Dir>}
        code={code}
      />

      <Examples>
        <Example
          title={tr("파일 목록의 행마다 메뉴", "A menu on each file row")}
          description={tr("행에 tabIndex={0}을 주면 Shift+F10으로도 열립니다.", "Give rows tabIndex={0} and Shift+F10 opens it too.")}
          code={`<ul className="grid divide-y rounded-lg bg-surface ring">
  {files.map((f) => (
    <li key={f.id}>
      <ContextMenu
        label={\`\${f.name} ${tr("메뉴", "menu")}\`}
        trigger={<div tabIndex={0} className="flex items-center gap-3 px-4 py-3">{f.name}</div>}
      >
        <ContextMenu.Label>{f.name}</ContextMenu.Label>
        <ContextMenu.Item icon={<EyeIcon />} onSelect={() => open(f)}>${T.open}</ContextMenu.Item>
        <ContextMenu.Item icon={<StarIcon />} onSelect={() => toggleStar(f)}>${T.star}</ContextMenu.Item>
        <ContextMenu.Item icon={<LinkIcon />} onSelect={() => copyLink(f)}>${T.copyLink}</ContextMenu.Item>
        <ContextMenu.Separator />
        <ContextMenu.Item tone="danger" icon={<TrashIcon />} onSelect={() => remove(f)}>${T.remove}</ContextMenu.Item>
      </ContextMenu>
    </li>
  ))}
</ul>`}
        >
          <FileList />
        </Example>

        <Example
          title={tr("캔버스 메뉴와 라디오 항목", "Canvas menu with radio items")}
          description={tr("부품은 Menu와 같습니다.", "The parts are the same as Menu's.")}
          code={`const [zoom, setZoom] = useState("fit");

<ContextMenu label="${T.boardMenu}" trigger={<div tabIndex={0} className="board">…</div>}>
  <ContextMenu.Item icon={<PlusIcon />} shortcut="N" onSelect={addNote}>${T.addNote}</ContextMenu.Item>
  <ContextMenu.Item icon={<UploadIcon />} onSelect={uploadImage}>${T.uploadImage}</ContextMenu.Item>
  <ContextMenu.Separator />
  <ContextMenu.Label>${T.zoom}</ContextMenu.Label>
  <ContextMenu.RadioGroup value={zoom} onValueChange={setZoom}>
    <ContextMenu.RadioItem value="fit">${T.fit}</ContextMenu.RadioItem>
    <ContextMenu.RadioItem value="100">100%</ContextMenu.RadioItem>
    <ContextMenu.RadioItem value="200">200%</ContextMenu.RadioItem>
  </ContextMenu.RadioGroup>
</ContextMenu>`}
        >
          <Board />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="ContextMenu"
          note={tr("Menu의 props를 받되 align은 없습니다(늘 누른 곳에서 엽니다). ContextMenu.Item 같은 부품의 props는 Menu 페이지에 있습니다.", "Takes Menu's props except align (it always opens at the pointer). Props of parts like ContextMenu.Item are on the Menu page.")}
          rows={[
            { name: "trigger", type: "ReactElement", required: true, description: tr("메뉴를 여는 영역. ref를 받는 요소 하나. 직접 contextmenu를 preventDefault하면 브라우저 메뉴가 뜹니다.", "The area that opens the menu: a single element that takes a ref. If you preventDefault contextmenu yourself, the browser menu shows.") },
            { name: "label", type: "string", default: tr('"바로 가기 메뉴"', '"Context menu"'), description: tr("메뉴의 접근 가능한 이름.", "Accessible name of the menu.") },
            { name: "children", type: "ReactNode", required: true, description: tr("ContextMenu.Item 등 메뉴 행.", "Menu rows such as ContextMenu.Item.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: tr("열림 상태 제어.", "Controls the open state.") },
          ]}
        />
      </Props>
    </>
  );
}
