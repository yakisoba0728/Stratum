import { useState } from "react";
import { Badge, Button, IconButton, Input, Menu, Toggle, ToggleGroup, Toolbar, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { F } from "../lib/format-icons";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  label: ctl.text("aria-label", "문서 서식", { description: "무엇을 다루는 도구 모음인지." }),
  loop: ctl.bool("loop", true, { description: "화살표가 끝에서 처음으로 돌아갑니다." }),
  menu: ctl.bool("메뉴 트리거", true, { when: (v) => v.orientation === "horizontal" }),
  input: ctl.bool("입력란", true, { when: (v) => v.orientation === "horizontal", description: "캐럿이 끝에 닿아야 화살표가 다음 컨트롤로 넘어갑니다." }),
  rtl: rtlControl,
};

const ALIGN = [
  { value: "left", label: "왼쪽 정렬", icon: F.left },
  { value: "center", label: "가운데 정렬", icon: F.center },
  { value: "right", label: "오른쪽 정렬", icon: F.right },
];

function ListActions() {
  const [count, setCount] = useState(3);
  return (
    <Toolbar aria-label="선택한 파일 동작" className="w-full max-w-xl">
      <Badge tone="accent">{count}개 선택</Badge>
      <Toolbar.Separator />
      <Toolbar.Group aria-label="파일">
        <Button size="sm" variant="transparent" icon={I.download} onClick={() => toast(`${count}개를 내려받습니다`)}>내려받기</Button>
        <Button size="sm" variant="transparent" icon={I.share}>공유</Button>
      </Toolbar.Group>
      <Menu trigger={<IconButton label="더 보기" icon={I.more} />}>
        <Menu.Item icon={I.archive}>보관</Menu.Item>
        <Menu.Item icon={I.folder}>이동…</Menu.Item>
        <Menu.Separator />
        <Menu.Item icon={I.trash} tone="danger" onSelect={() => setCount(0)}>삭제</Menu.Item>
      </Menu>
      <Button size="sm" variant="secondary" style={{ marginInlineStart: "auto" }} disabled={!count} onClick={() => setCount(0)}>선택 해제</Button>
    </Toolbar>
  );
}

export default function ToolbarPage() {
  return (
    <>
      <Playground
        controls={controls}
        description="Tab으로 도구 모음에 들어가 화살표·Home/End로 오가 보세요. 다시 Tab하면 빠져나가고, 돌아오면 마지막에 쓴 컨트롤에 놓입니다."
        render={(v) => {
          const vertical = v.orientation === "vertical";
          return (
            <Dir rtl={v.rtl}>
              <Toolbar aria-label={v.label || undefined} orientation={v.orientation} loop={v.loop} className={vertical ? undefined : "w-full max-w-2xl"}>
                <Toolbar.Group aria-label="되돌리기">
                  <IconButton icon={F.undo} label="실행 취소" />
                  <IconButton icon={F.redo} label="다시 실행" disabled />
                </Toolbar.Group>
                <Toolbar.Separator />
                <ToggleGroup type="multiple" aria-label="글자 모양" defaultValue={["bold"]} orientation={v.orientation}>
                  <ToggleGroup.Item value="bold" icon={F.bold} label="굵게" />
                  <ToggleGroup.Item value="italic" icon={F.italic} label="기울임" />
                  <ToggleGroup.Item value="underline" icon={F.underline} label="밑줄" />
                </ToggleGroup>
                <Toolbar.Separator />
                <ToggleGroup type="single" aria-label="문단 정렬" defaultValue="left" orientation={v.orientation}>
                  {ALIGN.map((a) => <ToggleGroup.Item key={a.value} value={a.value} icon={a.icon} label={a.label} />)}
                </ToggleGroup>
                {!vertical && <Toolbar.Separator />}
                {!vertical && <Toggle icon={I.link} label="링크" />}
                {!vertical && v.menu && (
                  <Menu trigger={<Button variant="transparent" size="sm">글꼴<Menu.Chevron /></Button>}>
                    <Menu.Item>Pretendard</Menu.Item>
                    <Menu.Item>고정폭</Menu.Item>
                  </Menu>
                )}
                {!vertical && v.input && <Input size="sm" aria-label="찾기" placeholder="찾기" style={{ width: 120 }} />}
              </Toolbar>
            </Dir>
          );
        }}
        code={(v) => {
          const vertical = v.orientation === "vertical";
          const o = vertical ? { orientation: "vertical" } : {};
          const kids = [
            `<Toolbar.Group aria-label="되돌리기">
  <IconButton icon={<UndoIcon />} label="실행 취소" />
  <IconButton icon={<RedoIcon />} label="다시 실행" disabled />
</Toolbar.Group>`,
            "<Toolbar.Separator />",
            jsx("ToggleGroup", { type: "multiple", "aria-label": "글자 모양", defaultValue: raw('["bold"]'), ...o }, [
              `<ToggleGroup.Item value="bold" icon={<BoldIcon />} label="굵게" />`,
              `<ToggleGroup.Item value="italic" icon={<ItalicIcon />} label="기울임" />`,
              `<ToggleGroup.Item value="underline" icon={<UnderlineIcon />} label="밑줄" />`,
            ]),
            "<Toolbar.Separator />",
            jsx("ToggleGroup", { type: "single", "aria-label": "문단 정렬", defaultValue: "left", ...o }, "…"),
            !vertical && "<Toolbar.Separator />",
            !vertical && `<Toggle icon={<LinkIcon />} label="링크" />`,
            !vertical && v.menu && `<Menu trigger={<Button variant="transparent" size="sm">글꼴<Menu.Chevron /></Button>}>
  <Menu.Item>Pretendard</Menu.Item>
  <Menu.Item>고정폭</Menu.Item>
</Menu>`,
            !vertical && v.input && `<Input size="sm" aria-label="찾기" placeholder="찾기" />`,
          ];
          const names = ["Toolbar", "IconButton", "ToggleGroup", ...(vertical ? [] : ["Toggle"]), ...(!vertical && v.menu ? ["Menu", "Button"] : []), ...(!vertical && v.input ? ["Input"] : [])];
          return snippet(names, dirCode(v.rtl, jsx("Toolbar", {
            "aria-label": unless(v.label, "도구 모음") || undefined,
            orientation: unless(v.orientation, "horizontal"),
            loop: v.loop ? undefined : raw("false"),
          }, kids)));
        }}
      />

      <Examples>
        <Example
          title="선택한 항목의 동작 막대"
          description="버튼·메뉴 트리거가 한 Tab 정거장에 모입니다. 열린 메뉴 안의 항목은 툴바 순서에 들지 않습니다."
          code={`<Toolbar aria-label="선택한 파일 동작">
  <Badge tone="accent">{count}개 선택</Badge>
  <Toolbar.Separator />
  <Toolbar.Group aria-label="파일">
    <Button size="sm" variant="transparent" icon={<DownloadIcon />}>내려받기</Button>
    <Button size="sm" variant="transparent" icon={<ShareIcon />}>공유</Button>
  </Toolbar.Group>
  <Menu trigger={<IconButton label="더 보기" icon={<MoreIcon />} />}>
    <Menu.Item icon={<ArchiveIcon />}>보관</Menu.Item>
    <Menu.Item icon={<FolderIcon />}>이동…</Menu.Item>
    <Menu.Separator />
    <Menu.Item icon={<TrashIcon />} tone="danger" onSelect={removeAll}>삭제</Menu.Item>
  </Menu>
  <Button size="sm" variant="secondary" style={{ marginInlineStart: "auto" }} onClick={clear}>선택 해제</Button>
</Toolbar>`}
        >
          <ListActions />
        </Example>

        <Example
          title="세로 도구 모음"
          description="orientation=&quot;vertical&quot;이면 ↑/↓로 오가고, 구분선은 가로로 눕습니다. 안의 ToggleGroup도 세로로 맞춰 주세요."
          code={`<Toolbar aria-label="그리기 도구" orientation="vertical">
  <ToggleGroup type="single" aria-label="도구" orientation="vertical" defaultValue="pen">
    <ToggleGroup.Item value="pen" icon={<PenIcon />} label="펜" />
    <ToggleGroup.Item value="eraser" icon={<EraserIcon />} label="지우개" />
    <ToggleGroup.Item value="shapes" icon={<ShapesIcon />} label="도형" />
  </ToggleGroup>
  <Toolbar.Separator />
  <IconButton icon={<UndoIcon />} label="실행 취소" />
</Toolbar>`}
        >
          <Toolbar aria-label="그리기 도구" orientation="vertical">
            <ToggleGroup type="single" aria-label="도구" orientation="vertical" defaultValue="pen">
              <ToggleGroup.Item value="pen" icon={F.pen} label="펜" />
              <ToggleGroup.Item value="eraser" icon={F.eraser} label="지우개" />
              <ToggleGroup.Item value="shapes" icon={F.shapes} label="도형" />
            </ToggleGroup>
            <Toolbar.Separator />
            <IconButton icon={F.undo} label="실행 취소" />
          </Toolbar>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Toolbar"
          note="role=&quot;toolbar&quot; <div>의 속성도 받습니다. 안에 둔 버튼·링크·입력·Toggle·ToggleGroup 항목·메뉴 트리거가 화살표 순서가 됩니다(비활성, 숨은 것, 팝업 안, 안에 겹친 툴바의 것은 빼고). 다른 요소를 넣으려면 data-toolbar-item을 붙입니다. 좁으면 여러 줄로 넘어갑니다."
          rows={[
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "←/→(RTL에서 반대) 또는 ↑/↓. aria-orientation으로도 알립니다." },
            { name: "loop", type: "boolean", default: "true", description: "화살표가 끝에서 처음으로 돌아갑니다." },
            { name: "aria-label", type: "string", default: '"도구 모음"', description: "무엇을 다루는지 말하는 이름(\"서식\", \"파일 동작\"). aria-labelledby가 있으면 무시합니다." },
          ]}
        />
        <PropsTable
          title="Toolbar.Group · Toolbar.Separator"
          note="ToolbarGroup·ToolbarSeparator로도 가져옵니다. 둘 다 <div>의 속성을 받습니다."
          rows={[
            { name: "Toolbar.Group", type: "ComponentProps<\"div\">", description: "함께 쓰는 컨트롤 묶음(role=\"group\"). 이름이 필요하면 aria-label." },
            { name: "Toolbar.Separator", type: "ComponentProps<\"div\">", description: "묶음 사이의 선(role=\"separator\"). 툴바 방향을 가로질러 놓입니다." },
          ]}
        />
      </Props>
    </>
  );
}
