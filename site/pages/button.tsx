import { useState } from "react";
import { Button, IconButton, Tooltip, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";

const controls = {
  kind: ctl.radio(tr("컴포넌트", "Component"), [{ value: "button", label: "Button" }, { value: "icon", label: "IconButton" }], "button"),
  variant: ctl.select("variant", ["primary", "secondary", "transparent", "danger"], "primary", { when: (v) => v.kind === "button" }),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind === "button" }),
  iconSize: ctl.radio("size", ["md", "sm", "xs"], "sm", { when: (v) => v.kind === "icon" }),
  label: ctl.text(tr("내용", "Content"), tr("변경 저장", "Save changes"), { when: (v) => v.kind === "button" }),
  href: ctl.bool(tr("href (링크)", "href (link)"), false, { description: tr("이동이면 링크, 동작이면 버튼.", "Links navigate; buttons act.") }),
  icon: ctl.bool("icon", false, { when: (v) => v.kind === "button" }),
  block: ctl.bool("block", false, { when: (v) => v.kind === "button" }),
  loading: ctl.bool("loading"),
  disabled: ctl.bool("disabled"),
};

const BOLD = tr("굵게", "Bold");
const TEXT_STYLE = tr("글자 모양", "Text style");
const LINK = tr("링크", "Link");
const SHARE = tr("공유", "Share");
const DEL = tr("삭제", "Delete");

function SaveExample() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      loading={busy}
      onClick={async () => {
        setBusy(true);
        await new Promise((r) => setTimeout(r, 1200));
        setBusy(false);
        toast(tr("변경 사항을 저장했습니다", "Changes saved"), { tone: "success" });
      }}
    >
      {tr("변경 저장", "Save changes")}
    </Button>
  );
}

export default function ButtonPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) =>
          v.kind === "icon" ? (
            v.href
              ? <IconButton href="#/button" label={tr("설정으로 이동", "Go to settings")} icon={I.settings} size={v.iconSize} loading={v.loading} disabled={v.disabled} />
              : <IconButton label={tr("새로 고침", "Refresh")} icon={I.refresh} size={v.iconSize} loading={v.loading} disabled={v.disabled} />
          ) : v.href ? (
            <Button href="#/button" variant={v.variant} size={v.size} block={v.block} loading={v.loading} disabled={v.disabled} icon={v.icon ? I.plus : undefined}>
              {v.label}
            </Button>
          ) : (
            <Button variant={v.variant} size={v.size} block={v.block} loading={v.loading} disabled={v.disabled} icon={v.icon ? I.plus : undefined}>
              {v.label}
            </Button>
          )
        }
        code={(v) =>
          v.kind === "icon"
            ? snippet(["IconButton"], jsx("IconButton", {
                href: v.href ? "/settings" : undefined, label: v.href ? tr("설정으로 이동", "Go to settings") : tr("새로 고침", "Refresh"), icon: raw(v.href ? "<SettingsIcon />" : "<RefreshIcon />"),
                size: unless(v.iconSize, "sm"), loading: v.loading, disabled: v.disabled,
              }))
            : snippet(["Button"], jsx("Button", {
                href: v.href ? "/projects/new" : undefined,
                variant: unless(v.variant, "primary"), size: unless(v.size, "md"), block: v.block, icon: v.icon ? raw("<PlusIcon />") : undefined,
                loading: v.loading, disabled: v.disabled,
              }, v.label))
        }
      />

      <Examples>
        <Example
          title={tr("대화상자의 동작 줄", "Dialog actions")}
          description={tr("primary는 하나만. 되돌릴 수 없으면 danger.", "One primary at most. Use danger when it can't be undone.")}
          code={`<div className="flex flex-wrap justify-end gap-2">
  <Button variant="transparent">${tr("취소", "Cancel")}</Button>
  <Button variant="secondary">${tr("초안으로 저장", "Save as draft")}</Button>
  <Button>${tr("게시", "Publish")}</Button>
</div>
<div className="flex justify-end gap-2">
  <Button variant="secondary">${tr("취소", "Cancel")}</Button>
  <Button variant="danger" icon={<TrashIcon />}>${tr("프로젝트 삭제", "Delete project")}</Button>
</div>`}
        >
          <div className="grid w-full gap-4">
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="transparent">{tr("취소", "Cancel")}</Button>
              <Button variant="secondary">{tr("초안으로 저장", "Save as draft")}</Button>
              <Button>{tr("게시", "Publish")}</Button>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary">{tr("취소", "Cancel")}</Button>
              <Button variant="danger" icon={I.trash}>{tr("프로젝트 삭제", "Delete project")}</Button>
            </div>
          </div>
        </Example>

        <Example
          title={tr("저장하는 동안 로딩", "Loading while saving")}
          description={tr("눌러 보세요. 크기도 포커스도 그대로입니다.", "Press it. Size and focus stay put.")}
          code={`function SaveButton() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      loading={busy}
      onClick={async () => {
        setBusy(true);
        await save();
        setBusy(false);
        toast("${tr("변경 사항을 저장했습니다", "Changes saved")}", { tone: "success" });
      }}
    >
      ${tr("변경 저장", "Save changes")}
    </Button>
  );
}`}
        >
          <SaveExample />
        </Example>

        <Example
          title={tr("버튼 모양의 링크", "Links styled as buttons")}
          description={tr("href를 주면 <a>가 됩니다. 이동이면 링크, 동작이면 버튼.", "With href it renders an <a>. Links navigate; buttons act.")}
          code={`<Button href="/signup" icon={<PlusIcon />}>${tr("무료로 시작", "Start for free")}</Button>
<Button href="/docs" variant="secondary">${tr("문서 보기", "Read the docs")}</Button>
<Button href="/pricing" variant="transparent" size="sm">${tr("요금 비교", "Compare plans")}</Button>
<IconButton href="/settings" label="${tr("설정", "Settings")}" icon={<SettingsIcon />} size="md" />
<Button href="/export" variant="secondary" disabled>${tr("내보내기 (권한 없음)", "Export (no access)")}</Button>`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button href="#/button" icon={I.plus}>{tr("무료로 시작", "Start for free")}</Button>
            <Button href="#/button" variant="secondary">{tr("문서 보기", "Read the docs")}</Button>
            <Button href="#/button" variant="transparent" size="sm">{tr("요금 비교", "Compare plans")}</Button>
            <IconButton href="#/button" label={tr("설정", "Settings")} icon={I.settings} size="md" />
            <Button href="#/button" variant="secondary" disabled>{tr("내보내기 (권한 없음)", "Export (no access)")}</Button>
          </div>
        </Example>

        <Example
          title={tr("md 아이콘 버튼은 md 버튼 옆에", "md icon buttons next to md buttons")}
          description={tr("size=\"md\"는 40px라 md Button과 높이가 같습니다.", "size=\"md\" is 40px, the same height as an md Button.")}
          code={`<div className="flex items-center gap-2">
  <Button icon={<PlusIcon />}>${tr("새 프로젝트", "New project")}</Button>
  <IconButton size="md" label="${tr("더 보기", "More")}" icon={<MoreIcon />} />
  <IconButton size="md" label="${tr("새로 고침", "Refresh")}" icon={<RefreshIcon />} loading />
</div>`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={I.plus}>{tr("새 프로젝트", "New project")}</Button>
            <IconButton size="md" label={tr("더 보기", "More")} icon={I.more} />
            <IconButton size="md" label={tr("새로 고침", "Refresh")} icon={I.refresh} loading />
          </div>
        </Example>

        <Example
          title={tr("도구 막대의 아이콘 버튼", "Icon buttons in a toolbar")}
          description={tr("label이 접근 가능한 이름이 됩니다.", "label becomes the accessible name.")}
          code={`<div className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
  <Tooltip content="${BOLD}" shortcut="⌘B"><IconButton label="${BOLD}" icon={<BoldIcon />} /></Tooltip>
  <Tooltip content="${LINK}"><IconButton label="${LINK}" icon={<LinkIcon />} /></Tooltip>
  <Tooltip content="${SHARE}"><IconButton label="${SHARE}" icon={<ShareIcon />} /></Tooltip>
  <Tooltip content="${DEL}"><IconButton label="${DEL}" icon={<TrashIcon />} disabled /></Tooltip>
</div>`}
        >
          <div className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
            <Tooltip content={TEXT_STYLE} shortcut="⌘B"><IconButton label={TEXT_STYLE} icon={I.type} /></Tooltip>
            <Tooltip content={LINK}><IconButton label={LINK} icon={I.link} /></Tooltip>
            <Tooltip content={SHARE}><IconButton label={SHARE} icon={I.share} /></Tooltip>
            <Tooltip content={DEL}><IconButton label={DEL} icon={I.trash} disabled /></Tooltip>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Button"
          note={tr("네이티브 <button> 속성을 모두 받습니다. type 기본값이 \"button\"이라 폼을 제출하지 않습니다.", "Takes every native <button> attribute. type defaults to \"button\", so it never submits a form.")}
          rows={[
            { name: "variant", type: '"primary" | "secondary" | "transparent" | "danger"', default: '"primary"', description: tr("색과 무게. primary는 화면에 하나만.", "Color and weight. One primary per screen.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("높이 40px(md) 또는 34px(sm).", "40px (md) or 34px (sm) tall.") },
            { name: "block", type: "boolean", description: tr("부모 너비를 가득 채웁니다.", "Fills the parent's width.") },
            { name: "loading", type: "boolean", description: tr("스피너를 보이고 누름을 무시합니다. aria-disabled라 포커스는 남습니다.", "Shows a spinner and ignores presses. Uses aria-disabled, so it stays focusable.") },
            { name: "icon", type: "ReactNode", description: tr("앞쪽 아이콘(18px <svg>).", "Leading icon (18px <svg>).") },
            { name: "type", type: '"button" | "submit" | "reset"', default: '"button"', description: tr("네이티브 type.", "Native type.") },
            { name: "href", type: "string", description: tr("있으면 <a class=\"btn\">(ButtonLinkProps). disabled·loading이면 href가 빠집니다.", "Renders <a class=\"btn\"> (ButtonLinkProps). Dropped while disabled or loading.") },
            { name: "disabled", type: "boolean", description: tr("버튼: 네이티브 disabled. 링크: href를 떼고 Tab 순서에서 빠집니다.", "Button: native disabled. Link: drops href and leaves the Tab order.") },
          ]}
        />
        <PropsTable
          title="IconButton"
          note={tr("children 대신 icon과 label. href를 주면 <a class=\"icon-btn\">(IconButtonLinkProps).", "icon and label instead of children. With href, renders <a class=\"icon-btn\"> (IconButtonLinkProps).")}
          rows={[
            { name: "label", type: "string", required: true, description: tr("aria-label. Tooltip이 없으면 title로도 보입니다.", "aria-label. Also shown as title when there's no Tooltip.") },
            { name: "icon", type: "ReactNode", required: true, description: tr("보여 줄 아이콘.", "The icon to show.") },
            { name: "size", type: '"md" | "sm" | "xs"', default: '"sm"', description: tr("40px(md Button 옆), 34px(도구 막대), 28px(컨트롤 안).", "40px (next to an md Button), 34px (toolbars), 28px (inside controls).") },
            { name: "loading", type: "boolean", description: tr("Button의 loading과 같습니다.", "Same as Button's loading.") },
            { name: "href", type: "string", description: tr("있으면 label이 이름인 아이콘 링크.", "Renders an icon link named by label.") },
          ]}
        />
      </Props>
    </>
  );
}
