import { useState } from "react";
import { Button, ButtonGroup, IconButton, Toolbar } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { F } from "../lib/format-icons";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const RANGES = tr(["일", "주", "월"], ["Day", "Week", "Month"]);

const controls = {
  variant: ctl.select("variant", ["secondary", "primary", "transparent", "danger"], "secondary"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  attached: ctl.bool("attached", true, { description: tr("붙여서 한 막대로. 끄면 8px 띄웁니다.", "Joined into one bar. Off: 8px apart.") }),
  disabled: ctl.bool("disabled", false),
  rtl: rtlControl,
};

function Zoom() {
  const [zoom, setZoom] = useState(100);
  return (
    <ButtonGroup aria-label={tr("확대", "Zoom")} size="sm">
      <IconButton label={tr("축소", "Zoom out")} icon={I.minus} onClick={() => setZoom((z) => Math.max(25, z - 25))} />
      <Button onClick={() => setZoom(100)}>{zoom}%</Button>
      <IconButton label={tr("확대", "Zoom in")} icon={I.plus} onClick={() => setZoom((z) => Math.min(400, z + 25))} />
    </ButtonGroup>
  );
}

export default function ButtonGroupPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "함께 쓰는 버튼을 한 막대로 붙입니다. 버튼마다 제 Tab 자리와 제 동작이 있습니다. 눌린 상태가 남으면 ToggleGroup, 여러 컨트롤을 한 Tab 자리에 두려면 Toolbar를 쓰세요.",
          "Joins buttons that go together into one bar. Each keeps its own Tab stop and its own job. For buttons that stay pressed use ToggleGroup; for many controls behind one Tab stop, Toolbar.",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <ButtonGroup aria-label={tr("일정 기간", "Calendar range")} variant={v.variant} size={v.size} orientation={v.orientation} attached={v.attached} disabled={v.disabled}>
              {RANGES.map((r) => <Button key={r}>{r}</Button>)}
            </ButtonGroup>
          </Dir>
        )}
        code={(v) => snippet(["ButtonGroup", "Button"], dirCode(v.rtl, jsx("ButtonGroup", {
          "aria-label": tr("일정 기간", "Calendar range"), variant: unless(v.variant, "secondary"), size: unless(v.size, "md"),
          orientation: unless(v.orientation, "horizontal"), attached: v.attached ? undefined : false, disabled: v.disabled,
        }, RANGES.map((r) => `<Button>${r}</Button>`))))}
      />

      <Examples>
        <Example
          title={tr("아이콘 버튼과 섞기", "With icon buttons")}
          description={tr("IconButton도 묶음의 크기와 채움을 따릅니다.", "IconButtons take the group's size and fill too.")}
          code={`<ButtonGroup aria-label="${tr("확대", "Zoom")}" size="sm">
  <IconButton label="${tr("축소", "Zoom out")}" icon={<MinusIcon />} />
  <Button>100%</Button>
  <IconButton label="${tr("확대", "Zoom in")}" icon={<PlusIcon />} />
</ButtonGroup>`}
        >
          <Zoom />
        </Example>

        <Example
          title={tr("Toolbar 안에서", "Inside a Toolbar")}
          description={tr("Toolbar 안에서는 묶음의 버튼도 도구 모음의 화살표 순서에 들어갑니다.", "Inside a Toolbar the group's buttons join the toolbar's arrow-key order.")}
          code={`<Toolbar aria-label="${tr("편집", "Editing")}">
  <ButtonGroup aria-label="${tr("실행 취소", "History")}" size="sm">
    <IconButton label="${tr("되돌리기", "Undo")}" icon={<UndoIcon />} />
    <IconButton label="${tr("다시 하기", "Redo")}" icon={<RedoIcon />} />
  </ButtonGroup>
  <Button size="sm" variant="secondary">${tr("공유", "Share")}</Button>
</Toolbar>`}
        >
          <Toolbar aria-label={tr("편집", "Editing")}>
            <ButtonGroup aria-label={tr("실행 취소", "History")} size="sm">
              <IconButton label={tr("되돌리기", "Undo")} icon={F.undo} />
              <IconButton label={tr("다시 하기", "Redo")} icon={F.redo} />
            </ButtonGroup>
            <Button size="sm" variant="secondary">{tr("공유", "Share")}</Button>
          </Toolbar>
        </Example>

        <Example
          title={tr("CSS만으로", "CSS only")}
          description={tr("React 없이 클래스만으로도 같은 모양입니다. data-variant를 주면 아이콘 버튼이 채움을 따릅니다.", "The same look with classes alone. Set data-variant and icon buttons take the fill.")}
          code={`<div role="group" aria-label="${tr("보기", "View")}" class="btn-group" data-variant="secondary">
  <button class="btn btn-secondary">${tr("목록", "List")}</button>
  <button class="btn btn-secondary">${tr("보드", "Board")}</button>
</div>`}
        >
          <div role="group" aria-label={tr("보기", "View")} className="btn-group" data-variant="secondary">
            <button className="btn btn-secondary">{tr("목록", "List")}</button>
            <button className="btn btn-secondary">{tr("보드", "Board")}</button>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="ButtonGroup"
          note={tr("role=\"group\"인 <div>. aria-label이나 aria-labelledby로 이름을 주세요. 네이티브 속성은 <div>로 갑니다.", "A <div role=\"group\">: name it with aria-label or aria-labelledby. Native attributes go to the <div>.")}
          rows={[
            { name: "variant", type: '"primary" | "secondary" | "transparent" | "danger"', default: '"secondary"', description: tr("안의 Button 변형(버튼의 것이 이깁니다). IconButton은 같은 채움.", "The Buttons' variant (a button's own wins). IconButtons take the same fill.") },
            { name: "size", type: '"md" | "sm"', description: tr("안의 Button·IconButton 크기.", "The Buttons' and IconButtons' size.") },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("가로 또는 세로.", "A row or a column.") },
            { name: "attached", type: "boolean", default: "true", description: tr("맞닿은 모서리를 각지게 합쳐 한 막대로. false면 8px 간격.", "Joined into one bar with square inner corners. false: 8px apart.") },
            { name: "disabled", type: "boolean", default: "false", description: tr("모든 버튼을 비활성(버튼의 disabled={false}가 이깁니다).", "Disables every button (a button's disabled={false} wins).") },
          ]}
        />
      </Props>
    </>
  );
}
