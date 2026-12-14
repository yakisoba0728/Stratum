import { useMemo, useState } from "react";
import {
  Badge, Button, DataTable, IconButton, Menu, Pagination, SearchInput, SelectionBar, toast,
  type Column, type ColumnSizes, type ColumnVisibility, type RowId, type SortState,
} from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

/* ---------- Data ---------- */

// Words shared by the demos and their code.
const L = tr({
  name: "이름", role: "역할", email: "이메일", projects: "프로젝트", members: "팀원", invite: "팀원 초대", noMembers: "아직 팀원이 없습니다.",
  total: (n: string) => `전체 ${n}명`, people: "명 선택됨", exportLabel: "내보내기",
  invoice: "청구서", customer: "고객", amount: "금액", status: "상태", issued: "발행일", resetWidths: "너비 되돌리기", columnsHeading: "표시할 열",
  invoiceTotal: (n: string) => `전체 ${n}건`, invoicePages: "청구서 쪽", invoiceUnit: "건 선택됨", pdf: "PDF로 받기",
  projectMembers: "프로젝트 멤버", searchMembers: "멤버 검색", noMatch: "맞는 멤버가 없습니다", clearSearch: "검색 지우기", remove: "프로젝트에서 빼기",
  undo: "실행 취소", file: "파일", owner: "소유자", access: "권한", actions: "동작", copyLink: "링크 복사", stopSharing: "공유 중지",
}, {
  name: "Name", role: "Role", email: "Email", projects: "Projects", members: "Members", invite: "Invite member", noMembers: "No members yet.",
  total: (n: string) => `${n} total`, people: " selected", exportLabel: "Export",
  invoice: "Invoice", customer: "Customer", amount: "Amount", status: "Status", issued: "Issued", resetWidths: "Reset widths", columnsHeading: "Visible columns",
  invoiceTotal: (n: string) => `${n} total`, invoicePages: "Invoice pages", invoiceUnit: " selected", pdf: "Download PDF",
  projectMembers: "Project members", searchMembers: "Search members", noMatch: "No matching members", clearSearch: "Clear search", remove: "Remove from project",
  undo: "Undo", file: "File", owner: "Owner", access: "Access", actions: "Actions", copyLink: "Copy link", stopSharing: "Stop sharing",
});

type Member = { id: string; name: string; role: "owner" | "admin" | "editor" | "viewer" | "invited"; email: string; projects: number };
const ROLE: Record<Member["role"], [string, "accent" | "success" | "neutral" | "warning"]> = tr<Record<Member["role"], [string, "accent" | "success" | "neutral" | "warning"]>>({
  owner: ["소유자", "accent"], admin: ["관리자", "accent"], editor: ["편집자", "success"], viewer: ["뷰어", "neutral"], invited: ["초대됨", "warning"],
}, {
  owner: ["Owner", "accent"], admin: ["Admin", "accent"], editor: ["Editor", "success"], viewer: ["Viewer", "neutral"], invited: ["Invited", "warning"],
});
const ROLE_ORDER = ["owner", "admin", "editor", "viewer", "invited"];
const NAMES = tr(
  ["김하늘", "이도윤", "박서연", "최민준", "정유나", "한지우", "강태오", "윤채원", "임시우", "오다은", "서준혁", "신아린"],
  ["Haneul Kim", "Doyun Lee", "Seoyeon Park", "Minjun Choi", "Yuna Jung", "Jiwoo Han", "Taeo Kang", "Chaewon Yoon", "Siwoo Lim", "Daeun Oh", "Junhyuk Seo", "Arin Shin"],
);
const LOGINS = ["haneul", "doyun", "seoyeon", "minjun", "yuna", "jiwoo", "taeo", "chaewon", "siwoo", "daeun", "junhyuk", "arin"];
const ROLES: Member["role"][] = ["owner", "admin", "editor", "editor", "viewer", "editor", "viewer", "admin", "invited", "editor", "viewer", "invited"];
const MEMBERS: Member[] = NAMES.map((name, i) => ({ id: `m${i + 1}`, name, role: ROLES[i]!, email: `${LOGINS[i]}@example.com`, projects: (i * 7) % 11 }));
const byRole = (a: Member, b: Member) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role);

const memberColumns = (sticky: boolean, sortable: boolean, resizable = false): Column<Member>[] => [
  { key: "name", header: L.name, sortable, sticky, resizable, width: 140, hideable: false, cell: (m) => <span className="font-medium">{m.name}</span> },
  { key: "role", header: L.role, sortable, resizable, width: 112, sort: byRole, cell: (m) => <Badge tone={ROLE[m.role][1]}>{ROLE[m.role][0]}</Badge> },
  { key: "email", header: L.email, sortable, resizable, width: "minmax(220px, 1fr)", minWidth: 160, cell: (m) => <span className="text-text-hint">{m.email}</span> },
  { key: "projects", header: L.projects, sortable, resizable, align: "end", width: 104 },
];
// Built once per (sticky, sortable, resizable): a new comparator every render would re-sort the rows each time.
const COLUMN_SETS = new Map([true, false].flatMap((s) => [true, false].flatMap((o) => [true, false].map((r) => [`${s}${o}${r}`, memberColumns(s, o, r)] as const))));

type Invoice = { id: string; customer: string; amount: number; status: "paid" | "pending" | "refunded" | "failed"; issued: string };
const STATUS: Record<Invoice["status"], [string, "success" | "warning" | "neutral" | "danger"]> = tr<Record<Invoice["status"], [string, "success" | "warning" | "neutral" | "danger"]>>({
  paid: ["결제 완료", "success"], pending: ["대기", "warning"], refunded: ["환불", "neutral"], failed: ["실패", "danger"],
}, {
  paid: ["Paid", "success"], pending: ["Pending", "warning"], refunded: ["Refunded", "neutral"], failed: ["Failed", "danger"],
});
const CUSTOMERS = tr(
  ["주식회사 다온", "한빛 스튜디오", "이서진", "모래알 출판", "그린팜", "박지민", "오로라 랩", "카페 소금", "누리 학원", "정하은", "바람 공방", "새벽 베이커리", "한결 법무", "온새미 디자인", "푸른 약국", "도담 어린이집", "별빛 여행", "단비 농장"],
  ["Daon Inc.", "Hanbit Studio", "Seojin Lee", "Sandgrain Press", "Green Farm", "Jimin Park", "Aurora Lab", "Cafe Salt", "Nuri Academy", "Haeun Jung", "Windmill Workshop", "Daybreak Bakery", "Hangyeol Law", "Onsaemi Design", "Blue Pharmacy", "Dodam Daycare", "Starlight Travel", "Danbi Farm"],
);
const STATUSES: Invoice["status"][] = ["paid", "paid", "pending", "paid", "refunded", "paid", "failed", "paid", "pending"];
const INVOICES: Invoice[] = CUSTOMERS.map((customer, i) => ({
  id: `INV-2026-${String(1180 - i * 7).padStart(4, "0")}`, customer, amount: tr(((i * 7919) % 97) * 1000 + 9900, ((i * 7919) % 97) * 10 + 99),
  status: STATUSES[i % STATUSES.length]!, issued: `2026-${String(11 - Math.floor(i / 6)).padStart(2, "0")}-${String(28 - ((i * 5) % 27)).padStart(2, "0")}`,
}));
const won = tr(new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW" }), new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }));
const invoiceColumns: Column<Invoice>[] = [
  { key: "id", header: L.invoice, sticky: true, width: 148, resizable: true, minWidth: 120, maxWidth: 240, hideable: false, cell: (p) => <span className="font-mono text-sm text-text-hint">{p.id}</span> },
  { key: "customer", header: L.customer, sortable: true, resizable: true, width: "minmax(160px, 1fr)", minWidth: 120 },
  { key: "amount", header: L.amount, sortable: true, resizable: true, align: "end", width: 128, minWidth: 96, cell: (p) => <span className="font-mono text-sm">{won.format(p.amount)}</span> },
  { key: "status", header: L.status, width: 120, cell: (p) => <Badge tone={STATUS[p.status][1]} dot>{STATUS[p.status][0]}</Badge> },
  { key: "issued", header: L.issued, sortable: true, width: 120 },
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
  selectable: ctl.bool("selectable", true, { description: tr("체크박스 열과 SelectionBar.", "A checkbox column and SelectionBar.") }),
  sortable: ctl.bool(tr("sortable (열)", "sortable (columns)"), true),
  sticky: ctl.bool(tr("sticky (첫 열 고정)", "sticky (first column)"), true),
  density: ctl.radio("density", ["comfortable", "compact"], "comfortable"),
  loading: ctl.bool("loading"),
  empty: ctl.bool(tr("rows 비우기", "Empty rows"), false, { description: tr("empty 슬롯이 보입니다.", "Shows the empty slot.") }),
  rowAction: ctl.bool("onRowAction", true, { description: tr("행 클릭·Enter.", "Row click or Enter.") }),
  keyboardNavigation: ctl.radio("keyboardNavigation", ["row", "cell"], "row", { description: tr("cell이면 화살표로 칸을 옮기는 데이터 그리드.", "cell makes it a data grid where arrows move between cells.") }),
  resizable: ctl.bool(tr("resizable (열)", "resizable (columns)"), false, { description: tr("머리글 끝의 손잡이를 끌거나 ←/→. 두 번 누르면 내용에 맞춤.", "Drag the handle at a header's end, or ←/→. Double-click to fit the content.") }),
  columnsMenu: ctl.bool("DataTable.ColumnsMenu", false, { description: tr("툴바에 \"열 표시\" 메뉴(columnVisibility).", "A \"Columns\" menu in the toolbar (columnVisibility).") }),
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
        <h3 id="dt-play-h" className="font-semibold" style={{ marginInlineEnd: "auto" }}>{L.members}</h3>
        {v.columnsMenu && <DataTable.ColumnsMenu columns={columns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} />}
        <Button size="sm" variant="secondary" onClick={() => toast(tr("팀원 초대 창을 엽니다", "Opening the invite dialog"))}>{L.invite}</Button>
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
        onRowAction={v.rowAction ? (m) => toast(tr(`${m.name} 님의 프로필을 엽니다`, `Opening ${m.name}'s profile`)) : undefined}
        empty={tr("아직 팀원이 없습니다. 팀원을 초대해 보세요.", "No members yet. Try inviting someone.")}
      />
      <div className="data-table-footer">{L.total(String(rows.length))}</div>
      {v.selectable && (
        <SelectionBar count={shown} unit={L.people} label={tr("선택한 팀원", "Selected members")} onClear={() => setSelected(new Set())}>
          <Button size="sm" variant="secondary" onClick={() => toast(tr(`${shown}명을 내보냈습니다`, `Exported ${shown} members`), { tone: "success" })}>{L.exportLabel}</Button>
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
        <h4 id="dt-inv-h" className="font-semibold" style={{ marginInlineEnd: "auto" }}>{tr("청구서", "Invoices")}</h4>
        <Button size="sm" variant="transparent" disabled={!Object.keys(sizes).length} onClick={() => setSizes({})}>{L.resetWidths}</Button>
        <DataTable.ColumnsMenu columns={invoiceColumns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} heading={L.columnsHeading} />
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
        <span>{L.invoiceTotal(String(INVOICES.length))}</span>
        <Pagination className="ml-auto" count={count} page={page} onPageChange={setPage} aria-label={L.invoicePages} />
      </div>
      <SelectionBar count={selected.size} unit={L.invoiceUnit} label={tr("선택한 청구서", "Selected invoices")} onClear={() => setSelected(new Set())}>
        <Button size="sm" variant="secondary" onClick={() => toast(tr(`청구서 ${selected.size}건(${won.format(total)})을 PDF로 받습니다`, `Downloading ${selected.size} invoices (${won.format(total)}) as PDF`))}>{L.pdf}</Button>
      </SelectionBar>
    </section>
  );
}

function SearchExample() {
  const [query, setQuery] = useState("");
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set());
  const q = query.trim().toLowerCase();
  const rows = MEMBERS.filter((m) => !removed.has(m.id) && (!q || m.name.toLowerCase().includes(q) || m.email.includes(q)));
  const picked = rows.filter((m) => selected.has(m.id));
  return (
    <section className="data-table-card w-full" aria-labelledby="dt-search-h">
      <div className="data-table-toolbar">
        <h4 id="dt-search-h" className="mr-auto font-semibold">{L.projectMembers}</h4>
        <SearchInput size="sm" aria-label={L.searchMembers} placeholder={tr("이름, 이메일", "Name or email")} value={query} onChange={(e) => setQuery(e.target.value)} onClear={() => setQuery("")} />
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
            <strong className="text-text">{L.noMatch}</strong>
            <span className="text-sm">{tr(`‘${query.trim()}’와 맞는 이름이나 이메일을 찾지 못했습니다.`, `Nothing matches ‘${query.trim()}’ in names or emails.`)}</span>
            <Button size="sm" variant="secondary" className="mt-2" onClick={() => setQuery("")}>{L.clearSearch}</Button>
          </>
        }
      />
      <div className="data-table-footer">{tr(`${rows.length}명 표시`, `Showing ${rows.length}`)}</div>
      <SelectionBar count={picked.length} unit={L.people} label={tr("선택한 멤버", "Selected members")} onClear={() => setSelected(new Set())}>
        <Button
          size="sm"
          variant="danger"
          onClick={() => {
            setRemoved((r) => new Set([...r, ...picked.map((m) => m.id)]));
            setSelected(new Set());
            toast(tr(`${picked.length}명을 프로젝트에서 뺐습니다`, `Removed ${picked.length} from the project`), { action: { label: L.undo, onClick: () => setRemoved(new Set()) } });
          }}
        >
          {L.remove}
        </Button>
      </SelectionBar>
    </section>
  );
}

type Share = { id: string; file: string; owner: string; access: "view" | "edit" };
const ACCESS = tr({ view: "보기", edit: "편집" }, { view: "View", edit: "Edit" });
const SHARES: Share[] = tr<Share[]>([
  { id: "s1", file: "2026 예산안.xlsx", owner: "김하늘", access: "edit" },
  { id: "s2", file: "브랜드 가이드.pdf", owner: "박서연", access: "view" },
  { id: "s3", file: "출시 일정.md", owner: "이도윤", access: "edit" },
  { id: "s4", file: "고객 인터뷰 요약.docx", owner: "정유나", access: "view" },
], [
  { id: "s1", file: "2026 budget.xlsx", owner: "Haneul Kim", access: "edit" },
  { id: "s2", file: "Brand guide.pdf", owner: "Seoyeon Park", access: "view" },
  { id: "s3", file: "Launch plan.md", owner: "Doyun Lee", access: "edit" },
  { id: "s4", file: "Customer interviews.docx", owner: "Yuna Jung", access: "view" },
]);
const shareColumns: Column<Share>[] = [
  { key: "file", header: L.file, width: "minmax(180px, 1fr)", sortable: true, cell: (s) => <a className="link" href="#/datatable" onClick={(e) => { e.preventDefault(); toast(tr(`${s.file}을(를) 엽니다`, `Opening ${s.file}`)); }}>{s.file}</a> },
  { key: "owner", header: L.owner, width: 112, sortable: true },
  { key: "access", header: L.access, width: 96, cell: (s) => <Badge tone={s.access === "edit" ? "accent" : "neutral"}>{ACCESS[s.access]}</Badge> },
  {
    key: "actions", header: L.actions, width: 72, align: "end",
    cell: (s) => (
      <Menu align="end" trigger={<IconButton size="xs" label={tr(`${s.file} 동작`, `Actions for ${s.file}`)} icon={I.more} />}>
        <Menu.Item onSelect={() => toast(tr(`${s.file} 링크를 복사했습니다`, `Copied the link to ${s.file}`))}>{L.copyLink}</Menu.Item>
        <Menu.Item onSelect={() => toast(tr(`${s.file} 공유를 멈췄습니다`, `Stopped sharing ${s.file}`))}>{L.stopSharing}</Menu.Item>
      </Menu>
    ),
  },
];

function CellsExample() {
  return (
    <section className="data-table-card w-full" aria-labelledby="dt-cell-h">
      <div className="data-table-toolbar"><h4 id="dt-cell-h" className="font-semibold">{tr("공유한 파일", "Shared files")}</h4></div>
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
  { key: "name", header: "${L.name}"${v.sortable ? ", sortable: true" : ""}${v.sticky ? ", sticky: true" : ""}${v.resizable ? ", resizable: true" : ""}, width: 140${v.columnsMenu ? ", hideable: false" : ""} },
  { key: "role", header: "${L.role}"${v.sortable ? ", sortable: true" : ""}${v.resizable ? ", resizable: true" : ""}, width: 112, cell: (m) => <Badge tone="success">{m.role}</Badge> },
  { key: "email", header: "${L.email}"${v.sortable ? ", sortable: true" : ""}${v.resizable ? ", resizable: true, minWidth: 160" : ""}, width: "minmax(220px, 1fr)" },
  { key: "projects", header: "${L.projects}"${v.sortable ? ", sortable: true" : ""}${v.resizable ? ", resizable: true" : ""}, align: "end", width: 104 },
];
${v.columnsMenu ? "const [visibility, setVisibility] = useState<ColumnVisibility>({});\n" : ""}
${dirCode(v.rtl, `<section className="data-table-card" aria-labelledby="members-h">
  <div className="data-table-toolbar">
    <h3 id="members-h" className="mr-auto">${L.members}</h3>${v.columnsMenu ? `
    <DataTable.ColumnsMenu columns={columns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} />` : ""}
  </div>
${jsx("DataTable", {
            "aria-labelledby": "members-h", columns: raw("columns"), columnVisibility: v.columnsMenu ? raw("visibility") : undefined,
            keyboardNavigation: unless(v.keyboardNavigation, "row"), rows: raw(v.empty ? "[]" : "members"), getRowId: raw("(m) => m.id"),
            selected: v.selectable ? raw("selected") : undefined, onSelectedChange: v.selectable ? raw("setSelected") : undefined,
            density: unless(v.density, "comfortable"), loading: v.loading, rowLabel: raw("(m) => m.name"),
            onRowAction: v.rowAction ? raw("(m) => openProfile(m)") : undefined, empty: L.noMembers,
          }).replace(/^/gm, "  ")}
  <div className="data-table-footer">${L.total("{members.length}")}</div>${v.selectable ? `
  <SelectionBar count={selected.size} unit="${L.people}" onClear={() => setSelected(new Set())}>
    <Button size="sm" variant="secondary">${L.exportLabel}</Button>
  </SelectionBar>` : ""}
</section>`)}`)
        }
      />

      <Examples>
        <Example
          title={tr("서버에서 정렬하는 청구서", "Invoices sorted on the server")}
          description={tr(<>manualSort면 받은 순서대로 그립니다. 서버가 정렬한 페이지를 넘기세요.</>, <>With manualSort, rows render in the order given. Pass the page your server sorted.</>)}
          stage="fill"
          code={`const columns: Column<Invoice>[] = [
  { key: "id", header: "${L.invoice}", sticky: true, width: 148, resizable: true, minWidth: 120, maxWidth: 240, hideable: false },
  { key: "customer", header: "${L.customer}", sortable: true, resizable: true, width: "minmax(160px, 1fr)", minWidth: 120 },
  { key: "amount", header: "${L.amount}", sortable: true, resizable: true, align: "end", width: 128 },
  { key: "status", header: "${L.status}", width: 120, cell: (i) => <Badge tone="success" dot>{i.status}</Badge> },
  { key: "issued", header: "${L.issued}", sortable: true, width: 120 },
];

const [sort, setSort] = useState<SortState | null>({ key: "issued", direction: "descending" });
const [page, setPage] = useState(1);
const [visibility, setVisibility] = useState<ColumnVisibility>({});
const [sizes, setSizes] = useState<ColumnSizes>({}); // ${tr("저장해 두면 다음 방문에도 같은 너비", "save it to keep the widths next visit")}
const { rows, pageCount } = useInvoices({ sort, page }); // ${tr("서버가 정렬·쪽 나누기", "the server sorts and pages")}

<section className="data-table-card" aria-labelledby="inv-h">
  <div className="data-table-toolbar">
    <h4 id="inv-h" className="mr-auto">${tr("청구서", "Invoices")}</h4>
    <Button size="sm" variant="transparent" onClick={() => setSizes({})}>${L.resetWidths}</Button>
    <DataTable.ColumnsMenu columns={columns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} heading="${L.columnsHeading}" />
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
    <span>${L.invoiceTotal("{invoices.length}")}</span>
    <Pagination className="ml-auto" count={pageCount} page={page} onPageChange={setPage} aria-label="${L.invoicePages}" />
  </div>
  <SelectionBar count={selected.size} unit="${L.invoiceUnit}" onClear={() => setSelected(new Set())}>
    <Button size="sm" variant="secondary">${L.pdf}</Button>
  </SelectionBar>
</section>`}
        >
          <InvoicesExample />
        </Example>

        <Example
          title={tr("되돌릴 수 있는 삭제", "Undoable removal")}
          description={tr("지운 행은 토스트의 실행 취소로 되돌립니다.", "Removed rows come back with the toast's Undo.")}
          stage="fill"
          code={`<section className="data-table-card" aria-labelledby="pm-h">
  <div className="data-table-toolbar">
    <h4 id="pm-h" className="mr-auto">${L.projectMembers}</h4>
    <SearchInput size="sm" aria-label="${L.searchMembers}" value={query} onChange={(e) => setQuery(e.target.value)} onClear={() => setQuery("")} />
  </div>
  <DataTable
    aria-labelledby="pm-h"
    columns={columns}
    rows={filtered}
    getRowId={(m) => m.id}
    selected={selected}
    onSelectedChange={setSelected}
    empty={<>
      <strong className="text-text">${L.noMatch}</strong>
      <Button size="sm" variant="secondary" onClick={() => setQuery("")}>${L.clearSearch}</Button>
    </>}
  />
  <SelectionBar count={picked.length} unit="${L.people}" onClear={() => setSelected(new Set())}>
    <Button size="sm" variant="danger" onClick={removePicked}>${L.remove}</Button>
  </SelectionBar>
</section>

${tr(`// removePicked: 행을 빼고
toast(\`\${n}명을 프로젝트에서 뺐습니다\`, { action: { label: "실행 취소", onClick: restore } });`, `// removePicked: take the rows out, then
toast(\`Removed \${n} from the project\`, { action: { label: "Undo", onClick: restore } });`)}`}
        >
          <SearchExample />
        </Example>

        <Example
          title={tr("칸 탐색(데이터 그리드)", "Cell navigation (data grid)")}
          description={tr(<>화살표로 칸을 옮겨 보세요. 위젯이 여럿인 칸은 Enter로 들어가고 Esc로 나옵니다.</>, <>Move between cells with the arrow keys. Enter steps into a cell with several widgets; Esc steps out.</>)}
          stage="fill"
          code={`const columns: Column<Share>[] = [
  { key: "file", header: "${L.file}", sortable: true, cell: (s) => <a className="link" href={s.url}>{s.file}</a> },
  { key: "owner", header: "${L.owner}", width: 112, sortable: true },
  { key: "access", header: "${L.access}", width: 96, cell: (s) => <Badge>{s.access}</Badge> },
  {
    key: "actions", header: "${L.actions}", width: 72, align: "end",
    cell: (s) => (
      <Menu align="end" trigger={<IconButton size="xs" label={${tr("`${s.file} 동작`", "`Actions for ${s.file}`")}} icon={<MoreIcon />} />}>
        <Menu.Item onSelect={() => copyLink(s)}>${L.copyLink}</Menu.Item>
        <Menu.Item onSelect={() => stopSharing(s)}>${L.stopSharing}</Menu.Item>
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
          note={tr("aria-label이나 aria-labelledby가 필요합니다. 카드 틀 클래스는 .data-table-card·.data-table-toolbar·.data-table-footer.", "Needs aria-label or aria-labelledby. The card frame classes are .data-table-card, .data-table-toolbar and .data-table-footer.")}
          rows={[
            { name: "columns", type: "readonly Column<T>[]", required: true, description: tr("열 정의(아래 Column<T> 표). 비교 함수는 모듈 수준이나 memo로 고정하세요.", "Column definitions (the Column<T> table below). Keep comparators stable: module level or memo.") },
            { name: "rows", type: "readonly T[]", required: true, description: tr("행 데이터.", "Row data.") },
            { name: "getRowId", type: "(row: T) => RowId", required: true, description: tr("행마다 고유한 id(string | number).", "A unique id per row (string | number).") },
            { name: "sort / defaultSort", type: "SortState | null", default: "null", description: "{ key, direction: \"ascending\" | \"descending\" }." },
            { name: "onSortChange", type: "(sort: SortState) => void", description: tr("머리 칸을 누를 때.", "When a header cell is clicked.") },
            { name: "manualSort", type: "boolean", default: "false", description: tr("rows가 이미 정렬되어 옵니다(서버 정렬). 클릭은 onSortChange로만 알립니다.", "rows arrive already sorted (server sorting). Clicks only report through onSortChange.") },
            { name: "columnVisibility", type: "ColumnVisibility", description: tr("{ email: false }처럼 숨길 열. DataTable.ColumnsMenu가 같은 객체를 고칩니다.", "Columns to hide, like { email: false }. DataTable.ColumnsMenu edits the same object.") },
            { name: "columnSizes / defaultColumnSizes", type: "ColumnSizes", description: tr("크기를 조절한 열의 너비(px, 열 key별). 제어·비제어.", "Widths of resized columns (px, by column key). Controlled or not.") },
            { name: "onColumnSizeChange", type: "(sizes: ColumnSizes, key: string) => void", description: tr("조절이 끝날 때 한 번. 끄는 동안에는 다시 그리지 않습니다.", "Once, when a resize ends. Nothing re-renders while dragging.") },
            { name: "resizeLabel", type: "(name: string) => string", default: tr('"{name} 열 너비"', '"{name} column width"'), description: tr("크기 손잡이(role=\"separator\")의 이름.", "The name of the resize handle (role=\"separator\").") },
            { name: "keyboardNavigation", type: '"row" | "cell"', default: '"row"', description: tr("row는 ↑/↓로 행 이동. cell은 Tab 정거장 하나인 WAI-ARIA 데이터 그리드.", "row moves between rows with ↑/↓. cell is a WAI-ARIA data grid with a single Tab stop.") },
            { name: "locale", type: "string | string[]", default: tr('LocaleProvider → <html lang> → "ko-KR"', 'LocaleProvider → <html lang> → "ko-KR"'), description: tr("글자 정렬 기준.", "The locale for sorting text.") },
            { name: "selectable", type: "boolean", description: tr("체크박스 열. 선택 props가 있으면 저절로 켜집니다.", "A checkbox column. Turns on by itself when selection props are given.") },
            { name: "selected / defaultSelected", type: "ReadonlySet<RowId> / Iterable<RowId>", description: tr("선택한 행. 제어 선택은 rows에서 빠진 id도 그대로 둡니다.", "The selected rows. Controlled selection keeps ids that left rows.") },
            { name: "onSelectedChange", type: "(selected: Set<RowId>) => void", description: tr("선택이 바뀔 때(Shift로 범위).", "When the selection changes (Shift for a range).") },
            { name: "onRowAction", type: "(row: T) => void", description: tr("행 클릭 또는 현재 행에서 Enter.", "A row click, or Enter on the current row.") },
            { name: "empty", type: "ReactNode", default: tr('"표시할 항목이 없습니다."', '"Nothing to show."'), description: tr("행이 없을 때(polite status로 읽힘).", "When there are no rows (read as a polite status).") },
            { name: "loading", type: "boolean", default: "false", description: tr("행 대신 스켈레톤 행.", "Skeleton rows instead of rows.") },
            { name: "loadingRows", type: "number", default: "6", description: tr("스켈레톤 행 수.", "How many skeleton rows.") },
            { name: "density", type: '"comfortable" | "compact"', description: tr("행 높이.", "Row height.") },
            { name: "rowLabel", type: "(row: T) => string", default: tr("첫 열의 값", "The first column's value"), description: tr("행 체크박스 이름에 씁니다.", "Used in the row checkbox's name.") },
            { name: "selectAllLabel", type: "string", default: tr('"모두 선택"', '"Select all"'), description: tr("머리 체크박스의 이름.", "The header checkbox's name.") },
            { name: "selectRowLabel", type: "(name: string) => string", default: tr('"{name} 선택"', '"Select {name}"'), description: tr("행 체크박스의 이름.", "The row checkbox's name.") },
          ]}
        />
        <PropsTable
          title="Column<T>"
          rows={[
            { name: "key", type: "string", required: true, description: tr("열 id. cell이 없으면 row[key]를 글자로 보입니다.", "The column id. Without cell, row[key] shows as text.") },
            { name: "header", type: "ReactNode", required: true, description: tr("머리글 내용.", "The header's content.") },
            { name: "cell", type: "(row: T) => ReactNode", description: tr("칸 내용.", "The cell's content.") },
            { name: "align", type: '"start" | "end" | "center"', description: tr("칸 정렬(숫자는 end).", "Cell alignment (end for numbers).") },
            { name: "sortable", type: "boolean", description: tr("머리글이 정렬 버튼이 됩니다.", "The header becomes a sort button.") },
            { name: "sort", type: "(a: T, b: T) => number", default: tr("숫자·날짜·글자(locale, 숫자 인식)", "Numbers, dates, text (locale, numeric-aware)"), description: tr("오름차순 비교 함수.", "An ascending comparator.") },
            { name: "width", type: "number | string", default: tr('"minmax(120px, 1fr)" (sticky는 160px)', '"minmax(120px, 1fr)" (160px when sticky)'), description: tr("grid 트랙. 숫자는 px.", "A grid track. Numbers are px.") },
            { name: "sticky", type: "boolean", description: tr("가로 스크롤에도 앞쪽 가장자리에 고정. 고정 width와 함께 씁니다.", "Pinned to the start edge while scrolling sideways. Use with a fixed width.") },
            { name: "label", type: "string", default: tr("글자인 header", "header, if text"), description: tr("열 메뉴·크기 손잡이에 쓰는 글자 이름.", "A text name for the columns menu and resize handle.") },
            { name: "hideable", type: "boolean", default: "true", description: tr("false면 열 메뉴에서 끌 수 없습니다.", "With false it can't be turned off in the columns menu.") },
            { name: "resizable", type: "boolean", description: tr("머리글 끝의 크기 손잡이. ←/→는 8px(Shift 32px), 두 번 누르면 내용에 맞춤.", "A resize handle at the header's end. ←/→ step 8px (32px with Shift); double-click fits the content.") },
            { name: "minWidth / maxWidth", type: "number", default: "80 / 960", description: tr("크기 조절의 한계(px).", "Resize limits (px).") },
          ]}
        />
        <PropsTable
          title="DataTable.ColumnsMenu"
          note={tr("DataTableColumnsMenu로도 가져옵니다. Menu의 나머지 props도 받습니다(align 기본 \"end\").", "Also exported as DataTableColumnsMenu. Takes Menu's other props too (align defaults to \"end\").")}
          rows={[
            { name: "columns", type: "readonly Column<T>[]", required: true, description: tr("표의 열 전체(숨은 열 포함).", "All of the table's columns (hidden ones included).") },
            { name: "columnVisibility", type: "ColumnVisibility | undefined", required: true, description: tr("표에 준 것과 같은 객체.", "The same object you gave the table.") },
            { name: "onColumnVisibilityChange", type: "(next: ColumnVisibility) => void", required: true, description: tr("체크를 바꿀 때 새 객체.", "A new object when a check changes.") },
            { name: "trigger", type: 'MenuProps["trigger"]', default: tr('작은 secondary "열 표시" 버튼', 'A small secondary "Columns" button'), description: tr("메뉴를 여는 버튼.", "The button that opens the menu.") },
            { name: "label", type: "ReactNode", default: tr('"열 표시"', '"Columns"'), description: tr("기본 트리거의 글자.", "The default trigger's text.") },
            { name: "heading", type: "ReactNode", description: tr("메뉴 안 항목 위의 제목.", "A heading above the items in the menu.") },
          ]}
        />
        <PropsTable
          title="SelectionBar"
          note={tr("위치가 잡힌 상자(.data-table-card) 아래 가장자리에서 올라옵니다. 동작 버튼은 children으로.", "Rises from the bottom edge of its positioned box (.data-table-card). Action buttons go in children.")}
          rows={[
            { name: "count", type: "number", required: true, description: tr("선택한 수. 0보다 크면 보입니다.", "How many are selected. Shown when above 0.") },
            { name: "unit", type: "string", default: tr('"개 선택됨"', '" selected"'), description: tr("숫자 뒤 글자.", "The text after the number.") },
            { name: "label", type: "string", default: tr('"선택한 항목"', '"Selected items"'), description: tr("영역의 접근 가능한 이름.", "The region's accessible name.") },
            { name: "onClear", type: "() => void", description: tr("있으면 선택 해제(×) 버튼을 보입니다.", "When set, shows a clear (×) button.") },
            { name: "clearLabel", type: "string", default: tr('"선택 해제"', '"Clear selection"'), description: tr("× 버튼의 이름.", "The × button's name.") },
          ]}
        />
      </Props>
    </>
  );
}
