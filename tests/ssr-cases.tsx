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
