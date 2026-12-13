import { useState, type ReactNode } from "react";
import { BottomNav } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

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

const controls = {
  count: ctl.radio(tr("항목 수", "Items"), ["3", "4", "5"], "5"),
  badge: ctl.number(tr("알림 배지", "Alerts badge"), 3, { min: 0, max: 120, step: 1, description: tr("0이면 없음, 99를 넘으면 99+.", "0 shows nothing; above 99, 99+.") }),
  disabled: ctl.bool(tr("비활성 항목", "Disabled item"), false),
  rtl: rtlControl,
};

/** A phone-sized frame: the bar is fixed, and a transformed box is what "fixed" is relative to. */
function Phone({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: "relative", width: 360, maxWidth: "100%", height: 320, overflow: "hidden", transform: "translateZ(0)", borderRadius: 16, boxShadow: "0 0 0 1px var(--color-line)", background: "var(--color-bg)" }}>
      <div style={{ padding: 16, color: "var(--color-text-hint)", fontSize: "var(--text-sm)" }}>{tr("오늘 주문 24건 · 출고 대기 3건", "24 orders today · 3 to ship")}</div>
      {children}
    </div>
  );
}

function Demo({ count, badge, disabled }: { count: string; badge: number; disabled: boolean }) {
  const [tab, setTab] = useState("home");
  const n = Number(count);
  const items = [
    <BottomNav.Item key="home" icon={icons.home} label={tr("홈", "Home")} value="home" />,
    <BottomNav.Item key="orders" icon={icons.orders} label={tr("주문", "Orders")} value="orders" disabled={disabled} />,
    <BottomNav.Item key="alerts" icon={icons.alerts} label={tr("알림", "Alerts")} value="alerts" badge={badge} />,
    <BottomNav.Item key="stats" icon={icons.stats} label={tr("통계", "Stats")} value="stats" />,
    <BottomNav.Item key="me" icon={icons.me} label={tr("내 정보", "Me")} value="me" badge />,
  ];
  return (
    <Phone>
      <BottomNav hideAbove={false} value={tab} onValueChange={setTab}>
        {n === 3 ? [items[0], items[2], items[4]] : n === 4 ? items.slice(0, 3).concat(items[4]!) : items}
      </BottomNav>
    </Phone>
  );
}

export default function BottomNavPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("문서에서는 폰 틀 안에 보이도록 hideAbove={false}로 둡니다. 실제로는 900px 이하에서만 보입니다.", "Here it shows inside a phone frame with hideAbove={false}; in an app it shows at 900px and below.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Demo count={v.count} badge={v.badge} disabled={v.disabled} />
          </Dir>
        )}
        code={(v) =>
          snippet(["BottomNav"], dirCode(v.rtl, jsx("BottomNav", { value: raw("tab"), onValueChange: raw("setTab") }, [
            jsx("BottomNav.Item", { icon: raw("<HomeIcon />"), label: tr("홈", "Home"), value: "home" }),
            v.count !== "3" ? jsx("BottomNav.Item", { icon: raw("<OrdersIcon />"), label: tr("주문", "Orders"), value: "orders", disabled: v.disabled || undefined }) : null,
            jsx("BottomNav.Item", { icon: raw("<BellIcon />"), label: tr("알림", "Alerts"), value: "alerts", badge: v.badge ? raw(String(v.badge)) : undefined }),
            v.count === "5" ? jsx("BottomNav.Item", { icon: raw("<ChartIcon />"), label: tr("통계", "Stats"), value: "stats" }) : null,
            jsx("BottomNav.Item", { icon: raw("<UserIcon />"), label: tr("내 정보", "Me"), value: "me", badge: true }),
          ])))
        }
      />

      <Examples>
        <Example
          title={tr("라우터 링크", "Router links")}
          description={tr("href를 주면 링크가 됩니다. renderLink로 라우터의 Link를 쓰고(AppShell 안에서는 AppShell의 renderLink를 그대로 씀), 지금 페이지는 current로 표시합니다.", "With href an item is a link. renderLink renders the router's Link (inside an AppShell, the shell's is used); mark the page you're on with current.")}
          code={`<BottomNav renderLink={(props) => <Link {...props} to={props.href} />} hideOnScroll>
  <BottomNav.Item icon={<HomeIcon />} label="${tr("홈", "Home")}" href="/" current={pathname === "/"} />
  <BottomNav.Item icon={<OrdersIcon />} label="${tr("주문", "Orders")}" href="/orders" current={pathname.startsWith("/orders")} badge={24} />
  <BottomNav.Item icon={<UserIcon />} label="${tr("내 정보", "Me")}" href="/me" current={pathname === "/me"} />
</BottomNav>

/* ${tr("페이지가 막대에 가리지 않게", "Keep the page clear of the bar")} */
main { padding-bottom: var(--bottomnav-space, 0px); }`}
        >
          <Phone>
            <BottomNav hideAbove={false} aria-label={tr("예시 메뉴", "Example menu")}>
              <BottomNav.Item icon={icons.home} label={tr("홈", "Home")} href="#bottomnav" current />
              <BottomNav.Item icon={icons.orders} label={tr("주문", "Orders")} href="#bottomnav" badge={24} />
              <BottomNav.Item icon={icons.me} label={tr("내 정보", "Me")} href="#bottomnav" />
            </BottomNav>
          </Phone>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="BottomNav"
          note={tr("네이티브 속성은 <nav>로 갑니다. 화면 아래에 붙고(안전 영역 포함), 보이는 동안 높이를 :root의 --bottomnav-space로 알립니다. 붙어 있는 SaveBar와 토스트는 그 위에 섭니다.", "Native attributes go to the <nav>. It's fixed to the bottom (safe area included) and, while shown, reports its height as --bottomnav-space on :root; a docked SaveBar and the toasts stand above it.")}
          rows={[
            { name: "value / defaultValue", type: "string", description: tr("지금 항목의 value(current가 없는 항목에 씀).", "The current item's value (for items without current).") },
            { name: "onValueChange", type: "(value: string) => void", description: tr("value가 있는 항목을 누를 때.", "When an item with a value is pressed.") },
            { name: "hideAbove", type: "number | false", default: "900", description: tr("이 폭(px)을 넘으면 숨깁니다. AppShell의 폰 기준과 같습니다. false면 늘 보임.", "Hidden above this width in px (AppShell's phone width). false: always shown.") },
            { name: "hideOnScroll", type: "boolean", default: "false", description: tr("아래로 스크롤하면 숨고 위로 올리면 돌아옵니다. 동작 줄이기에서는 바로. 포커스가 오면 나타납니다.", "Hides while scrolling down, back when scrolling up (at once with reduced motion); focus brings it back.") },
            { name: "renderLink", type: "(props) => ReactElement", description: tr("링크 렌더러. 없으면 AppShell의 것, 그것도 없으면 <a>.", "Renders links. Default: the AppShell's, else an <a>.") },
            { name: "aria-label", type: "string", default: tr('"하단 메뉴"', '"Main"'), description: tr("랜드마크 이름.", "The landmark's name.") },
          ]}
        />
        <PropsTable
          title="BottomNav.Item"
          rows={[
            { name: "label", type: "ReactNode", required: true, description: tr("아이콘 아래 글자.", "The text under the icon.") },
            { name: "icon", type: "ReactNode", required: true, description: tr("<svg> 아이콘.", "An <svg> icon.") },
            { name: "href", type: "string", description: tr("링크로 렌더링.", "Renders a link.") },
            { name: "value", type: "string", description: tr("누르면 막대의 onValueChange로.", "Pressing it calls the bar's onValueChange.") },
            { name: "current", type: "boolean", description: tr("지금 페이지(aria-current=\"page\"). 막대의 value보다 우선.", "The page you're on (aria-current=\"page\"); wins over the bar's value.") },
            { name: "badge", type: "number | true", description: tr("아이콘 위 개수(99+까지), true면 점. 개수는 라벨 뒤에 읽힙니다.", "A count on the icon (up to 99+), true for a dot. The count is read after the label.") },
            { name: "onSelect", type: "(event) => void", description: tr("누를 때.", "When pressed.") },
            { name: "disabled", type: "boolean", default: "false", description: tr("누를 수 없음.", "Can't be pressed.") },
          ]}
        />
      </Props>
    </>
  );
}
