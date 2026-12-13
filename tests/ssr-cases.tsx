// One server-renderable case per public export (shared by the SSR and hydration tests).
import type { ReactElement } from "react";
import * as S from "../src/react/index.js";

const {
  AppShell, Badge, Breadcrumb, Button, Checkbox, CheckboxGroup, ConfirmDialog, DataTable, Dialog, DialogActions, DialogBody,
  DialogDescription, DialogIcon, DialogTitle, Field, Fieldset, FormSection, IconButton, Input, Menu, Nav, NumberInput, PageHeader,
  PageTransition, PasswordInput, Popover, Radio, RadioGroup, SaveBar, SearchInput, SegmentedControl, Select, SelectionBar, SplitView,
  SplitViewList, SplitViewPane, SplitViewPaneBody, SplitViewPaneFooter, SplitViewPaneHeader, SplitViewStatus, Switch, Tabs, Textarea,
  Toaster, Tooltip, useFieldContext,
  Combobox, CommandPalette, TagInput, Calendar, DatePicker, DateRangePicker, Drawer, ContextMenu, HoverCard, Accordion, Disclosure,
  Avatar, AvatarGroup, Skeleton, Progress, Spinner, Pagination, EmptyState, Slider, FileUpload, useFormDirty, useSplitView, useSplitViewNavigation,
  TabsList, TabsTab, TabsPanels, TabsPanel, MenuItem, MenuRadioGroup, MenuRadioItem, MenuLabel, MenuSeparator, MenuChevron, PopoverClose,
  NavBrand, NavSearch, NavList, NavSection, NavItem, NavFooter, NavRailToggle, BreadcrumbItem, AccordionItem, AccordionTrigger, AccordionContent,
  DisclosureTrigger, DisclosureContent, ContextMenuItem, ContextMenuRadioGroup, ContextMenuRadioItem, ContextMenuLabel, ContextMenuSeparator,
} = S;

const Hook = ({ use }: { use: () => unknown }) => (use(), null);
const rows = [{ id: 1, name: "결제 알림", owner: "김하나" }, { id: 2, name: "팀 일정", owner: "이도윤" }];
const columns = [{ key: "name", header: "이름" }, { key: "owner", header: "담당" }];
const split = (open: boolean) => (
  <SplitView defaultOpen={open}>
    <SplitViewList>목록</SplitViewList>
    <SplitViewPane aria-label="상세">
      <SplitViewPaneHeader title="파일" subtitle="report.pdf" />
      <SplitViewPaneBody><Hook use={useSplitView} /></SplitViewPaneBody>
      <SplitViewPaneFooter><SplitViewStatus state="saved" /></SplitViewPaneFooter>
    </SplitViewPane>
  </SplitView>
);
// Sub-parts by name (what a server component imports, since it can't dot into a client component).
const tabsNamed = (
  <Tabs defaultValue="a">
    <TabsList aria-label="설정"><TabsTab value="a">일반</TabsTab></TabsList>
    <TabsPanels><TabsPanel value="a">일반 설정</TabsPanel></TabsPanels>
  </Tabs>
);
const menuNamed = [false, true].map((open) => (
  <Menu trigger={<Button>보기 <MenuChevron /></Button>} defaultOpen={open}>
    <MenuLabel>정렬</MenuLabel>
    <MenuItem onSelect={() => {}}>복제</MenuItem>
    <MenuSeparator />
    <MenuRadioGroup defaultValue="name"><MenuRadioItem value="name">이름</MenuRadioItem></MenuRadioGroup>
  </Menu>
));
const navNamed = (
  <Nav aria-label="메인">
    <NavBrand href="/">앱</NavBrand>
    <NavSearch />
    <NavList><NavSection label="팀"><NavItem label="일정" href="/events" /></NavSection></NavList>
    <NavFooter><NavRailToggle /></NavFooter>
  </Nav>
);
const accordionNamed = (
  <Accordion defaultValue={["a"]}><AccordionItem value="a"><AccordionTrigger>결제 수단</AccordionTrigger><AccordionContent>카드</AccordionContent></AccordionItem></Accordion>
);
const disclosureNamed = <Disclosure><DisclosureTrigger>알림 설정</DisclosureTrigger><DisclosureContent>메일, 푸시</DisclosureContent></Disclosure>;
const contextMenuNamed = (
  <ContextMenu trigger={<div>사진</div>}>
    <ContextMenuLabel>사진</ContextMenuLabel>
    <ContextMenuItem onSelect={() => {}}>다운로드</ContextMenuItem>
    <ContextMenuSeparator />
    <ContextMenuRadioGroup defaultValue="grid"><ContextMenuRadioItem value="grid">격자</ContextMenuRadioItem></ContextMenuRadioGroup>
  </ContextMenu>
);
const menuNested = [false, true].map((open) => (
  <Menu trigger={<Button>보기</Button>} defaultOpen={open}>
    <S.MenuCheckboxItem defaultChecked>사이드바</S.MenuCheckboxItem>
    <S.MenuCheckboxItem checked={false} onCheckedChange={() => {}}>미니맵</S.MenuCheckboxItem>
    <S.MenuSub>
      <S.MenuSubTrigger>공유</S.MenuSubTrigger>
      <S.MenuSubContent><MenuItem>링크 복사</MenuItem><MenuItem>메일로 보내기</MenuItem></S.MenuSubContent>
    </S.MenuSub>
  </Menu>
));
const contextMenuNested = (
  <ContextMenu trigger={<div>파일</div>} defaultOpen>
    <S.ContextMenuCheckboxItem defaultChecked>고정</S.ContextMenuCheckboxItem>
    <S.ContextMenuSub>
      <S.ContextMenuSubTrigger>이동</S.ContextMenuSubTrigger>
      <S.ContextMenuSubContent backLabel="돌아가기"><ContextMenuItem>보관함</ContextMenuItem></S.ContextMenuSubContent>
    </S.ContextMenuSub>
  </ContextMenu>
);
const NavigationHook = () =>(useSplitViewNavigation(rows, rows[0], () => {}), null);

// One case per export; overlays are rendered both closed and open, sub-parts inside their parents.
export const cases: Record<string, ReactElement[]> = {
  Badge: [<Badge tone="success">완료</Badge>, <Badge count max={99}>{120}</Badge>],
  Button: [<Button>저장</Button>, <Button loading>저장</Button>],
  IconButton: [<IconButton label="새로 고침" icon={<svg aria-hidden />} />],
  Dialog: [false, true].map((open) => (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogIcon tone="danger">!</DialogIcon>
      <DialogTitle>알림 끄기</DialogTitle>
      <DialogDescription>모든 알림을 끕니다.</DialogDescription>
      <DialogBody>본문</DialogBody>
      <DialogActions><Button>확인</Button></DialogActions>
    </Dialog>
  )).concat([
    <Dialog trigger={<Button>팀원 초대</Button>}><Dialog.Title>팀원 초대</Dialog.Title></Dialog>,
    <Dialog defaultOpen trigger={(props) => <button {...props}>일정 추가</button>}><Dialog.Title>새 일정</Dialog.Title></Dialog>,
  ]),
  DialogTitle: [<Dialog defaultOpen><Dialog.Title>제목</Dialog.Title></Dialog>],
  DialogDescription: [<Dialog defaultOpen><Dialog.Description>설명</Dialog.Description></Dialog>],
  DialogBody: [<Dialog defaultOpen><Dialog.Body>본문</Dialog.Body></Dialog>],
  DialogActions: [<Dialog defaultOpen><Dialog.Actions>동작</Dialog.Actions></Dialog>],
  DialogIcon: [<Dialog defaultOpen><Dialog.Icon>!</Dialog.Icon></Dialog>, <Dialog defaultOpen><Dialog.Icon tone="warning" /></Dialog>],
  DialogClose: [<Dialog defaultOpen><Dialog.Close><Button>닫기</Button></Dialog.Close></Dialog>],
  ConfirmDialog: [false, true].map((open) => (
    <ConfirmDialog open={open} tone="danger" title="프로젝트를 삭제할까요?" description="되돌릴 수 없습니다." requireText="삭제" />
  )).concat([<ConfirmDialog defaultOpen tone="warning" trigger={<Button>링크 끄기</Button>} title="공개 링크를 끌까요?" />]),
  Menu: [false, true].map((open) => (
    <Menu trigger={<Button>더 보기</Button>} defaultOpen={open}>
      <Menu.Label>보기</Menu.Label>
      <Menu.Item shortcut="⌘D" onSelect={() => {}}>복제</Menu.Item>
      <Menu.Separator />
      <Menu.RadioGroup defaultValue="day">
        <Menu.RadioItem value="day">일</Menu.RadioItem>
        <Menu.RadioItem value="week">주</Menu.RadioItem>
      </Menu.RadioGroup>
      <Menu.Item tone="danger">삭제</Menu.Item>
    </Menu>
  )).concat([
    <Menu trigger={<Button>정렬</Button>} side="end" align="center" sideOffset={8} alignOffset={4} arrow defaultOpen><Menu.Item>이름순</Menu.Item></Menu>,
  ]),
  Popover: [false, true].map((open) => (
    <Popover trigger={<Button>필터</Button>} title="필터" content="내용" footer={<Popover.Close><Button>닫기</Button></Popover.Close>} defaultOpen={open} />
  )).concat([
    <Popover trigger={<Button>속성</Button>} side="start" align="center" sideOffset={8} alignOffset={4} arrow defaultOpen content="너비와 여백" />,
  ]),
  Tooltip: [
    ...[false, true].map((open) => (
      <Tooltip content="새로 고침" shortcut="R" defaultOpen={open}><Button>새로 고침</Button></Tooltip>
    )),
    <Tooltip content={<><b>3명</b>이 보고 있습니다</>} delay={200}><Button>공유</Button></Tooltip>,
    <Tooltip content="보관함" side="end" align="start" sideOffset={4} alignOffset={2} arrow={false} defaultOpen><Button>보관</Button></Tooltip>,
  ],
  Toaster: [<Toaster />],
  Tabs: [
    <Tabs defaultValue="a">
      <Tabs.List aria-label="설정">
        <Tabs.Tab value="a">일반</Tabs.Tab>
        <Tabs.Tab value="b" badge={3}>알림</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panels>
        <Tabs.Panel value="a">일반 설정</Tabs.Panel>
        <Tabs.Panel value="b">알림 설정</Tabs.Panel>
      </Tabs.Panels>
    </Tabs>,
    <Tabs orientation="vertical" activation="manual">
      <Tabs.List aria-label="계정"><Tabs.Tab value="a">프로필</Tabs.Tab><Tabs.Tab value="b">보안</Tabs.Tab></Tabs.List>
      <Tabs.Panels><Tabs.Panel value="a">프로필 설정</Tabs.Panel><Tabs.Panel value="b">보안 설정</Tabs.Panel></Tabs.Panels>
    </Tabs>,
    <Tabs defaultValue="a"><Tabs.List aria-label="채널" scrollButtons><Tabs.Tab value="a">전체</Tabs.Tab><Tabs.Tab value="b">공지</Tabs.Tab></Tabs.List></Tabs>,
    <Tabs value="/files">
      <Tabs.List links aria-label="프로젝트"><Tabs.Tab value="/" href="/">개요</Tabs.Tab><Tabs.Tab value="/files" href="/files" badge={2}>파일</Tabs.Tab></Tabs.List>
    </Tabs>,
  ],
  SegmentedControl: [<SegmentedControl aria-label="보기" defaultValue="list" options={[{ value: "list", label: "목록" }, { value: "grid", label: "격자" }]} />],
  Checkbox: [<Checkbox label="동의" />, <Checkbox label="일부" indeterminate />],
  CheckboxGroup: [<CheckboxGroup label="알림" selectAll showCount defaultValue={["mail"]}><Checkbox value="mail" label="메일" /><Checkbox value="push" label="푸시" /></CheckboxGroup>],
  Radio: [<RadioGroup label="결제" defaultValue="card"><Radio value="card" label="카드" /></RadioGroup>],
  RadioGroup: [<RadioGroup label="결제" name="pay"><Radio value="card" label="카드" /><Radio value="bank" label="계좌" /></RadioGroup>],
  Switch: [<Switch label="다크 모드" defaultChecked />],
  DataTable: [
    <DataTable aria-label="작업" columns={columns} rows={rows} getRowId={(r) => r.id} selectable defaultSort={{ key: "name", direction: "ascending" }} />,
    <DataTable aria-label="작업" columns={columns} rows={[]} getRowId={(r: (typeof rows)[number]) => r.id} loading />,
  ],
  SelectionBar: [<SelectionBar count={2} onClear={() => {}}><Button>보관</Button></SelectionBar>],
  Field: [<Field label="이메일" description="알림을 받을 주소" error="형식이 맞지 않습니다" required><Input type="email" /></Field>],
  Fieldset: [<Fieldset legend="연락처" description="선택"><Input /></Fieldset>],
  FormSection: [<FormSection title="프로필" description="공개 정보"><Input /></FormSection>],
  Input: [<Input prefix="₩" suffix="원" />],
  Textarea: [<Textarea limit={100} defaultValue="메모" />],
  SearchInput: [<SearchInput shortcut defaultValue="회의" />, <SearchInput readOnly defaultValue="고정" />],
  PasswordInput: [<PasswordInput />],
  NumberInput: [<NumberInput min={0} max={10} defaultValue={3} />],
  Select: [
    <Select aria-label="지역" placeholder="선택" options={[{ value: "seoul", label: "서울" }, { value: "busan", label: "부산" }]} />,
    <Select aria-label="지역" fitContent matchTriggerWidth={false} defaultValue="tokyo" options={[{ value: "seoul", label: "서울", group: "국내", description: "기본" }, { value: "tokyo", label: "도쿄", group: "해외", icon: <svg aria-hidden /> }]} />,
  ],
  SaveBar: [<SaveBar count={2} onSave={() => {}} onRevert={() => {}} />, <SaveBar count={0} onSave={() => {}} onRevert={() => {}} docked warnOnUnload />],
  AppShell: [false, true].map((open) => (
    <AppShell
      defaultDrawerOpen={open}
      sidebar={
        <Nav aria-label="메인">
          <Nav.Brand href="/">앱</Nav.Brand>
          <Nav.Search />
          <Nav.List>
            <Nav.Section label="작업 공간">
              <Nav.Item label="프로젝트" href="/projects" current />
              <Nav.Item label="일정" defaultOpen><Nav.Item label="이번 주" href="/week" /></Nav.Item>
            </Nav.Section>
          </Nav.List>
          <Nav.Footer><Nav.RailToggle /></Nav.Footer>
        </Nav>
      }
    >
      <PageHeader title="프로젝트" description="모든 프로젝트" breadcrumb={<Breadcrumb><Breadcrumb.Item href="/">홈</Breadcrumb.Item><Breadcrumb.Item current>프로젝트</Breadcrumb.Item></Breadcrumb>} actions={<Button>새로 만들기</Button>} />
      <PageTransition page="projects">내용</PageTransition>
    </AppShell>
  )).concat(
    <AppShell embedded sidebar={<Nav aria-label="미리보기"><Nav.Search shortcut={false} /><Nav.List><Nav.Item label="홈" href="/" current /></Nav.List></Nav>}>
      <PageHeader title="미리보기" level={2} />
    </AppShell>,
  ),
  Nav: [<Nav aria-label="메인"><Nav.List><Nav.Item label="팀원" href="/members" /></Nav.List></Nav>],
  PageHeader: [<PageHeader title="결제" />, <PageHeader title="알림 설정" level={2} description="새 댓글과 일정 변경을 받는 방법입니다." />],
  Breadcrumb: [<Breadcrumb><Breadcrumb.Item href="/">홈</Breadcrumb.Item></Breadcrumb>],
  PageTransition: [<PageTransition page={1}>내용</PageTransition>],
  SplitView: [split(false), split(true), <SplitView sheet="never" defaultOpen><SplitViewList>목록</SplitViewList><SplitViewPane aria-label="상세">내용</SplitViewPane></SplitView>],
  SplitViewList: [split(true)],
  SplitViewPane: [split(true)],
  SplitViewPaneHeader: [split(true)],
  SplitViewPaneBody: [split(true)],
  SplitViewPaneFooter: [split(true)],
  SplitViewStatus: [split(true)],
  useSplitView: [split(true)],
  useSplitViewNavigation: [<NavigationHook />],
  useFieldContext: [<Field label="이름"><Hook use={useFieldContext} /></Field>],
  useFormDirty: [<Hook use={() => useFormDirty({ name: "" })} />],
  Combobox: [<Combobox aria-label="도시" options={[{ value: "seoul", label: "서울" }, { value: "busan", label: "부산" }]} defaultValue="seoul" />, <Combobox multiple aria-label="팀" options={[{ value: "a", label: "기획", group: "제품" }, { value: "b", label: "디자인", group: "제품" }]} defaultValue={["a"]} name="team" />],
  CommandPalette: [
    ...[false, true].map((open) => (
      <CommandPalette open={open} onOpenChange={() => {}} items={[{ id: "new", label: "일정 추가", group: "만들기", shortcut: "Mod+N", onSelect: () => {} }]} />
    )),
    <CommandPalette trigger={<Button>명령</Button>} items={[{ id: "new", label: "일정 추가" }]} />,
  ],
  TagInput: [<TagInput aria-label="라벨" defaultValue={["디자인", "긴급"]} suggestions={["번역", "사진"]} />],
  LocaleProvider: [<S.LocaleProvider locale="en-US"><S.Calendar defaultValue="2026-11-23" /></S.LocaleProvider>],
  Calendar: [<Calendar defaultValue="2026-11-23" />, <Calendar aria-label="회의 날짜" defaultValue="2026-11-23" />, <Calendar mode="range" aria-label="기간" defaultValue={{ start: "2026-11-02", end: "2026-11-05" }} />],
  DatePicker: [<Field label="마감일"><DatePicker defaultValue="2026-11-23" /></Field>],
  DateRangePicker: [<DateRangePicker startLabel="체크인" endLabel="체크아웃" />],
  Drawer: [false, true].map((open) => (
    <Drawer open={open} onOpenChange={() => {}} side="end">
      <Drawer.Header><Drawer.Title>알림</Drawer.Title><Drawer.Description>최근 알림</Drawer.Description></Drawer.Header>
      <Drawer.Body>본문</Drawer.Body>
      <Drawer.Footer><Drawer.Close><Button>닫기</Button></Drawer.Close></Drawer.Footer>
    </Drawer>
  )).concat([<Drawer trigger={<Button>도움말</Button>} side="start"><Drawer.Title>도움말</Drawer.Title></Drawer>]),
  DrawerHeader: [<Drawer defaultOpen><Drawer.Header>머리</Drawer.Header></Drawer>],
  DrawerTitle: [<Drawer defaultOpen><Drawer.Title>제목</Drawer.Title></Drawer>],
  DrawerDescription: [<Drawer defaultOpen><Drawer.Description>설명</Drawer.Description></Drawer>],
  DrawerBody: [<Drawer defaultOpen><Drawer.Body>본문</Drawer.Body></Drawer>],
  DrawerFooter: [<Drawer defaultOpen><Drawer.Footer>바닥</Drawer.Footer></Drawer>],
  DrawerClose: [<Drawer defaultOpen><Drawer.Close><Button>닫기</Button></Drawer.Close></Drawer>],
  ContextMenu: [false, true].map((open) => (
    <ContextMenu label="파일 메뉴" trigger={<div>영역</div>} defaultOpen={open}><ContextMenu.Label>파일</ContextMenu.Label><ContextMenu.Item onSelect={() => {}}>열기</ContextMenu.Item><ContextMenu.Separator /></ContextMenu>
  )),
  HoverCard: [false, true].map((open) => <HoverCard content="김하늘 · 디자이너" defaultOpen={open}><a href="/u/1">@김하늘</a></HoverCard>).concat([
    <HoverCard content="김하늘 · 디자이너" side="top" align="center" arrow defaultOpen><a href="/u/1">@김하늘</a></HoverCard>,
  ]),
  Accordion: [<Accordion defaultValue={["a"]}><Accordion.Item value="a"><Accordion.Trigger>질문</Accordion.Trigger><Accordion.Content>답</Accordion.Content></Accordion.Item></Accordion>],
  Disclosure: [
    <Disclosure><Disclosure.Trigger>고급 옵션</Disclosure.Trigger><Disclosure.Content>내용</Disclosure.Content></Disclosure>,
    <Disclosure defaultOpen><Disclosure.Trigger>고급 옵션</Disclosure.Trigger><Disclosure.Content>펼친 내용</Disclosure.Content></Disclosure>,
    <Disclosure open><Disclosure.Trigger>고급 옵션</Disclosure.Trigger><Disclosure.Content>제어된 내용</Disclosure.Content></Disclosure>,
  ],
  Avatar: [<Avatar name="김민수" />, <Avatar name="이서연" src="/a.png" size="lg" />],
  AvatarGroup: [<AvatarGroup max={2} aria-label="참여자"><Avatar name="가" /><Avatar name="나" /><Avatar name="다" /></AvatarGroup>],
  Skeleton: [<Skeleton />, <Skeleton variant="circle" />, <Skeleton variant="circle" size="lg" />],
  Progress: [<Progress aria-label="업로드" value={40} />, <Progress aria-label="로딩" />, <Progress variant="circle" size="sm" value={60} />],
  Spinner: [<Spinner />],
  Pagination: [<Pagination aria-label="페이지" count={20} defaultPage={5} />],
  EmptyState: [<EmptyState title="아직 파일이 없습니다" description="파일을 올려 보세요." actions={<Button>업로드</Button>} />, <EmptyState level={3} title="일정이 없습니다" />],
  Slider: [<Slider aria-label="음량" defaultValue={40} />, <Slider aria-label="가격" defaultValue={[10, 60]} />],
  FileUpload: [<FileUpload aria-label="첨부" multiple hint="10MB까지" />],
  TabsList: [tabsNamed], TabsTab: [tabsNamed], TabsPanels: [tabsNamed], TabsPanel: [tabsNamed],
  MenuItem: menuNamed, MenuRadioGroup: menuNamed, MenuRadioItem: menuNamed, MenuLabel: menuNamed, MenuSeparator: menuNamed, MenuChevron: menuNamed,
  PopoverClose: [<Popover trigger={<Button>공유</Button>} content="링크" footer={<PopoverClose><Button>닫기</Button></PopoverClose>} defaultOpen />],
  NavBrand: [navNamed], NavSearch: [navNamed], NavList: [navNamed], NavSection: [navNamed], NavItem: [navNamed], NavFooter: [navNamed], NavRailToggle: [navNamed],
  BreadcrumbItem: [<Breadcrumb><BreadcrumbItem href="/">홈</BreadcrumbItem><BreadcrumbItem current>알림</BreadcrumbItem></Breadcrumb>],
  AccordionItem: [
    accordionNamed,
    <AccordionItem defaultOpen><AccordionTrigger>배송 안내</AccordionTrigger><AccordionContent>펼친 배송 안내</AccordionContent></AccordionItem>,
  ],
  AccordionTrigger: [accordionNamed], AccordionContent: [accordionNamed],
  DisclosureTrigger: [disclosureNamed], DisclosureContent: [disclosureNamed],
  ContextMenuItem: [contextMenuNamed], ContextMenuRadioGroup: [contextMenuNamed], ContextMenuRadioItem: [contextMenuNamed],
  ContextMenuLabel: [contextMenuNamed], ContextMenuSeparator: [contextMenuNamed],
  // Menu checkbox items and submenus (by S.*: added after the destructuring above).
  MenuCheckboxItem: menuNested, MenuSub: menuNested, MenuSubTrigger: menuNested, MenuSubContent: menuNested,
  ContextMenuCheckboxItem: [contextMenuNested], ContextMenuSub: [contextMenuNested], ContextMenuSubTrigger: [contextMenuNested], ContextMenuSubContent: [contextMenuNested],
  // Display components (by S.*: they were added after the destructuring above).
  Alert: [
    <S.Alert tone="warning" title="결제 수단이 곧 만료됩니다" action={<Button size="sm">카드 변경</Button>} onDismiss={() => {}}>다음 달 3일까지 바꿔 주세요.</S.Alert>,
    <S.Alert live="assertive" tone="danger" icon={null}>업로드에 실패했습니다</S.Alert>,
  ],
  AlertTitle: [<S.Alert><S.AlertTitle>새 팀원</S.AlertTitle><S.AlertDescription>김하나 님이 합류했습니다.</S.AlertDescription><S.AlertActions><a href="/team">팀 보기</a></S.AlertActions></S.Alert>],
  AlertDescription: [<S.Alert><S.AlertDescription>설명</S.AlertDescription></S.Alert>],
  AlertActions: [<S.Alert><S.AlertActions><Button>확인</Button></S.AlertActions></S.Alert>],
  Card: [
    <S.Card>본문만 있는 카드</S.Card>,
    <S.Card variant="elevated" interactive>
      <S.Card.Header><S.Card.Title><a className="card-link" href="/p/1">디자인 시스템</a></S.Card.Title><S.Card.Description>파일 12개</S.Card.Description><Badge>공개</Badge></S.Card.Header>
      <S.Card.Body>지난주에 업데이트됨</S.Card.Body>
      <S.Card.Footer><Button size="sm">열기</Button></S.Card.Footer>
    </S.Card>,
  ],
  CardHeader: [<S.Card><S.CardHeader><S.CardTitle level={2}>결제</S.CardTitle><S.CardDescription>다음 결제일 12월 1일</S.CardDescription></S.CardHeader><S.CardBody>₩12,000</S.CardBody><S.CardFooter>영수증</S.CardFooter></S.Card>],
  CardTitle: [<S.CardTitle>제목</S.CardTitle>],
  CardDescription: [<S.CardDescription>설명</S.CardDescription>],
  CardBody: [<S.CardBody>본문</S.CardBody>],
  CardFooter: [<S.CardFooter>바닥</S.CardFooter>],
  Separator: [<S.Separator />, <div className="flex"><span>왼쪽</span><S.Separator orientation="vertical" decorative={false} /><span>오른쪽</span></div>],
  Kbd: [<S.Kbd>Esc</S.Kbd>, <S.Kbd keys="Mod+K" />, <S.Kbd keys="Mod+Shift+N" />],
  OtpInput: [
    <S.OtpInput />,
    <Field label="휴대폰 인증번호" required><S.OtpInput name="code" defaultValue="123" /></Field>,
    <S.OtpInput type="alphanumeric" length={8} mask size="sm" defaultValue="AB12" invalid />,
  ],
  RelativeTime: [
    <S.RelativeTime date="2026-11-29T03:00:00Z" />,
    <S.RelativeTime date="2026-11-29T03:00:00Z" now="2026-11-29T03:05:00Z" />,
    <S.RelativeTime date={Date.UTC(2026, 0, 2)} now={Date.UTC(2026, 10, 29)} threshold={7 * 864e5} format={{ dateStyle: "long" }} />,
    <S.RelativeTime date="날짜 아님" />,
  ],
  // Stepper, Tag, Stat, AnimatedNumber, Meter (by S.*: added after the destructuring above).
  Stepper: [
    <S.Stepper steps={[{ title: "계정" }, { title: "팀 초대", description: "선택" }, { title: "결제 정보" }]} value={1} />,
    <S.Stepper steps={[{ title: "주문" }, { title: "배송", status: "error" }, { title: "도착" }]} defaultValue={1} orientation="vertical" onValueChange={() => {}} linear={false} />,
  ],
  Tag: [<S.Tag>디자인</S.Tag>, <S.Tag tone="accent" onRemove={() => {}}>긴급</S.Tag>, <S.Tag defaultSelected size="sm">무료 배송</S.Tag>],
  TagGroup: [
    <S.TagGroup label="관심사" selectionMode="multiple" defaultValue={["b"]} onRemove={() => {}}>
      <S.TagGroup.Item value="a">사진</S.TagGroup.Item>
      <S.TagGroup.Item value="b" tone="success">여행</S.TagGroup.Item>
      <S.TagGroup.Item value="c" disabled>음악</S.TagGroup.Item>
    </S.TagGroup>,
    <S.TagGroup label="빈 목록" />,
  ],
  TagGroupItem: [<S.TagGroup label="파일 형식"><S.TagGroupItem value="pdf">PDF</S.TagGroupItem></S.TagGroup>],
  Stat: [
    <S.Stat>
      <S.Stat.Label>이번 달 매출</S.Stat.Label>
      <S.Stat.Value><S.AnimatedNumber value={1250000} format={{ style: "currency", currency: "KRW" }} /></S.Stat.Value>
      <S.Stat.Delta trend="up">12%</S.Stat.Delta>
      <S.Stat.Help>지난달 대비</S.Stat.Help>
      <S.Stat.Chart><svg aria-hidden /></S.Stat.Chart>
    </S.Stat>,
  ],
  StatLabel: [<S.Stat><S.StatLabel>활성 사용자</S.StatLabel><S.StatValue>8,204</S.StatValue><S.StatDelta trend="down" tone="success">3%</S.StatDelta><S.StatHelp>지난주 대비</S.StatHelp><S.StatChart /></S.Stat>],
  StatValue: [<dl><S.StatValue>42</S.StatValue></dl>],
  StatDelta: [<dl><S.StatDelta trend="flat">0%</S.StatDelta></dl>],
  StatHelp: [<dl><S.StatHelp>설명</S.StatHelp></dl>],
  StatChart: [<dl><S.StatChart>차트</S.StatChart></dl>],
  AnimatedNumber: [
    <S.AnimatedNumber value={1234567} />,
    <S.AnimatedNumber value={0.375} format={{ style: "percent", maximumFractionDigits: 1 }} />,
    <S.AnimatedNumber value={98} animation="count" locale="en-US" format={{ style: "currency", currency: "USD" }} />,
    <S.AnimatedNumber value={42} locale="ar-EG" />,
  ],
  Meter: [
    <S.Meter value={18.4} max={50} label="저장 공간" low={30} high={45} optimum={0} valueText={(v) => `${v} GB / 50 GB`} />,
    <S.Meter value={64} variant="circle" label="배터리" low={20} high={50} optimum={100} />,
    <S.Meter value={0} aria-label="CPU" />,
  ],
  // Clipboard, toggles and toolbar (by S.*: added after the destructuring above).
  CopyButton: [
    <S.CopyButton value="npm install @yakihyuk0728/stratum-ui" />,
    <S.CopyButton value={() => "초대 링크"} showLabel label="링크 복사" size="md" variant="primary" />,
  ],
  CodeBlock: [
    <S.CodeBlock code={'import { Button } from "@yakihyuk0728/stratum-ui";\n\n<Button>저장</Button>\n'} language="tsx" title="App.tsx" lineNumbers />,
    <S.CodeBlock code="npm run build" language="sh" wrap copy={false} />,
    <S.CodeBlock code={".card { color: var(--color-accent); }"} language="css" startLine={10} lineNumbers maxHeight={200} />,
  ],
  Toggle: [<S.Toggle>알림 고정</S.Toggle>, <S.Toggle icon={<svg aria-hidden />} label="굵게" defaultPressed size="xs" />],
  ToggleGroup: [
    <S.ToggleGroup type="single" aria-label="보기" defaultValue="grid" name="view">
      <S.ToggleGroup.Item value="list">목록</S.ToggleGroup.Item>
      <S.ToggleGroup.Item value="grid">격자</S.ToggleGroup.Item>
    </S.ToggleGroup>,
    <S.ToggleGroup type="multiple" aria-label="서식" orientation="vertical" value={["bold"]} onValueChange={() => {}}>
      <S.ToggleGroupItem value="bold" icon={<svg aria-hidden />} label="굵게" />
      <S.ToggleGroupItem value="italic" icon={<svg aria-hidden />} label="기울임" disabled />
    </S.ToggleGroup>,
  ],
  ToggleGroupItem: [<S.ToggleGroup type="single" aria-label="정렬"><S.ToggleGroupItem value="left">왼쪽</S.ToggleGroupItem></S.ToggleGroup>],
  Toolbar: [
    <S.Toolbar aria-label="서식">
      <S.Toolbar.Group aria-label="글자"><S.Toggle icon={<svg aria-hidden />} label="굵게" /></S.Toolbar.Group>
      <S.Toolbar.Separator />
      <S.ToggleGroup type="single" aria-label="정렬" defaultValue="left"><S.ToggleGroupItem value="left">왼쪽</S.ToggleGroupItem></S.ToggleGroup>
      <Button size="sm">저장</Button>
    </S.Toolbar>,
    <S.Toolbar orientation="vertical"><IconButton label="링크" icon={<svg aria-hidden />} /></S.Toolbar>,
  ],
  ToolbarGroup: [<S.Toolbar><S.ToolbarGroup><Button>복제</Button></S.ToolbarGroup><S.ToolbarSeparator /></S.Toolbar>],
  ToolbarSeparator: [<S.ToolbarSeparator />],
  // Listbox (by S.*: added after the destructuring above).
  Listbox: [
    <S.Listbox label="담당자" options={[{ value: "a", label: "김하늘", description: "디자이너" }, { value: "b", label: "이준", disabled: true }]} defaultValue={["a"]} />,
    <Field label="받는 팀원"><S.Listbox selectionMode="multiple" name="to" options={[{ value: "a", label: "기획", group: "제품" }, { value: "b", label: "디자인", group: "제품" }, { value: "c", label: "전체" }]} defaultValue={["a", "c"]} /></Field>,
    <S.Listbox label="크기" orientation="horizontal" disabled options={[{ value: "s", label: "작게" }, { value: "m", label: "보통" }]} />,
    <S.Listbox label="빈 목록" options={[]} />,
  ],
};

// Landing-page blocks (appended: by S.*). The top bar renders its drawer closed and open; Button with href renders a link.
const topNav = [false, true].map((open) => (
  <S.TopNav defaultOpen={open} menuFooter={<Button href="/signup">무료로 시작</Button>}>
    <S.TopNav.Brand href="/" mark="S">스트라텀</S.TopNav.Brand>
    <S.TopNav.Links>
      <S.TopNav.Link href="/features" current>기능</S.TopNav.Link>
      <S.TopNav.Group label="자료"><S.TopNav.Link href="/docs">문서</S.TopNav.Link><S.TopNav.Link href="/blog">블로그</S.TopNav.Link></S.TopNav.Group>
    </S.TopNav.Links>
    <S.TopNav.Actions><Button href="/login" variant="transparent">로그인</Button><IconButton href="/help" label="도움말" icon={<svg aria-hidden />} /></S.TopNav.Actions>
  </S.TopNav>
));
const topNavNamed = (
  <S.TopNav blur={false} sticky={false} collapse="lg" size="lg">
    <S.TopNavBrand>앱</S.TopNavBrand>
    <S.TopNavLinks><S.TopNavLink href="/pricing">요금</S.TopNavLink><S.TopNavGroup label="회사"><S.TopNavLink href="/about">소개</S.TopNavLink></S.TopNavGroup></S.TopNavLinks>
    <S.TopNavActions><Button href="/app" disabled>열기</Button><Button href="/app" loading>여는 중</Button></S.TopNavActions>
  </S.TopNav>
);
const footer = (
  <S.Footer>
    <S.FooterColumns>
      <div className="footer-brand"><p>일정과 파일을 한곳에서.</p></div>
      <S.FooterColumn title="제품" links={[{ label: "기능", href: "/features" }, { label: "요금", href: "/pricing", props: { "aria-current": "page" } }]} />
      <S.FooterColumn title="회사" level={3}><S.FooterLink href="/about">소개</S.FooterLink></S.FooterColumn>
    </S.FooterColumns>
    <S.FooterBottom><p>© 2026 스트라텀</p></S.FooterBottom>
  </S.Footer>
);
const pricing = [
  <S.PricingTable defaultBilling="yearly">
    <S.PricingTable.Plan name="무료" price="₩0" description="혼자 쓰기" features={["프로젝트 3개", { label: "팀 공유", included: false }]} cta={<Button href="/signup" variant="secondary">시작하기</Button>} />
    <S.PricingTable.Plan name="팀" price={{ monthly: "₩12,000", yearly: "₩120,000" }} highlighted features={["무제한 프로젝트"]} cta={<Button href="/signup">팀 만들기</Button>} />
  </S.PricingTable>,
  <S.PricingTable><S.PricingPlan name="기업" price="문의" period={null} badge="맞춤" level={2} /></S.PricingTable>,
];
const testimonials = [
  <S.Testimonial quote="회의 일정이 한 번에 정리됐어요." author="김하나" role="디자인 리드, 어느 회사" avatar="/a.png" cite="https://example.com" />,
  <S.Testimonial quote={<><p>첫 문단</p><p>둘째 문단</p></>} author={<b>이도윤</b>} avatar={<img src="/b.png" alt="" />} variant="plain" size="lg" />,
];
Object.assign(cases, {
  Reveal: [<S.Reveal>나타나는 내용</S.Reveal>, <S.Reveal stagger as="ul" threshold={0.3}><li>일정</li><li>파일</li></S.Reveal>],
  useReveal: [<Hook use={() => S.useReveal()} />],
  TopNav: topNav, TopNavBrand: [topNavNamed], TopNavLinks: [topNavNamed], TopNavLink: [topNavNamed], TopNavGroup: [topNavNamed], TopNavActions: [topNavNamed],
  Footer: [footer], FooterColumns: [footer], FooterColumn: [footer], FooterLink: [footer], FooterBottom: [footer],
  PricingTable: pricing, PricingPlan: pricing,
  Testimonial: testimonials,
} satisfies Record<string, ReactElement[]>);

// DataTable phase 1 (manual sort, column visibility and its menu, resizing) and the Form validation API (by S.*).
const resizable = [
  { key: "name", header: "이름", sticky: true, width: 140, resizable: true, minWidth: 100 },
  { key: "owner", header: "담당", sortable: true, resizable: true, hideable: false },
];
const columnsMenu = [false, true].map((open) => (
  <S.DataTableColumnsMenu columns={resizable} columnVisibility={{ name: false }} onColumnVisibilityChange={() => {}} defaultOpen={open} heading="표시할 열" />
));
const invite = (
  <S.Form validationErrors={{ email: "이미 초대한 주소입니다.", team: ["자리가 없습니다."] }} action={() => {}}>
    <Field label="이메일" validate={(v) => !v.endsWith("@example.com") && "회사 메일만 됩니다."}><Input name="email" defaultValue="a@b.c" /></Field>
    <Field label="팀" name="team"><TagInput name="team" /></Field>
  </S.Form>
);
cases.DataTable.push(
  <DataTable aria-label="결제" columns={resizable} rows={rows} getRowId={(r) => r.id} manualSort sort={{ key: "owner", direction: "descending" }} columnVisibility={{ owner: true }} defaultColumnSizes={{ owner: 180 }} keyboardNavigation="cell" />,
  <DataTable aria-label="결제" columns={resizable} rows={rows} getRowId={(r) => r.id} columnSizes={{ name: 90 }} columnVisibility={{ name: false }} />,
);
cases.Field.push(<Field label="별칭" validate={() => null}><Input /></Field>);
Object.assign(cases, {
  DataTableColumnsMenu: columnsMenu,
  Form: [invite, <S.Form />],
  FormValidationContext: [<S.FormValidationContext value={{ code: "만료된 코드입니다." }}><Field label="코드"><Input name="code" /></Field></S.FormValidationContext>],
} satisfies Record<string, ReactElement[]>);

// Tree, Cascader, Menubar, TableOfContents (appended: by S.*).
const treeItems = [
  { id: "docs", label: "문서", children: [{ id: "plan", label: "기획안.pdf" }, { id: "old", label: "보관", disabled: true, children: [{ id: "2024", label: "2024년" }] }] },
  { id: "team", label: "팀", hasChildren: true },
  { id: "readme", label: "읽어 보기.md" },
];
Object.assign(cases, {
  Tree: [
    <S.Tree label="파일" items={treeItems} defaultExpanded={["docs"]} defaultValue={["plan"]} />,
    <Field label="공유할 폴더"><S.Tree items={treeItems} checkboxes name="share" defaultExpanded={["docs", "old"]} defaultValue={["2024"]} loadChildren={async () => []} /></Field>,
    <S.Tree aria-label="목차" items={treeItems} selectionMode="none" expanded={[]} onExpandedChange={() => {}} disabled />,
    <S.Tree label="빈 트리" items={[]} />,
  ],
} satisfies Record<string, ReactElement[]>);
const menubar = [false, true].map((open) => (
  <S.Menubar aria-label="편집기">
    <S.Menubar.Menu label="파일" defaultOpen={open}>
      <MenuItem>새 문서</MenuItem>
      <S.MenuSub><S.MenuSubTrigger>최근 파일</S.MenuSubTrigger><S.MenuSubContent><MenuItem>기획안.md</MenuItem></S.MenuSubContent></S.MenuSub>
    </S.Menubar.Menu>
    <S.MenubarMenu label="보기" disabled triggerClassName="mine"><S.MenuCheckboxItem defaultChecked>사이드바</S.MenuCheckboxItem></S.MenubarMenu>
  </S.Menubar>
));
Object.assign(cases, { Menubar: menubar, MenubarMenu: [menubar[0]!] } satisfies Record<string, ReactElement[]>);
Object.assign(cases, {
  TableOfContents: [
    <S.TableOfContents items={[{ id: "intro", label: "소개" }, { id: "install", label: "설치", level: 3 }]} />,
    <S.TableOfContents title="이 페이지" selector="h2" offset={64} updateHash className="side" />,
  ],
} satisfies Record<string, ReactElement[]>);
const cascaderOptions = [
  { value: "seoul", label: "서울", children: [{ value: "gangnam", label: "강남구" }, { value: "mapo", label: "마포구", disabled: true }] },
  { value: "jeju", label: "제주" },
];
Object.assign(cases, {
  Cascader: [
    <S.Cascader aria-label="지역" options={cascaderOptions} />,
    <Field label="배송 지역"><S.Cascader options={cascaderOptions} name="region" required defaultValue={["seoul", "gangnam"]} searchable /></Field>,
    <S.Cascader aria-label="지역" options={cascaderOptions} value={["jeju"]} onValueChange={() => {}} defaultOpen changeOnSelect size="sm" />,
    <S.Cascader aria-label="지역" options={cascaderOptions} disabled displayRender={(l) => l.at(-1)} />,
  ],
} satisfies Record<string, ReactElement[]>);
// BottomNav, Sortable, Transfer, Tour (appended).
const bottomNav = (
  <S.BottomNav aria-label="운영 메뉴" defaultValue="orders" hideOnScroll>
    <S.BottomNav.Item icon={<svg aria-hidden />} label="홈" href="/" />
    <S.BottomNavItem icon={<svg aria-hidden />} label="주문" value="orders" badge={120} />
    <S.BottomNav.Item icon={<svg aria-hidden />} label="알림" value="alerts" badge disabled />
  </S.BottomNav>
);
Object.assign(cases, {
  BottomNav: [bottomNav, <S.BottomNav hideAbove={600}><S.BottomNav.Item icon={<svg aria-hidden />} label="홈" current /></S.BottomNav>, <S.BottomNav hideAbove={false} />],
  BottomNavItem: [bottomNav],
} satisfies Record<string, ReactElement[]>);
const sortable = (
  <S.Sortable label="할 일" defaultValue={["b", "a"]} orientation="vertical">
    <S.Sortable.Item value="a">기획</S.Sortable.Item>
    <S.SortableItem value="b" disabled><S.SortableHandle />디자인</S.SortableItem>
  </S.Sortable>
);
const board = (
  <S.SortableGroup onMove={() => {}}>
    <S.Sortable listId="todo" label="할 일" orientation="horizontal"><S.Sortable.Item value="x"><S.Sortable.Handle label="옮기기" />하나</S.Sortable.Item></S.Sortable>
    <S.Sortable listId="done" label="완료" orientation="grid" disabled />
  </S.SortableGroup>
);
Object.assign(cases, {
  Sortable: [sortable, board],
  SortableItem: [sortable],
  SortableHandle: [sortable, board],
  SortableGroup: [board],
} satisfies Record<string, ReactElement[]>);
const transferOptions = [{ value: "kim", label: "김하늘" }, { value: "lee", label: "이도윤", disabled: true }, { value: "seo", label: "서지민", description: "디자인" }];
Object.assign(cases, {
  Transfer: [
    <S.Transfer label="담당자" options={transferOptions} defaultValue={["seo"]} name="owners" />,
    <Field label="열 순서"><S.Transfer options={transferOptions} value={["kim", "seo"]} onValueChange={() => {}} sortable searchable={false} titles={["숨김", "보임"]} /></Field>,
    <S.Transfer aria-label="잠김" options={[]} disabled />,
  ],
} satisfies Record<string, ReactElement[]>);
Object.assign(cases, {
  Tour: [
    <S.Tour steps={[{ target: "#search", title: "검색", description: "주문을 찾습니다." }, { title: "끝" }]} />,
    <S.Tour steps={[{ title: "가운데" }]} defaultOpen modal={false} step={0} onStepChange={() => {}} hideSkip padding={4} />,
  ],
} satisfies Record<string, ReactElement[]>);
// Display components: Carousel, Timeline, DataList, Image and Lightbox, Rating, Highlight (by S.*).
const pixel = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='3'/%3E";
const carousel = [
  <S.Carousel aria-label="추천 상품"><S.Carousel.Slide>무선 키보드</S.Carousel.Slide><S.Carousel.Slide>모니터 받침</S.Carousel.Slide></S.Carousel>,
  <S.Carousel aria-label="공지" autoplay loop orientation="vertical" slidesPerView={{ 0: 1, 640: 2 }} defaultIndex={1}>
    <S.CarouselSlide>점검 안내</S.CarouselSlide><S.CarouselSlide>새 기능</S.CarouselSlide><S.CarouselSlide>요금 변경</S.CarouselSlide>
  </S.Carousel>,
];
const timeline = [
  <S.Timeline active={1} aria-label="배송 현황">
    <S.Timeline.Item title="주문 접수" time="10:02" tone="success">결제를 확인했습니다.</S.Timeline.Item>
    <S.Timeline.Item title="배송 중" time={<S.RelativeTime date="2026-11-29T03:00:00Z" now="2026-11-29T03:05:00Z" />} icon={<svg aria-hidden />} />
    <S.Timeline.Item title="도착" pending />
  </S.Timeline>,
  <S.Timeline align="alternate" size="sm"><S.TimelineItem title="가입" /><S.TimelineItem title="첫 결제" tone="warning" /></S.Timeline>,
];
const dataList = [
  <S.DataList columns={2}>
    <S.DataList.Item label="주문 번호">A-1042</S.DataList.Item>
    <S.DataList.Item label="쿠폰">{null}</S.DataList.Item>
    <S.DataList.Item label="메모" span="full">문 앞에 두세요</S.DataList.Item>
  </S.DataList>,
  <S.DataList layout="vertical" variant="bordered" size="sm" columns={3} emptyValue="미정"><S.DataListItem label="담당" span={2}>이도윤</S.DataListItem></S.DataList>,
];
const images = [
  <S.Image src={pixel} alt="회의실" ratio={4 / 3} />,
  <S.Image src={pixel} alt="영수증" preview caption="11월 영수증" fit="contain" placeholder={false} />,
  <S.ImageGroup loop><S.Image src={pixel} alt="거실" /><S.Image.Group><S.Image src={pixel} alt="주방" /></S.Image.Group></S.ImageGroup>,
];
const lightbox = [false, true].map((open) => (
  <S.Lightbox images={[{ src: pixel, alt: "제품 앞면", caption: "앞면" }, { src: pixel, alt: "제품 뒷면", width: 400, height: 300 }]} defaultOpen={open} defaultIndex={1} />
));
const rating = [
  <S.Rating label="배송 만족도" defaultValue={3} />,
  <Field label="상품 평가" required><S.Rating name="stars" allowHalf defaultValue={3.5} size="lg" /></Field>,
  <S.Rating readOnly value={4.3} size="sm" />,
  <S.Rating aria-label="비활성" disabled count={3} />,
];
Object.assign(cases, {
  Carousel: carousel, CarouselSlide: carousel,
  Timeline: timeline, TimelineItem: timeline,
  DataList: dataList, DataListItem: dataList,
  Image: images, ImageGroup: images,
  Lightbox: lightbox,
  Rating: rating,
  Highlight: [<S.Highlight query="일정">팀 일정과 개인 일정</S.Highlight>, <S.Highlight query={["ㅅㅇ", "(vat"]} tone="accent">서울 지점 (VAT 포함)</S.Highlight>, <S.Highlight query="">빈 검색어</S.Highlight>],
} satisfies Record<string, ReactElement[]>);
const day = (n: number) => `2026-12-${String(n).padStart(2, "0")}T00:00:00Z`;
const strip = [
  <S.StatusStrip
    services={[
      { name: "결제 API", status: "operational", history: [{ date: day(12), uptime: 100 }, { date: day(13), uptime: 99.2, incidents: 1 }, { date: day(14) }] },
      { name: "웹훅", status: "degraded" },
    ]}
    updated={<S.RelativeTime date="2026-12-14T03:00:00Z" now="2026-12-14T03:05:00Z" />}
    level={2}
  />,
  <S.StatusStrip services={[{ name: "API", status: "maintenance", history: [{ date: day(14), status: "maintenance" }] }]} period="hour" mark="shape" defaultExpanded />,
];
const incidents = [
  <S.IncidentBanner incidents={[
    { id: "a", title: "결제 지연", severity: "critical", services: ["결제 API"], startedAt: "2026-12-14T03:00:00Z", description: "일부 카드 결제가 늦게 승인됩니다.", action: <a href="#status">상태 페이지</a> },
    { id: "b", title: "웹훅 재전송", severity: "minor", status: "monitoring" },
  ]} sticky />,
  <S.IncidentBanner layout="list" level={2} defaultCollapsed={["m"]} incidents={[{ id: "m", title: "정기 점검", severity: "maintenance", status: "identified", services: ["관리 콘솔"] }, { id: "r", title: "로그인 오류", status: "resolved" }]} />,
  <S.IncidentBanner incidents={[{ id: "x", title: "숨김" }]} defaultDismissed={["x"]} />,
];
Object.assign(cases, {
  StatusDot: [
    <S.StatusDot status="operational" />,
    <S.StatusDot status="outage" label="장애" pulse size="lg">결제 API</S.StatusDot>,
    <S.StatusDot tone="warning" mark="shape" size="sm" />,
    <S.StatusDot status="maintenance" mark="icon" />,
  ],
  StatusStrip: strip,
  IncidentBanner: incidents,
} satisfies Record<string, ReactElement[]>);
Object.assign(cases, {
  Watermark: [
    <S.Watermark content="대외비"><p>본문</p></S.Watermark>,
    <S.Watermark content={["대외비", "김하늘 · 2026-12-14"]} rotate={-30} gap={[60, 40]} fontSize={16} opacity={0.2} protect><p>본문</p></S.Watermark>,
    <S.Watermark image={pixel} imageWidth={80} imageHeight={40}><p>본문</p></S.Watermark>,
  ],
  Marquee: [
    <S.Marquee aria-label="고객사"><span>A사</span><span>B사</span></S.Marquee>,
    <S.Marquee orientation="vertical" reverse fade speed={20} gap={12} controls={false} defaultPaused>소식</S.Marquee>,
  ],
} satisfies Record<string, ReactElement[]>);

// TimePicker, DateTimePicker (by S.*). The time list renders closed and open; the server opens it on the first time.
Object.assign(cases, {
  TimePicker: [
    <Field label="회의 시작"><S.TimePicker defaultValue="14:30" name="start" /></Field>,
    <S.TimePicker aria-label="알림" value="21:05:30" onValueChange={() => {}} seconds hourCycle={24} step={15} min="08:00" max="22:00" size="sm" />,
    <S.TimePicker aria-label="체크인" defaultOpen locale="en-US" isTimeDisabled={(t) => t < "15:00"} />,
  ],
  DateTimePicker: [
    <Field label="출발" required><S.DateTimePicker defaultValue="2026-12-24T18:30" name="departure" /></Field>,
    <S.DateTimePicker aria-label="알림 예약" min="2026-12-01T09:00" max="2026-12-31T18:00" defaultTime="09:00" locale="en-GB" months={2} disabled />,
  ],
} satisfies Record<string, ReactElement[]>);

// TimeRangePicker (by S.*): relative, absolute with an offset (labelled in UTC until hydrated), open, in a Field.
Object.assign(cases, {
  TimeRangePicker: [
    <S.TimeRangePicker />,
    <Field label="조회 기간"><S.TimeRangePicker name="range" defaultValue={{ from: "2026-12-14T00:00:00.000Z", to: "2026-12-14T06:00:00.000Z" }} min="now-30d" max="now" /></Field>,
    <S.TimeRangePicker defaultOpen timeZone="UTC" timeZoneSwitch locale="en-US" size="sm" recentRanges={[{ from: "now-2d", to: "now-1d" }]} addon={<Button size="sm">새로 고침</Button>} />,
    <S.TimeRangePicker navigation={false} disabled value={{ from: "now/d", to: "now/d" }} onValueChange={() => {}} />,
  ],
} satisfies Record<string, ReactElement[]>);

// Scheduler (by S.*): a month, a week and a list from `now` (no clock on the server), a day from `date` alone, and
// nothing at all (the period waits for the browser's today).
const schedulerEvents = [
  { id: "standup", title: "스탠드업", start: "2026-12-14T09:00", end: "2026-12-14T09:30", tone: "success" as const },
  { id: "review", title: "디자인 리뷰", start: "2026-12-14T09:15", end: "2026-12-14T10:30" },
  { id: "trip", title: "부산 출장", start: "2026-12-16", end: "2026-12-18", tone: "warning" as const },
  { id: "late", title: "야간 점검", start: "2026-12-17T23:00", end: "2026-12-18T02:00", tone: "danger" as const },
];
Object.assign(cases, {
  Scheduler: [
    <S.Scheduler events={schedulerEvents} now="2026-12-14T10:20" onSelect={() => {}} onEventChange={() => {}} maxEvents={1} actions={<Button size="sm">새 일정</Button>} />,
    <S.Scheduler events={schedulerEvents} now="2026-12-14T10:20" defaultView="week" locale="en-US" minHour={7} maxHour={20} slotMinutes={60} />,
    <S.Scheduler events={schedulerEvents} now="2026-12-14T10:20" view="list" views={["list"]} toolbar={false} aria-label="이번 주 일정" />,
    <S.Scheduler events={schedulerEvents} date="2026-12-17" defaultView="day" weekStartsOn={1} renderEvent={(e) => <b>{e.title}</b>} />,
    <S.Scheduler events={[]} />,
  ],
} satisfies Record<string, ReactElement[]>);

// Colour controls (by S.*): standalone and in a Field, alpha, right to left, the picker closed, open and with parts.
Object.assign(cases, {
  ColorSwatch: [<S.ColorSwatch color="#336791" />, <S.ColorSwatch color="rgba(51, 103, 145, 0.5)" size="lg" shape="circle" />, <S.ColorSwatch color="" />],
  ColorArea: [<S.ColorArea defaultValue="#ff0000" name="bg" />, <Field label="배경"><S.ColorArea value="#000000" onValueChange={() => {}} disabled /></Field>],
  ColorSlider: [<S.ColorSlider channel="hue" defaultValue="#336791" label="색상" />, <div dir="rtl"><S.ColorSlider channel="alpha" defaultValue="#33679180" orientation="vertical" /></div>],
  ColorSwatchPicker: [
    <S.ColorSwatchPicker aria-label="라벨 색" name="tone" defaultValue="#2563eb" colors={["#ef4444", { value: "#2563eb", label: "파랑" }, { value: "#16a34a", disabled: true }]} />,
    <Field label="표시 색"><S.ColorSwatchPicker shape="circle" size="lg"><S.ColorSwatchPicker.Item value="#a855f7" label="보라" /></S.ColorSwatchPicker></Field>,
  ],
  ColorSwatchPickerItem: [<S.ColorSwatchPicker aria-label="색"><S.ColorSwatchPickerItem value="#f59e0b" /></S.ColorSwatchPicker>],
  ColorField: [<Field label="브랜드 색"><S.ColorField name="brand" defaultValue="#336791" /></Field>, <S.ColorField aria-label="글자색" format="hsl" size="sm" alpha={false} value="#33679180" onValueChange={() => {}} />],
  ColorPicker: [
    <S.ColorPicker />,
    <Field label="팀 색"><S.ColorPicker name="team" defaultValue="#16a34a80" alpha defaultOpen swatches={["#ef4444", "#2563eb"]} /></Field>,
    <S.ColorPicker aria-label="강조색" defaultOpen size="sm" format="rgb" formats={["rgb"]}><S.ColorPicker.Area /><S.ColorPicker.Slider channel="hue" /><S.ColorPicker.Field aria-label="값" /></S.ColorPicker>,
  ],
} satisfies Record<string, ReactElement[]>);

// Charts (appended: by S.*). Fixed times so the server and the browser draw the same ticks.
const t0 = Date.UTC(2026, 11, 14, 0, 0);
const traffic = Array.from({ length: 12 }, (_, i) => ({ time: t0 + i * 36e5, web: 40 + ((i * 7) % 23), api: i === 5 ? null : 20 + ((i * 5) % 17) }));
const trafficSeries = [{ key: "web", label: "웹" }, { key: "api", label: "API" }];
const sales = [{ month: "1월", online: 120, store: 80 }, { month: "2월", online: 140, store: 75 }, { month: "3월", online: 90, store: 110 }];
const salesSeries = [{ key: "online", label: "온라인" }, { key: "store", label: "매장" }];
Object.assign(cases, {
  ChartBase: [
    <S.ChartBase label="빈 차트" data={[]} series={trafficSeries} x={{ key: "time" }} />,
    <S.ChartBase label="불러오는 중" data={traffic} series={trafficSeries} x={{ key: "time", utc: true }} loading unit="percent" />,
    <S.ChartBase label="임계선" data={traffic} series={trafficSeries} x={{ key: "time" }} thresholds={[{ value: 80, label: "경고", tone: "warning", fill: "above" }]} annotations={[{ start: t0 + 2 * 36e5, end: t0 + 3 * 36e5, label: "배포" }]} syncId="ssr">
      {(c) => <rect x={c.plot.left} y={c.plot.top} width={4} height={4} />}
    </S.ChartBase>,
  ],
  useChart: [<S.ChartBase label="차트" data={traffic} series={trafficSeries} x={{ key: "time" }}><Hook use={S.useChart} /></S.ChartBase>],
  ChartPath: [<svg><S.ChartPath d="M0,0L10,10" /></svg>],
  TimeSeriesChart: [
    <S.TimeSeriesChart label="요청 수" data={traffic} series={trafficSeries} unit="req/s" />,
    <S.TimeSeriesChart label="CPU" data={traffic} series={trafficSeries} variant="stacked" curve="monotone" unit="percent" onRangeSelect={() => {}} />,
    <S.TimeSeriesChart label="메모리" data={traffic} series={trafficSeries} variant="area" curve="step" unit="bytes" locale="en-US" x={{ key: "time", utc: true, hour12: true }} />,
  ],
  BarChart: [
    <S.BarChart label="월 매출" data={sales} series={salesSeries} x="month" unit="원" />,
    <S.BarChart label="월 매출 누적" data={sales} series={salesSeries} x="month" stacked orientation="horizontal" />,
    <S.BarChart label="시간별 배송" data={traffic} series={trafficSeries} x={{ key: "time", type: "time" }} interval={36e5} />,
  ],
  DonutChart: [
    <S.DonutChart label="저장 공간" data={[{ key: "a", label: "사진", value: 42 }, { key: "b", label: "문서", value: 18 }, { key: "c", label: "기타", value: 6 }]} unit="bytes" />,
    <S.DonutChart label="결제 수단" variant="pie" data={[{ key: "card", label: "카드", value: 70 }, { key: "bank", label: "계좌", value: 30 }]} total={false} />,
  ],
  Sparkline: [
    <S.Sparkline data={[3, 5, 4, 8, 6, 9]} />,
    <S.Sparkline data={[3, null, 4, 8, 6, 9]} variant="area" label="주간 방문자" width={120} showMinMax tone="success" />,
    <S.Sparkline data={[1, 4, 2, 6]} variant="bar" height={24} />,
  ],
  Heatmap: [
    <S.Heatmap label="CPU 사용률" rows={["web-1", "web-2"]} columns={[t0, t0 + 36e5, t0 + 72e5]} values={[[12, 48, 90], [null, 30, 55]]} unit="percent" />,
    <S.Heatmap label="요일별 주문" rows={[{ key: "mon", label: "월" }]} columns={["오전", "오후"]} values={[[3, 9]]} legend={false} maxHeight={200} />,
  ],
} satisfies Record<string, ReactElement[]>);

// Gantt: a week from the locale's first day with a maintenance window, a fixed `now` (so server and client agree),
// recurring items, a day view, an empty span.
const ganttRows = [{ key: "db", label: "db-primary", description: "PostgreSQL" }, "api"];
const ganttItems = [
  { id: "m", row: "db", start: t0 + 2 * 36e5, end: t0 + 4 * 36e5, label: "정기 점검", kind: "maintenance" as const },
  { id: "d", row: "api", start: t0 + 9 * 36e5, end: t0 + 30 * 36e5, label: "배포", progress: 0.4 },
  { id: "r", row: "api", start: t0 + 50 * 36e5, label: "출시" },
  ...S.expandRecurrence({ id: "b", start: t0 + 3 * 36e5, duration: 36e5, every: "day", utc: true, item: { row: "db", label: "백업" } }, { start: t0, end: t0 + 7 * 864e5 }),
];
Object.assign(cases, {
  Gantt: [
    <S.Gantt label="주간 점검 일정" rows={ganttRows} items={ganttItems} date={t0} now={t0 + 15 * 36e5} utc windows={[{ start: t0 + 26 * 36e5, end: t0 + 28 * 36e5, label: "DB 점검" }]} />,
    <S.Gantt label="오늘" view="day" rows={ganttRows} items={ganttItems} now={t0} utc hour12 locale="en-US" maxHeight={200} toolbar={false} />,
    <S.Gantt label="빈 기간" rows={ganttRows} items={[]} range={{ start: t0, end: t0 + 3 * 864e5 }} now={null} />,
  ],
} satisfies Record<string, ReactElement[]>);

// StageBar: a waterfall with p95 marks and an overrun, a ratio line, clickable segments, an empty one.
const pipeline = [{ key: "queue", label: "대기", p95: 400 }, { key: "build", label: "빌드", p95: 2000 }, { key: "deploy", label: "배포" }];
const pipelineRuns = [
  { id: "a", label: "#1", stages: [{ key: "queue", duration: 300 }, { key: "build", duration: 2400 }, { key: "deploy", duration: 500 }] },
  { id: "b", label: "#2", stages: [{ key: "queue", duration: 100 }, { key: "build", start: 50, duration: 1200 }, { key: "deploy", duration: null }] },
];
Object.assign(cases, {
  StageBar: [
    <S.StageBar label="배포 파이프라인" stages={pipeline} runs={pipelineRuns} />,
    <S.StageBar label="비율" variant="ratio" stages={pipeline} runs={pipelineRuns.slice(0, 1)} legend={false} table={false} locale="en-US" />,
    <S.StageBar label="누르기" stages={pipeline} runs={pipelineRuns} onSegmentClick={() => {}} totals={false} />,
    <S.StageBar label="빈 기록" stages={pipeline} runs={[]} />,
  ],
} satisfies Record<string, ReactElement[]>);

// QRCode: plain, every level and a logo, the loading and expired covers, one too long to encode.
Object.assign(cases, {
  QRCode: [
    <S.QRCode value="https://stratum.dev" />,
    <S.QRCode value="WIFI:T:WPA;S:office;P:secret;;" level="H" size={120} margin={2} logo={<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" /></svg>} />,
    <S.QRCode value="otp://42" status="loading" />,
    <S.QRCode value="otp://42" status="expired" onRefresh={() => {}} label="로그인 QR" />,
    <S.QRCode value={"x".repeat(3000)} level="H" />,
  ],
} satisfies Record<string, ReactElement[]>);

// SignaturePad: empty, with strokes given up front (drawn after hydration, the markup stays the same), in a required
// Field, disabled with an alternative.
const signed = [[{ x: 0.1, y: 0.1, w: 0.008 }, { x: 0.3, y: 0.2, w: 0.008 }, { x: 0.5, y: 0.1, w: 0.008 }]];
Object.assign(cases, {
  SignaturePad: [
    <S.SignaturePad />,
    <S.SignaturePad defaultStrokes={signed} format="svg" name="sig" height={120} />,
    <S.Field label="계약자 서명" required><S.SignaturePad name="sig" /></S.Field>,
    <S.SignaturePad disabled alternative={<S.Input aria-label="이름으로 서명" />} label="서명" />,
  ],
} satisfies Record<string, ReactElement[]>);

// AngleSlider: a bare dial, with labelled marks and a name, in a Field, disabled, in English.
Object.assign(cases, {
  AngleSlider: [
    <S.AngleSlider />,
    <S.AngleSlider defaultValue={225} marks={[{ value: 0, label: "N" }, { value: 90, label: "E" }, { value: 180, label: "S" }, { value: 270, label: "W" }]} name="wind" size={120} />,
    <S.Field label="회전" description="이미지를 돌립니다"><S.AngleSlider name="rotate" defaultValue={30} marks /></S.Field>,
    <S.AngleSlider disabled defaultValue={90} showValue={false} />,
    <S.LocaleProvider locale="en-US"><S.AngleSlider value={12.5} step={0.5} /></S.LocaleProvider>,
  ],
} satisfies Record<string, ReactElement[]>);

// ButtonGroup, SplitButton, Splitter, ScrollArea, Editable (by S.*).
const splitter = (
  <S.Splitter defaultSizes={[25, 75]}>
    <S.Splitter.Panel label="폴더" minSize={15} collapsible>받은편지함</S.Splitter.Panel>
    <S.SplitterPanel>
      <S.Splitter orientation="vertical">
        <S.SplitterPanel label="목록" defaultSize={40}>메일 목록</S.SplitterPanel>
        <S.SplitterPanel>본문</S.SplitterPanel>
      </S.Splitter>
    </S.SplitterPanel>
  </S.Splitter>
);
Object.assign(cases, {
  ButtonGroup: [
    <S.ButtonGroup aria-label="기간" size="sm"><Button>일</Button><Button>주</Button><IconButton label="다음" icon={<svg aria-hidden />} /></S.ButtonGroup>,
    <S.ButtonGroup aria-label="정렬" orientation="vertical" attached={false} variant="transparent" disabled><Button>왼쪽</Button></S.ButtonGroup>,
  ],
  SplitButton: [
    <S.SplitButton menu={<MenuItem>임시 저장</MenuItem>}>저장</S.SplitButton>,
    <S.SplitButton variant="secondary" size="sm" loading defaultOpen menu={<MenuItem>예약 발송</MenuItem>}>보내기</S.SplitButton>,
  ],
  Splitter: [
    splitter,
    <S.Splitter sizes={[0, 100]}><S.SplitterPanel collapsible minSize={20}>탐색기</S.SplitterPanel><S.SplitterPanel>편집기</S.SplitterPanel></S.Splitter>,
  ],
  SplitterPanel: [splitter],
  ScrollArea: [
    <S.ScrollArea style={{ maxHeight: 200 }} aria-label="최근 활동"><p>파일을 올렸습니다</p></S.ScrollArea>,
    <S.ScrollArea type="always" scrollbars="horizontal" edges="shadow" scrollHideDelay={300}><p>넓은 표</p></S.ScrollArea>,
    <S.ScrollArea edges="fade" type="scroll"><p>알림</p></S.ScrollArea>,
  ],
  Editable: [
    <S.Editable aria-label="프로젝트 이름" defaultValue="Q4 로드맵" />,
    <Field label="팀 이름"><S.Editable name="team" required /></Field>,
    <S.Editable aria-label="설명" multiline defaultEditing defaultValue={"첫 줄\n둘째 줄"} showControls />,
    <S.Editable aria-label="담당" defaultValue="김하나" readOnly />,
  ],
} satisfies Record<string, ReactElement[]>);

// VirtualList, useVirtualizer: on the server only the first few items (or the last, initialAlign="end").
const vrows = Array.from({ length: 500 }, (_, i) => `행 ${i + 1}`);
function VirtualHook() {
  const v = S.useVirtualizer({ count: 200, estimateSize: 32, initialCount: 5 });
  return (
    <div ref={v.scrollRef} style={{ height: 160, overflow: "auto" }}>
      <ul ref={v.listRef} style={{ paddingBlockStart: v.before, paddingBlockEnd: v.after }}>
        {v.items.map((it) => <li key={it.key} ref={v.measureElement} data-index={it.index}>{it.index}</li>)}
      </ul>
    </div>
  );
}
Object.assign(cases, {
  VirtualList: [
    <S.VirtualList items={vrows} estimateSize={36} style={{ height: 240 }} aria-label="행">{(r) => r}</S.VirtualList>,
    <S.VirtualList items={vrows} initialAlign="end" follow="end" initialCount={4} loading>{(r) => <p>{r}</p>}</S.VirtualList>,
    <S.VirtualList items={vrows} horizontal estimateSize={120} initialRect={{ width: 480, height: 120 }}>{(r) => r}</S.VirtualList>,
    <S.VirtualList items={[]} empty="항목이 없습니다">{() => null}</S.VirtualList>,
  ],
  useVirtualizer: [<VirtualHook />],
} satisfies Record<string, ReactElement[]>);

// LogViewer, useLogBuffer: the last lines on the server (it follows the end), timestamps by a given formatter (the
// server's time zone would differ from the browser's).
const logLines = Array.from({ length: 300 }, (_, i) => (i % 7 === 0 ? `ERROR \x1b[31mjob ${i} failed\x1b[0m` : `INFO job ${i} ok`));
function LogBufferHook() {
  const buffer = S.useLogBuffer<string>({ limit: 100, initial: ["INFO 시작"] });
  return <S.LogViewer lines={buffer.lines} toolbar={false} />;
}
Object.assign(cases, {
  LogViewer: [
    <S.LogViewer lines={logLines} style={{ height: 320 }} aria-label="빌드 로그" />,
    <S.LogViewer lines={[{ text: "WARN 느린 질의", time: 0 }]} formatTime={() => "00:00:00.000"} follow={false} defaultWrap defaultAnsi={false} defaultSelection={{ start: 0, end: 0 }} defaultQuery="질의" />,
    <S.LogViewer lines={[]} lineNumbers={false} searchable={false} actions={<button>지우기</button>} />,
  ],
  useLogBuffer: [<LogBufferHook />],
} satisfies Record<string, ReactElement[]>);

// ActivityFeed: day headings and relative times from `now` (in `timeZone`), so the server and the hydrating render agree.
const feedNow = Date.UTC(2024, 4, 14, 9);
const feedItems = Array.from({ length: 40 }, (_, i) => ({
  id: i, time: feedNow - i * 5 * 3_600_000, actor: `사람 ${i}`, summary: "님이 문서를 고쳤습니다",
  tone: (["neutral", "success", "danger"] as const)[i % 3], status: i % 3 === 2 ? "실패" : undefined,
  target: i % 4 === 0 ? { label: "기획서", href: "#doc" } : undefined,
}));
Object.assign(cases, {
  ActivityFeed: [
    <S.ActivityFeed items={feedItems} now={feedNow} timeZone="Asia/Seoul" style={{ height: 320 }} hasMore loading />,
    <S.ActivityFeed items={feedItems.slice(0, 3)} now={feedNow} groupByDay={false} paused renderItem={(it) => <p>{String(it.id)}</p>} aria-label="배포" />,
    <S.ActivityFeed items={[]} empty="조용합니다" />,
  ],
} satisfies Record<string, ReactElement[]>);

// Chat parts: a conversation (opens at the newest), its rows, the composer and a streamed answer.
type ChatMsg = { id: number; mine: boolean; text: string; time: number };
const chatNow = Date.UTC(2024, 4, 14, 9);
const chat: ChatMsg[] = Array.from({ length: 60 }, (_, i) => ({ id: i, mine: i % 4 === 3, text: `메시지 ${i}`, time: chatNow - (60 - i) * 60_000 }));
const chatGroups = S.messageGroups(chat, { author: (m) => (m.mine ? "me" : "you"), time: (m) => m.time });
const conversation = (
  <S.MessageList messages={chat} getKey={(m) => m.id} style={{ height: 360 }} loadingOlder footer={<S.TypingIndicator names={["김하나"]} />}>
    {(m, i) => (
      <S.Message side={m.mine ? "sent" : "received"} author="김하나" avatar={<Avatar name="김하나" size="sm" />} time={m.time} timeZone="UTC" group={chatGroups[i]} status={m.mine ? "read" : undefined}>
        {m.text}
      </S.Message>
    )}
  </S.MessageList>
);
Object.assign(cases, {
  MessageList: [conversation, <S.MessageList messages={[]} getKey={() => 0}>{() => null}</S.MessageList>],
  Message: [
    <S.Message author="이도윤" group="first" time={chatNow} timeZone="Asia/Seoul">안녕하세요</S.Message>,
    <S.Message side="sent" status="failed" onRetry={() => {}}>
      <S.MessageBubble>보내지 못한 메시지</S.MessageBubble>
      <S.MessageAttachment name="보고서.pdf" size={1_200_000} />
    </S.Message>,
  ],
  MessageBubble: [<S.MessageBubble>말풍선</S.MessageBubble>],
  MessageAttachment: [
    <S.MessageAttachment name="사진.jpg" preview="/p.jpg" progress={40} onCancel={() => {}} />,
    <S.MessageAttachment name="표.xlsx" error="올리지 못했습니다" onRemove={() => {}} href="/f" />,
    <S.MessageAttachment name="큰 파일.zip" progress={null} />,
  ],
  TypingIndicator: [<S.TypingIndicator />, <S.TypingIndicator names={["김하나", "이도윤"]} showLabel avatar={<Avatar name="김하나" size="sm" />} />],
  MessageDivider: [<S.MessageDivider date={chatNow} now={chatNow} timeZone="UTC" />, <S.MessageDivider date={chatNow} />, <S.MessageDivider>읽지 않은 메시지</S.MessageDivider>],
  Composer: [
    <S.Composer onSend={() => {}} name="body" />,
    <Field label="답장"><S.Composer onSend={() => {}} sendOn="mod-enter" defaultValue="초안" attachments={<S.MessageAttachment name="a.png" onRemove={() => {}} />} leading={<button type="button">첨부</button>} /></Field>,
    <S.Composer onSend={() => {}} disabled placeholder="읽기 전용 대화" />,
  ],
  StreamingText: [<S.StreamingText text="답을 쓰는 중입니다." streaming />, <S.StreamingText text="끝난 답." announce={false} />],
} satisfies Record<string, ReactElement[]>);

// RichTextEditor: the document is filled in on the client (the server renders the box, the toolbar and the count).
Object.assign(cases, {
  RichTextEditor: [
    <S.RichTextEditor aria-label="본문" defaultValue="<h2>제목</h2><p>본문 <strong>굵게</strong></p>" name="body" maxLength={200} placeholder="내용을 쓰세요" />,
    <Field label="설명" required><S.RichTextEditor tools={["bold", "italic", "link"]} toolbarEnd={<button type="button">저장</button>} /></Field>,
    <S.RichTextEditor aria-label="읽기" value="<p>읽기 전용</p>" readOnly />,
    <S.RichTextEditor aria-label="꺼짐" disabled tools={false} />,
  ],
} satisfies Record<string, ReactElement[]>);

// Mentions: a textarea whose suggestion list (closed on the server) opens at the caret.
const mentionPeople = [{ value: "김하나", description: "디자인", avatar: <Avatar name="김하나" size="sm" /> }, { value: "이도윤" }];
Object.assign(cases, {
  Mentions: [
    <S.Mentions aria-label="댓글" options={mentionPeople} name="comment" defaultValue="@김하나 확인 부탁드려요" />,
    <Field label="메모" description="@로 사람을, #로 채널을 부릅니다"><S.Mentions prefix={["@", "#"]} options={{ "@": mentionPeople, "#": [{ value: "배포" }] }} limit={200} /></Field>,
    <S.Mentions aria-label="찾기" loadOptions={async () => []} emptyLabel={null} disabled />,
  ],
} satisfies Record<string, ReactElement[]>);
