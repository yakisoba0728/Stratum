import { useState } from "react";
import { Menu, SplitButton, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  variant: ctl.select("variant", ["primary", "secondary", "transparent", "danger"], "primary"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  loading: ctl.bool("loading", false),
  disabled: ctl.bool("disabled", false),
  menuDisabled: ctl.bool("menuDisabled", false),
  rtl: rtlControl,
};

const SAVE = tr("저장", "Save");
const DRAFT = tr("임시 저장", "Save as draft");
const CLOSE = tr("저장하고 닫기", "Save and close");

function Send() {
  const [sending, setSending] = useState(false);
  const send = (when: string) => {
    setSending(true);
    setTimeout(() => {
      setSending(false);
      toast(when);
    }, 1200);
  };
  return (
    <SplitButton
      variant="secondary"
      icon={I.mail}
      loading={sending}
      onClick={() => send(tr("메일을 보냈습니다", "Email sent"))}
      menu={
        <>
          <Menu.Item onSelect={() => send(tr("내일 오전 9시에 보냅니다", "Scheduled for 9 AM tomorrow"))}>{tr("내일 오전 9시에 보내기", "Send tomorrow at 9 AM")}</Menu.Item>
          <Menu.Item onSelect={() => send(tr("월요일에 보냅니다", "Scheduled for Monday"))}>{tr("월요일에 보내기", "Send on Monday")}</Menu.Item>
        </>
      }
    >
      {tr("보내기", "Send")}
    </SplitButton>
  );
}

export default function SplitButtonPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "주 동작 버튼과 붙은 셰브론이 비슷한 동작의 Menu를 엽니다. 두 버튼은 각자 Tab 자리이고, 셰브론의 이름은 주 버튼 글자 뒤에 \"옵션 더 보기\"가 붙습니다.",
          "A main action with a joined chevron that opens a Menu of related ones. Each is its own Tab stop; the chevron is named after the main button (\"Save More options\").",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <SplitButton
              variant={v.variant}
              size={v.size}
              loading={v.loading}
              disabled={v.disabled}
              menuDisabled={v.menuDisabled}
              onClick={() => toast(tr("저장했습니다", "Saved"))}
              menu={
                <>
                  <Menu.Item onSelect={() => toast(DRAFT)}>{DRAFT}</Menu.Item>
                  <Menu.Item onSelect={() => toast(CLOSE)}>{CLOSE}</Menu.Item>
                </>
              }
            >
              {SAVE}
            </SplitButton>
          </Dir>
        )}
        code={(v) => snippet(["SplitButton", "Menu"], dirCode(v.rtl, jsx("SplitButton", {
          variant: unless(v.variant, "primary"), size: unless(v.size, "md"), loading: v.loading, disabled: v.disabled, menuDisabled: v.menuDisabled,
          onClick: raw("save"),
          menu: raw(`(\n  <>\n    <Menu.Item onSelect={saveDraft}>${DRAFT}</Menu.Item>\n    <Menu.Item onSelect={saveAndClose}>${CLOSE}</Menu.Item>\n  </>\n)`),
        }, SAVE)))}
      />

      <Examples>
        <Example
          title={tr("예약 발송", "Scheduled send")}
          description={tr("메뉴에서 고른 동작이 일을 시작하면 loading으로 둘 다 막습니다. 셰브론은 포커스를 지킨 채 열리지 않습니다.", "When a picked action starts work, loading blocks both: the chevron keeps focus but won't open.")}
          code={`const [sending, setSending] = useState(false);

<SplitButton
  variant="secondary"
  icon={<MailIcon />}
  loading={sending}
  onClick={() => send("now")}
  menu={
    <>
      <Menu.Item onSelect={() => send("tomorrow")}>${tr("내일 오전 9시에 보내기", "Send tomorrow at 9 AM")}</Menu.Item>
      <Menu.Item onSelect={() => send("monday")}>${tr("월요일에 보내기", "Send on Monday")}</Menu.Item>
    </>
  }
>
  ${tr("보내기", "Send")}
</SplitButton>`}
        >
          <Send />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="SplitButton"
          note={tr("네이티브 버튼 속성(onClick, type, form, name…)과 ref는 주 버튼으로, className·style은 둘을 감싼 group으로 갑니다.", "Native button props (onClick, type, form, name…) and ref go to the main button; className and style to the group around both.")}
          rows={[
            { name: "children", type: "ReactNode", required: true, description: tr("주 동작의 글자.", "The main action's text.") },
            { name: "menu", type: "ReactNode", required: true, description: tr("Menu의 행들(Menu.Item, Menu.RadioGroup, Menu.Separator…).", "The menu's rows (Menu.Item, Menu.RadioGroup, Menu.Separator…).") },
            { name: "variant", type: '"primary" | "secondary" | "transparent" | "danger"', default: '"primary"', description: tr("두 버튼의 변형.", "Both buttons' variant.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("두 버튼의 크기.", "Both buttons' size.") },
            { name: "icon", type: "ReactNode", description: tr("주 버튼 앞 아이콘.", "The main button's leading icon.") },
            { name: "loading", type: "boolean", default: "false", description: tr("주 버튼에 스피너, 누름 무시. 셰브론은 비활성처럼 보이고 열리지 않습니다(포커스는 유지).", "A spinner in the main button, presses ignored. The chevron looks disabled and won't open (it keeps focus).") },
            { name: "disabled", type: "boolean", default: "false", description: tr("둘 다 비활성.", "Disables both.") },
            { name: "menuDisabled", type: "boolean", default: "false", description: tr("셰브론만 비활성.", "Disables only the chevron.") },
            { name: "menuLabel", type: "string", default: tr("\"(주 버튼 글자) 옵션 더 보기\"", "\"(main text) More options\""), description: tr("셰브론의 이름 전체.", "The chevron's whole name.") },
            { name: "side · align", type: "PlacementProps", default: '"bottom" · "end"', description: tr("메뉴가 열리는 쪽과 맞추는 끝.", "Where the menu opens and which edge it lines up with.") },
            { name: "open · defaultOpen · onOpenChange", type: "boolean · boolean · (open) => void", description: tr("메뉴 열림(제어/비제어).", "The menu's open state (controlled or not).") },
          ]}
        />
      </Props>
    </>
  );
}
