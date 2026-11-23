import { StrictMode, useState, type CSSProperties, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
// The non-Tailwind path: this is the only stylesheet on the page. Layout below is inline styles and plain markup.
import "../src/css/stratum.css";
import {
  AppShell, Badge, Breadcrumb, Button, Checkbox, CheckboxGroup, ConfirmDialog, DataTable, Dialog, Field, Fieldset, IconButton, Input, Menu,
  FormSection, Nav, NumberInput, PageHeader, PasswordInput, Popover, Radio, RadioGroup, SaveBar, SearchInput, SegmentedControl, Select,
  SelectionBar, SplitView, Switch, Tabs, Textarea, Toaster, Tooltip, toast, useFormDirty, type Column, type RowId,
} from "../src/react/index.js";

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const Plus = () => <Svg><path d="M5 12h14M12 5v14" /></Svg>;
const Bell = () => <Svg><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></Svg>;
const Home = () => <Svg><path d="M3 10 12 3l9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /></Svg>;
const Folder = () => <Svg><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></Svg>;
const Card = () => <Svg><rect width="20" height="14" x="2" y="5" rx="2" /><path d="M2 10h20" /></Svg>;

const row: CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 };
const panel: CSSProperties = { display: "grid", gap: 16, padding: 20, borderRadius: "var(--radius-lg)", background: "var(--color-bg)", boxShadow: "0 0 0 1px var(--color-line)" };

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} style={panel}>
      <h2 id={`${id}-h`} style={{ fontSize: "var(--text-title)", fontWeight: 600 }}>{title}</h2>
      {children}
    </section>
  );
}

type Member = { id: string; name: string; role: string; tone: "accent" | "success" | "neutral"; email: string };
const MEMBERS: Member[] = [
  { id: "m1", name: "김하늘", role: "소유자", tone: "accent", email: "haneul@example.com" },
  { id: "m2", name: "이도윤", role: "편집자", tone: "success", email: "doyun@example.com" },
  { id: "m3", name: "박서연", role: "뷰어", tone: "neutral", email: "seoyeon@example.com" },
];
const COLUMNS: Column<Member>[] = [
  { key: "name", header: "이름", sortable: true, width: 140 },
  { key: "role", header: "역할", width: 112, cell: (m) => <Badge tone={m.tone}>{m.role}</Badge> },
  { key: "email", header: "이메일", width: "minmax(200px, 1fr)" },
];
const FILES = [
  { id: "f1", name: "2026 사업계획.pdf", size: "2.4 MB", owner: "김하늘" },
  { id: "f2", name: "회의록-11월.docx", size: "84 KB", owner: "이도윤" },
  { id: "f3", name: "예산.xlsx", size: "310 KB", owner: "박서연" },
];

function Overlays() {
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [sort, setSort] = useState("due");
  return (
    <Section id="overlays" title="오버레이">
      <div style={row}>
        <Button onClick={() => setDialog(true)} data-testid="open-dialog">일정 편집</Button>
        <Button variant="secondary" onClick={() => setConfirm(true)} data-testid="open-confirm">프로젝트 삭제</Button>
        <Menu data-testid="menu" trigger={<Button variant="secondary" data-testid="menu-trigger">더 보기<Menu.Chevron /></Button>}>
          <Menu.Item onSelect={() => toast("복제했습니다.")}>복제</Menu.Item>
          <Menu.Item onSelect={() => toast("보관했습니다.")}>보관하기</Menu.Item>
          <Menu.Separator />
          <Menu.Separator />
          <Menu.RadioGroup value={sort} onValueChange={setSort}>
            <Menu.RadioItem value="due">마감순</Menu.RadioItem>
            <Menu.RadioItem value="name">이름순</Menu.RadioItem>
          </Menu.RadioGroup>
          <Menu.Separator />
          <Menu.Item tone="danger" onSelect={() => setConfirm(true)}>삭제</Menu.Item>
        </Menu>
        <Popover
          title="알림 설정"
          data-testid="popover"
          trigger={<Button variant="secondary" data-testid="popover-trigger">알림 설정</Button>}
          content={<div style={{ display: "grid", gap: 4 }}><Switch label="댓글 알림" defaultChecked /><Switch label="일정 변경 알림" /></div>}
          footer={<Popover.Close><Button size="sm">완료</Button></Popover.Close>}
        />
        <Tooltip content="새 알림" shortcut="N"><IconButton label="새 알림" icon={<Bell />} data-testid="tooltip-trigger" /></Tooltip>
        <Button variant="transparent" onClick={() => toast("결제 영수증을 보냈습니다.", { tone: "info", action: { label: "열기", onClick: () => toast("영수증을 열었습니다.") } })} data-testid="fire-toast">알림 띄우기</Button>
      </div>
      <Dialog open={dialog} onOpenChange={setDialog} data-testid="dialog">
        <form method="dialog" onSubmit={(e) => { e.preventDefault(); setDialog(false); toast("일정을 저장했습니다."); }}>
          <Dialog.Body>
            <Dialog.Title>일정 편집</Dialog.Title>
            <Dialog.Description>바꾼 내용은 참석자에게 알림으로 갑니다.</Dialog.Description>
            <Field label="일정 이름"><Input name="name" defaultValue="주간 회의" data-autofocus /></Field>
          </Dialog.Body>
          <Dialog.Actions>
            <Button type="button" variant="secondary" onClick={() => setDialog(false)}>취소</Button>
            <Button type="submit">저장</Button>
          </Dialog.Actions>
        </form>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        tone="danger"
        title="프로젝트를 삭제할까요?"
        description="팀원 3명의 작업 기록이 함께 지워지며 되돌릴 수 없습니다."
        confirmLabel="삭제"
        onConfirm={() => toast("프로젝트를 삭제했습니다.", { tone: "danger" })}
        data-testid="confirm"
      />
    </Section>
  );
}

function Files() {
  const [open, setOpen] = useState<string | null>(null);
  const file = FILES.find((f) => f.id === open);
  return (
    <Section id="splitview" title="파일 (SplitView)">
      <div style={{ height: 320, overflow: "hidden", borderRadius: "var(--radius-md)", boxShadow: "0 0 0 1px var(--color-line)" }}>
        <SplitView open={!!file} onOpenChange={(o) => !o && setOpen(null)} data-testid="splitview">
          <SplitView.List>
            <div role="listbox" aria-label="파일">
              {FILES.map((f) => (
                <div key={f.id} role="option" aria-selected={f.id === open} tabIndex={0} data-testid={`file-${f.id}`}
                  onClick={() => setOpen(f.id)} onKeyDown={(e) => e.key === "Enter" && setOpen(f.id)}
                  style={{ display: "flex", alignItems: "center", height: 48, padding: "0 20px", cursor: "pointer", boxShadow: "inset 0 -1px 0 var(--color-line)" }}>
                  {f.name}
                </div>
              ))}
            </div>
          </SplitView.List>
          <SplitView.Pane>
            {file && (
              <>
                <SplitView.PaneHeader title={file.name} subtitle={file.size} />
                <SplitView.PaneBody><p>올린 사람: {file.owner}</p></SplitView.PaneBody>
                <SplitView.PaneFooter><Button variant="secondary" onClick={() => setOpen(null)}>닫기</Button></SplitView.PaneFooter>
              </>
            )}
          </SplitView.Pane>
        </SplitView>
      </div>
    </Section>
  );
}

function App() {
  const [plan, setPlan] = useState("monthly");
  const [range, setRange] = useState("week");
  const [team, setTeam] = useState<string[]>(["haneul"]);
  const billing = useFormDirty({ holder: "김하늘" });
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set(["m2"]));
  return (
    <AppShell
      data-testid="shell"
      sidebar={
        <Nav>
          <Nav.Brand href="#" mark="A">Acme</Nav.Brand>
          <Nav.Search />
          <Nav.List>
            <Nav.Section label="작업 공간">
              <Nav.Item href="#buttons" label="홈" icon={<Home />} current />
              <Nav.Item label="프로젝트" icon={<Folder />}>
                <Nav.Item href="#splitview" label="웹사이트 개편" badge={3} />
                <Nav.Item href="#table" label="모바일 앱" />
              </Nav.Item>
              <Nav.Item href="#form" label="결제" icon={<Card />} />
            </Nav.Section>
          </Nav.List>
          <Nav.Footer><Nav.RailToggle /></Nav.Footer>
        </Nav>
      }
    >
      <PageHeader
        title="Stratum 단독 사용"
        breadcrumb={<Breadcrumb><Breadcrumb.Item href="#">작업 공간</Breadcrumb.Item><Breadcrumb.Item current>단독 사용</Breadcrumb.Item></Breadcrumb>}
        description="Tailwind 없이 stratum.css 하나만 불러온 페이지입니다." actions={<Button size="sm" icon={<Plus />}>새 프로젝트</Button>} />
      <div style={{ display: "grid", gap: 24, padding: 24, maxWidth: 960 }}>
        <Section id="buttons" title="버튼">
          <div style={row} data-testid="buttons">
            <Button icon={<Plus />} data-testid="btn-primary">저장</Button>
            <Button variant="secondary">취소</Button>
            <Button variant="transparent">건너뛰기</Button>
            <Button variant="danger">삭제</Button>
            <Button size="sm" icon={<Plus />}>팀원 초대</Button>
            <Button disabled>사용 안 함</Button>
          </div>
        </Section>

        <Overlays />

        <Section id="tabs" title="탭">
          <Tabs defaultValue="members">
            <Tabs.List aria-label="프로젝트 보기" data-testid="tabs">
              <Tabs.Tab value="members" badge={3}>팀원</Tabs.Tab>
              <Tabs.Tab value="schedule">일정</Tabs.Tab>
              <Tabs.Tab value="files">파일</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panels>
              <Tabs.Panel value="members"><p style={{ paddingTop: 12 }}>팀원 3명이 이 프로젝트에 있습니다.</p></Tabs.Panel>
              <Tabs.Panel value="schedule"><p style={{ paddingTop: 12 }}>11월 25일 (화) 14:00 주간 회의</p></Tabs.Panel>
              <Tabs.Panel value="files"><p style={{ paddingTop: 12 }}>파일 3개</p></Tabs.Panel>
            </Tabs.Panels>
          </Tabs>
          <SegmentedControl aria-label="기간" data-testid="segmented" value={range} onValueChange={setRange}
            options={[{ value: "day", label: "일" }, { value: "week", label: "주" }, { value: "month", label: "월" }]} />
        </Section>

        <Section id="selection" title="선택">
          <div style={{ display: "grid", gap: 8 }}>
            <Checkbox label="회의 전에 알림 받기" defaultChecked data-testid="checkbox" />
            <Switch label="다크 모드 따라가기" data-testid="switch" />
            <CheckboxGroup label="일정에 초대할 팀원" selectAll value={team} onValueChange={setTeam} name="team">
              <Checkbox value="haneul" label="김하늘" description="디자인" />
              <Checkbox value="doyun" label="이도윤" description="재무" />
            </CheckboxGroup>
            <RadioGroup label="결제 주기" value={plan} onValueChange={setPlan}>
              <Radio value="monthly" label="매월" description="₩12,000 · 언제든 해지할 수 있습니다." />
              <Radio value="yearly" label="매년" description="₩120,000 · 2개월 무료" />
            </RadioGroup>
          </div>
        </Section>

        <Section id="table" title="팀원 표">
          <section className="data-table-card" aria-label="팀원 목록">
            <DataTable aria-label="팀원" columns={COLUMNS} rows={MEMBERS} getRowId={(m) => m.id} selected={selected} onSelectedChange={setSelected} rowLabel={(m) => m.name} data-testid="table" />
            <SelectionBar count={selected.size} label="선택한 팀원" unit="명 선택됨" onClear={() => setSelected(new Set())}>
              <Button size="sm" variant="secondary">메시지 보내기</Button>
            </SelectionBar>
          </section>
        </Section>

        <Section id="form" title="결제 정보">
          <form onSubmit={(e) => e.preventDefault()} data-testid="form">
            <FormSection title="결제 수단" description="바꾸면 아래에서 저장 줄이 올라옵니다.">
              <Field label="카드 소유자" required description="카드에 적힌 이름 그대로 씁니다.">
                <Input name="holder" value={billing.values.holder} onChange={(e) => billing.set("holder", e.target.value)} data-testid="input" />
              </Field>
              <Field label="청구 주기"><Select name="cycle" options={[{ value: "m", label: "매월" }, { value: "y", label: "매년" }]} defaultValue="m" data-testid="select" /></Field>
              <Fieldset legend="결제 알림">
                <Field label="받는 주소"><SearchInput name="to" placeholder="팀원 검색" /></Field>
                <Field label="서명 키"><PasswordInput name="secret" autoComplete="new-password" /></Field>
                <Field label="미리 알림"><NumberInput name="days" defaultValue={3} min={1} max={14} suffix="일" /></Field>
              </Fieldset>
              <Field label="메모"><Textarea name="memo" placeholder="영수증에 함께 적을 내용" data-testid="textarea" /></Field>
            </FormSection>
            <SaveBar count={billing.count} onSave={() => { billing.commit(billing.values); toast("결제 정보를 저장했습니다."); }} onRevert={() => billing.revert()} data-testid="savebar" />
          </form>
        </Section>

        <Files />
      </div>
      <Toaster />
    </AppShell>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
