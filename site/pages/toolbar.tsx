import { useState } from "react";
import { Badge, Button, IconButton, Input, Menu, Toggle, ToggleGroup, Toolbar, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { F } from "../lib/format-icons";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const controls = {
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  label: ctl.text("aria-label", tr("문서 서식", "Formatting"), { description: tr("무엇을 다루는 도구 모음인지.", "What the toolbar works on.") }),
  loop: ctl.bool("loop", true, { description: tr("화살표가 끝에서 처음으로 돌아갑니다.", "Arrow keys wrap from the end to the start.") }),
  menu: ctl.bool(tr("메뉴 트리거", "Menu trigger"), true, { when: (v) => v.orientation === "horizontal" }),
  input: ctl.bool(tr("입력란", "Input"), true, { when: (v) => v.orientation === "horizontal", description: tr("캐럿이 끝에 닿아야 화살표가 다음 컨트롤로 넘어갑니다.", "Arrow keys move to the next control only once the caret reaches the end.") }),
  rtl: rtlControl,
};

const ALIGN = [
  { value: "left", label: tr("왼쪽 정렬", "Align left"), icon: F.left },
  { value: "center", label: tr("가운데 정렬", "Align center"), icon: F.center },
  { value: "right", label: tr("오른쪽 정렬", "Align right"), icon: F.right },
];

function ListActions() {
  const [count, setCount] = useState(3);
  return (
    <Toolbar aria-label={tr("선택한 파일 동작", "Selected file actions")} className="w-full max-w-xl">
      <Badge tone="accent">{tr(`${count}개 선택`, `${count} selected`)}</Badge>
      <Toolbar.Separator />
      <Toolbar.Group aria-label={tr("파일", "Files")}>
        <Button size="sm" variant="transparent" icon={I.download} onClick={() => toast(tr(`${count}개를 내려받습니다`, `Downloading ${count} files`))}>{tr("내려받기", "Download")}</Button>
        <Button size="sm" variant="transparent" icon={I.share}>{tr("공유", "Share")}</Button>
      </Toolbar.Group>
      <Menu trigger={<IconButton label={tr("더 보기", "More")} icon={I.more} />}>
        <Menu.Item icon={I.archive}>{tr("보관", "Archive")}</Menu.Item>
        <Menu.Item icon={I.folder}>{tr("이동…", "Move…")}</Menu.Item>
        <Menu.Separator />
        <Menu.Item icon={I.trash} tone="danger" onSelect={() => setCount(0)}>{tr("삭제", "Delete")}</Menu.Item>
      </Menu>
      <Button size="sm" variant="secondary" style={{ marginInlineStart: "auto" }} disabled={!count} onClick={() => setCount(0)}>{tr("선택 해제", "Clear selection")}</Button>
    </Toolbar>
  );
}

export default function ToolbarPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("Tab으로 들어가 화살표로 오가 보세요. 돌아오면 마지막에 쓴 컨트롤에 놓입니다.", "Tab in and move with the arrow keys. Coming back lands on the last control you used.")}
        render={(v) => {
          const vertical = v.orientation === "vertical";
          return (
            <Dir rtl={v.rtl}>
              <Toolbar aria-label={v.label || undefined} orientation={v.orientation} loop={v.loop} className={vertical ? undefined : "w-full max-w-2xl"}>
                <Toolbar.Group aria-label={tr("되돌리기", "History")}>
                  <IconButton icon={F.undo} label={tr("실행 취소", "Undo")} />
                  <IconButton icon={F.redo} label={tr("다시 실행", "Redo")} disabled />
                </Toolbar.Group>
                <Toolbar.Separator />
                <ToggleGroup type="multiple" aria-label={tr("글자 모양", "Text style")} defaultValue={["bold"]} orientation={v.orientation}>
                  <ToggleGroup.Item value="bold" icon={F.bold} label={tr("굵게", "Bold")} />
                  <ToggleGroup.Item value="italic" icon={F.italic} label={tr("기울임", "Italic")} />
                  <ToggleGroup.Item value="underline" icon={F.underline} label={tr("밑줄", "Underline")} />
                </ToggleGroup>
                <Toolbar.Separator />
                <ToggleGroup type="single" aria-label={tr("문단 정렬", "Text alignment")} defaultValue="left" orientation={v.orientation}>
                  {ALIGN.map((a) => <ToggleGroup.Item key={a.value} value={a.value} icon={a.icon} label={a.label} />)}
                </ToggleGroup>
                {!vertical && <Toolbar.Separator />}
                {!vertical && <Toggle icon={I.link} label={tr("링크", "Link")} />}
                {!vertical && v.menu && (
                  <Menu trigger={<Button variant="transparent" size="sm">{tr("글꼴", "Font")}<Menu.Chevron /></Button>}>
                    <Menu.Item>Pretendard</Menu.Item>
                    <Menu.Item>{tr("고정폭", "Monospace")}</Menu.Item>
                  </Menu>
                )}
                {!vertical && v.input && <Input size="sm" aria-label={tr("찾기", "Find")} placeholder={tr("찾기", "Find")} style={{ width: 120 }} />}
              </Toolbar>
            </Dir>
          );
        }}
        code={(v) => {
          const vertical = v.orientation === "vertical";
          const o = vertical ? { orientation: "vertical" } : {};
          const kids = [
            tr(`<Toolbar.Group aria-label="되돌리기">
  <IconButton icon={<UndoIcon />} label="실행 취소" />
  <IconButton icon={<RedoIcon />} label="다시 실행" disabled />
</Toolbar.Group>`, `<Toolbar.Group aria-label="History">
  <IconButton icon={<UndoIcon />} label="Undo" />
  <IconButton icon={<RedoIcon />} label="Redo" disabled />
</Toolbar.Group>`),
            "<Toolbar.Separator />",
            jsx("ToggleGroup", { type: "multiple", "aria-label": tr("글자 모양", "Text style"), defaultValue: raw('["bold"]'), ...o }, [
              tr(`<ToggleGroup.Item value="bold" icon={<BoldIcon />} label="굵게" />`, `<ToggleGroup.Item value="bold" icon={<BoldIcon />} label="Bold" />`),
              tr(`<ToggleGroup.Item value="italic" icon={<ItalicIcon />} label="기울임" />`, `<ToggleGroup.Item value="italic" icon={<ItalicIcon />} label="Italic" />`),
              tr(`<ToggleGroup.Item value="underline" icon={<UnderlineIcon />} label="밑줄" />`, `<ToggleGroup.Item value="underline" icon={<UnderlineIcon />} label="Underline" />`),
            ]),
            "<Toolbar.Separator />",
            jsx("ToggleGroup", { type: "single", "aria-label": tr("문단 정렬", "Text alignment"), defaultValue: "left", ...o }, "…"),
            !vertical && "<Toolbar.Separator />",
            !vertical && tr(`<Toggle icon={<LinkIcon />} label="링크" />`, `<Toggle icon={<LinkIcon />} label="Link" />`),
            !vertical && v.menu && tr(`<Menu trigger={<Button variant="transparent" size="sm">글꼴<Menu.Chevron /></Button>}>
  <Menu.Item>Pretendard</Menu.Item>
  <Menu.Item>고정폭</Menu.Item>
</Menu>`, `<Menu trigger={<Button variant="transparent" size="sm">Font<Menu.Chevron /></Button>}>
  <Menu.Item>Pretendard</Menu.Item>
  <Menu.Item>Monospace</Menu.Item>
</Menu>`),
            !vertical && v.input && tr(`<Input size="sm" aria-label="찾기" placeholder="찾기" />`, `<Input size="sm" aria-label="Find" placeholder="Find" />`),
          ];
          const names = ["Toolbar", "IconButton", "ToggleGroup", ...(vertical ? [] : ["Toggle"]), ...(!vertical && v.menu ? ["Menu", "Button"] : []), ...(!vertical && v.input ? ["Input"] : [])];
          return snippet(names, dirCode(v.rtl, jsx("Toolbar", {
            "aria-label": unless(v.label, tr("도구 모음", "Toolbar")) || undefined,
            orientation: unless(v.orientation, "horizontal"),
            loop: v.loop ? undefined : raw("false"),
          }, kids)));
        }}
      />

      <Examples>
        <Example
          title={tr("선택한 항목의 동작 막대", "An action bar for selected items")}
          description={tr("메뉴 트리거도 같은 Tab 정거장에 듭니다.", "Menu triggers join the same Tab stop.")}
          code={tr(`<Toolbar aria-label="선택한 파일 동작">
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
</Toolbar>`, `<Toolbar aria-label="Selected file actions">
  <Badge tone="accent">{count} selected</Badge>
  <Toolbar.Separator />
  <Toolbar.Group aria-label="Files">
    <Button size="sm" variant="transparent" icon={<DownloadIcon />}>Download</Button>
    <Button size="sm" variant="transparent" icon={<ShareIcon />}>Share</Button>
  </Toolbar.Group>
  <Menu trigger={<IconButton label="More" icon={<MoreIcon />} />}>
    <Menu.Item icon={<ArchiveIcon />}>Archive</Menu.Item>
    <Menu.Item icon={<FolderIcon />}>Move…</Menu.Item>
    <Menu.Separator />
    <Menu.Item icon={<TrashIcon />} tone="danger" onSelect={removeAll}>Delete</Menu.Item>
  </Menu>
  <Button size="sm" variant="secondary" style={{ marginInlineStart: "auto" }} onClick={clear}>Clear selection</Button>
</Toolbar>`)}
        >
          <ListActions />
        </Example>

        <Example
          title={tr("세로 도구 모음", "A vertical toolbar")}
          description={tr("안의 ToggleGroup도 orientation=\"vertical\"로 맞춰 주세요.", "Set orientation=\"vertical\" on ToggleGroups inside, too.")}
          code={tr(`<Toolbar aria-label="그리기 도구" orientation="vertical">
  <ToggleGroup type="single" aria-label="도구" orientation="vertical" defaultValue="pen">
    <ToggleGroup.Item value="pen" icon={<PenIcon />} label="펜" />
    <ToggleGroup.Item value="eraser" icon={<EraserIcon />} label="지우개" />
    <ToggleGroup.Item value="shapes" icon={<ShapesIcon />} label="도형" />
  </ToggleGroup>
  <Toolbar.Separator />
  <IconButton icon={<UndoIcon />} label="실행 취소" />
</Toolbar>`, `<Toolbar aria-label="Drawing tools" orientation="vertical">
  <ToggleGroup type="single" aria-label="Tools" orientation="vertical" defaultValue="pen">
    <ToggleGroup.Item value="pen" icon={<PenIcon />} label="Pen" />
    <ToggleGroup.Item value="eraser" icon={<EraserIcon />} label="Eraser" />
    <ToggleGroup.Item value="shapes" icon={<ShapesIcon />} label="Shapes" />
  </ToggleGroup>
  <Toolbar.Separator />
  <IconButton icon={<UndoIcon />} label="Undo" />
</Toolbar>`)}
        >
          <Toolbar aria-label={tr("그리기 도구", "Drawing tools")} orientation="vertical">
            <ToggleGroup type="single" aria-label={tr("도구", "Tools")} orientation="vertical" defaultValue="pen">
              <ToggleGroup.Item value="pen" icon={F.pen} label={tr("펜", "Pen")} />
              <ToggleGroup.Item value="eraser" icon={F.eraser} label={tr("지우개", "Eraser")} />
              <ToggleGroup.Item value="shapes" icon={F.shapes} label={tr("도형", "Shapes")} />
            </ToggleGroup>
            <Toolbar.Separator />
            <IconButton icon={F.undo} label={tr("실행 취소", "Undo")} />
          </Toolbar>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Toolbar"
          note={tr("role=\"toolbar\" <div>의 속성도 받습니다. 다른 요소를 화살표 순서에 넣으려면 data-toolbar-item을 붙입니다.", "Also accepts props of its role=\"toolbar\" <div>. Add data-toolbar-item to put other elements in the arrow-key order.")}
          rows={[
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("←/→(RTL에서 반대) 또는 ↑/↓.", "←/→ (reversed in RTL) or ↑/↓.") },
            { name: "loop", type: "boolean", default: "true", description: tr("화살표가 끝에서 처음으로 돌아갑니다.", "Arrow keys wrap from the end to the start.") },
            { name: "aria-label", type: "string", default: tr('"도구 모음"', '"Toolbar"'), description: tr("무엇을 다루는지(\"서식\"). aria-labelledby가 있으면 무시합니다.", "What it works on (\"Formatting\"). Ignored when aria-labelledby is set.") },
          ]}
        />
        <PropsTable
          title="Toolbar.Group · Toolbar.Separator"
          note={tr("ToolbarGroup·ToolbarSeparator로도 가져옵니다. 둘 다 <div>의 속성을 받습니다.", "Also importable as ToolbarGroup and ToolbarSeparator. Both accept <div> props.")}
          rows={[
            { name: "Toolbar.Group", type: "ComponentProps<\"div\">", description: tr("함께 쓰는 컨트롤 묶음(role=\"group\"). 이름이 필요하면 aria-label.", "A group of related controls (role=\"group\"). Use aria-label if it needs a name.") },
            { name: "Toolbar.Separator", type: "ComponentProps<\"div\">", description: tr("묶음 사이의 선(role=\"separator\").", "A line between groups (role=\"separator\").") },
          ]}
        />
      </Props>
    </>
  );
}
