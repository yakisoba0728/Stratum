import { useState, type ReactNode } from "react";
import { Button } from "../../src/react";
import { SegmentedControl, Tabs } from "../../src/react/tabs";

export const title = "Tabs";

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const Home = () => icon(<><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9v12h14V9" /></>);
const Pulse = () => icon(<path d="M3 12h4l3-8 4 16 3-8h4" />);
const Users = () => icon(<><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0" /><path d="M16 4a4 4 0 0 1 0 8" /><path d="M22 21a7 7 0 0 0-4-6.3" /></>);
const Gear = () => icon(<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>);
const Archive = () => icon(<><rect x="3" y="4" width="18" height="4" rx="1" /><path d="M5 8v12h14V8" /><path d="M10 12h4" /></>);

const card = "min-w-0 overflow-hidden rounded-lg bg-surface shadow-[0_0_0_1px_var(--color-line)]";
const row = "flex items-center gap-3 border-b border-line px-6 py-3 last:border-b-0";

const activity = [
  ["김하늘", "디자인 시안 v3를 올렸습니다", "3분 전"],
  ["이준", "결제 실패 알림 2건을 확인했습니다", "12분 전"],
  ["박서연", "11월 일정에 회고를 추가했습니다", "1시간 전"],
  ["최민", "보고서.pdf 파일을 공유했습니다", "어제"],
  ["정다은", "알림 설정을 바꿨습니다", "어제"],
  ["한결", "새 프로젝트를 만들었습니다", "11월 20일"],
];

function PageTabs() {
  const [members, setMembers] = useState(12);
  return (
    <section className={card} aria-labelledby="proj-h">
      <Tabs defaultValue="overview">
        <div className="grid gap-3 px-6 pt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id="proj-h" className="text-title font-semibold">봄 캠페인</h2>
            <Button size="sm" variant="secondary" data-testid="invite" onClick={() => setMembers((n) => n + 1)}>팀원 초대</Button>
          </div>
          <Tabs.List aria-label="봄 캠페인" data-testid="page-tabs">
            <Tabs.Tab value="overview" icon={<Home />}>개요</Tabs.Tab>
            <Tabs.Tab value="activity" icon={<Pulse />}>활동</Tabs.Tab>
            <Tabs.Tab value="members" icon={<Users />} badge={members}>팀원</Tabs.Tab>
            <Tabs.Tab value="settings" icon={<Gear />}>설정</Tabs.Tab>
            <Tabs.Tab value="archive" icon={<Archive />} disabled>보관함</Tabs.Tab>
          </Tabs.List>
        </div>
        <Tabs.Panels data-testid="page-frame">
          <Tabs.Panel value="overview" className="grid grid-cols-3 gap-3 p-6 max-[560px]:grid-cols-1">
            {[["진행률", "68%"], ["남은 일", "14개"], ["마감", "12월 5일"]].map(([k, v]) => (
              <div key={k} className="grid gap-1 rounded-md bg-surface-1 p-3">
                <span className="text-sm text-text-hint">{k}</span>
                <b className="text-title font-semibold">{v}</b>
              </div>
            ))}
          </Tabs.Panel>
          <Tabs.Panel value="activity" className="py-2">
            {activity.map(([who, what, when]) => (
              <div key={what} className={row}><b className="font-medium">{who}</b><span className="flex-1 text-text-hint">{what}</span><span className="text-sm text-text-hint">{when}</span></div>
            ))}
          </Tabs.Panel>
          <Tabs.Panel value="members" className="py-2">
            {["김하늘 · 디자이너", "이준 · 개발자", "박서연 · 기획자", `외 ${members - 3}명`].map((m) => (
              <div key={m} className={row}>{m}</div>
            ))}
          </Tabs.Panel>
          <Tabs.Panel value="settings" className="grid gap-2 p-6">
            <div className="rounded-md bg-surface-1 p-3">알림: 멘션과 마감 하루 전</div>
            <div className="rounded-md bg-surface-1 p-3">공개 범위: 팀원만</div>
          </Tabs.Panel>
          <Tabs.Panel value="archive" className="p-6">보관된 항목이 없습니다.</Tabs.Panel>
        </Tabs.Panels>
      </Tabs>
    </section>
  );
}

// A fixed number of bars: changing the range only changes their heights, so nothing jumps.
const ranges = {
  day: { label: ["0시", "지금"], data: [3, 5, 2, 8, 12, 9, 14, 11, 7, 10, 13, 6] },
  week: { label: ["7일 전", "오늘"], data: [40, 52, 38, 61, 70, 66, 48, 59, 72, 64, 55, 68] },
  month: { label: ["30일 전", "오늘"], data: [210, 180, 260, 240, 300, 280, 320, 290, 350, 330, 310, 370] },
};
type Range = keyof typeof ranges;

function PaymentsChart() {
  const [range, setRange] = useState<Range>("week");
  const { data, label } = ranges[range];
  const max = Math.max(...data), sum = data.reduce((a, b) => a + b, 0);
  return (
    <section className={card} aria-labelledby="pay-h">
      <div className="flex items-center justify-between gap-3 px-6 pt-4">
        <h2 id="pay-h" className="font-semibold">결제 건수</h2>
        <SegmentedControl
          aria-label="기간"
          data-testid="range"
          value={range}
          onValueChange={(v) => setRange(v as Range)}
          options={[{ value: "day", label: "일" }, { value: "week", label: "주" }, { value: "month", label: "월" }]}
        />
      </div>
      <p className="px-6 pt-3"><b className="text-display font-semibold tabular-nums" data-testid="total">{sum.toLocaleString()}</b> <span className="text-text-hint">건</span></p>
      <div className="mx-6 mt-4 flex h-32 items-end gap-1" data-testid="chart" aria-hidden>
        {data.map((v, k) => (
          <i key={k} className="flex-1 rounded-t-[3px] bg-accent-soft transition-[height] duration-[420ms] ease-out" style={{ height: `${Math.max(4, (v / max) * 124)}px`, transitionDelay: `${k * 14}ms` }} />
        ))}
      </div>
      <div className="flex justify-between px-6 pt-2 pb-5 text-xs text-text-hint"><span>{label[0]}</span><span>{label[1]}</span></div>
    </section>
  );
}

const sections = ["일반", "알림", "결제", "보안", "연동", "파일", "일정", "언어", "접근성", "고급"];

function OverflowTabs() {
  return (
    <section className={`${card} max-w-[340px]`} aria-labelledby="set-h">
      <Tabs defaultValue="일반">
        <div className="grid gap-2 px-4 pt-4">
          <h2 id="set-h" className="font-semibold">워크스페이스 설정</h2>
          <Tabs.List aria-label="워크스페이스 설정" data-testid="overflow-tabs">
            {sections.map((s) => <Tabs.Tab key={s} value={s}>{s}</Tabs.Tab>)}
          </Tabs.List>
        </div>
        <Tabs.Panels>
          {sections.map((s, i) => (
            <Tabs.Panel key={s} value={s} className="grid gap-2 p-4">
              {Array.from({ length: 1 + (i % 4) }, (_, k) => (
                <div key={k} className="rounded-md bg-surface-1 px-3 py-2 text-sm">{s} 항목 {k + 1}</div>
              ))}
            </Tabs.Panel>
          ))}
        </Tabs.Panels>
      </Tabs>
    </section>
  );
}

const notices = [
  { text: "새 댓글: 시안이 좋아요", unread: true, mention: true },
  { text: "결제가 완료되었습니다", unread: true, mention: false },
  { text: "파일 3개가 업로드되었습니다", unread: false, mention: false },
  { text: "@나 내일 회의 시간 확인 부탁해요", unread: false, mention: true },
];

function MobileExample() {
  const [filter, setFilter] = useState("all");
  const shown = notices.filter((n) => filter === "all" || (filter === "unread" ? n.unread : n.mention));
  return (
    <section className={`${card} w-[320px] max-w-full`} aria-labelledby="m-h">
      <Tabs defaultValue="inbox">
        <div className="grid gap-3 p-4">
          <h2 id="m-h" className="font-semibold">모바일 폭 (320px)</h2>
          <SegmentedControl aria-label="보기" data-testid="view-seg" className="w-full" options={[{ value: "inbox", label: "받은 알림" }, { value: "calendar", label: "일정" }, { value: "files", label: "파일" }]} />
        </div>
        <Tabs.Panels>
          <Tabs.Panel value="inbox" className="grid gap-2 px-4 pb-4">
            <SegmentedControl size="sm" aria-label="알림 필터" data-testid="filter-seg" value={filter} onValueChange={setFilter} options={[{ value: "all", label: "전체" }, { value: "unread", label: "읽지 않음" }, { value: "mention", label: "멘션" }]} />
            <ul className="grid gap-1" data-testid="notices">
              {shown.map((n) => <li key={n.text} className="rounded-md bg-surface-1 px-3 py-2 text-sm">{n.text}</li>)}
            </ul>
          </Tabs.Panel>
          <Tabs.Panel value="calendar" className="grid gap-2 px-4 pb-4">
            <div className="rounded-md bg-surface-1 px-3 py-2 text-sm">오늘 15:00 · 주간 회고</div>
          </Tabs.Panel>
          <Tabs.Panel value="files" className="grid gap-2 px-4 pb-4">
            <div className="rounded-md bg-surface-1 px-3 py-2 text-sm">보고서.pdf</div>
            <div className="rounded-md bg-surface-1 px-3 py-2 text-sm">시안_v3.png</div>
          </Tabs.Panel>
        </Tabs.Panels>
      </Tabs>
    </section>
  );
}

export default function TabsPage() {
  return (
    <div className="grid max-w-[880px] gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Tabs</h1>
        <p className="text-text-hint">탭을 누르거나 탭 줄에서 ←·→·Home·End를 눌러 보세요. 밑줄이 감속하며 자리 잡고, 내용은 움직인 방향에서 들어오며 틀의 높이가 따라갑니다.</p>
      </header>
      <PageTabs />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,340px)] items-start gap-4 max-[760px]:grid-cols-1">
        <PaymentsChart />
        <OverflowTabs />
      </div>
      <MobileExample />
    </div>
  );
}
