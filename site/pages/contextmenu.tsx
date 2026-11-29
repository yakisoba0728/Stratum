import { useState } from "react";
import { ContextMenu, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  label: ctl.text("label(메뉴 이름)", "바로 가기 메뉴"),
  icons: ctl.bool("항목 icon", true),
  shortcuts: ctl.bool("항목 shortcut", true),
  heading: ctl.bool("ContextMenu.Label", true),
  checkbox: ctl.bool("ContextMenu.CheckboxItem", false, { description: "토글해도 메뉴가 열려 있습니다." }),
  sub: ctl.bool("ContextMenu.Sub (하위 메뉴)", true),
  danger: ctl.bool('tone="danger" 항목', true),
  rtl: { ...rtlControl, description: "RTL에서는 누른 곳 왼쪽으로 열립니다." },
};
type V = Values<typeof controls>;

const say = (what: string) => () => toast(what);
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
          <span>여기를 오른쪽 클릭하거나 길게 누르세요.</span>
          <span>키보드: 포커스한 뒤 Shift+F10</span>
        </div>
      }
    >
      {v.heading && <ContextMenu.Label>시안_v3.fig</ContextMenu.Label>}
      <ContextMenu.Item icon={v.icons ? I.eye : undefined} shortcut={v.shortcuts ? "↵" : undefined} onSelect={say("열었습니다")}>열기</ContextMenu.Item>
      <ContextMenu.Item icon={v.icons ? I.edit : undefined} shortcut={v.shortcuts ? "F2" : undefined} onSelect={say("이름 바꾸기를 시작합니다")}>이름 바꾸기</ContextMenu.Item>
      <ContextMenu.Item icon={v.icons ? I.copy : undefined} shortcut={v.shortcuts ? "⌘D" : undefined} onSelect={say("복제했습니다")}>복제</ContextMenu.Item>
      <ContextMenu.Item icon={v.icons ? I.download : undefined} onSelect={say("내려받는 중입니다")}>내려받기</ContextMenu.Item>
      {v.sub && (
        <ContextMenu.Sub>
          <ContextMenu.SubTrigger icon={v.icons ? I.share : undefined}>공유</ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Item icon={v.icons ? I.link : undefined} onSelect={say("링크를 복사했습니다")}>링크 복사</ContextMenu.Item>
            <ContextMenu.Item icon={v.icons ? I.mail : undefined} onSelect={say("메일 창을 열었습니다")}>메일로 보내기</ContextMenu.Item>
            <ContextMenu.Item icon={v.icons ? I.users : undefined} onSelect={say("초대 창을 열었습니다")}>팀원 초대</ContextMenu.Item>
          </ContextMenu.SubContent>
        </ContextMenu.Sub>
      )}
      {v.checkbox && (
        <>
          <ContextMenu.Separator />
          <ContextMenu.CheckboxItem checked={grid} onCheckedChange={setGrid}>격자 보기</ContextMenu.CheckboxItem>
          <ContextMenu.CheckboxItem checked={rulers} onCheckedChange={setRulers}>눈금자</ContextMenu.CheckboxItem>
        </>
      )}
      {v.danger && (
        <>
          <ContextMenu.Separator />
          <ContextMenu.Item tone="danger" icon={v.icons ? I.trash : undefined} shortcut={v.shortcuts ? "⌫" : undefined} onSelect={say("휴지통으로 옮겼습니다")}>삭제</ContextMenu.Item>
        </>
      )}
    </ContextMenu>
  );
}

function code(v: V) {
  const item = (icon: string, shortcut: string | undefined, label: string, handler: string, extra: { tone?: string } = {}) =>
    jsx("ContextMenu.Item", { tone: extra.tone, icon: v.icons ? raw(`<${icon} />`) : undefined, shortcut: v.shortcuts ? shortcut : undefined, onSelect: raw(handler) }, label);
  return snippet(["ContextMenu"], dirCode(v.rtl, jsx("ContextMenu", {
    label: unless(v.label, "바로 가기 메뉴"),
    trigger: raw('<div tabIndex={0} className="rounded-lg border border-dashed p-8">여기를 오른쪽 클릭</div>'),
  }, [
    v.heading && "<ContextMenu.Label>시안_v3.fig</ContextMenu.Label>",
    item("EyeIcon", "↵", "열기", "open"),
    item("EditIcon", "F2", "이름 바꾸기", "rename"),
    item("CopyIcon", "⌘D", "복제", "duplicate"),
    item("DownloadIcon", undefined, "내려받기", "download"),
    v.sub && jsx("ContextMenu.Sub", {}, [
      jsx("ContextMenu.SubTrigger", { icon: v.icons ? raw("<ShareIcon />") : undefined }, "공유"),
      jsx("ContextMenu.SubContent", {}, [
        item("LinkIcon", undefined, "링크 복사", "copyLink"),
        item("MailIcon", undefined, "메일로 보내기", "sendMail"),
      ]),
    ]),
    v.checkbox && [
      "<ContextMenu.Separator />",
      "<ContextMenu.CheckboxItem checked={grid} onCheckedChange={setGrid}>격자 보기</ContextMenu.CheckboxItem>",
      "<ContextMenu.CheckboxItem checked={rulers} onCheckedChange={setRulers}>눈금자</ContextMenu.CheckboxItem>",
    ].join("\n"),
    v.danger && "<ContextMenu.Separator />\n" + item("TrashIcon", "⌫", "삭제", "remove", { tone: "danger" }),
  ])));
}

const FILES = [
  { name: "회의록_1121.md", size: "4 KB", owner: "박서준" },
  { name: "요구사항.pdf", size: "820 KB", owner: "이도윤" },
  { name: "시안_v3.fig", size: "12.4 MB", owner: "김하늘" },
];

function FileList() {
  const [starred, setStarred] = useState<string[]>([]);
  return (
    <ul className="grid w-full max-w-md overflow-hidden rounded-lg bg-surface ring list-none divide-y">
      {FILES.map((f) => (
        <li key={f.name}>
          <ContextMenu
            label={`${f.name} 메뉴`}
            trigger={
              <div tabIndex={0} className="flex items-center gap-3 px-4 py-3">
                <span className="flex-none text-text-hint" style={{ width: 18, height: 18 }}>{starred.includes(f.name) ? I.star : I.file}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.name}</span>
                <span className="text-xs text-text-hint">{f.size} · {f.owner}</span>
              </div>
            }
          >
            <ContextMenu.Label>{f.name}</ContextMenu.Label>
            <ContextMenu.Item icon={I.eye} onSelect={say(`${f.name}을(를) 열었습니다`)}>열기</ContextMenu.Item>
            <ContextMenu.Item icon={I.star} onSelect={() => setStarred((s) => (s.includes(f.name) ? s.filter((n) => n !== f.name) : [...s, f.name]))}>
              {starred.includes(f.name) ? "별표 해제" : "별표"}
            </ContextMenu.Item>
            <ContextMenu.Item icon={I.link} onSelect={say("링크를 복사했습니다")}>링크 복사</ContextMenu.Item>
            <ContextMenu.Separator />
            <ContextMenu.Item tone="danger" icon={I.trash} onSelect={say(`${f.name}을(를) 휴지통으로 옮겼습니다`)}>삭제</ContextMenu.Item>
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
      label="보드 메뉴"
      trigger={
        <div tabIndex={0} className={AREA}>
          <span className="font-medium text-text">2027 로드맵 보드</span>
          <span>배율: {{ fit: "화면에 맞춤", "100": "100%", "200": "200%" }[zoom]}</span>
        </div>
      }
    >
      <ContextMenu.Item icon={I.plus} shortcut="N" onSelect={say("메모를 붙였습니다")}>메모 추가</ContextMenu.Item>
      <ContextMenu.Item icon={I.upload} onSelect={say("이미지를 고르세요")}>이미지 올리기</ContextMenu.Item>
      <ContextMenu.Separator />
      <ContextMenu.Label>배율</ContextMenu.Label>
      <ContextMenu.RadioGroup value={zoom} onValueChange={setZoom}>
        <ContextMenu.RadioItem value="fit">화면에 맞춤</ContextMenu.RadioItem>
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
        description="Menu와 같은 메뉴(행, 키보드, 초성 찾기)를 포인터 위치에 엽니다. 화면 가장자리에서는 위·왼쪽으로 뒤집히고(RTL에서는 왼쪽으로 열고 오른쪽으로 뒤집힘), 폰에서는 아래 시트입니다. 체크박스 항목과 하위 메뉴도 Menu의 것을 그대로 씁니다."
        render={(v) => <Dir rtl={v.rtl}><Demo v={v} /></Dir>}
        code={code}
      />

      <Examples>
        <Example
          title="파일 목록의 행마다 메뉴"
          description="행마다 ContextMenu를 두고 label로 어떤 파일의 메뉴인지 알려 줍니다. 행에 tabIndex={0}을 주면 Shift+F10·메뉴 키로도 열립니다."
          code={`<ul className="grid divide-y rounded-lg bg-surface ring">
  {files.map((f) => (
    <li key={f.id}>
      <ContextMenu
        label={\`\${f.name} 메뉴\`}
        trigger={<div tabIndex={0} className="flex items-center gap-3 px-4 py-3">{f.name}</div>}
      >
        <ContextMenu.Label>{f.name}</ContextMenu.Label>
        <ContextMenu.Item icon={<EyeIcon />} onSelect={() => open(f)}>열기</ContextMenu.Item>
        <ContextMenu.Item icon={<StarIcon />} onSelect={() => toggleStar(f)}>별표</ContextMenu.Item>
        <ContextMenu.Item icon={<LinkIcon />} onSelect={() => copyLink(f)}>링크 복사</ContextMenu.Item>
        <ContextMenu.Separator />
        <ContextMenu.Item tone="danger" icon={<TrashIcon />} onSelect={() => remove(f)}>삭제</ContextMenu.Item>
      </ContextMenu>
    </li>
  ))}
</ul>`}
        >
          <FileList />
        </Example>

        <Example
          title="캔버스 메뉴와 라디오 항목"
          description="Menu와 부품이 같아 RadioGroup·Label도 그대로 씁니다."
          code={`const [zoom, setZoom] = useState("fit");

<ContextMenu label="보드 메뉴" trigger={<div tabIndex={0} className="board">…</div>}>
  <ContextMenu.Item icon={<PlusIcon />} shortcut="N" onSelect={addNote}>메모 추가</ContextMenu.Item>
  <ContextMenu.Item icon={<UploadIcon />} onSelect={uploadImage}>이미지 올리기</ContextMenu.Item>
  <ContextMenu.Separator />
  <ContextMenu.Label>배율</ContextMenu.Label>
  <ContextMenu.RadioGroup value={zoom} onValueChange={setZoom}>
    <ContextMenu.RadioItem value="fit">화면에 맞춤</ContextMenu.RadioItem>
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
          note="Menu의 props(open·defaultOpen·onOpenChange, div 속성)를 받고 trigger의 뜻만 다르며 align은 없습니다(늘 누른 곳에서 엽니다). 부품은 Menu와 같습니다: ContextMenu.Item·Label·Separator·RadioGroup·RadioItem·CheckboxItem·Sub·SubTrigger·SubContent(이름 있는 export ContextMenuItem, ContextMenuCheckboxItem, ContextMenuSub 등). 각 부품의 props는 Menu 페이지에 있습니다."
          rows={[
            { name: "trigger", type: "ReactElement", required: true, description: "오른쪽 클릭·길게 누르기·Shift+F10·메뉴 키에 답하는 영역. ref를 받는 요소 하나이고 자기 핸들러도 실행됩니다. contextmenu에서 preventDefault하면 브라우저 메뉴가 뜹니다." },
            { name: "label", type: "string", default: '"바로 가기 메뉴"', description: "메뉴의 접근 가능한 이름." },
            { name: "children", type: "ReactNode", required: true, description: "ContextMenu.Item 등 메뉴 행." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", description: "열림 상태 알림·제어." },
          ]}
        />
      </Props>
    </>
  );
}
