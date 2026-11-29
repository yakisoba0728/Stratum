import { useMemo, useState } from "react";
import {
  Badge, Button, DataTable, IconButton, Menu, Pagination, SearchInput, SelectionBar, toast,
  type Column, type ColumnSizes, type ColumnVisibility, type RowId, type SortState,
} from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

/* ---------- Data ---------- */

type Member = { id: string; name: string; role: "owner" | "admin" | "editor" | "viewer" | "invited"; email: string; projects: number };
const ROLE: Record<Member["role"], [string, "accent" | "success" | "neutral" | "warning"]> = {
  owner: ["소유자", "accent"], admin: ["관리자", "accent"], editor: ["편집자", "success"], viewer: ["뷰어", "neutral"], invited: ["초대됨", "warning"],
};
const ROLE_ORDER = ["owner", "admin", "editor", "viewer", "invited"];
const NAMES = ["김하늘", "이도윤", "박서연", "최민준", "정유나", "한지우", "강태오", "윤채원", "임시우", "오다은", "서준혁", "신아린"];
const LOGINS = ["haneul", "doyun", "seoyeon", "minjun", "yuna", "jiwoo", "taeo", "chaewon", "siwoo", "daeun", "junhyuk", "arin"];
const ROLES: Member["role"][] = ["owner", "admin", "editor", "editor", "viewer", "editor", "viewer", "admin", "invited", "editor", "viewer", "invited"];
const MEMBERS: Member[] = NAMES.map((name, i) => ({ id: `m${i + 1}`, name, role: ROLES[i]!, email: `${LOGINS[i]}@example.com`, projects: (i * 7) % 11 }));
const byRole = (a: Member, b: Member) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role);

const memberColumns = (sticky: boolean, sortable: boolean, resizable = false): Column<Member>[] => [
  { key: "name", header: "이름", sortable, sticky, resizable, width: 140, hideable: false, cell: (m) => <span className="font-medium">{m.name}</span> },
  { key: "role", header: "역할", sortable, resizable, width: 112, sort: byRole, cell: (m) => <Badge tone={ROLE[m.role][1]}>{ROLE[m.role][0]}</Badge> },
  { key: "email", header: "이메일", sortable, resizable, width: "minmax(220px, 1fr)", minWidth: 160, cell: (m) => <span className="text-text-hint">{m.email}</span> },
  { key: "projects", header: "프로젝트", sortable, resizable, align: "end", width: 104 },
];
// Built once per (sticky, sortable, resizable): a new comparator every render would re-sort the rows each time.
const COLUMN_SETS = new Map([true, false].flatMap((s) => [true, false].flatMap((o) => [true, false].map((r) => [`${s}${o}${r}`, memberColumns(s, o, r)] as const))));

type Invoice = { id: string; customer: string; amount: number; status: "paid" | "pending" | "refunded" | "failed"; issued: string };
const STATUS: Record<Invoice["status"], [string, "success" | "warning" | "neutral" | "danger"]> = {
  paid: ["결제 완료", "success"], pending: ["대기", "warning"], refunded: ["환불", "neutral"], failed: ["실패", "danger"],
};
const CUSTOMERS = ["주식회사 다온", "한빛 스튜디오", "이서진", "모래알 출판", "그린팜", "박지민", "오로라 랩", "카페 소금", "누리 학원", "정하은", "바람 공방", "새벽 베이커리", "한결 법무", "온새미 디자인", "푸른 약국", "도담 어린이집", "별빛 여행", "단비 농장"];
const STATUSES: Invoice["status"][] = ["paid", "paid", "pending", "paid", "refunded", "paid", "failed", "paid", "pending"];
const INVOICES: Invoice[] = CUSTOMERS.map((customer, i) => ({
  id: `INV-2026-${String(1180 - i * 7).padStart(4, "0")}`, customer, amount: ((i * 7919) % 97) * 1000 + 9900,
  status: STATUSES[i % STATUSES.length]!, issued: `2026-${String(11 - Math.floor(i / 6)).padStart(2, "0")}-${String(28 - ((i * 5) % 27)).padStart(2, "0")}`,
}));
const won = new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW" });
const invoiceColumns: Column<Invoice>[] = [
  { key: "id", header: "청구서", sticky: true, width: 148, resizable: true, minWidth: 120, maxWidth: 240, hideable: false, cell: (p) => <span className="font-mono text-sm text-text-hint">{p.id}</span> },
  { key: "customer", header: "고객", sortable: true, resizable: true, width: "minmax(160px, 1fr)", minWidth: 120 },
  { key: "amount", header: "금액", sortable: true, resizable: true, align: "end", width: 128, minWidth: 96, cell: (p) => <span className="font-mono text-sm">{won.format(p.amount)}</span> },
  { key: "status", header: "상태", width: 120, cell: (p) => <Badge tone={STATUS[p.status][1]} dot>{STATUS[p.status][0]}</Badge> },
  { key: "issued", header: "발행일", sortable: true, width: 120 },
];

/** A pretend server: sorts the whole list and returns one page (the table shows it as given: manualSort). */
function fetchInvoices(sort: SortState | null, page: number, per: number) {
  const all = [...INVOICES];
  if (sort) {
    const col = sort.key as keyof Invoice, dir = sort.direction === "descending" ? -1 : 1;
    all.sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * dir);
  }
  return all.slice((page - 1) * per, page * per);
}

/* ---------- Playground ---------- */

const controls = {
  selectable: ctl.bool("selectable", true, { description: "체크박스 열과 SelectionBar." }),
  sortable: ctl.bool("sortable (열)", true),
  sticky: ctl.bool("sticky (첫 열 고정)", true),
  density: ctl.radio("density", ["comfortable", "compact"], "comfortable"),
  loading: ctl.bool("loading"),
  empty: ctl.bool("rows 비우기", false, { description: "empty 슬롯이 보입니다." }),
  rowAction: ctl.bool("onRowAction", true, { description: "행 클릭·Enter." }),
  keyboardNavigation: ctl.radio("keyboardNavigation", ["row", "cell"], "row", { description: "cell이면 표가 Tab 정거장 하나인 데이터 그리드(화살표로 칸 이동)." }),
  resizable: ctl.bool("resizable (열)", false, { description: "머리글 끝의 손잡이를 끌거나 ←/→. 두 번 누르면 내용에 맞춤." }),
  columnsMenu: ctl.bool("DataTable.ColumnsMenu", false, { description: "툴바에 \"열 표시\" 메뉴(columnVisibility)." }),
  rtl: rtlControl,
};

type PreviewValues = {
  selectable: boolean; sortable: boolean; sticky: boolean; density: "comfortable" | "compact"; loading: boolean; empty: boolean; rowAction: boolean;
  keyboardNavigation: "row" | "cell"; resizable: boolean; columnsMenu: boolean; rtl: boolean;
};

function Preview({ v }: { v: PreviewValues }) {
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set());
  const [visibility, setVisibility] = useState<ColumnVisibility>({});
  const rows = v.empty ? [] : MEMBERS;
  const shown = rows.filter((m) => selected.has(m.id)).length;
  const columns = COLUMN_SETS.get(`${v.sticky}${v.sortable}${v.resizable}`)!;
  return (
    <section className="data-table-card w-full" aria-labelledby="dt-play-h">
      <div className="data-table-toolbar">
        <h3 id="dt-play-h" className="font-semibold" style={{ marginInlineEnd: "auto" }}>팀원</h3>
        {v.columnsMenu && <DataTable.ColumnsMenu columns={columns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} />}
        <Button size="sm" variant="secondary" onClick={() => toast("팀원 초대 창을 엽니다")}>팀원 초대</Button>
      </div>
      <DataTable
        aria-labelledby="dt-play-h"
        style={{ maxHeight: 360 }}
        columns={columns}
        columnVisibility={v.columnsMenu ? visibility : undefined}
        keyboardNavigation={v.keyboardNavigation}
        rows={rows}
        getRowId={(m) => m.id}
        selectable={v.selectable}
        selected={v.selectable ? selected : undefined}
        onSelectedChange={v.selectable ? setSelected : undefined}
        density={v.density}
        loading={v.loading}
        rowLabel={(m) => m.name}
        onRowAction={v.rowAction ? (m) => toast(`${m.name} 님의 프로필을 엽니다`) : undefined}
        empty="아직 팀원이 없습니다. 팀원을 초대해 보세요."
      />
      <div className="data-table-footer">전체 {rows.length}명</div>
      {v.selectable && (
        <SelectionBar count={shown} unit="명 선택됨" label="선택한 팀원" onClear={() => setSelected(new Set())}>
          <Button size="sm" variant="secondary" onClick={() => toast(`${shown}명을 내보냈습니다`, { tone: "success" })}>내보내기</Button>
        </SelectionBar>
      )}
    </section>
  );
}

/* ---------- Examples ---------- */

const PER_PAGE = 6;
function InvoicesExample() {
  const [sort, setSort] = useState<SortState | null>({ key: "issued", direction: "descending" });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set());
  const [visibility, setVisibility] = useState<ColumnVisibility>({});
  const [sizes, setSizes] = useState<ColumnSizes>({});
  // The "server" sorts everything and sends one page; manualSort shows it in that order.
  const rows = useMemo(() => fetchInvoices(sort, page, PER_PAGE), [sort, page]);
  const count = Math.ceil(INVOICES.length / PER_PAGE);
  const total = INVOICES.filter((i) => selected.has(i.id)).reduce((n, i) => n + i.amount, 0);
  return (
    <section className="data-table-card w-full" aria-labelledby="dt-inv-h">
      <div className="data-table-toolbar">
        <h4 id="dt-inv-h" className="font-semibold" style={{ marginInlineEnd: "auto" }}>청구서</h4>
        <Button size="sm" variant="transparent" disabled={!Object.keys(sizes).length} onClick={() => setSizes({})}>너비 되돌리기</Button>
        <DataTable.ColumnsMenu columns={invoiceColumns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} heading="표시할 열" />
      </div>
      <DataTable
        aria-labelledby="dt-inv-h"
        density="compact"
        columns={invoiceColumns}
        rows={rows}
        getRowId={(i) => i.id}
        manualSort
        sort={sort}
        onSortChange={(s) => { setSort(s); setPage(1); }}
        columnVisibility={visibility}
        columnSizes={sizes}
        onColumnSizeChange={(next) => setSizes(next)}
        selected={selected}
        onSelectedChange={setSelected}
        rowLabel={(i) => i.id}
      />
      <div className="data-table-footer flex-wrap py-2">
        <span>전체 {INVOICES.length}건</span>
        <Pagination className="ml-auto" count={count} page={page} onPageChange={setPage} aria-label="청구서 쪽" />
      </div>
      <SelectionBar count={selected.size} unit="건 선택됨" label="선택한 청구서" onClear={() => setSelected(new Set())}>
        <Button size="sm" variant="secondary" onClick={() => toast(`청구서 ${selected.size}건(${won.format(total)})을 PDF로 받습니다`)}>PDF로 받기</Button>
      </SelectionBar>
    </section>
  );
}

function SearchExample() {
  const [query, setQuery] = useState("");
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set());
  const q = query.trim().toLowerCase();
  const rows = MEMBERS.filter((m) => !removed.has(m.id) && (!q || m.name.includes(q) || m.email.includes(q)));
  const picked = rows.filter((m) => selected.has(m.id));
  return (
    <section className="data-table-card w-full" aria-labelledby="dt-search-h">
      <div className="data-table-toolbar">
        <h4 id="dt-search-h" className="mr-auto font-semibold">프로젝트 멤버</h4>
        <SearchInput size="sm" aria-label="멤버 검색" placeholder="이름, 이메일" value={query} onChange={(e) => setQuery(e.target.value)} onClear={() => setQuery("")} />
      </div>
      <DataTable
        aria-labelledby="dt-search-h"
        style={{ maxHeight: 320 }}
        columns={COLUMN_SETS.get("truetruefalse")!}
        rows={rows}
        getRowId={(m) => m.id}
        selected={selected}
        onSelectedChange={setSelected}
        rowLabel={(m) => m.name}
        empty={
          <>
            <strong className="text-text">맞는 멤버가 없습니다</strong>
            <span className="text-sm">‘{query.trim()}’와 맞는 이름이나 이메일을 찾지 못했습니다.</span>
            <Button size="sm" variant="secondary" className="mt-2" onClick={() => setQuery("")}>검색 지우기</Button>
          </>
        }
      />
      <div className="data-table-footer">{rows.length}명 표시</div>
      <SelectionBar count={picked.length} unit="명 선택됨" label="선택한 멤버" onClear={() => setSelected(new Set())}>
        <Button
          size="sm"
          variant="danger"
          onClick={() => {
            setRemoved((r) => new Set([...r, ...picked.map((m) => m.id)]));
            setSelected(new Set());
            toast(`${picked.length}명을 프로젝트에서 뺐습니다`, { action: { label: "실행 취소", onClick: () => setRemoved(new Set()) } });
          }}
        >
          프로젝트에서 빼기
        </Button>
      </SelectionBar>
    </section>
  );
}

type Share = { id: string; file: string; owner: string; access: "보기" | "편집" };
const SHARES: Share[] = [
  { id: "s1", file: "2026 예산안.xlsx", owner: "김하늘", access: "편집" },
  { id: "s2", file: "브랜드 가이드.pdf", owner: "박서연", access: "보기" },
  { id: "s3", file: "출시 일정.md", owner: "이도윤", access: "편집" },
  { id: "s4", file: "고객 인터뷰 요약.docx", owner: "정유나", access: "보기" },
];
const shareColumns: Column<Share>[] = [
  { key: "file", header: "파일", width: "minmax(180px, 1fr)", sortable: true, cell: (s) => <a className="link" href="#/datatable" onClick={(e) => { e.preventDefault(); toast(`${s.file}을(를) 엽니다`); }}>{s.file}</a> },
  { key: "owner", header: "소유자", width: 112, sortable: true },
  { key: "access", header: "권한", width: 96, cell: (s) => <Badge tone={s.access === "편집" ? "accent" : "neutral"}>{s.access}</Badge> },
  {
    key: "actions", header: "동작", width: 72, align: "end",
    cell: (s) => (
      <Menu align="end" trigger={<IconButton size="xs" label={`${s.file} 동작`} icon={I.more} />}>
        <Menu.Item onSelect={() => toast(`${s.file} 링크를 복사했습니다`)}>링크 복사</Menu.Item>
        <Menu.Item onSelect={() => toast(`${s.file} 공유를 멈췄습니다`)}>공유 중지</Menu.Item>
      </Menu>
    ),
  },
];

function CellsExample() {
  return (
    <section className="data-table-card w-full" aria-labelledby="dt-cell-h">
      <div className="data-table-toolbar"><h4 id="dt-cell-h" className="font-semibold">공유한 파일</h4></div>
      <DataTable aria-labelledby="dt-cell-h" keyboardNavigation="cell" columns={shareColumns} rows={SHARES} getRowId={(s) => s.id} />
    </section>
  );
}

export default function DataTablePage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        render={(v) => <Dir rtl={v.rtl}><Preview key={`${v.selectable}`} v={v} /></Dir>}
        code={(v) =>
          snippet(["DataTable", "SelectionBar", "Badge", "Button", "type Column", ...(v.columnsMenu ? ["type ColumnVisibility"] : [])], `const columns: Column<Member>[] = [
  { key: "name", header: "이름"${v.sortable ? ", sortable: true" : ""}${v.sticky ? ", sticky: true" : ""}${v.resizable ? ", resizable: true" : ""}, width: 140${v.columnsMenu ? ", hideable: false" : ""} },
  { key: "role", header: "역할"${v.sortable ? ", sortable: true" : ""}${v.resizable ? ", resizable: true" : ""}, width: 112, cell: (m) => <Badge tone="success">{m.role}</Badge> },
  { key: "email", header: "이메일"${v.sortable ? ", sortable: true" : ""}${v.resizable ? ", resizable: true, minWidth: 160" : ""}, width: "minmax(220px, 1fr)" },
  { key: "projects", header: "프로젝트"${v.sortable ? ", sortable: true" : ""}${v.resizable ? ", resizable: true" : ""}, align: "end", width: 104 },
];
${v.columnsMenu ? "const [visibility, setVisibility] = useState<ColumnVisibility>({});\n" : ""}
${dirCode(v.rtl, `<section className="data-table-card" aria-labelledby="members-h">
  <div className="data-table-toolbar">
    <h3 id="members-h" className="mr-auto">팀원</h3>${v.columnsMenu ? `
    <DataTable.ColumnsMenu columns={columns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} />` : ""}
  </div>
${jsx("DataTable", {
            "aria-labelledby": "members-h", columns: raw("columns"), columnVisibility: v.columnsMenu ? raw("visibility") : undefined,
            keyboardNavigation: unless(v.keyboardNavigation, "row"), rows: raw(v.empty ? "[]" : "members"), getRowId: raw("(m) => m.id"),
            selected: v.selectable ? raw("selected") : undefined, onSelectedChange: v.selectable ? raw("setSelected") : undefined,
            density: unless(v.density, "comfortable"), loading: v.loading, rowLabel: raw("(m) => m.name"),
            onRowAction: v.rowAction ? raw("(m) => openProfile(m)") : undefined, empty: "아직 팀원이 없습니다.",
          }).replace(/^/gm, "  ")}
  <div className="data-table-footer">전체 {members.length}명</div>${v.selectable ? `
  <SelectionBar count={selected.size} unit="명 선택됨" onClear={() => setSelected(new Set())}>
    <Button size="sm" variant="secondary">내보내기</Button>
  </SelectionBar>` : ""}
</section>`)}`)
        }
      />

      <Examples>
        <Example
          title="청구서: 서버 정렬, 열 표시, 열 크기"
          description={<>manualSort면 표는 받은 순서대로 그리고 머리글 클릭은 onSortChange·aria-sort로만 알립니다. 서버가 정렬한 한 쪽을 넘기세요. DataTable.ColumnsMenu는 columnVisibility를 고치는 &quot;열 표시&quot; 메뉴이고(hideable: false인 열과 마지막 열은 끌 수 없음), resizable 열은 머리글 끝을 끌거나 손잡이에서 ←/→로 넓힙니다. 선택은 제어하므로 쪽을 넘겨도 남습니다.</>}
          stage="fill"
          code={`const columns: Column<Invoice>[] = [
  { key: "id", header: "청구서", sticky: true, width: 148, resizable: true, minWidth: 120, maxWidth: 240, hideable: false },
  { key: "customer", header: "고객", sortable: true, resizable: true, width: "minmax(160px, 1fr)", minWidth: 120 },
  { key: "amount", header: "금액", sortable: true, resizable: true, align: "end", width: 128 },
  { key: "status", header: "상태", width: 120, cell: (i) => <Badge tone="success" dot>{i.status}</Badge> },
  { key: "issued", header: "발행일", sortable: true, width: 120 },
];

const [sort, setSort] = useState<SortState | null>({ key: "issued", direction: "descending" });
const [page, setPage] = useState(1);
const [visibility, setVisibility] = useState<ColumnVisibility>({});
const [sizes, setSizes] = useState<ColumnSizes>({}); // 저장해 두면 다음 방문에도 같은 너비
const { rows, pageCount } = useInvoices({ sort, page }); // 서버가 정렬·쪽 나누기

<section className="data-table-card" aria-labelledby="inv-h">
  <div className="data-table-toolbar">
    <h4 id="inv-h" className="mr-auto">청구서</h4>
    <Button size="sm" variant="transparent" onClick={() => setSizes({})}>너비 되돌리기</Button>
    <DataTable.ColumnsMenu columns={columns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} heading="표시할 열" />
  </div>
  <DataTable
    aria-labelledby="inv-h"
    density="compact"
    columns={columns}
    rows={rows}
    getRowId={(i) => i.id}
    manualSort
    sort={sort}
    onSortChange={(s) => { setSort(s); setPage(1); }}
    columnVisibility={visibility}
    columnSizes={sizes}
    onColumnSizeChange={(next) => setSizes(next)}
    selected={selected}
    onSelectedChange={setSelected}
  />
  <div className="data-table-footer">
    <span>전체 {invoices.length}건</span>
    <Pagination className="ml-auto" count={pageCount} page={page} onPageChange={setPage} aria-label="청구서 쪽" />
  </div>
  <SelectionBar count={selected.size} unit="건 선택됨" onClear={() => setSelected(new Set())}>
    <Button size="sm" variant="secondary">PDF로 받기</Button>
  </SelectionBar>
</section>`}
        >
          <InvoicesExample />
        </Example>

        <Example
          title="검색, 빈 상태, 되돌릴 수 있는 삭제"
          description="empty에는 아무 노드나 들어갑니다. 지운 행은 접히며 빠지고, 토스트의 동작 버튼으로 되돌립니다."
          stage="fill"
          code={`<section className="data-table-card" aria-labelledby="pm-h">
  <div className="data-table-toolbar">
    <h4 id="pm-h" className="mr-auto">프로젝트 멤버</h4>
    <SearchInput size="sm" aria-label="멤버 검색" value={query} onChange={(e) => setQuery(e.target.value)} onClear={() => setQuery("")} />
  </div>
  <DataTable
    aria-labelledby="pm-h"
    columns={columns}
    rows={filtered}
    getRowId={(m) => m.id}
    selected={selected}
    onSelectedChange={setSelected}
    empty={<>
      <strong className="text-text">맞는 멤버가 없습니다</strong>
      <Button size="sm" variant="secondary" onClick={() => setQuery("")}>검색 지우기</Button>
    </>}
  />
  <SelectionBar count={picked.length} unit="명 선택됨" onClear={() => setSelected(new Set())}>
    <Button size="sm" variant="danger" onClick={removePicked}>프로젝트에서 빼기</Button>
  </SelectionBar>
</section>

// removePicked: 행을 빼고
toast(\`\${n}명을 프로젝트에서 뺐습니다\`, { action: { label: "실행 취소", onClick: restore } });`}
        >
          <SearchExample />
        </Example>

        <Example
          title="칸 탐색(데이터 그리드)"
          description={<>keyboardNavigation=&quot;cell&quot;이면 표가 Tab 정거장 하나가 되고 화살표·Home/End·Ctrl+Home/End·PageUp/PageDown으로 칸을 옮깁니다. 머리글 칸에서 Enter/Space는 정렬. 링크나 메뉴 버튼 하나뿐인 칸은 바로 그 위젯에 포커스가 가고, 위젯이 여럿인 칸은 Enter/F2로 들어가 Esc로 나옵니다. 칸을 옮길 때 행을 다시 그리지 않습니다.</>}
          stage="fill"
          code={`const columns: Column<Share>[] = [
  { key: "file", header: "파일", sortable: true, cell: (s) => <a className="link" href={s.url}>{s.file}</a> },
  { key: "owner", header: "소유자", width: 112, sortable: true },
  { key: "access", header: "권한", width: 96, cell: (s) => <Badge>{s.access}</Badge> },
  {
    key: "actions", header: "동작", width: 72, align: "end",
    cell: (s) => (
      <Menu align="end" trigger={<IconButton size="xs" label={\`\${s.file} 동작\`} icon={<MoreIcon />} />}>
        <Menu.Item onSelect={() => copyLink(s)}>링크 복사</Menu.Item>
        <Menu.Item onSelect={() => stopSharing(s)}>공유 중지</Menu.Item>
      </Menu>
    ),
  },
];

<DataTable aria-labelledby="shares-h" keyboardNavigation="cell" columns={columns} rows={shares} getRowId={(s) => s.id} />`}
        >
          <CellsExample />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="DataTable<T>"
          note="기본은 받은 rows를 표가 정렬합니다. 서버가 정렬하면 manualSort. 이름이 필요하니 aria-label이나 aria-labelledby를 주세요. 카드 틀은 .data-table-card·.data-table-toolbar·.data-table-footer 클래스입니다."
          rows={[
            { name: "columns", type: "readonly Column<T>[]", required: true, description: "열 정의(아래 Column<T> 표). 정렬 비교 함수는 안정적으로(모듈 수준·memo)." },
            { name: "rows", type: "readonly T[]", required: true, description: "행 데이터." },
            { name: "getRowId", type: "(row: T) => RowId", required: true, description: "행마다 고유한 id(string | number)." },
            { name: "sort / defaultSort", type: "SortState | null", default: "null", description: "{ key, direction: \"ascending\" | \"descending\" }." },
            { name: "onSortChange", type: "(sort: SortState) => void", description: "머리 칸을 누를 때." },
            { name: "manualSort", type: "boolean", default: "false", description: "rows가 이미 정렬되어 옵니다(서버 정렬·쪽). 받은 순서대로 그리고 클릭은 onSortChange·aria-sort로만 알립니다." },
            { name: "columnVisibility", type: "ColumnVisibility", description: "{ email: false }처럼 숨길 열. 숨은 열은 머리글·행·고정 오프셋·칸 탐색에서 빠지고 정렬은 그대로. DataTable.ColumnsMenu가 같은 객체를 고칩니다." },
            { name: "columnSizes / defaultColumnSizes", type: "ColumnSizes", description: "크기를 조절한 열의 너비(px, 열 key별). 제어·비제어." },
            { name: "onColumnSizeChange", type: "(sizes: ColumnSizes, key: string) => void", description: "조절이 끝날 때 한 번(놓기, 키를 뗌, 두 번 눌러 맞춤). 끌기 동안은 CSS 변수만 바뀌어 다시 그리지 않습니다." },
            { name: "resizeLabel", type: "(name: string) => string", default: '"{name} 열 너비"', description: "크기 손잡이(role=\"separator\")의 이름." },
            { name: "keyboardNavigation", type: '"row" | "cell"', default: '"row"', description: "row: Tab이 정렬 버튼, 그다음 현재 행으로, ↑/↓로 행 이동. cell: WAI-ARIA 데이터 그리드(Tab 정거장 하나, 화살표로 칸, 머리글 Enter/Space 정렬, F2로 크기 손잡이·칸 안 위젯)." },
            { name: "locale", type: "string | string[]", default: "<html lang>, 없으면 \"ko\"", description: "글자 정렬 기준." },
            { name: "selectable", type: "boolean", description: "체크박스 열. selected·defaultSelected·onSelectedChange가 있으면 켜집니다." },
            { name: "selected / defaultSelected", type: "ReadonlySet<RowId> / Iterable<RowId>", description: "선택한 행. 제어 선택은 rows에서 빠진 id도 그대로 둡니다." },
            { name: "onSelectedChange", type: "(selected: Set<RowId>) => void", description: "선택이 바뀔 때(Shift로 범위)." },
            { name: "onRowAction", type: "(row: T) => void", description: "행 클릭 또는 현재 행에서 Enter." },
            { name: "empty", type: "ReactNode", default: '"표시할 항목이 없습니다."', description: "행이 없을 때(polite status로 읽힘)." },
            { name: "loading", type: "boolean", default: "false", description: "행 대신 반짝이는 스켈레톤 행." },
            { name: "loadingRows", type: "number", default: "6", description: "스켈레톤 행 수." },
            { name: "density", type: '"comfortable" | "compact"', description: "행 높이." },
            { name: "rowLabel", type: "(row: T) => string", default: "첫 열의 값", description: "행 체크박스의 이름에 쓰입니다." },
            { name: "selectAllLabel", type: "string", default: '"모두 선택"', description: "머리 체크박스의 이름." },
            { name: "selectRowLabel", type: "(name: string) => string", default: '"{name} 선택"', description: "행 체크박스의 이름." },
          ]}
        />
        <PropsTable
          title="Column<T>"
          rows={[
            { name: "key", type: "string", required: true, description: "열 id. cell이 없으면 row[key]를 글자로 보입니다." },
            { name: "header", type: "ReactNode", required: true, description: "머리글 내용." },
            { name: "cell", type: "(row: T) => ReactNode", description: "칸 내용." },
            { name: "align", type: '"start" | "end" | "center"', description: "칸 정렬(숫자는 end)." },
            { name: "sortable", type: "boolean", description: "머리글이 정렬 버튼이 됩니다." },
            { name: "sort", type: "(a: T, b: T) => number", default: "숫자·날짜·글자(locale, 숫자 인식)", description: "오름차순 비교 함수." },
            { name: "width", type: "number | string", default: '"minmax(120px, 1fr)" (sticky는 160px)', description: "grid 트랙. 숫자는 px." },
            { name: "sticky", type: "boolean", description: "가로 스크롤해도 앞쪽 가장자리(RTL에서는 오른쪽)에 고정. 앞쪽 열에 고정 width와 함께." },
            { name: "label", type: "string", default: "글자인 header", description: "열 메뉴·크기 손잡이에 쓰는 글자 이름." },
            { name: "hideable", type: "boolean", default: "true", description: "false면 열 메뉴에서 끌 수 없습니다." },
            { name: "resizable", type: "boolean", description: "머리글 끝의 크기 손잡이: 끌기, ←/→ 8px(Shift 32px, RTL 반전), Home/End 최소·최대, 두 번 눌러 내용에 맞춤, 끌기 중 Esc는 되돌림." },
            { name: "minWidth / maxWidth", type: "number", default: "80 / 960", description: "크기 조절의 한계(px)." },
          ]}
        />
        <PropsTable
          title="DataTable.ColumnsMenu"
          note="DataTableColumnsMenu로도 가져옵니다. Menu의 나머지 props(align 기본 &quot;end&quot; 등)도 받습니다. 항목은 Menu.CheckboxItem이라 열린 채 여러 개를 끄고 켭니다."
          rows={[
            { name: "columns", type: "readonly Column<T>[]", required: true, description: "표의 열 전체(숨은 열 포함)." },
            { name: "columnVisibility", type: "ColumnVisibility | undefined", required: true, description: "표에 준 것과 같은 객체." },
            { name: "onColumnVisibilityChange", type: "(next: ColumnVisibility) => void", required: true, description: "체크를 바꿀 때 새 객체." },
            { name: "trigger", type: 'MenuProps["trigger"]', default: '작은 secondary "열 표시" 버튼', description: "메뉴를 여는 버튼." },
            { name: "label", type: "ReactNode", default: '"열 표시"', description: "기본 트리거의 글자." },
            { name: "heading", type: "ReactNode", description: "메뉴 안 항목 위의 제목." },
          ]}
        />
        <PropsTable
          title="SelectionBar"
          note="위치가 잡힌 상자(.data-table-card) 안에 두면 그 아래 가장자리에서 올라옵니다. 동작 버튼은 children으로."
          rows={[
            { name: "count", type: "number", required: true, description: "선택한 수. 0보다 크면 보입니다." },
            { name: "unit", type: "string", default: '"개 선택됨"', description: "숫자 뒤 글자." },
            { name: "label", type: "string", default: '"선택한 항목"', description: "영역의 접근 가능한 이름." },
            { name: "onClear", type: "() => void", description: "있으면 선택 해제(×) 버튼을 보입니다." },
            { name: "clearLabel", type: "string", default: '"선택 해제"', description: "× 버튼의 이름." },
          ]}
        />
      </Props>
    </>
  );
}
