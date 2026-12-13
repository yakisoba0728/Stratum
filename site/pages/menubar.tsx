import { useState } from "react";
import { Menu, Menubar, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const T = {
  file: tr("파일", "File"),
  edit: tr("편집", "Edit"),
  view: tr("보기", "View"),
  help: tr("도움말", "Help"),
  share: tr("공유", "Share"),
  editor: tr("문서 편집기", "Document editor"),
};

const controls = {
  label: ctl.text("aria-label", T.editor, { description: tr("무엇의 메뉴 막대인지. 비우면 \"메뉴 막대\".", "What the bar is for. Empty: \"Menu bar\".") }),
  loop: ctl.bool("loop", true, { description: tr("←/→가 끝에서 처음으로 돌아갑니다.", "←/→ wrap from the end to the start.") }),
  disabled: ctl.bool(tr("비활성 메뉴", "Disabled menu"), true, { description: tr("화살표가 건너뜁니다.", "The arrow keys pass it over.") }),
  rtl: rtlControl,
};

const say = (what: string) => () => toast(what);

function EditorBar({ label, loop, disabled }: { label?: string; loop?: boolean; disabled?: boolean }) {
  const [ruler, setRuler] = useState(true);
  const [zoom, setZoom] = useState("100");
  return (
    <Menubar aria-label={label} loop={loop}>
      <Menubar.Menu label={T.file}>
        <Menu.Item shortcut="⌘N" onSelect={say(tr("새 문서", "New document"))}>{tr("새 문서", "New document")}</Menu.Item>
        <Menu.Item shortcut="⌘O" onSelect={say(tr("열기", "Open"))}>{tr("열기…", "Open…")}</Menu.Item>
        <Menu.Sub>
          <Menu.SubTrigger>{tr("최근 파일", "Open recent")}</Menu.SubTrigger>
          <Menu.SubContent>
            <Menu.Item onSelect={say(tr("분기 보고서.pdf", "Q3 report.pdf"))}>{tr("분기 보고서.pdf", "Q3 report.pdf")}</Menu.Item>
            <Menu.Item onSelect={say(tr("온보딩 일정.md", "Onboarding.md"))}>{tr("온보딩 일정.md", "Onboarding.md")}</Menu.Item>
          </Menu.SubContent>
        </Menu.Sub>
        <Menu.Separator />
        <Menu.Item shortcut="⌘S" onSelect={say(tr("저장했습니다", "Saved"))}>{tr("저장", "Save")}</Menu.Item>
      </Menubar.Menu>
      <Menubar.Menu label={T.edit}>
        <Menu.Item shortcut="⌘Z">{tr("실행 취소", "Undo")}</Menu.Item>
        <Menu.Item shortcut="⇧⌘Z">{tr("다시 실행", "Redo")}</Menu.Item>
        <Menu.Separator />
        <Menu.Item shortcut="⌘C">{tr("복사", "Copy")}</Menu.Item>
        <Menu.Item shortcut="⌘V">{tr("붙여넣기", "Paste")}</Menu.Item>
      </Menubar.Menu>
      <Menubar.Menu label={T.view}>
        <Menu.CheckboxItem checked={ruler} onCheckedChange={setRuler}>{tr("눈금자", "Ruler")}</Menu.CheckboxItem>
        <Menu.Separator />
        <Menu.Label>{tr("확대", "Zoom")}</Menu.Label>
        <Menu.RadioGroup value={zoom} onValueChange={setZoom}>
          {["75", "100", "125"].map((z) => <Menu.RadioItem key={z} value={z} closeOnSelect={false}>{z}%</Menu.RadioItem>)}
        </Menu.RadioGroup>
      </Menubar.Menu>
      {disabled && <Menubar.Menu label={T.share} disabled><Menu.Item>{tr("링크 복사", "Copy link")}</Menu.Item></Menubar.Menu>}
      <Menubar.Menu label={T.help}>
        <Menu.Item>{tr("단축키", "Keyboard shortcuts")}</Menu.Item>
        <Menu.Item>{tr("새 소식", "What's new")}</Menu.Item>
      </Menubar.Menu>
    </Menubar>
  );
}

export default function MenubarPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("메뉴 하나를 연 채로 ←/→를 누르거나 옆 버튼에 포인터를 올려 보세요.", "Open one menu, then press ←/→ or rest the pointer on the next button.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <EditorBar label={v.label || undefined} loop={v.loop} disabled={v.disabled} />
          </Dir>
        )}
        code={(v) => snippet(["Menubar", "Menu"], dirCode(v.rtl, jsx("Menubar", { "aria-label": v.label || undefined, loop: v.loop ? undefined : raw("false") }, [
          jsx("Menubar.Menu", { label: T.file }, [
            jsx("Menu.Item", { shortcut: "⌘N", onSelect: raw("newDocument") }, tr("새 문서", "New document")),
            jsx("Menu.Sub", {}, [jsx("Menu.SubTrigger", {}, tr("최근 파일", "Open recent")), jsx("Menu.SubContent", {}, ["{/* … */}"])]),
          ]),
          jsx("Menubar.Menu", { label: T.edit }, [jsx("Menu.Item", { shortcut: "⌘Z" }, tr("실행 취소", "Undo"))]),
          jsx("Menubar.Menu", { label: T.view }, [jsx("Menu.CheckboxItem", { checked: raw("ruler"), onCheckedChange: raw("setRuler") }, tr("눈금자", "Ruler"))]),
          v.disabled ? jsx("Menubar.Menu", { label: T.share, disabled: true }, ["{/* … */}"]) : null,
          jsx("Menubar.Menu", { label: T.help }, ["{/* … */}"]),
        ])))}
      />

      <Examples>
        <Example
          title={tr("앱 메뉴", "App menus")}
          description={tr("메뉴마다 Menu의 props를 그대로 받습니다(align·open·onOpenChange…). 오른쪽 끝 메뉴는 align=\"end\"로 막대 끝에 맞춥니다.", "Each menu takes Menu's props as they are (align, open, onOpenChange…). The last menu lines up with the bar's end with align=\"end\".")}
          stage="start"
          code={`<Menubar aria-label="${tr("프로젝트", "Project")}">
  <Menubar.Menu label="${tr("프로젝트", "Project")}">
    <Menu.Item>${tr("새 프로젝트", "New project")}</Menu.Item>
    <Menu.Item>${tr("보관함", "Archive")}</Menu.Item>
  </Menubar.Menu>
  <Menubar.Menu label="${tr("팀", "Team")}">
    <Menu.Item>${tr("팀원 초대", "Invite people")}</Menu.Item>
  </Menubar.Menu>
  <Menubar.Menu label="${tr("결제", "Billing")}" align="end">
    <Menu.Item>${tr("청구서", "Invoices")}</Menu.Item>
    <Menu.Item tone="danger">${tr("구독 해지", "Cancel plan")}</Menu.Item>
  </Menubar.Menu>
</Menubar>`}
        >
          <Menubar aria-label={tr("프로젝트", "Project")}>
            <Menubar.Menu label={tr("프로젝트", "Project")}>
              <Menu.Item onSelect={say(tr("새 프로젝트", "New project"))}>{tr("새 프로젝트", "New project")}</Menu.Item>
              <Menu.Item>{tr("보관함", "Archive")}</Menu.Item>
            </Menubar.Menu>
            <Menubar.Menu label={tr("팀", "Team")}>
              <Menu.Item>{tr("팀원 초대", "Invite people")}</Menu.Item>
            </Menubar.Menu>
            <Menubar.Menu label={tr("결제", "Billing")} align="end">
              <Menu.Item>{tr("청구서", "Invoices")}</Menu.Item>
              <Menu.Item tone="danger">{tr("구독 해지", "Cancel plan")}</Menu.Item>
            </Menubar.Menu>
          </Menubar>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Menubar"
          note={tr("네이티브 속성은 role=\"menubar\" 막대로 갑니다.", "Native attributes go to the role=\"menubar\" bar.")}
          rows={[
            { name: "aria-label", type: "string", default: tr('"메뉴 막대"', '"Menu bar"'), description: tr("막대의 이름. aria-labelledby를 주면 그쪽.", "The bar's name. aria-labelledby wins when given.") },
            { name: "loop", type: "boolean", default: "true", description: tr("←/→가 끝에서 처음으로 돌아갑니다.", "←/→ wrap from the end to the start.") },
            { name: "children", type: "Menubar.Menu", description: tr("메뉴 버튼과 그 메뉴.", "The menu buttons and their menus.") },
          ]}
        />
        <PropsTable
          title="Menubar.Menu (MenubarMenu)"
          note={tr("나머지 props(side·align·open·defaultOpen·onOpenChange·className·style…)는 Menu의 것이고, 메뉴 판으로 갑니다. 자식은 Menu.Item·Menu.CheckboxItem·Menu.RadioGroup·Menu.Sub 같은 Menu 부품입니다.", "The other props (side, align, open, defaultOpen, onOpenChange, className, style…) are Menu's and go to the menu panel. Children are Menu's parts: Menu.Item, Menu.CheckboxItem, Menu.RadioGroup, Menu.Sub…")}
          rows={[
            { name: "label", type: "ReactNode", required: true, description: tr("막대에 보이는 버튼 글자.", "The button's text in the bar.") },
            { name: "disabled", type: "boolean", default: "false", description: tr("누를 수 없고 화살표가 건너뜁니다.", "Can't be pressed; the arrow keys pass it over.") },
            { name: "triggerClassName", type: "string", description: tr("막대 버튼의 클래스.", "A class for the bar button.") },
          ]}
        />
        <PropsTable
          title={tr("키보드와 포인터", "Keyboard and pointer")}
          rows={[
            { name: "← →  · Home End", type: tr("막대", "Bar"), description: tr("버튼 사이를 오갑니다(RTL에서는 반대).", "Move between the buttons (mirrored right to left).") },
            { name: "↓ ↑ · Enter · Space", type: tr("열기", "Open"), description: tr("메뉴를 열고 첫 행(↑는 마지막 행)으로.", "Open the menu on its first row (↑: its last).") },
            { name: tr("← → (열린 메뉴 안)", "← → (in an open menu)"), type: tr("옆 메뉴", "Next menu"), description: tr("옆 메뉴로 옮겨 엽니다. 하위 메뉴 행의 →는 하위 메뉴를, 하위 메뉴 안의 ←는 닫기를 먼저 합니다.", "Moves to the menu beside it, open. On a submenu's row → opens the submenu, and ← in a submenu closes it first.") },
            { name: "Esc", type: tr("닫기", "Close"), description: tr("메뉴를 닫고 그 버튼으로 돌아갑니다.", "Closes the menu and returns to its button.") },
            { name: tr("포인터", "Pointer"), type: tr("옮겨 가기", "Switch"), description: tr("메뉴 하나가 열려 있으면 다른 버튼에 올리기만 해도 그 메뉴로 바뀝니다(터치 제외).", "While a menu is open, resting on another button switches to its menu (not on touch).") },
          ]}
        />
      </Props>
    </>
  );
}
