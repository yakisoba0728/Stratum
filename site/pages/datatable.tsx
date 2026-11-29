import { useMemo, useState } from "react";
import {
  Badge, Button, DataTable, Pagination, SearchInput, SelectionBar, toast,
  type Column, type RowId, type SortState,
} from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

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

const memberColumns = (sticky: boolean, sortable: boolean): Column<Member>[] => [
  { key: "name", header: "이름", sortable, sticky, width: 140, cell: (m) => <span className="font-medium">{m.name}</span> },
  { key: "role", header: "역할", sortable, width: 112, sort: byRole, cell: (m) => <Badge tone={ROLE[m.role][1]}>{ROLE[m.role][0]}</Badge> },
  { key: "email", header: "이메일", sortable, width: "minmax(220px, 1fr)", cell: (m) => <span className="text-text-hint">{m.email}</span> },
  { key: "projects", header: "프로젝트", sortable, align: "end", width: 104 },
];
// Built once per (sticky, sortable): a new comparator every render would re-sort the rows each time.
const COLUMN_SETS = new Map([true, false].flatMap((s) => [true, false].map((o) => [`${s}${o}`, memberColumns(s, o)] as const)));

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
  { key: "id", header: "청구서", sticky: true, width: 148, cell: (p) => <span className="font-mono text-sm text-text-hint">{p.id}</span> },
  { key: "customer", header: "고객", sortable: true, width: "minmax(160px, 1fr)" },
  { key: "amount", header: "금액", sortable: true, align: "end", width: 128, cell: (p) => <span className="font-mono text-sm">{won.format(p.amount)}</span> },
  { key: "status", header: "상태", width: 120, cell: (p) => <Badge tone={STATUS[p.status][1]} dot>{STATUS[p.status][0]}</Badge> },
  { key: "issued", header: "발행일", sortable: true, width: 120 },
];

/* ---------- Playground ---------- */

const controls = {
  selectable: ctl.bool("selectable", true, { description: "체크박스 열과 SelectionBar." }),
  sortable: ctl.bool("sortable (열)", true),
  sticky: ctl.bool("sticky (첫 열 고정)", true),
  density: ctl.radio("density", ["comfortable", "compact"], "comfortable"),
  loading: ctl.bool("loading"),
  empty: ctl.bool("rows 비우기", false, { description: "empty 슬롯이 보입니다." }),
  rowAction: ctl.bool("onRowAction", true, { description: "행 클릭·Enter." }),
};

function Preview({ v }: { v: { selectable: boolean; sortable: boolean; sticky: boolean; density: "comfortable" | "compact"; loading: boolean; empty: boolean; rowAction: boolean } }) {
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set());
  const rows = v.empty ? [] : MEMBERS;
  const shown = rows.filter((m) => selected.has(m.id)).length;
  return (
    <section className="data-table-card w-full" aria-labelledby="dt-play-h">
      <div className="data-table-toolbar">
        <h3 id="dt-play-h" className="mr-auto font-semibold">팀원</h3>
        <Button size="sm" variant="secondary" onClick={() => toast("팀원 초대 창을 엽니다")}>팀원 초대</Button>
      </div>
      <DataTable
        aria-labelledby="dt-play-h"
        style={{ maxHeight: 360 }}
        columns={COLUMN_SETS.get(`${v.sticky}${v.sortable}`)!}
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
  // Sort the whole list, then cut the page: the table only ever sees one page (and sorts within it, the same way).
  const sorted = useMemo(() => {
    if (!sort) return INVOICES;
    const col = sort.key as keyof Invoice, dir = sort.direction === "descending" ? -1 : 1;
    return [...INVOICES].sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * dir);
  }, [sort]);
  const count = Math.ceil(sorted.length / PER_PAGE);
  const rows = sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const total = INVOICES.filter((i) => selected.has(i.id)).reduce((n, i) => n + i.amount, 0);
  return (
    <section className="data-table-card w-full" aria-labelledby="dt-inv-h">
      <div className="data-table-toolbar"><h4 id="dt-inv-h" className="font-semibold">청구서</h4></div>
      <DataTable
        aria-labelledby="dt-inv-h"
        density="compact"
        columns={invoiceColumns}
        rows={rows}
        getRowId={(i) => i.id}
        sort={sort}
        onSortChange={(s) => { setSort(s); setPage(1); }}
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
        columns={COLUMN_SETS.get("truetrue")!}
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

export default function DataTablePage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        render={(v) => <Preview key={`${v.selectable}`} v={v} />}
        code={(v) =>
          snippet(["DataTable", "SelectionBar", "Badge", "Button", "type Column"], `const columns: Column<Member>[] = [
  { key: "name", header: "이름"${v.sortable ? ", sortable: true" : ""}${v.sticky ? ", sticky: true" : ""}, width: 140 },
  { key: "role", header: "역할"${v.sortable ? ", sortable: true" : ""}, width: 112, cell: (m) => <Badge tone="success">{m.role}</Badge> },
  { key: "email", header: "이메일"${v.sortable ? ", sortable: true" : ""}, width: "minmax(220px, 1fr)" },
  { key: "projects", header: "프로젝트"${v.sortable ? ", sortable: true" : ""}, align: "end", width: 104 },
];

<section className="data-table-card" aria-labelledby="members-h">
  <div className="data-table-toolbar"><h3 id="members-h">팀원</h3></div>
${jsx("DataTable", {
            "aria-labelledby": "members-h", columns: raw("columns"), rows: raw(v.empty ? "[]" : "members"), getRowId: raw("(m) => m.id"),
            selected: v.selectable ? raw("selected") : undefined, onSelectedChange: v.selectable ? raw("setSelected") : undefined,
            density: unless(v.density, "comfortable"), loading: v.loading, rowLabel: raw("(m) => m.name"),
            onRowAction: v.rowAction ? raw("(m) => openProfile(m)") : undefined, empty: "아직 팀원이 없습니다.",
          }).replace(/^/gm, "  ")}
  <div className="data-table-footer">전체 {members.length}명</div>${v.selectable ? `
  <SelectionBar count={selected.size} unit="명 선택됨" onClear={() => setSelected(new Set())}>
    <Button size="sm" variant="secondary">내보내기</Button>
  </SelectionBar>` : ""}
</section>`)
        }
      />

      <Examples>
        <Example
          title="청구서: 제어되는 정렬과 쪽 나누기"
          description="sort·onSortChange로 정렬을 쥐고 전체를 정렬한 뒤 한 쪽만 넘깁니다. 선택은 제어하므로 쪽을 넘겨도 남고, SelectionBar가 카드 아래에서 올라옵니다."
          stage="fill"
          code={`const [sort, setSort] = useState<SortState | null>({ key: "issued", direction: "descending" });
const [page, setPage] = useState(1);
const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set());
const rows = sortInvoices(invoices, sort).slice((page - 1) * 6, page * 6);

<section className="data-table-card" aria-labelledby="inv-h">
  <div className="data-table-toolbar"><h4 id="inv-h">청구서</h4></div>
  <DataTable
    aria-labelledby="inv-h"
    density="compact"
    columns={invoiceColumns}
    rows={rows}
    getRowId={(i) => i.id}
    sort={sort}
    onSortChange={(s) => { setSort(s); setPage(1); }}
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
      </Examples>

      <Props>
        <PropsTable
          title="DataTable<T>"
          note="표는 늘 받은 rows를 직접 정렬합니다(서버 정렬은 아직 없음). 이름이 필요하니 aria-label이나 aria-labelledby를 주세요. 카드 틀은 .data-table-card·.data-table-toolbar·.data-table-footer 클래스입니다."
          rows={[
            { name: "columns", type: "readonly Column<T>[]", required: true, description: "{ key, header, cell?, align?, sortable?, sort?, width?, sticky? }. 정렬 비교 함수는 안정적으로(모듈 수준·memo)." },
            { name: "rows", type: "readonly T[]", required: true, description: "행 데이터." },
            { name: "getRowId", type: "(row: T) => RowId", required: true, description: "행마다 고유한 id(string | number)." },
            { name: "sort / defaultSort", type: "SortState | null", default: "null", description: "{ key, direction: \"ascending\" | \"descending\" }." },
            { name: "onSortChange", type: "(sort: SortState) => void", description: "머리 칸을 누를 때." },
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
