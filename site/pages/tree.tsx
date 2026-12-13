import { useState, type FormEvent } from "react";
import { Button, Field, Tree, type TreeNode } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const files: TreeNode[] = tr([
  {
    id: "design", label: "디자인", icon: I.folder, children: [
      { id: "logo", label: "로고.svg", icon: I.file },
      { id: "screens", label: "화면", icon: I.folder, children: [{ id: "home", label: "홈.png", icon: I.file }, { id: "settings", label: "설정.png", icon: I.file }] },
    ],
  },
  {
    id: "finance", label: "재무", icon: I.folder, children: [
      { id: "budget", label: "2026 예산.xlsx", icon: I.file },
      { id: "audit", label: "감사 기록 (잠김)", icon: I.lock, disabled: true, children: [{ id: "q1", label: "1분기.pdf", icon: I.file }] },
    ],
  },
  { id: "notes", label: "회의록.md", icon: I.file },
], [
  {
    id: "design", label: "Design", icon: I.folder, children: [
      { id: "logo", label: "logo.svg", icon: I.file },
      { id: "screens", label: "Screens", icon: I.folder, children: [{ id: "home", label: "home.png", icon: I.file }, { id: "settings", label: "settings.png", icon: I.file }] },
    ],
  },
  {
    id: "finance", label: "Finance", icon: I.folder, children: [
      { id: "budget", label: "2026 budget.xlsx", icon: I.file },
      { id: "audit", label: "Audit log (locked)", icon: I.lock, disabled: true, children: [{ id: "q1", label: "Q1.pdf", icon: I.file }] },
    ],
  },
  { id: "notes", label: "meeting-notes.md", icon: I.file },
]);

const regions: TreeNode[] = tr([
  { id: "seoul", label: "서울", children: [{ id: "gangnam", label: "강남구" }, { id: "mapo", label: "마포구" }, { id: "jongno", label: "종로구" }] },
  { id: "busan", label: "부산", children: [{ id: "haeundae", label: "해운대구" }, { id: "suyeong", label: "수영구", disabled: true }] },
  { id: "jeju", label: "제주" },
], [
  { id: "ca", label: "California", children: [{ id: "sf", label: "San Francisco" }, { id: "la", label: "Los Angeles" }, { id: "sd", label: "San Diego" }] },
  { id: "ny", label: "New York", children: [{ id: "nyc", label: "New York City" }, { id: "buf", label: "Buffalo", disabled: true }] },
  { id: "wa", label: "Washington" },
]);

const FILES = tr("파일", "Files");
const REGIONS = tr("배송 지역", "Shipping regions");

const controls = {
  selectionMode: ctl.radio("selectionMode", ["none", "single", "multiple"], "single"),
  checkboxes: ctl.bool("checkboxes", false, { description: tr("3상태 체크박스. 부모가 자식을 따릅니다.", "Tri-state checkboxes; a parent follows its children.") }),
  icons: ctl.bool(tr("아이콘", "Icons"), true),
  disabled: ctl.bool("disabled"),
  rtl: rtlControl,
};

const strip = (nodes: TreeNode[]): TreeNode[] => nodes.map(({ icon: _, children, ...n }) => ({ ...n, children: children && strip(children) }));

const TEAM = tr("팀", "Teams");
const org: TreeNode[] = tr(
  [{ id: "product", label: "제품 본부", hasChildren: true }, { id: "growth", label: "성장 본부", hasChildren: true }],
  [{ id: "product", label: "Product", hasChildren: true }, { id: "growth", label: "Growth", hasChildren: true }],
);
const staff: Record<string, TreeNode[]> = tr(
  {
    product: [{ id: "design-team", label: "디자인 팀", hasChildren: true }, { id: "kim", label: "김하나", icon: I.user }],
    "design-team": [{ id: "lee", label: "이도윤", icon: I.user }, { id: "park", label: "박서연", icon: I.user }],
    growth: [{ id: "choi", label: "최민", icon: I.user }],
  },
  {
    product: [{ id: "design-team", label: "Design", hasChildren: true }, { id: "kim", label: "Avery Chen", icon: I.user }],
    "design-team": [{ id: "lee", label: "Jordan Lee", icon: I.user }, { id: "park", label: "Sam Patel", icon: I.user }],
    growth: [{ id: "choi", label: "Maya Brooks", icon: I.user }],
  },
);
const loadTeam = (node: TreeNode) => new Promise<TreeNode[]>((resolve) => setTimeout(() => resolve(staff[node.id] ?? []), 700));

function FormExample() {
  const [sent, setSent] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new FormData(e.currentTarget).getAll("regions").join(", ") || tr("없음", "none"));
  };
  return (
    <form className="grid w-full max-w-sm gap-3" onSubmit={submit} onReset={() => setSent("")}>
      <Field label={REGIONS} description={tr("부모를 체크하면 아래가 모두 체크됩니다.", "Checking a parent checks everything under it.")}>
        <Tree items={regions} checkboxes name="regions" defaultValue={[tr("gangnam", "sf")]} defaultExpanded={[tr("seoul", "ca"), tr("busan", "ny")]} />
      </Field>
      <div className="flex gap-2">
        <Button size="sm" type="submit">{tr("저장", "Save")}</Button>
        <Button size="sm" type="reset" variant="secondary">{tr("되돌리기", "Reset")}</Button>
      </div>
      <p className="text-sm text-text-hint">{tr("보낸 값", "Submitted")}: {sent || "—"}</p>
    </form>
  );
}

function ControlledExample() {
  const [expanded, setExpanded] = useState<string[]>(["finance"]);
  const [value, setValue] = useState<string[]>(["budget"]);
  return (
    <div className="grid w-full max-w-sm gap-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setExpanded(["design", "screens", "finance"])}>{tr("모두 펼치기", "Expand all")}</Button>
        <Button size="sm" variant="secondary" onClick={() => setExpanded([])}>{tr("모두 접기", "Collapse all")}</Button>
      </div>
      <Tree label={FILES} items={files} expanded={expanded} onExpandedChange={setExpanded} value={value} onValueChange={setValue} />
      <p className="text-sm text-text-hint">{tr("선택", "Selected")}: {value.join(", ") || "—"}</p>
    </div>
  );
}

export default function TreePage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("Tab으로 들어가 →로 열고 ←로 닫아 보세요. *는 형제를 모두 펼칩니다.", "Tab in, open with → and close with ←. * opens every sibling.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full max-w-sm">
              <Tree
                key={`${v.selectionMode}-${v.checkboxes}`}
                label={FILES}
                items={v.icons ? files : strip(files)}
                selectionMode={v.selectionMode}
                checkboxes={v.checkboxes}
                defaultExpanded={["finance"]}
                disabled={v.disabled}
              />
            </div>
          </Dir>
        )}
        code={(v) => snippet(["Tree"], `const items = [
  { id: "design", label: "${tr("디자인", "Design")}",${v.icons ? " icon: <FolderIcon />," : ""} children: [
    { id: "logo", label: "${tr("로고.svg", "logo.svg")}"${v.icons ? ", icon: <FileIcon />" : ""} },
  ] },
  { id: "finance", label: "${tr("재무", "Finance")}",${v.icons ? " icon: <FolderIcon />," : ""} children: [
    { id: "budget", label: "${tr("2026 예산.xlsx", "2026 budget.xlsx")}"${v.icons ? ", icon: <FileIcon />" : ""} },
    { id: "audit", label: "${tr("감사 기록", "Audit log")}", disabled: true, children: [/* … */] },
  ] },
];

${dirCode(v.rtl, jsx("Tree", {
  label: FILES,
  items: raw("items"),
  selectionMode: unless(v.selectionMode, "single"),
  checkboxes: v.checkboxes || undefined,
  defaultExpanded: raw('["finance"]'),
  disabled: v.disabled,
}))}`)}
      />

      <Examples>
        <Example
          title={tr("제어: 펼침과 선택", "Controlled: expanded and selected")}
          description={tr("expanded·value를 앱이 들고 있으면 버튼으로 펼치고 접을 수 있습니다.", "Hold expanded and value in your app to open and close branches from elsewhere.")}
          stage="start"
          code={`const [expanded, setExpanded] = useState(["finance"]);
const [value, setValue] = useState(["budget"]);

<Button onClick={() => setExpanded(["design", "screens", "finance"])}>${tr("모두 펼치기", "Expand all")}</Button>
<Tree
  label="${FILES}"
  items={items}
  expanded={expanded}
  onExpandedChange={setExpanded}
  value={value}
  onValueChange={setValue}
/>`}
        >
          <ControlledExample />
        </Example>

        <Example
          title={tr("여러 개 선택", "Multiple selection")}
          description={tr("Shift+클릭은 범위, Ctrl/⌘+클릭은 하나씩 더하고 뺍니다. 키보드는 Space와 Shift+↑/↓, Ctrl/⌘+A.", "Shift+click takes a range, Ctrl/⌘+click adds or removes one. From the keyboard: Space, Shift+↑/↓ and Ctrl/⌘+A.")}
          stage="start"
          code={`<Tree label="${REGIONS}" items={regions} selectionMode="multiple" defaultExpanded={["${tr("seoul", "ca")}"]} />`}
        >
          <div className="w-full max-w-sm"><Tree label={REGIONS} items={regions} selectionMode="multiple" defaultExpanded={[tr("seoul", "ca")]} /></div>
        </Example>

        <Example
          title={tr("체크박스와 폼", "Checkboxes in a form")}
          description={tr("체크한 노드마다 name으로 하나씩 제출됩니다(부모 포함). 잠긴 노드는 부모를 따라 바뀌지 않습니다.", "Each checked node is submitted under name, parents included. A locked node doesn't change with its parent.")}
          stage="start"
          code={`<Field label="${REGIONS}">
  <Tree items={regions} checkboxes name="regions" defaultValue={["${tr("gangnam", "sf")}"]} />
</Field>`}
        >
          <FormExample />
        </Example>

        <Example
          title={tr("펼칠 때 불러오기", "Load on expand")}
          description={tr("hasChildren인 노드를 처음 펼치면 loadChildren을 부르고, 그동안 화살표 자리에 스피너가 돕니다. 실패하면 다시 접혀 다음에 다시 시도합니다.", "The first time a node marked hasChildren opens, loadChildren runs and a spinner takes the arrow's place. If it fails, the node closes and tries again next time.")}
          stage="start"
          code={`<Tree
  label="${TEAM}"
  selectionMode="none"
  items={[{ id: "product", label: "${tr("제품 본부", "Product")}", hasChildren: true }]}
  loadChildren={(node) => fetch(\`/api/teams/\${node.id}\`).then((r) => r.json())}
/>`}
        >
          <div className="w-full max-w-sm"><Tree label={TEAM} items={org} loadChildren={loadTeam} selectionMode="none" /></div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Tree"
          note={tr("데이터 배열(items)을 받습니다. 닫힌 가지까지 알아야 키보드 이동·범위 선택·체크 전파·지연 로딩을 할 수 있어서입니다. 네이티브 속성은 role=\"tree\" 목록으로 갑니다.", "It takes a data array (items): moving by key, ranges, cascading checks and lazy loading all need the closed branches too. Native attributes go to the role=\"tree\" list.")}
          rows={[
            { name: "items", type: "TreeNode[]", required: true, description: tr("{ id, label, children?, hasChildren?, disabled?, icon?, textValue? }. id는 트리 전체에서 고유합니다.", "{ id, label, children?, hasChildren?, disabled?, icon?, textValue? }. Ids are unique across the tree.") },
            { name: "selectionMode", type: '"none" | "single" | "multiple"', default: '"single"', description: tr("none이면 고를 수 없고, 가지를 누르면 펼칩니다.", "none: nothing can be chosen, and a click on a branch opens it.") },
            { name: "checkboxes", type: "boolean", default: "false", description: tr("3상태 체크박스. 부모를 체크하면 아래가 모두, 부모는 자식을 따라 체크·혼합이 됩니다.", "Tri-state checkboxes. Checking a parent checks all under it; a parent is checked or mixed as its children are.") },
            { name: "value · defaultValue", type: "string[]", description: tr("고른(체크한) 노드 id. 체크박스에서는 체크된 부모도 들어갑니다.", "The chosen (checked) node ids. With checkboxes, checked parents are listed too.") },
            { name: "onValueChange", type: "(value: string[]) => void", description: tr("트리 순서로.", "In tree order.") },
            { name: "expanded · defaultExpanded", type: "string[]", description: tr("열린 가지의 id.", "The open branches' ids.") },
            { name: "onExpandedChange", type: "(expanded: string[]) => void", description: tr("열고 닫을 때.", "When a branch opens or closes.") },
            { name: "loadChildren", type: "(node) => Promise<TreeNode[]>", description: tr("hasChildren인 노드를 처음 펼칠 때 자식을 불러옵니다.", "Loads a hasChildren node's children the first time it opens.") },
            { name: "label", type: "string", description: tr("접근성 이름. Field 안에서는 Field의 label.", "The accessible name. Inside a Field, the Field's label.") },
            { name: "name · form", type: "string", description: tr("고른 id마다 숨은 input 하나로 제출. reset하면 처음 값으로.", "Submits one hidden input per chosen id; a reset brings back the first value.") },
            { name: "disabled", type: "boolean", default: "false", description: tr("전체 비활성(노드마다는 node.disabled).", "Disables the whole tree (node.disabled for one).") },
            { name: "emptyLabel", type: "ReactNode", default: tr('"항목이 없습니다"', '"No items"'), description: tr("items가 비었을 때.", "Shown without items.") },
            { name: "loadingLabel", type: "string", default: tr('"불러오는 중"', '"Loading"'), description: tr("자식을 불러오는 노드의 이름 뒤에 읽힙니다.", "Read after the name of a node whose children are loading.") },
          ]}
        />
        <PropsTable
          title={tr("키보드", "Keyboard")}
          rows={[
            { name: "↑ ↓ · Home End", type: tr("이동", "Move"), description: tr("보이는 노드 사이(비활성은 건너뜀).", "Between visible nodes (disabled ones are skipped).") },
            { name: "→", type: tr("열기·들어가기", "Open, enter"), description: tr("닫힌 가지는 열고, 열린 가지는 첫 자식으로. RTL에서는 ←.", "Opens a closed branch, or moves to its first child. ← right to left.") },
            { name: "←", type: tr("닫기·올라가기", "Close, climb"), description: tr("열린 가지는 닫고, 그 밖에는 부모로. RTL에서는 →.", "Closes an open branch, else moves to the parent. → right to left.") },
            { name: "*", type: tr("형제 펼치기", "Open siblings"), description: tr("같은 단계의 가지를 모두 엽니다.", "Opens every branch at the same level.") },
            { name: "Enter · Space", type: tr("고르기", "Choose"), description: tr("여러 개 선택에서 Space는 켜고 끄기, Shift+Space는 범위.", "In multiple selection Space toggles; Shift+Space takes a range.") },
            { name: tr("Shift+↑ ↓ · Ctrl/⌘+A", "Shift+↑ ↓ · Ctrl/⌘+A"), type: tr("범위·모두", "Range, all"), description: tr("여러 개 선택에서.", "In multiple selection.") },
            { name: tr("글자", "Letters"), type: tr("찾기", "Find"), description: tr("그 글자로 시작하는 다음 노드로(초성 포함).", "The next node starting with them (Korean initials too).") },
          ]}
        />
      </Props>
    </>
  );
}
