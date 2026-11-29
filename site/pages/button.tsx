import { useState } from "react";
import { Button, IconButton, Tooltip, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  kind: ctl.radio("컴포넌트", [{ value: "button", label: "Button" }, { value: "icon", label: "IconButton" }], "button"),
  variant: ctl.select("variant", ["primary", "secondary", "transparent", "danger"], "primary", { when: (v) => v.kind === "button" }),
  size: ctl.radio("size", ["md", "sm"], "md", { when: (v) => v.kind === "button" }),
  iconSize: ctl.radio("size", ["md", "sm", "xs"], "sm", { when: (v) => v.kind === "icon" }),
  label: ctl.text("내용", "변경 저장", { when: (v) => v.kind === "button" }),
  href: ctl.bool("href (링크)", false, { description: "<a class=\"btn\">로 그립니다. 이동은 링크, 동작은 버튼." }),
  icon: ctl.bool("icon", false, { when: (v) => v.kind === "button" }),
  block: ctl.bool("block", false, { when: (v) => v.kind === "button" }),
  loading: ctl.bool("loading"),
  disabled: ctl.bool("disabled"),
};

function SaveExample() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      loading={busy}
      onClick={async () => {
        setBusy(true);
        await new Promise((r) => setTimeout(r, 1200));
        setBusy(false);
        toast("변경 사항을 저장했습니다", { tone: "success" });
      }}
    >
      변경 저장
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
              ? <IconButton href="#/button" label="설정으로 이동" icon={I.settings} size={v.iconSize} loading={v.loading} disabled={v.disabled} />
              : <IconButton label="새로 고침" icon={I.refresh} size={v.iconSize} loading={v.loading} disabled={v.disabled} />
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
                href: v.href ? "/settings" : undefined, label: v.href ? "설정으로 이동" : "새로 고침", icon: raw(v.href ? "<SettingsIcon />" : "<RefreshIcon />"),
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
          title="대화상자의 동작 줄"
          description="주 동작 하나는 primary, 나머지는 secondary나 transparent로 둡니다. 되돌릴 수 없는 동작은 danger."
          code={`<div className="flex flex-wrap justify-end gap-2">
  <Button variant="transparent">취소</Button>
  <Button variant="secondary">초안으로 저장</Button>
  <Button>게시</Button>
</div>
<div className="flex justify-end gap-2">
  <Button variant="secondary">취소</Button>
  <Button variant="danger" icon={<TrashIcon />}>프로젝트 삭제</Button>
</div>`}
        >
          <div className="grid w-full gap-4">
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="transparent">취소</Button>
              <Button variant="secondary">초안으로 저장</Button>
              <Button>게시</Button>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary">취소</Button>
              <Button variant="danger" icon={I.trash}>프로젝트 삭제</Button>
            </div>
          </div>
        </Example>

        <Example
          title="저장하는 동안 로딩"
          description="loading 동안 버튼은 크기와 포커스를 그대로 두고 누름만 무시합니다(aria-busy). 눌러 보세요."
          code={`function SaveButton() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      loading={busy}
      onClick={async () => {
        setBusy(true);
        await save();
        setBusy(false);
        toast("변경 사항을 저장했습니다", { tone: "success" });
      }}
    >
      변경 저장
    </Button>
  );
}`}
        >
          <SaveExample />
        </Example>

        <Example
          title="버튼 모양의 링크"
          description={<>href를 주면 같은 변형·크기의 &lt;a class=&quot;btn&quot;&gt;이 됩니다. 다른 곳으로 가면 링크, 그 자리에서 무언가를 하면 버튼으로 고르세요(모양이 아니라 하는 일로). disabled·loading인 링크는 href를 잃어 이동·가운데 클릭·새 탭 열기가 없고 aria-disabled 링크로 읽힙니다. loading은 Tab 정거장을 지키고 disabled는 빠집니다. 라우터의 Link가 필요하면 Button 대신 라우터 링크에 className=&quot;btn btn-secondary&quot;를 줍니다.</>}
          code={`<Button href="/signup" icon={<PlusIcon />}>무료로 시작</Button>
<Button href="/docs" variant="secondary">문서 보기</Button>
<Button href="/pricing" variant="transparent" size="sm">요금 비교</Button>
<IconButton href="/settings" label="설정" icon={<SettingsIcon />} size="md" />
<Button href="/export" variant="secondary" disabled>내보내기 (권한 없음)</Button>`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button href="#/button" icon={I.plus}>무료로 시작</Button>
            <Button href="#/button" variant="secondary">문서 보기</Button>
            <Button href="#/button" variant="transparent" size="sm">요금 비교</Button>
            <IconButton href="#/button" label="설정" icon={I.settings} size="md" />
            <Button href="#/button" variant="secondary" disabled>내보내기 (권한 없음)</Button>
          </div>
        </Example>

        <Example
          title="md 아이콘 버튼은 md 버튼 옆에"
          description="IconButton size=&quot;md&quot;는 40px로 md Button과 높이가 같습니다. loading은 Button과 같은 스피너·aria-busy이고 포커스가 남습니다."
          code={`<div className="flex items-center gap-2">
  <Button icon={<PlusIcon />}>새 프로젝트</Button>
  <IconButton size="md" label="더 보기" icon={<MoreIcon />} />
  <IconButton size="md" label="새로 고침" icon={<RefreshIcon />} loading />
</div>`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={I.plus}>새 프로젝트</Button>
            <IconButton size="md" label="더 보기" icon={I.more} />
            <IconButton size="md" label="새로 고침" icon={I.refresh} loading />
          </div>
        </Example>

        <Example
          title="도구 막대의 아이콘 버튼"
          description="IconButton은 label이 접근 가능한 이름입니다. Tooltip을 붙이면 같은 이름이 말풍선으로도 보입니다."
          code={`<div className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
  <Tooltip content="굵게" shortcut="⌘B"><IconButton label="굵게" icon={<BoldIcon />} /></Tooltip>
  <Tooltip content="링크"><IconButton label="링크" icon={<LinkIcon />} /></Tooltip>
  <Tooltip content="공유"><IconButton label="공유" icon={<ShareIcon />} /></Tooltip>
  <Tooltip content="삭제"><IconButton label="삭제" icon={<TrashIcon />} disabled /></Tooltip>
</div>`}
        >
          <div className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
            <Tooltip content="글자 모양" shortcut="⌘B"><IconButton label="글자 모양" icon={I.type} /></Tooltip>
            <Tooltip content="링크"><IconButton label="링크" icon={I.link} /></Tooltip>
            <Tooltip content="공유"><IconButton label="공유" icon={I.share} /></Tooltip>
            <Tooltip content="삭제"><IconButton label="삭제" icon={I.trash} disabled /></Tooltip>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Button"
          note="네이티브 <button>의 속성을 모두 받습니다. type의 기본값은 &quot;button&quot;이라 폼 안에서 실수로 제출하지 않습니다. href를 주면 <a>의 속성을 받는 링크(ButtonLinkProps)가 됩니다."
          rows={[
            { name: "variant", type: '"primary" | "secondary" | "transparent" | "danger"', default: '"primary"', description: "색과 무게. 한 화면의 주 동작 하나만 primary." },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: "높이 40px(md) 또는 34px(sm)." },
            { name: "block", type: "boolean", description: "부모 너비를 가득 채웁니다." },
            { name: "loading", type: "boolean", description: "아이콘 자리에 스피너를 두고 누름을 무시합니다. disabled가 아니라 aria-disabled라 포커스가 남습니다." },
            { name: "icon", type: "ReactNode", description: "앞쪽 아이콘(18px <svg>)." },
            { name: "type", type: '"button" | "submit" | "reset"', default: '"button"', description: "네이티브 type." },
            { name: "href", type: "string", description: "있으면 <a class=\"btn\">(ButtonLinkProps). disabled·loading 동안은 href 없는 aria-disabled 링크." },
            { name: "disabled", type: "boolean", description: "버튼: 네이티브 disabled. 링크: href를 떼고 Tab 순서에서 빠집니다." },
          ]}
        />
        <PropsTable
          title="IconButton"
          note="children 대신 icon과 label을 받습니다. href를 주면 <a class=&quot;icon-btn&quot;> 링크(IconButtonLinkProps)."
          rows={[
            { name: "label", type: "string", required: true, description: "접근 가능한 이름(aria-label). Tooltip이 없을 때는 네이티브 title로도 보입니다." },
            { name: "icon", type: "ReactNode", required: true, description: "보여 줄 아이콘." },
            { name: "size", type: '"md" | "sm" | "xs"', default: '"sm"', description: "40px(md Button 옆), 34px(도구 막대), 28px(컨트롤 안)." },
            { name: "loading", type: "boolean", description: "Button과 같은 스피너, aria-busy, 포커스 유지." },
            { name: "href", type: "string", description: "있으면 label이 이름인 아이콘 링크." },
          ]}
        />
      </Props>
    </>
  );
}
