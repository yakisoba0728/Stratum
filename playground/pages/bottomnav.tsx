import { useState } from "react";
import { BottomNav } from "../../src/react/bottomnav";
import { Button } from "../../src/react/button";
import { SaveBar } from "../../src/react/form";
import { Toaster, toast } from "../../src/react/toast";

export const title = "BottomNav";

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const icons = {
  home: svg("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"),
  orders: svg("M6 2h12l2 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zM4 6h16M9 10a3 3 0 0 0 6 0"),
  alerts: svg("M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"),
  stats: svg("M4 20V10M10 20V4M16 20v-7M22 20H2"),
  me: svg("M20 21a8 8 0 1 0-16 0M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8"),
};

const orders = Array.from({ length: 24 }, (_, i) => ({ id: 1040 + i, who: ["김하늘", "이도윤", "박서연", "최유나"][i % 4]!, total: 12000 + ((i * 7919) % 90000) }));

export default function BottomNavPage() {
  const [tab, setTab] = useState("orders");
  const [alerts, setAlerts] = useState(3);
  const [hide, setHide] = useState(true);
  const [dirty, setDirty] = useState(0);

  return (
    <div className="grid max-w-xl gap-6" style={{ paddingBottom: "calc(var(--bottomnav-space, 0px) + 24px)" }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">BottomNav</h1>
        <p className="text-text-hint">운영 대시보드의 폰 하단 탭입니다. 이 페이지는 데모를 위해 모든 폭에서 보이게(hideAbove=false) 했습니다. 아래로 스크롤하면 숨고, 위로 올리면 돌아옵니다.</p>
      </header>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" data-testid="bn-toast" onClick={() => toast("주문 #1042를 출고했습니다.", { tone: "success" })}>토스트 띄우기</Button>
        <Button size="sm" variant="secondary" data-testid="bn-dirty" onClick={() => setDirty((d) => (d ? 0 : 2))}>{dirty ? "변경 되돌리기" : "설정 바꾸기(저장 막대)"}</Button>
        <Button size="sm" variant="secondary" data-testid="bn-alert" onClick={() => setAlerts((n) => n + 1)}>알림 하나 더</Button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} data-testid="bn-hide" /> 스크롤하면 숨기기
        </label>
      </div>
      <p className="text-sm text-text-hint">지금 탭: <output data-testid="bn-tab">{tab}</output></p>

      <section className="grid gap-2 rounded-lg bg-surface p-4 ring" aria-labelledby="h-orders">
        <h2 id="h-orders" className="text-base font-semibold">오늘 주문</h2>
        <ul className="grid gap-1" style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {orders.map((o) => (
            <li key={o.id} className="flex justify-between text-sm" style={{ padding: "10px 0", borderBottom: "1px solid var(--color-line)" }}>
              <span>#{o.id} · {o.who}</span>
              <span className="tabular-nums">{o.total.toLocaleString("ko-KR")}원</span>
            </li>
          ))}
        </ul>
      </section>

      <form id="bn-settings" onSubmit={(e) => e.preventDefault()}>
        <SaveBar count={dirty} onSave={() => setDirty(0)} onRevert={() => setDirty(0)} form="bn-settings" warnOnUnload={false} data-testid="bn-savebar" />
      </form>
      <Toaster />

      <BottomNav aria-label="운영 메뉴" value={tab} onValueChange={setTab} hideAbove={false} hideOnScroll={hide} data-testid="bottomnav">
        <BottomNav.Item icon={icons.home} label="홈" value="home" />
        <BottomNav.Item icon={icons.orders} label="주문" value="orders" badge={orders.length} />
        <BottomNav.Item icon={icons.alerts} label="알림" value="alerts" badge={alerts} onSelect={() => setAlerts(0)} />
        <BottomNav.Item icon={icons.stats} label="통계" value="stats" disabled />
        <BottomNav.Item icon={icons.me} label="내 정보" href="#bottomnav" badge />
      </BottomNav>
    </div>
  );
}
