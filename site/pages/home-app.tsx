import { useMemo, useState, type FormEvent } from "react";
import {
  Alert, Avatar, AvatarGroup, Badge, Button, ConfirmDialog, DataTable, DatePicker, Dialog, EmptyState, Field, IconButton, Input, Menu,
  Progress, RelativeTime, SearchInput, Select, SelectionBar, Switch, Tabs, Textarea, Tooltip, toast, useFormDirty, type Column, type RowId,
} from "@yakihyuk0728/stratum-ui";
import { I } from "../lib/icons";

// The home page's live mini-app: one project's settings, built only from Stratum parts working together. Form (Field,
// Input, Textarea, Select, DatePicker, Switch, useFormDirty), a member table (DataTable, SelectionBar, SearchInput,
// Avatar, Badge, RelativeTime, Menu per row), dialogs (Dialog form, ConfirmDialog with typed confirmation), toasts with
// undo, Tabs, Alert and Progress.

type Role = "owner" | "admin" | "editor" | "viewer";
interface Member { id: number; name: string; email: string; role: Role; active: number }

const ROLE_LABEL: Record<Role, string> = { owner: "소유자", admin: "관리자", editor: "편집자", viewer: "보기 전용" };
const ROLE_TONE = { owner: "accent", admin: "success", editor: "neutral", viewer: "neutral" } as const;
const ROLE_OPTIONS = (["admin", "editor", "viewer"] as const).map((r) => ({ value: r, label: ROLE_LABEL[r] }));
const VISIBILITY = [
  { value: "private", label: "비공개 · 초대한 사람만" },
  { value: "team", label: "팀 · 작업 공간 전원" },
  { value: "public", label: "공개 · 링크가 있는 누구나" },
];

const minutes = (m: number) => Date.now() - m * 60_000;
const SEED: Member[] = [
  { id: 1, name: "김하늘", email: "haneul@acme.example", role: "owner", active: minutes(2) },
  { id: 2, name: "이도윤", email: "doyun@acme.example", role: "admin", active: minutes(48) },
  { id: 3, name: "박서준", email: "seojun@acme.example", role: "editor", active: minutes(60 * 5) },
  { id: 4, name: "최유나", email: "yuna@acme.example", role: "editor", active: minutes(60 * 26) },
  { id: 5, name: "정민재", email: "minjae@acme.example", role: "viewer", active: minutes(60 * 24 * 4) },
  { id: 6, name: "한지우", email: "jiwoo@acme.example", role: "editor", active: minutes(60 * 24 * 12) },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------- 일반: the settings form ---------- */

function GeneralTab({ onRename }: { onRename: (name: string) => void }) {
  const form = useFormDirty({ name: "웹사이트 개편", description: "새 정보 구조와 디자인으로 회사 사이트를 바꿉니다.", visibility: "team", due: "2026-12-20", comments: true });
  const [saving, setSaving] = useState(false);
  const v = form.values;
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await wait(900);
    setSaving(false);
    form.commit();
    onRename(v.name);
    toast(`변경 사항 ${form.count}개를 저장했습니다`, { tone: "success" });
  };
  return (
    <form className="grid gap-4" onSubmit={save} aria-label="프로젝트 일반 설정">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="프로젝트 이름" required>
          <Input value={v.name} maxLength={40} onChange={(e) => form.set("name", e.target.value)} />
        </Field>
        <Field label="마감일" description="팀원의 일정에 함께 표시됩니다.">
          <DatePicker value={v.due} onValueChange={(d) => form.set("due", d)} min="2026-01-01" />
        </Field>
      </div>
      <Field label="설명">
        <Textarea value={v.description} limit={120} minRows={2} maxRows={5} onChange={(e) => form.set("description", e.target.value)} />
      </Field>
      <Field label="공개 범위">
        <Select options={VISIBILITY} value={v.visibility} onValueChange={(x) => form.set("visibility", x)} />
      </Field>
      <Switch
        label="댓글 허용"
        description="보기 전용 팀원도 작업에 댓글을 남길 수 있습니다."
        labelPosition="start"
        checked={v.comments}
        onCheckedChange={(on) => form.set("comments", on)}
      />
      <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
        {form.count > 0 && <span className="mr-auto text-sm text-text-hint">저장하지 않은 변경 {form.count}개</span>}
        <Button variant="transparent" disabled={!form.count || saving} onClick={() => { form.revert(); toast("변경 사항을 되돌렸습니다"); }}>되돌리기</Button>
        <Button type="submit" loading={saving} disabled={!form.count}>변경 저장</Button>
      </div>
    </form>
  );
}

/* ---------- 팀원: table, selection, invite dialog, confirmations ---------- */

function InviteDialog({ open, onOpenChange, onInvite }: { open: boolean; onOpenChange: (open: boolean) => void; onInvite: (email: string, role: Role) => void }) {
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<Role>("editor");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setBusy(true);
    await wait(700);
    setBusy(false);
    onInvite(email, role);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} dismissible={!busy}>
      <form onSubmit={submit}>
        <Dialog.Body>
          <Dialog.Title>팀원 초대</Dialog.Title>
          <Dialog.Description>초대 링크는 7일 동안 유효합니다.</Dialog.Description>
          <div className="grid gap-4">
            <Field label="이메일" required>
              <Input name="email" type="email" placeholder="name@example.com" autoComplete="off" data-autofocus />
            </Field>
            <Field label="역할">
              <Select options={ROLE_OPTIONS} value={role} onValueChange={(r) => setRole(r as Role)} />
            </Field>
          </div>
        </Dialog.Body>
        <Dialog.Actions>
          <Dialog.Close><Button variant="secondary" disabled={busy}>취소</Button></Dialog.Close>
          <Button type="submit" loading={busy}>초대 보내기</Button>
        </Dialog.Actions>
      </form>
    </Dialog>
  );
}

function MembersTab({ members, setMembers }: { members: Member[]; setMembers: (update: (m: Member[]) => Member[]) => void }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<RowId>>(new Set());
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<Member[] | null>(null);
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => members.filter((m) => !q || m.name.includes(q) || m.email.includes(q)), [members, q]);

  const remove = (gone: Member[]) => {
    const ids = new Set(gone.map((m) => m.id));
    const before = members;
    setMembers((list) => list.filter((m) => !ids.has(m.id)));
    setSelected(new Set());
    toast(gone.length === 1 ? `${gone[0]!.name} 님을 내보냈습니다` : `팀원 ${gone.length}명을 내보냈습니다`, {
      action: { label: "실행 취소", onClick: () => setMembers(() => before) },
    });
  };
  const setRole = (m: Member, role: Role) => {
    setMembers((list) => list.map((x) => (x.id === m.id ? { ...x, role } : x)));
    toast(`${m.name} 님의 역할을 ${ROLE_LABEL[role]}(으)로 바꿨습니다`, { tone: "success" });
  };

  const columns: Column<Member>[] = [
    {
      key: "name", header: "이름", sortable: true, width: "minmax(200px, 2fr)",
      cell: (m) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={m.name} size="sm" />
          <span className="grid min-w-0">
            <span className="truncate font-medium">{m.name}</span>
            <span className="truncate text-xs text-text-hint">{m.email}</span>
          </span>
        </span>
      ),
    },
    { key: "role", header: "역할", width: 112, sortable: true, cell: (m) => <Badge tone={ROLE_TONE[m.role]}>{ROLE_LABEL[m.role]}</Badge> },
    { key: "active", header: "최근 활동", width: 120, sortable: true, align: "end", cell: (m) => <RelativeTime date={m.active} className="text-sm text-text-hint" /> },
    {
      key: "actions", header: <span className="sr-only">동작</span>, width: 56, align: "end",
      cell: (m) =>
        m.role === "owner" ? null : (
          <Menu align="end" trigger={<IconButton size="xs" label={`${m.name} 님 동작`} icon={I.more} />}>
            <Menu.Label>역할</Menu.Label>
            <Menu.RadioGroup value={m.role} onValueChange={(r) => setRole(m, r as Role)}>
              {ROLE_OPTIONS.map((r) => <Menu.RadioItem key={r.value} value={r.value}>{r.label}</Menu.RadioItem>)}
            </Menu.RadioGroup>
            <Menu.Separator />
            <Menu.Item tone="danger" icon={I.logout} onSelect={() => setRemoving([m])}>팀에서 내보내기</Menu.Item>
          </Menu>
        ),
    },
  ];

  const picked = members.filter((m) => selected.has(m.id));
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput aria-label="팀원 검색" placeholder="이름이나 이메일" size="sm" value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1" />
        <Button size="sm" icon={I.plus} onClick={() => setInviting(true)}>팀원 초대</Button>
      </div>
      <div className="data-table-card">
        <DataTable
          aria-label="팀원"
          columns={columns}
          rows={rows}
          getRowId={(m) => m.id}
          selected={selected}
          onSelectedChange={setSelected}
          defaultSort={{ key: "active", direction: "descending" }}
          rowLabel={(m) => m.name}
          empty={
            <EmptyState
              icon={I.users}
              title="찾는 팀원이 없습니다"
              description={`"${query}"와 맞는 이름이나 이메일이 없습니다.`}
              actions={<Button size="sm" variant="secondary" onClick={() => setQuery("")}>검색 지우기</Button>}
            />
          }
        />
        <div className="data-table-footer">팀원 {members.length}명 · 좌석 10개</div>
        <SelectionBar count={picked.length} onClear={() => setSelected(new Set())}>
          <Button size="sm" variant="secondary" icon={I.download} onClick={() => toast(`${picked.length}명의 연락처를 CSV로 받았습니다`, { tone: "success" })}>CSV 다운로드</Button>
          <Button size="sm" variant="danger" icon={I.logout} disabled={picked.some((m) => m.role === "owner")} onClick={() => setRemoving(picked)}>팀에서 내보내기</Button>
        </SelectionBar>
      </div>

      <InviteDialog
        open={inviting}
        onOpenChange={setInviting}
        onInvite={(email, role) => {
          const name = email.split("@")[0] || email;
          setMembers((list) => [...list, { id: Date.now(), name, email, role, active: Date.now() }]);
          toast(`${email}에 초대장을 보냈습니다`, { tone: "success" });
        }}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => { if (!o) setRemoving(null); }}
        tone="danger"
        title={removing?.length === 1 ? `${removing[0]!.name} 님을 내보낼까요?` : `팀원 ${removing?.length ?? 0}명을 내보낼까요?`}
        description="이 프로젝트의 작업과 파일에 더는 접근할 수 없습니다. 맡은 작업은 그대로 남습니다."
        confirmLabel="내보내기"
        onConfirm={async () => {
          await wait(600);
          if (removing) remove(removing);
        }}
      />
    </div>
  );
}

/* ---------- 알림 ---------- */

function NotificationsTab() {
  const [notice, setNotice] = useState(true);
  return (
    <div className="grid gap-4">
      {notice && (
        <Alert tone="info" title="알림은 팀원마다 따로 정합니다" onDismiss={() => setNotice(false)}>
          여기서 바꾸는 값은 내 계정에만 적용됩니다. 팀 전체 기본값은 작업 공간 설정에서 바꿉니다.
        </Alert>
      )}
      <div className="grid gap-3 divide-y">
        <Switch labelPosition="start" label="새 댓글" description="내가 맡은 작업에 댓글이 달리면 알립니다." defaultChecked onCheckedChange={(on) => toast(on ? "새 댓글 알림을 켰습니다" : "새 댓글 알림을 껐습니다")} />
        <Switch labelPosition="start" label="마감 하루 전" description="마감일 전날 오전 9시에 알립니다." defaultChecked className="pt-3" />
        <Switch labelPosition="start" label="주간 요약 메일" description="월요일 아침, 지난주 진행 상황을 메일로 받습니다." className="pt-3" />
      </div>
      <div className="grid gap-2 rounded-lg bg-surface-1 p-4">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span id="site-app-storage" className="font-medium">파일 저장 공간</span>
          <span className="tabular-nums text-text-hint">7.2 GB / 10 GB</span>
        </div>
        <Progress value={72} aria-labelledby="site-app-storage" />
      </div>
    </div>
  );
}

/* ---------- The frame ---------- */

export function MiniApp() {
  const [name, setName] = useState("웹사이트 개편");
  const [archived, setArchived] = useState(false);
  const [members, setMembersState] = useState(SEED);
  const [tab, setTab] = useState("general");
  const [deleting, setDeleting] = useState(false);
  const setMembers = (update: (m: Member[]) => Member[]) => setMembersState(update);

  const archive = () => {
    setArchived(true);
    toast(`'${name}'을(를) 보관했습니다`, { action: { label: "실행 취소", onClick: () => setArchived(false) } });
  };

  return (
    <div className="site-app overflow-hidden rounded-lg bg-surface ring">
      <header className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <span className="grid size-10 place-items-center rounded-md bg-accent-soft text-accent site-icon" aria-hidden>{I.folder}</span>
        <div className="grid min-w-0 flex-1 gap-0.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="truncate font-semibold">{name}</h3>
            {archived ? <Badge tone="warning" dot>보관됨</Badge> : <Badge tone="success" dot>진행 중</Badge>}
          </div>
          <p className="truncate text-sm text-text-hint">프로젝트 설정 · 팀원 {members.length}명</p>
        </div>
        <AvatarGroup max={3} size="sm" className="max-sm:hidden">
          {members.map((m) => <Avatar key={m.id} name={m.name} />)}
        </AvatarGroup>
        <Tooltip content="링크 복사">
          <IconButton label="링크 복사" icon={I.link} onClick={() => toast("프로젝트 링크를 복사했습니다", { tone: "success" })} />
        </Tooltip>
        <Menu align="end" trigger={<IconButton label="프로젝트 동작" icon={I.more} />}>
          <Menu.Item icon={I.copy} onSelect={() => void toast.promise(wait(1400), { loading: `'${name}' 복제하는 중…`, success: "사본을 만들었습니다", error: "복제하지 못했습니다" })}>복제</Menu.Item>
          {archived
            ? <Menu.Item icon={I.archive} onSelect={() => { setArchived(false); toast("보관을 풀었습니다"); }}>보관 풀기</Menu.Item>
            : <Menu.Item icon={I.archive} onSelect={archive}>보관</Menu.Item>}
          <Menu.Separator />
          <Menu.Item tone="danger" icon={I.trash} onSelect={() => setDeleting(true)}>프로젝트 삭제</Menu.Item>
        </Menu>
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <Tabs.List aria-label="프로젝트 설정" className="px-2">
          <Tabs.Tab value="general" icon={I.settings}>일반</Tabs.Tab>
          <Tabs.Tab value="members" icon={I.users} badge={members.length}>팀원</Tabs.Tab>
          <Tabs.Tab value="alerts" icon={I.bell}>알림</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panels className="p-4 max-sm:p-3">
          <Tabs.Panel value="general"><GeneralTab onRename={setName} /></Tabs.Panel>
          <Tabs.Panel value="members"><MembersTab members={members} setMembers={setMembers} /></Tabs.Panel>
          <Tabs.Panel value="alerts"><NotificationsTab /></Tabs.Panel>
        </Tabs.Panels>
      </Tabs>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        tone="danger"
        title={`'${name}'을(를) 삭제할까요?`}
        description="작업, 파일, 댓글이 모두 지워지고 되돌릴 수 없습니다."
        requireText={name}
        requireTextLabel={<>확인하려면 <b>{name}</b>을(를) 입력하세요</>}
        confirmLabel="영구 삭제"
        busyLabel="삭제하는 중…"
        onConfirm={() => wait(1100)}
        success={{ title: "삭제했습니다", description: "데모라서 아무것도 지워지지 않았습니다. 닫으면 그대로입니다." }}
      />
    </div>
  );
}
