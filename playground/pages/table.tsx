import { useEffect, useMemo, useRef, useState } from "react";
import { Button, IconButton } from "../../src/react";
import { DataTable, SelectionBar, type Column, type ColumnSizes, type ColumnVisibility, type RowId, type SortState } from "../../src/react/table";
import { Menu } from "../../src/react/menu";
import { Badge } from "../../src/react/badge";
import { Pagination } from "../../src/react/pagination";
import "./table.css";

export const title = "Table";

const NOW = new Date("2026-11-23T15:00:00").getTime();
const HOUR = 3600e3;
const ago = (t: number) => {
  const h = Math.round((NOW - t) / HOUR);
  return h < 1 ? "방금" : h < 24 ? `${h}시간 전` : `${Math.round(h / 24)}일 전`;
};
const day = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

// ---- 팀원 ----------------------------------------------------------------------------------------------------------
type Member = { id: string; name: string; role: "owner" | "admin" | "editor" | "viewer" | "invited"; email: string; active: number };
const ROLE: Record<Member["role"], [string, "accent" | "success" | "neutral" | "warning"]> = {
  owner: ["소유자", "accent"], admin: ["관리자", "accent"], editor: ["편집자", "success"], viewer: ["뷰어", "neutral"], invited: ["초대됨", "warning"],
};
const ROLE_ORDER = ["owner", "admin", "editor", "viewer", "invited"];
const NAMES = ["김하늘", "이도윤", "박서연", "최민준", "정유나", "한지우", "강태오", "윤채원", "임시우", "오다은", "서준혁", "신아린", "권도현", "황보미", "안예준", "송하린", "류지호", "전소율", "홍재민", "문가은", "배윤서", "조현우", "백나래", "남궁석"];
const LOGINS = ["haneul", "doyun", "seoyeon", "minjun", "yuna", "jiwoo", "taeo", "chaewon", "siwoo", "daeun", "junhyuk", "arin", "dohyun", "bomi", "yejun", "harin", "jiho", "soyul", "jaemin", "gaeun", "yunseo", "hyunwoo", "narae", "seok"];
const ROLES: Member["role"][] = ["owner", "admin", "editor", "editor", "viewer", "editor", "viewer", "admin", "invited", "editor", "viewer", "editor", "viewer", "invited", "editor", "viewer", "editor", "admin", "viewer", "editor", "invited", "viewer", "editor", "viewer"];
const MEMBERS: Member[] = NAMES.map((name, i) => ({
  id: `m${i + 1}`, name, role: ROLES[i], email: `${LOGINS[i]}@example.com`, active: NOW - ((i * 37) % 23) * 7 * HOUR - i * 1.3 * HOUR,
}));

const memberColumns: Column<Member>[] = [
  { key: "name", header: "이름", sortable: true, sticky: true, width: 168, cell: (m) => <span className="font-medium">{m.name}</span> },
  { key: "role", header: "역할", sortable: true, width: 112, sort: (a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role), cell: (m) => <Badge tone={ROLE[m.role][1]}>{ROLE[m.role][0]}</Badge> },
  { key: "email", header: "이메일", sortable: true, width: "minmax(240px, 1fr)", cell: (m) => <span className="text-text-hint">{m.email}</span> },
  { key: "active", header: "최근 활동", sortable: true, align: "end", width: 132, cell: (m) => ago(m.active) },
];

const Search = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="pointer-events-none absolute size-4 text-text-hint" style={{ left: 10 }}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
);

function Members() {
  const [query, setQuery] = useState("");
  const [deleted, setDeleted] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set());
  const [loading, setLoading] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ ids: string[]; text: string } | null>(null);
  const undoTimer = useRef(0);
  const undoButton = useRef<HTMLButtonElement>(null);
  const focusUndo = useRef(false);

  const q = query.trim().toLowerCase();
  const rows = useMemo(() => MEMBERS.filter((m) => !deleted.has(m.id) && (!q || m.name.includes(q) || m.email.includes(q))), [deleted, q]);
  const visibleSelected = rows.filter((m) => selected.has(m.id));
  const total = MEMBERS.length - deleted.size;

  const remove = (fromBar: boolean) => {
    const ids = visibleSelected.map((m) => m.id);
    if (!ids.length) return;
    focusUndo.current = fromBar;
    // Deletes made while the undo bar is still up join it, so one "실행 취소" brings them all back.
    const group = [...(undo?.ids ?? []), ...ids];
    setDeleted((d) => new Set([...d, ...ids]));
    setSelected(new Set());
    setUndo({ ids: group, text: group.length === 1 ? `‘${MEMBERS.find((m) => m.id === group[0])!.name}’ 님을 삭제했습니다.` : `팀원 ${group.length}명을 삭제했습니다.` });
    clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => setUndo(null), 6000);
  };
  const restore = () => {
    if (!undo) return;
    clearTimeout(undoTimer.current);
    setDeleted((d) => new Set([...d].filter((id) => !undo.ids.includes(id))));
    setUndo(null);
  };
  // The selection bar closes under the focused 삭제 button; hand focus to the undo button. (Delete in the table keeps
  // focus there: the table moves it to the next row.)
  useEffect(() => {
    if (undo && focusUndo.current) undoButton.current?.focus();
    focusUndo.current = false;
  }, [undo]);
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const refresh = () => {
    setLoading(true);
    setTimeout(() => setLoading(false), 1500);
  };

  return (
    <section className="data-table-card" aria-labelledby="members-h" data-testid="members">
      <div className="data-table-toolbar">
        <h2 id="members-h" className="mr-auto text-base font-semibold">팀원</h2>
        <label className="pg-table-search relative flex items-center">
          <Search />
          <input type="search" className="field-control control-sm pl-8" placeholder="이름, 이메일 검색" aria-label="팀원 검색" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="members-search" />
        </label>
        <Button size="sm" variant="secondary" loading={loading} onClick={refresh} data-testid="members-refresh">새로 고침</Button>
      </div>
      <DataTable
        aria-labelledby="members-h"
        style={{ maxHeight: 472 }}
        columns={memberColumns}
        rows={rows}
        getRowId={(m) => m.id}
        defaultSort={{ key: "active", direction: "descending" }}
        selected={selected}
        onSelectedChange={setSelected}
        onRowAction={(m) => setOpened(m.name)}
        rowLabel={(m) => m.name}
        loading={loading}
        onKeyDown={(e) => {
          if (e.key === "Delete" && visibleSelected.length) {
            e.preventDefault();
            remove(false);
          }
        }}
        data-testid="members-table"
        empty={
          q ? (
            <>
              <strong className="text-text">맞는 팀원이 없습니다</strong>
              <span className="text-sm">‘{query.trim()}’와 맞는 이름이나 이메일을 찾지 못했습니다.</span>
              <Button size="sm" variant="secondary" className="mt-2" onClick={() => setQuery("")}>검색 지우기</Button>
            </>
          ) : (
            <>
              <strong className="text-text">팀원이 없습니다</strong>
              <span className="text-sm">팀원을 초대해 함께 일해 보세요.</span>
            </>
          )
        }
      />
      <div className="data-table-footer" data-testid="members-footer">
        <span>{rows.length === total ? <>전체 <b className="font-semibold text-text">{total}</b>명</> : <><b className="font-semibold text-text">{rows.length}</b>명 표시 · 전체 {total}명</>}</span>
        <span className="ml-auto truncate" role="status" data-testid="members-opened">{opened && `‘${opened}’ 님의 프로필을 엽니다.`}</span>
      </div>
      <SelectionBar count={visibleSelected.length} label="선택한 팀원" unit="명 선택됨" onClear={() => setSelected(new Set())} data-testid="members-selbar">
        <Button size="sm" variant="secondary">내보내기</Button>
        <Button size="sm" variant="danger" onClick={() => remove(true)} data-testid="members-delete">삭제</Button>
      </SelectionBar>
      <div
        role="status"
        aria-live="polite"
        data-open={undo ? "" : undefined}
        inert={!undo || undefined}
        data-testid="members-undo"
        className="pg-table-undo absolute flex items-center gap-2 rounded-lg bg-surface-raised py-1.5 pr-1.5 pl-4 shadow-2"
      >
        <p className="min-w-0 flex-1 truncate text-sm">{undo?.text}</p>
        <Button ref={undoButton} size="sm" variant="transparent" className="text-accent" onClick={restore} data-testid="members-restore">실행 취소</Button>
      </div>
    </section>
  );
}

// ---- 결제 내역 -------------------------------------------------------------------------------------------------------
type Payment = { id: string; customer: string; amount: number; status: "paid" | "pending" | "refunded" | "failed"; at: number };
const STATUS: Record<Payment["status"], [string, "success" | "warning" | "neutral" | "danger"]> = {
  paid: ["결제 완료", "success"], pending: ["대기", "warning"], refunded: ["환불", "neutral"], failed: ["실패", "danger"],
};
const CUSTOMERS = ["주식회사 다온", "한빛 스튜디오", "이서진", "모래알 출판", "그린팜", "박지민", "오로라 랩", "카페 소금", "누리 학원", "정하은", "바람 공방", "새벽 베이커리"];
const STATUSES: Payment["status"][] = ["paid", "paid", "pending", "paid", "refunded", "paid", "failed", "paid", "pending", "paid", "paid", "refunded"];
const PAYMENTS: Payment[] = CUSTOMERS.map((customer, i) => ({
  id: `INV-2026-${String(1180 - i * 7).padStart(4, "0")}`, customer, amount: ((i * 7919) % 97) * 1000 + 9900, status: STATUSES[i], at: NOW - (i * 29 + 5) * HOUR,
}));
const won = new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW" });
const paymentColumns: Column<Payment>[] = [
  { key: "id", header: "결제 번호", sticky: true, width: 152, cell: (p) => <span className="font-mono text-sm text-text-hint">{p.id}</span> },
  { key: "customer", header: "고객", sortable: true, width: "minmax(160px, 1fr)" },
  { key: "amount", header: "금액", sortable: true, align: "end", width: 128, cell: (p) => <span className="font-mono text-sm">{won.format(p.amount)}</span> },
  { key: "status", header: "상태", width: 120, cell: (p) => <Badge tone={STATUS[p.status][1]} dot>{STATUS[p.status][0]}</Badge> },
  { key: "at", header: "결제일", sortable: true, width: 120, cell: (p) => day(p.at) },
];

function Payments() {
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <section className="data-table-card" aria-labelledby="payments-h" data-testid="payments">
      <div className="data-table-toolbar">
        <h2 id="payments-h" className="text-base font-semibold">결제 내역</h2>
      </div>
      <DataTable aria-labelledby="payments-h" density="compact" columns={paymentColumns} rows={PAYMENTS} getRowId={(p) => p.id} defaultSort={{ key: "at", direction: "descending" }} onRowAction={(p) => setOpened(p.id)} data-testid="payments-table" />
      <div className="data-table-footer">
        <span role="status" data-testid="payments-opened">{opened ? `${opened} 결제를 열었습니다.` : "행을 누르거나 Enter로 엽니다."}</span>
      </div>
    </section>
  );
}

// ---- 파일 목록 -------------------------------------------------------------------------------------------------------
type File = { name: string; size: number; owner: string; at: number };
const FILES: File[] = [
  { name: "2026 사업계획.pdf", size: 2_480_000, owner: "김하늘", at: NOW - 3 * HOUR },
  { name: "회의록-11월.docx", size: 84_000, owner: "박서연", at: NOW - 26 * HOUR },
  { name: "로고_최종_v3.png", size: 612_000, owner: "한지우", at: NOW - 50 * HOUR },
  { name: "예산.xlsx", size: 158_000, owner: "이도윤", at: NOW - 75 * HOUR },
  { name: "출시 영상.mp4", size: 148_200_000, owner: "정유나", at: NOW - 140 * HOUR },
];
const size = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);
const fileColumns: Column<File>[] = [
  { key: "name", header: "이름", sortable: true, width: "minmax(200px, 1fr)" },
  { key: "size", header: "크기", sortable: true, align: "end", width: 112, cell: (f) => size(f.size) },
  { key: "owner", header: "소유자", width: 120 },
  { key: "at", header: "수정한 날짜", sortable: true, width: 132, cell: (f) => day(f.at) },
];

const NEW_FILE: File = { name: "디자인 시안_12월.fig", size: 9_400_000, owner: "윤채원", at: NOW - 0.5 * HOUR };

function Files() {
  const [emptyFolder, setEmptyFolder] = useState(false);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);
  // Each refresh brings a different listing: the new rows arrive in the same render that ends loading.
  const files = version % 2 ? [NEW_FILE, ...FILES.slice(1)] : FILES;
  const refresh = () => {
    setLoading(true);
    setTimeout(() => {
      setVersion((v) => v + 1);
      setLoading(false);
    }, 1200);
  };
  return (
    <section className="data-table-card" aria-labelledby="files-h" data-testid="files">
      <div className="data-table-toolbar">
        <h2 id="files-h" className="mr-auto text-base font-semibold">파일</h2>
        <Button size="sm" variant="secondary" loading={loading} onClick={refresh} data-testid="files-refresh">새로 고침</Button>
        <Button size="sm" variant="secondary" onClick={() => setEmptyFolder((v) => !v)} data-testid="files-toggle">{emptyFolder ? "파일 되돌리기" : "폴더 비우기"}</Button>
      </div>
      <DataTable aria-labelledby="files-h" columns={fileColumns} rows={emptyFolder ? [] : files} loading={loading} getRowId={(f) => f.name} empty="이 폴더에 파일이 없습니다." data-testid="files-table" />
    </section>
  );
}

export default function TablePage() {
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Table</h1>
        <p className="max-w-2xl text-text-hint">머리글을 눌러 정렬하면 행이 새 자리로 미끄러지고, 검색·삭제로 빠지는 행은 접히고 들어오는 행은 펼쳐집니다. Shift를 누른 채 체크하면 범위로 고르고, ↑·↓로 현재 행을 옮기며 Space로 고르고 Enter로 열고 Delete로 지웁니다. 옆으로 밀면 첫 열과 머리글이 제자리에 남습니다.</p>
      </header>
      <Members />
      <Payments />
      <Files />
      <Todos />
      <Shares />
      <Invoices />
    </div>
  );
}

// ---- 할 일 (셀 탐색) ---------------------------------------------------------------------------------------------------
type Todo = { id: string; title: string; owner: string; due: number; status: "todo" | "doing" | "done"; file: string };
const TODO_STATUS: Record<Todo["status"], [string, "neutral" | "accent" | "success"]> = { todo: ["할 일", "neutral"], doing: ["진행 중", "accent"], done: ["완료", "success"] };
const TODO_TITLES = ["분기 보고서 초안", "결제 모듈 점검", "알림 문구 검수", "릴리스 노트 작성", "온보딩 메일 개편", "디자인 시안 리뷰", "고객 인터뷰 정리", "서버 비용 검토", "팀 워크숍 준비", "접근성 점검", "앱 아이콘 교체", "환불 정책 갱신"];
const TODOS: Todo[] = Array.from({ length: 48 }, (_, i) => ({
  id: `T-${101 + i}`,
  title: i < 12 ? TODO_TITLES[i] : `${TODO_TITLES[i % 12]} ${Math.floor(i / 12) + 1}차`,
  owner: NAMES[(i * 5) % NAMES.length],
  due: NOW + (((i * 17) % 40) - 8) * 24 * HOUR,
  status: (["todo", "doing", "done"] as const)[(i * 7) % 3],
  file: `${["brief", "spec", "notes", "plan"][i % 4]}-${101 + i}.pdf`,
}));

/**
 * keyboardNavigation="cell": one Tab stop, arrows between cells, the header reachable. The 첨부 cell's only link takes
 * focus itself; the 작업 cell's two buttons are entered with Enter (Tab between them, Escape back).
 */
function Todos() {
  const [archived, setArchived] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set());
  const [rtl, setRtl] = useState(false);
  const [said, setSaid] = useState("");
  const rows = useMemo(() => TODOS.filter((t) => !archived.has(t.id)), [archived]);
  const archive = (ids: string[]) => {
    setArchived((a) => new Set([...a, ...ids]));
    setSelected((s) => new Set([...s].filter((x) => !ids.includes(String(x)))));
    setSaid(ids.length === 1 ? `‘${TODOS.find((t) => t.id === ids[0])!.title}’을 보관했습니다.` : `할 일 ${ids.length}개를 보관했습니다.`);
  };
  const columns: Column<Todo>[] = [
    { key: "title", header: "제목", sortable: true, sticky: true, width: 200, cell: (t) => <span className="font-medium">{t.title}</span> },
    { key: "owner", header: "담당자", sortable: true, width: 112 },
    { key: "due", header: "마감일", sortable: true, width: 112, cell: (t) => day(t.due) },
    { key: "status", header: "상태", width: 112, cell: (t) => <Badge tone={TODO_STATUS[t.status][1]}>{TODO_STATUS[t.status][0]}</Badge> },
    {
      key: "file", header: "첨부", width: 168,
      cell: (t) => <a className="link" href="#table" onClick={(e) => { e.preventDefault(); setSaid(`${t.file} 파일을 엽니다.`); }}>{t.file}</a>,
    },
    {
      key: "actions", header: "작업", width: 168,
      cell: (t) => (
        <span className="flex gap-1">
          <Button size="sm" variant="secondary" aria-label={`${t.title} 수정`} onClick={() => setSaid(`‘${t.title}’을 수정합니다.`)}>수정</Button>
          <Button size="sm" variant="transparent" aria-label={`${t.title} 보관`} onClick={() => archive([t.id])}>보관</Button>
        </span>
      ),
    },
  ];
  const picked = rows.filter((t) => selected.has(t.id)).map((t) => t.id);
  return (
    <section className="data-table-card" aria-labelledby="todos-h" data-testid="grid" dir={rtl ? "rtl" : undefined}>
      <div className="data-table-toolbar">
        <h2 id="todos-h" className="pg-table-grow text-base font-semibold">할 일 (셀 탐색)</h2>
        <Button size="sm" variant="secondary" aria-pressed={rtl} onClick={() => setRtl((v) => !v)} data-testid="grid-rtl">오른쪽에서 왼쪽</Button>
        <Button size="sm" variant="secondary" disabled={!archived.size} onClick={() => setArchived(new Set())} data-testid="grid-restore">보관 취소</Button>
      </div>
      <DataTable
        aria-labelledby="todos-h"
        keyboardNavigation="cell"
        style={{ maxHeight: 400 }}
        columns={columns}
        rows={rows}
        getRowId={(t) => t.id}
        selected={selected}
        onSelectedChange={setSelected}
        onRowAction={(t) => setSaid(`‘${t.title}’ 상세를 엽니다.`)}
        rowLabel={(t) => t.title}
        onKeyDown={(e) => {
          if (e.key === "Delete" && picked.length) {
            e.preventDefault();
            archive(picked);
          }
        }}
        empty="보관하지 않은 할 일이 없습니다."
        data-testid="grid-table"
      />
      <div className="data-table-footer">
        <span className="truncate" role="status" data-testid="grid-status">{said || "Tab으로 들어와 화살표로 칸을 옮깁니다. 작업 칸은 Enter로 들어가고 Esc로 나옵니다."}</span>
      </div>
      <SelectionBar count={picked.length} label="선택한 할 일" onClear={() => setSelected(new Set())} data-testid="grid-selbar">
        <Button size="sm" variant="danger" onClick={() => archive(picked)} data-testid="grid-archive">보관</Button>
      </SelectionBar>
    </section>
  );
}

// ---- 공유 항목 (셀 탐색 + 행 메뉴) -------------------------------------------------------------------------------------
type Shared = { id: string; name: string; kind: string; owner: string };
const SHARED: Shared[] = [
  { id: "s1", name: "3분기 예산안", kind: "문서", owner: NAMES[2] },
  { id: "s2", name: "주간 회의", kind: "일정", owner: NAMES[5] },
  { id: "s3", name: "11월 정산", kind: "결제", owner: NAMES[8] },
  { id: "s4", name: "브랜드 가이드.zip", kind: "파일", owner: NAMES[11] },
];
const MORE = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d="M12 12h.01" /><path d="M19 12h.01" /><path d="M5 12h.01" />
  </svg>
);

/**
 * A row-action Menu in a cell of a cell-navigation grid: the cell's only widget is the menu button, so it takes focus
 * (the menu's rows, inside the cell, don't count); the open menu keeps its own keys, Escape closing it back to the button.
 */
function Shares() {
  const [said, setSaid] = useState("");
  const columns: Column<Shared>[] = [
    { key: "name", header: "이름", width: "minmax(180px, 1fr)", cell: (s) => <span className="font-medium">{s.name}</span> },
    { key: "kind", header: "종류", width: 96 },
    { key: "owner", header: "공유한 사람", width: 120 },
    {
      key: "more", header: "동작", width: 72, align: "center",
      cell: (s) => (
        <Menu align="end" data-testid={`share-menu-${s.id}`} trigger={<IconButton label={`${s.name} 동작`} icon={MORE} data-testid={`share-more-${s.id}`} />}>
          <Menu.Item onSelect={() => setSaid(`‘${s.name}’ 링크를 복사했습니다.`)}>링크 복사</Menu.Item>
          <Menu.Item onSelect={() => setSaid(`‘${s.name}’ 이름을 바꿉니다.`)}>이름 바꾸기</Menu.Item>
          <Menu.Item tone="danger" onSelect={() => setSaid(`‘${s.name}’ 공유를 멈췄습니다.`)}>공유 중지</Menu.Item>
        </Menu>
      ),
    },
  ];
  return (
    <section className="data-table-card" aria-labelledby="shares-h" data-testid="shares">
      <div className="data-table-toolbar">
        <h2 id="shares-h" className="pg-table-grow text-base font-semibold">공유 항목 (셀 탐색 + 행 메뉴)</h2>
      </div>
      <DataTable aria-labelledby="shares-h" keyboardNavigation="cell" columns={columns} rows={SHARED} getRowId={(s) => s.id} data-testid="shares-table" />
      <div className="data-table-footer">
        <span className="truncate" role="status" data-testid="shares-status">{said || "동작 칸의 ⋯ 버튼에 바로 포커스가 갑니다. Enter로 메뉴를 열고 Esc로 닫습니다."}</span>
      </div>
    </section>
  );
}

// ---- 청구서 (서버 정렬 · 열 표시 · 열 크기) ---------------------------------------------------------------------------
type Invoice = { id: string; customer: string; plan: string; amount: number; status: Payment["status"]; at: number };
const PLANS = ["무료", "팀", "비즈니스", "엔터프라이즈"];
const INVOICES: Invoice[] = Array.from({ length: 30 }, (_, i) => ({
  id: `BILL-${String(2400 + ((i * 37) % 97)).padStart(4, "0")}`,
  customer: CUSTOMERS[(i * 5) % CUSTOMERS.length] + (i >= CUSTOMERS.length ? ` ${Math.floor(i / CUSTOMERS.length) + 1}호점` : ""),
  plan: PLANS[(i * 3) % PLANS.length],
  amount: ((i * 7919) % 89) * 1500 + 4900,
  status: STATUSES[(i * 7) % STATUSES.length],
  at: NOW - ((i * 53) % 61) * 11 * HOUR,
}));
const PAGE = 8;
/** A stand-in for a server: sorts every invoice, then hands back one page. The table shows the page as it comes. */
function fetchInvoices(sort: SortState | null, page: number) {
  const all = [...INVOICES];
  if (sort) {
    const dir = sort.direction === "ascending" ? 1 : -1;
    const k = sort.key as keyof Invoice;
    all.sort((a, b) => dir * (typeof a[k] === "number" ? (a[k] as number) - (b[k] as number) : String(a[k]).localeCompare(String(b[k]), "ko")));
  }
  return all.slice((page - 1) * PAGE, page * PAGE);
}
const SORT_WORD: Record<string, string> = { customer: "고객", amount: "금액", at: "청구일" };
const invoiceColumns: Column<Invoice>[] = [
  { key: "id", header: "청구 번호", sticky: true, width: 136, resizable: true, minWidth: 112, maxWidth: 240, hideable: false, cell: (v) => <span className="font-mono text-sm text-text-hint">{v.id}</span> },
  { key: "customer", header: "고객", sortable: true, resizable: true, width: "minmax(180px, 1fr)", minWidth: 120 },
  { key: "plan", header: "요금제", width: 120, resizable: true },
  { key: "amount", header: "금액", sortable: true, align: "end", width: 128, resizable: true, minWidth: 96, cell: (v) => <span className="font-mono text-sm">{won.format(v.amount)}</span> },
  { key: "status", header: "상태", width: 120, cell: (v) => <Badge tone={STATUS[v.status][1]} dot>{STATUS[v.status][0]}</Badge> },
  { key: "at", header: "청구일", sortable: true, width: 120, cell: (v) => day(v.at) },
];

/**
 * Server-side sorting and paging (manualSort: the table shows each page as the "server" sorted it), a columns menu, and
 * resizable columns (drag the header edges, or focus a handle and use ←/→; a double-click fits the content).
 */
function Invoices() {
  const [sort, setSort] = useState<SortState | null>(null);
  const [page, setPage] = useState(1);
  const [visibility, setVisibility] = useState<ColumnVisibility>({ plan: false });
  const [sizes, setSizes] = useState<ColumnSizes>({});
  const [cells, setCells] = useState(false);
  const [rtl, setRtl] = useState(false);
  const [said, setSaid] = useState("");
  const rows = useMemo(() => fetchInvoices(sort, page), [sort, page]);
  const count = Math.ceil(INVOICES.length / PAGE);
  const asked = `${sort ? `${SORT_WORD[sort.key]} ${sort.direction === "ascending" ? "오름차순" : "내림차순"}` : "기본 순서"} · ${page}/${count}쪽`;
  return (
    <section className="data-table-card" aria-labelledby="invoices-h" data-testid="invoices" dir={rtl ? "rtl" : undefined}>
      <div className="data-table-toolbar">
        <h2 id="invoices-h" className="pg-table-grow text-base font-semibold">청구서 (서버 정렬 · 열 표시 · 열 크기)</h2>
        <Button size="sm" variant="secondary" aria-pressed={cells} onClick={() => setCells((v) => !v)} data-testid="invoices-cells">셀 탐색</Button>
        <Button size="sm" variant="secondary" aria-pressed={rtl} onClick={() => setRtl((v) => !v)} data-testid="invoices-rtl">오른쪽에서 왼쪽</Button>
        <Button size="sm" variant="secondary" disabled={!Object.keys(sizes).length} onClick={() => setSizes({})} data-testid="invoices-reset">너비 되돌리기</Button>
        <DataTable.ColumnsMenu columns={invoiceColumns} columnVisibility={visibility} onColumnVisibilityChange={setVisibility} heading="표시할 열" data-testid="invoices-columns-menu" />
      </div>
      <DataTable
        aria-labelledby="invoices-h"
        density="compact"
        columns={invoiceColumns}
        rows={rows}
        getRowId={(v) => v.id}
        manualSort
        sort={sort}
        onSortChange={(s) => {
          setSort(s);
          setPage(1);
        }}
        columnVisibility={visibility}
        columnSizes={sizes}
        onColumnSizeChange={(next, key) => {
          setSizes(next);
          setSaid(`${invoiceColumns.find((c) => c.key === key)!.header} 열을 ${next[key]}px로 맞췄습니다.`);
        }}
        keyboardNavigation={cells ? "cell" : "row"}
        onRowAction={(v) => setSaid(`${v.id} 청구서를 엽니다.`)}
        data-testid="invoices-table"
      />
      <div className="data-table-footer pg-table-wrap">
        <Pagination aria-label="청구서 쪽" count={count} page={page} onPageChange={setPage} data-testid="invoices-pages" />
        <span className="font-mono text-xs" data-testid="invoices-asked">서버 요청: {asked}</span>
        <span className="min-w-0 truncate" role="status" data-testid="invoices-status">{said}</span>
      </div>
    </section>
  );
}
