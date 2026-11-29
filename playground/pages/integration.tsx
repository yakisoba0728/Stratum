import { useState, type ReactNode } from "react";
import {
  AppShell, Badge, Button, Checkbox, ConfirmDialog, DataTable, Dialog, Field, FormSection, IconButton, Input, Menu, Nav, PageHeader, Popover,
  SaveBar, Select, SelectionBar, SplitView, Switch, Tabs, Toaster, Tooltip, toast, useFormDirty, useSplitViewNavigation,
  type Column, type RowId,
} from "../../src/react";
import "./integration.css";

export const title = "통합 시나리오";

// A composite app built only from the public exports, inside an AppShell that owns the viewport: the project page
// (overlays stacked on each other, toasts over a modal, a table inside a tab), a settings form with a docked SaveBar and
// a Select inside a Dialog, and a SplitView inbox. The integration e2e spec drives it; testids name what it reaches for.

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const Refresh = () => <Svg><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5" /></Svg>;
const Link = () => <Svg><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></Svg>;
const Bell = () => <Svg><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></Svg>;
const Gear = () => <Svg><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></Svg>;
const Sliders = () => <Svg><path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" /></Svg>;
const Undo = () => <Svg><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /></Svg>;
const Pencil = () => <Svg><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></Svg>;
const Archive = () => <Svg><rect width="20" height="5" x="2" y="3" rx="1" /><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4" /></Svg>;
const Folder = () => <Svg><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></Svg>;
const Inbox = () => <Svg><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></Svg>;
const Trash = () => <Svg><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></Svg>;

type Member = { id: string; name: string; role: "owner" | "editor" | "viewer" | "invited"; email: string; active: string };
const ROLE: Record<Member["role"], [string, "accent" | "success" | "neutral" | "warning"]> = {
  owner: ["소유자", "accent"], editor: ["편집자", "success"], viewer: ["뷰어", "neutral"], invited: ["초대됨", "warning"],
};
const MEMBERS: Member[] = [
  { id: "m1", name: "김하늘", role: "owner", email: "haneul@example.com", active: "방금" },
  { id: "m2", name: "이도윤", role: "editor", email: "doyun@example.com", active: "2시간 전" },
  { id: "m3", name: "박서연", role: "editor", email: "seoyeon@example.com", active: "어제" },
  { id: "m4", name: "최민준", role: "viewer", email: "minjun@example.com", active: "3일 전" },
  { id: "m5", name: "정유나", role: "invited", email: "yuna@example.com", active: "—" },
  { id: "m6", name: "한지우", role: "editor", email: "jiwoo@example.com", active: "5일 전" },
];
const OPTIONAL = [
  { key: "role", label: "역할" },
  { key: "email", label: "이메일" },
  { key: "active", label: "최근 활동" },
] as const;
type OptionalKey = (typeof OPTIONAL)[number]["key"];
const ALL_COLUMNS: Column<Member>[] = [
  { key: "name", header: "이름", sortable: true, width: 140, cell: (m) => <span className="font-medium">{m.name}</span> },
  { key: "role", header: "역할", width: 112, cell: (m) => <Badge tone={ROLE[m.role][1]}>{ROLE[m.role][0]}</Badge> },
  { key: "email", header: "이메일", sortable: true, width: "minmax(200px, 1fr)", cell: (m) => <span className="text-text-hint">{m.email}</span> },
  { key: "active", header: "최근 활동", align: "end", width: 120 },
];

const EVENTS = [
  ["11월 25일 (화) 14:00", "주간 회의 · 7층 큰 회의실"],
  ["11월 27일 (목) 18:00", "디자인 시안 마감"],
  ["12월 2일 (화) 19:00", "팀 회식"],
] as const;
const FILES = ["2026 사업계획.pdf", "회의록-11월.docx", "로고_최종_v3.png", "예산.xlsx", "출시 영상.mp4"];

const LONG = "다음 주 일정이 바뀌었습니다. 화요일 회의는 수요일 오후 3시로 옮겨졌고 장소도 7층 큰 회의실로 바뀌었습니다. 참석자에게는 새 초대장이 따로 갑니다.";
const fire = {
  refresh: () => toast("목록을 새로 고쳤습니다.", { tone: "success" }),
  link: () => toast("공유 링크를 복사했습니다.", { tone: "info", action: { label: "열기", onClick: () => toast("새 탭에서 열었습니다.", { tone: "info" }) } }),
  long: () => toast(LONG, { tone: "info" }),
  error: () => toast("결제에 실패했습니다. 카드 정보를 확인하세요.", { tone: "danger" }),
};

function ProjectView() {
  const [shown, setShown] = useState<OptionalKey[]>(["role", "email", "active"]);
  const [compact, setCompact] = useState(false);
  const [notify, setNotify] = useState(true);
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set());
  const [settings, setSettings] = useState(false);
  const [archive, setArchive] = useState(false);
  const [remove, setRemove] = useState(false);
  const [visibility, setVisibility] = useState("team");
  const [name, setName] = useState("봄 캠페인");

  const columns = ALL_COLUMNS.filter((c) => c.key === "name" || shown.includes(c.key as OptionalKey));
  const label = { team: "팀 전체", private: "나만", public: "링크가 있는 모든 사람" }[visibility];

  return (
    <div className="grid gap-6">
      <section className="grid gap-4 rounded-lg bg-surface p-5 ring" aria-labelledby="project-h">
        <div className="flex flex-wrap items-center gap-1" data-testid="toolbar">
          <h2 id="project-h" className="mr-auto text-title font-semibold" data-testid="project-name">{name}</h2>
          <Tooltip content="새로 고침" shortcut="⌘R"><IconButton label="새로 고침" icon={<Refresh />} onClick={fire.refresh} data-testid="refresh" /></Tooltip>
          <Tooltip content="공유 링크 복사"><IconButton label="공유 링크 복사" icon={<Link />} onClick={fire.link} data-testid="copy-link" /></Tooltip>
          <Tooltip content="일정 변경 알림"><IconButton label="일정 변경 알림" icon={<Bell />} onClick={fire.long} data-testid="notify" /></Tooltip>
          <Tooltip content="프로젝트 설정"><IconButton label="프로젝트 설정" icon={<Gear />} onClick={() => setSettings(true)} data-testid="open-settings" /></Tooltip>
          <Popover
            title="보기 설정"
            data-testid="view-popover"
            trigger={<Tooltip content="보기 설정"><IconButton label="보기 설정" icon={<Sliders />} data-testid="view" /></Tooltip>}
            content={
              <div className="grid gap-1">
                {OPTIONAL.map((c, i) => (
                  <Checkbox
                    key={c.key}
                    label={c.label}
                    checked={shown.includes(c.key)}
                    onCheckedChange={(on) => setShown((s) => (on ? [...s, c.key] : s.filter((k) => k !== c.key)))}
                    data-autofocus={i === 0 || undefined}
                  />
                ))}
                <hr className="mx-0 my-2 border-0 border-t" />
                <Switch label="간단히 보기" labelPosition="start" checked={compact} onCheckedChange={setCompact} data-testid="compact" />
                <Switch label="변경 알림 받기" labelPosition="start" checked={notify} onCheckedChange={(on) => { setNotify(on); toast(on ? "변경 알림을 켰습니다." : "변경 알림을 껐습니다.", { tone: "info" }); }} />
              </div>
            }
            footer={
              <>
                <Tooltip content="기본값으로 되돌리기" placement="bottom">
                  <IconButton label="기본값으로 되돌리기" icon={<Undo />} onClick={() => { setShown(["role", "email", "active"]); setCompact(false); }} data-testid="reset-view" />
                </Tooltip>
                <span className="flex-1" />
                <Popover.Close><Button size="sm" data-testid="view-done">완료</Button></Popover.Close>
              </>
            }
          />
          <Menu
            align="end"
            data-testid="project-menu"
            trigger={<Button variant="secondary" size="sm" data-testid="project-more">더 보기<Menu.Chevron /></Button>}
          >
            <Menu.Item icon={<Pencil />} onSelect={() => setSettings(true)}>프로젝트 설정</Menu.Item>
            <Menu.Item icon={<Archive />} onSelect={() => setArchive(true)}>보관하기</Menu.Item>
            <Menu.Separator />
            <Menu.Item icon={<Trash />} tone="danger" onSelect={() => setRemove(true)}>프로젝트 삭제</Menu.Item>
          </Menu>
        </div>

        <Tabs defaultValue="members">
          <Tabs.List aria-label="프로젝트 보기" data-testid="project-tabs">
            <Tabs.Tab value="members" badge={MEMBERS.length}>팀원</Tabs.Tab>
            <Tabs.Tab value="schedule">일정</Tabs.Tab>
            <Tabs.Tab value="files">파일</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panels data-testid="project-frame">
            <Tabs.Panel value="members" className="pt-4">
              <section className="data-table-card" aria-label="팀원 목록" data-testid="members">
                <DataTable
                  aria-label="팀원"
                  columns={columns}
                  rows={MEMBERS}
                  getRowId={(m) => m.id}
                  density={compact ? "compact" : "comfortable"}
                  selected={selected}
                  onSelectedChange={setSelected}
                  rowLabel={(m) => m.name}
                  data-testid="members-table"
                />
                <div className="data-table-footer"><span>전체 <b className="font-semibold text-text">{MEMBERS.length}</b>명</span></div>
                <SelectionBar count={selected.size} label="선택한 팀원" unit="명 선택됨" onClear={() => setSelected(new Set())} data-testid="selbar">
                  <Button size="sm" variant="secondary" onClick={() => toast(`팀원 ${selected.size}명에게 메시지를 보냈습니다.`, { tone: "success" })} data-testid="message">메시지 보내기</Button>
                </SelectionBar>
              </section>
            </Tabs.Panel>
            <Tabs.Panel value="schedule" className="py-2">
              <ul className="pg-integration-list grid">
                {EVENTS.map(([at, what]) => (
                  <li key={at} className="flex items-center gap-3 border-b" style={{ minHeight: 48 }}><span className="font-mono text-sm text-text-hint" style={{ width: 176 }}>{at}</span>{what}</li>
                ))}
              </ul>
            </Tabs.Panel>
            <Tabs.Panel value="files" className="py-2">
              <ul className="pg-integration-list grid">
                {FILES.map((f) => <li key={f} className="flex items-center border-b" style={{ minHeight: 40 }}>{f}</li>)}
              </ul>
            </Tabs.Panel>
          </Tabs.Panels>
        </Tabs>
      </section>

      <Dialog open={settings} onOpenChange={setSettings} data-testid="settings-dialog">
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            setName(String(new FormData(e.currentTarget).get("name") || name));
            setSettings(false);
            toast("프로젝트 설정을 저장했습니다.", { tone: "success" });
          }}
        >
          <Dialog.Body>
            <Dialog.Title>프로젝트 설정</Dialog.Title>
            <Dialog.Description>이름과 공개 범위를 바꿉니다. 저장하기 전에도 링크를 복사해 둘 수 있습니다.</Dialog.Description>
            <div className="field">
              <label className="field-label" htmlFor="project-name-input">프로젝트 이름</label>
              <input id="project-name-input" name="name" className="field-control" defaultValue={name} autoComplete="off" data-autofocus />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-text-hint">공개 범위</span>
              <Menu
                data-testid="visibility-menu"
                trigger={<Button type="button" variant="secondary" size="sm" data-testid="visibility">{label}<Menu.Chevron /></Button>}
              >
                <Menu.RadioGroup value={visibility} onValueChange={setVisibility}>
                  <Menu.RadioItem value="team">팀 전체</Menu.RadioItem>
                  <Menu.RadioItem value="private">나만</Menu.RadioItem>
                  <Menu.RadioItem value="public">링크가 있는 모든 사람</Menu.RadioItem>
                </Menu.RadioGroup>
              </Menu>
              <Tooltip content="공유 링크 복사"><IconButton type="button" label="공유 링크 복사" icon={<Link />} onClick={fire.link} data-testid="dialog-copy" /></Tooltip>
            </div>
          </Dialog.Body>
          <Dialog.Actions>
            <Button type="button" variant="secondary" onClick={() => toast("임시 저장했습니다.", { tone: "success" })} data-testid="dialog-toast">임시 저장</Button>
            <Button type="button" variant="secondary" onClick={() => setSettings(false)}>취소</Button>
            <Button type="submit" data-testid="dialog-save">저장</Button>
          </Dialog.Actions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={archive}
        onOpenChange={setArchive}
        title="프로젝트를 보관할까요?"
        description="보관한 프로젝트는 읽기 전용이 되고, 언제든 다시 꺼낼 수 있습니다."
        confirmLabel="보관하기"
        onConfirm={() => toast(`‘${name}’ 프로젝트를 보관했습니다.`, { tone: "success", action: { label: "실행 취소", onClick: () => toast("보관을 취소했습니다.", { tone: "info" }) } })}
        data-testid="archive-dialog"
      />
      <ConfirmDialog
        open={remove}
        onOpenChange={setRemove}
        tone="danger"
        title="프로젝트를 삭제할까요?"
        description="팀원 6명의 작업 기록과 파일 5개가 함께 지워지며 되돌릴 수 없습니다."
        confirmLabel="삭제"
        onConfirm={() => toast(`‘${name}’ 프로젝트를 삭제했습니다.`, { tone: "danger" })}
        data-testid="remove-dialog"
      >
        <Button variant="secondary" size="sm" style={{ justifySelf: "start" }} onClick={fire.error} data-testid="remove-toast">결제 상태 확인</Button>
      </ConfirmDialog>
    </div>
  );
}

// ---- settings: a form with a docked SaveBar, and a Select inside a Dialog --------------------------------------------

const LANGS = [{ value: "ko", label: "한국어" }, { value: "en", label: "English" }, { value: "ja", label: "日本語", textValue: "nihongo" }];
const CHANNELS = [{ value: "email", label: "이메일" }, { value: "push", label: "앱 푸시" }, { value: "sms", label: "문자 메시지" }, { value: "off", label: "받지 않음" }];

function SettingsView() {
  const f = useFormDirty({ workspace: "Acme 디자인팀", lang: "ko" });
  const [rules, setRules] = useState(false);
  const [channel, setChannel] = useState("email");
  return (
    <>
      <form className="rounded-lg bg-surface ring" aria-labelledby="settings-h" data-testid="settings-form">
        <h2 id="settings-h" className="pg-integration-settings-h text-title font-semibold">작업 공간 설정</h2>
        <FormSection title="작업 공간" description="팀원 모두에게 보이는 이름과 기본 언어입니다.">
          <Field label="작업 공간 이름" required>
            <Input name="workspace" required autoComplete="off" value={f.values.workspace} onChange={(e) => f.set("workspace", e.target.value)} data-testid="workspace" />
          </Field>
          <Field label="기본 언어">
            <Select name="lang" options={LANGS} value={f.values.lang} onValueChange={(v) => f.set("lang", v)} data-testid="lang" />
          </Field>
        </FormSection>
        <FormSection title="알림 받기" description="결제·일정·파일 공유 알림을 어디로 받을지 정합니다.">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => setRules(true)} data-testid="open-rules">알림 규칙 편집</Button>
            <Button type="button" variant="secondary" onClick={() => toast("테스트 알림을 보냈습니다.", { tone: "success", action: { label: "다시 보내기", onClick: () => toast("테스트 알림을 다시 보냈습니다.", { tone: "success" }) } })} data-testid="settings-toast">테스트 알림 보내기</Button>
          </div>
        </FormSection>
        <SaveBar
          count={f.count}
          onRevert={f.revert}
          onSave={async () => {
            const snap = f.values;
            await new Promise((r) => setTimeout(r, 300));
            f.commit(snap);
          }}
          data-testid="savebar"
        />
      </form>
      <Dialog open={rules} onOpenChange={setRules} data-testid="rules-dialog">
        <Dialog.Body>
          <Dialog.Title>알림 규칙</Dialog.Title>
          <Dialog.Description>새 결제와 일정 변경을 어디로 알릴지 고릅니다.</Dialog.Description>
          <Field label="받는 곳">
            <Select options={CHANNELS} value={channel} onValueChange={setChannel} data-testid="channel" />
          </Field>
        </Dialog.Body>
        <Dialog.Actions>
          <Button variant="secondary" onClick={() => setRules(false)}>닫기</Button>
        </Dialog.Actions>
      </Dialog>
    </>
  );
}

// ---- inbox: a SplitView with a pane footer ---------------------------------------------------------------------------

const REQUESTS = [
  { id: "r1", title: "노트북 교체 요청", who: "이도윤", note: "배터리가 한 시간도 못 갑니다." },
  { id: "r2", title: "12월 휴가 신청", who: "박서연", note: "12월 22일부터 26일까지 쉽니다." },
  { id: "r3", title: "디자인 툴 좌석 추가", who: "최민준", note: "외주 디자이너 두 명이 합류합니다." },
  { id: "r4", title: "회의실 예약 변경", who: "정유나", note: "목요일 회의를 7층으로 옮겨 주세요." },
  { id: "r5", title: "법인카드 한도 증액", who: "한지우", note: "출장 경비로 한도가 부족합니다." },
];

function InboxView() {
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState("");
  const current = REQUESTS.find((r) => r.id === currentId);
  const saved = current ? (notes[current.id] ?? "") : "";
  const select = (id: string | null) => {
    setCurrentId(id);
    setDraft(id ? (notes[id] ?? "") : "");
  };
  const nav = useSplitViewNavigation(REQUESTS.map((r) => r.id), currentId, select);
  return (
    <section aria-label="요청 목록과 상세" className="min-h-0 flex-1 overflow-hidden" data-testid="inbox">
      <SplitView open={!!current} onOpenChange={(o) => !o && select(null)} dirty={draft !== saved} onDiscard={() => setDraft(saved)} navigation={nav} data-testid="splitview">
        <SplitView.List>
          <div role="listbox" aria-label="요청" className="min-h-0 flex-1 overflow-y-auto">
            {REQUESTS.map((r) => (
              <div
                key={r.id}
                role="option"
                aria-selected={r.id === currentId}
                aria-current={r.id === currentId || undefined}
                tabIndex={r.id === (currentId ?? REQUESTS[0].id) ? 0 : -1}
                onClick={() => nav.go(r.id)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); nav.go(r.id); } }}
                className="pg-integration-request flex cursor-pointer items-center gap-4 px-5"
                data-testid={`request-${r.id}`}
              >
                <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
                <span className="text-sm text-text-hint">{r.who}</span>
              </div>
            ))}
          </div>
        </SplitView.List>
        <SplitView.Pane>
          {current && (
            <>
              <SplitView.PaneHeader title={current.title} subtitle={current.who} />
              <SplitView.PaneBody>
                <div className="grid gap-4">
                  <p>{current.note}</p>
                  <Field label="처리 메모">
                    <Input value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" data-testid="request-note" />
                  </Field>
                  <Button variant="secondary" style={{ justifySelf: "start" }} onClick={() => toast("요청 링크를 복사했습니다.", { tone: "info", action: { label: "열기", onClick: () => toast("요청을 새 탭에서 열었습니다.", { tone: "info" }) } })} data-testid="pane-toast">링크 복사</Button>
                </div>
              </SplitView.PaneBody>
              <SplitView.PaneFooter data-testid="pane-footer">
                <SplitView.Status state={draft !== saved ? "dirty" : "idle"}>{draft !== saved ? "저장하지 않은 변경 1건" : "저장됨"}</SplitView.Status>
                <Button variant="secondary" disabled={draft === saved} onClick={() => setDraft(saved)} data-testid="pane-revert">되돌리기</Button>
                <Button onClick={() => { setNotes((n) => ({ ...n, [current.id]: draft })); toast("메모를 저장했습니다.", { tone: "success" }); }} data-testid="pane-save">저장</Button>
              </SplitView.PaneFooter>
            </>
          )}
        </SplitView.Pane>
      </SplitView>
    </section>
  );
}

// ---- the app frame ---------------------------------------------------------------------------------------------------

const VIEWS = {
  project: { title: "통합 시나리오", desc: "여러 컴포넌트를 한 화면에 겹쳐 쓰는 팀 프로젝트 관리 화면입니다. 메뉴에서 대화상자를 열고, 대화상자 안에서 알림을 띄우고, 팝오버 안의 툴팁과 탭 안의 표가 함께 움직입니다." },
  inbox: { title: "요청함", desc: "팀원이 보낸 요청을 열어 메모를 남깁니다." },
  settings: { title: "환경설정", desc: "작업 공간 이름, 언어와 알림 규칙입니다." },
} as const;
type View = keyof typeof VIEWS;

export default function IntegrationPage() {
  const [view, setView] = useState<View>("project");
  const v = VIEWS[view];
  const item = (id: View, label: string, icon: ReactNode, badge?: ReactNode) => (
    <Nav.Item label={label} icon={icon} badge={badge} current={view === id} onSelect={() => setView(id)} data-testid={`nav-${id}`} />
  );
  return (
    <AppShell
      data-testid="app-shell"
      // The app owns the viewport (above the playground's own list); the main area is a column so the inbox fills it.
      className="pg-integration-app fixed inset-0"
      mainAs="div"
      sidebar={
        <Nav data-testid="app-nav">
          <Nav.Brand mark="A">Acme</Nav.Brand>
          <Nav.Search />
          <Nav.List>
            <Nav.Section label="작업 공간">
              {item("project", "프로젝트", <Folder />)}
              {item("inbox", "요청함", <Inbox />, REQUESTS.length)}
            </Nav.Section>
            <Nav.Section label="관리">
              {item("settings", "환경설정", <Gear />)}
            </Nav.Section>
          </Nav.List>
          <Nav.Footer>
            <button type="button" className="nav-item" onClick={() => toast("동기화했습니다. 새 요청 2건이 있습니다.", { tone: "success", action: { label: "보기", onClick: () => setView("inbox") } })} data-testid="sync">
              <Refresh />
              <span className="nav-label">지금 동기화</span>
            </button>
            <Nav.RailToggle />
          </Nav.Footer>
        </Nav>
      }
    >
      <PageHeader
        title={v.title}
        description={v.desc}
        actions={view === "settings" ? <Button size="sm" variant="secondary" onClick={() => toast("변경 기록은 준비 중입니다.", { tone: "info" })} data-testid="history">변경 기록</Button> : undefined}
        data-testid="page-header"
      />
      {view === "inbox" ? <InboxView /> : (
        <div className="page-content" data-testid="page-content">{view === "project" ? <ProjectView /> : <SettingsView />}</div>
      )}
      <Toaster />
    </AppShell>
  );
}
