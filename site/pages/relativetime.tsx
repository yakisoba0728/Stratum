import { useMemo, useState } from "react";
import { Avatar, Badge, Button, RelativeTime, formatAbsolute, formatRelative, type RelativeTimeProps } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const OFFSETS = [
  { value: "0", label: tr("지금", "Now") },
  { value: String(-3 * MIN), label: tr("3분 전", "3 minutes ago") },
  { value: String(-5 * HOUR), label: tr("5시간 전", "5 hours ago") },
  { value: String(-DAY - 2 * HOUR), label: tr("하루 전", "A day ago") },
  { value: String(-9 * DAY), label: tr("9일 전", "9 days ago") },
  { value: String(-75 * DAY), label: tr("75일 전", "75 days ago") },
  { value: String(-400 * DAY), label: tr("400일 전", "400 days ago") },
  { value: String(2 * HOUR), label: tr("2시간 후", "In 2 hours") },
  { value: String(3 * DAY), label: tr("3일 후", "In 3 days") },
] as const;

/** The locale RelativeTime uses on this site without a prop (it follows <html lang>). */
const PAGE_LOCALE = tr("ko-KR", "en-US");

const controls = {
  offset: ctl.select(tr("date (지금으로부터)", "date (from now)"), OFFSETS, "0"),
  numeric: ctl.radio("numeric", ["auto", "always"], "auto"),
  threshold: ctl.select("threshold", [{ value: "none", label: tr("없음", "None") }, { value: "7d", label: tr("7일 (7 * 86400000)", "7 days (7 * 86400000)") }, { value: "30d", label: tr("30일", "30 days") }], "none"),
  locale: ctl.select("locale", [{ value: "ko-KR", label: "ko-KR" }, { value: "en-US", label: "en-US" }, { value: "ja-JP", label: "ja-JP" }], PAGE_LOCALE),
  justNow: ctl.text("justNow", "", { placeholder: tr("기본: 방금", "Default: now") }),
  live: ctl.bool("live", true),
};

const THRESH = { none: undefined, "7d": 7 * DAY, "30d": 30 * DAY } as const;

const activity = tr([
  { who: "김하늘", what: "‘가격 페이지 문구’에 댓글을 남겼습니다", ago: 40 * 1000 },
  { who: "이도윤", what: "시안_v3.fig를 올렸습니다", ago: 12 * MIN },
  { who: "박서준", what: "‘결제 흐름 정리’를 완료로 바꿨습니다", ago: 3 * HOUR },
  { who: "최유나", what: "팀에 들어왔습니다", ago: DAY + 3 * HOUR },
  { who: "정민재", what: "12월 청구서를 내려받았습니다", ago: 12 * DAY },
], [
  { who: "Avery Chen", what: "commented on “Pricing page copy”", ago: 40 * 1000 },
  { who: "Jordan Lee", what: "uploaded mockup_v3.fig", ago: 12 * MIN },
  { who: "Sam Patel", what: "marked “Tidy up the checkout flow” as done", ago: 3 * HOUR },
  { who: "Maya Brooks", what: "joined the team", ago: DAY + 3 * HOUR },
  { who: "Leo Garcia", what: "downloaded the December invoice", ago: 12 * DAY },
]);

/** A RelativeTime whose moment is fixed when it mounts (offset from then), so re-renders don't move it. */
function FixedTime({ offset, ...rest }: { offset: number } & Omit<RelativeTimeProps, "date">) {
  const [date] = useState(() => Date.now() + offset);
  return <RelativeTime date={date} {...rest} />;
}

function Activity() {
  // The moments are fixed once (as data from a server would be); the text keeps up on its own.
  const [base] = useState(() => Date.now());
  return (
    <ul className="grid w-full max-w-md gap-3">
      {activity.map((a) => (
        <li key={a.who} className="flex items-start gap-3">
          <Avatar name={a.who} size="sm" aria-hidden />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-medium">{a.who}</span>{tr(" 님이 ", " ")}{a.what}
            <br />
            <RelativeTime date={base - a.ago} className="text-xs text-text-hint" threshold={7 * DAY} />
          </p>
        </li>
      ))}
    </ul>
  );
}

function Helpers() {
  const [at, setAt] = useState(() => Date.now() - 2 * HOUR);
  const rows = useMemo(() => tr([
    ["formatRelative(at)", formatRelative(at)],
    ["formatRelative(at, Date.now(), \"en-US\")", formatRelative(at, Date.now(), "en-US")],
    ["formatAbsolute(at)", formatAbsolute(at)],
    ["formatAbsolute(at, \"ko-KR\", { dateStyle: \"medium\" })", formatAbsolute(at, "ko-KR", { dateStyle: "medium" })],
  ], [
    ["formatRelative(at, Date.now(), \"en-US\")", formatRelative(at, Date.now(), "en-US")],
    ["formatRelative(at)", formatRelative(at)],
    ["formatAbsolute(at, \"en-US\")", formatAbsolute(at, "en-US")],
    ["formatAbsolute(at, \"en-US\", { dateStyle: \"medium\" })", formatAbsolute(at, "en-US", { dateStyle: "medium" })],
  ]), [at]);
  return (
    <div className="grid w-full max-w-lg gap-3">
      <dl className="grid gap-2">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-0.5">
            <dt className="font-mono text-xs text-text-hint wrap-anywhere">{k}</dt>
            <dd className="text-sm">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setAt((t) => t - DAY)}>{tr("하루 앞으로", "One day earlier")}</Button>
        <Button size="sm" variant="transparent" onClick={() => setAt(Date.now() - 2 * HOUR)}>{tr("되돌리기", "Reset")}</Button>
      </div>
    </div>
  );
}

export default function RelativeTimePage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => {
          const offset = Number(v.offset);
          return (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <Badge>{tr("배포", "Deploy")}</Badge>
              <span>{tr("마지막 배포:", "Last deployed:")}</span>
              <FixedTime
                key={v.offset}
                offset={offset}
                numeric={unless(v.numeric, "auto")}
                threshold={THRESH[v.threshold]}
                locale={v.locale}
                justNow={v.justNow || undefined}
                live={v.live}
                className="font-medium"
              />
            </p>
          );
        }}
        code={(v) => {
          const offset = Number(v.offset);
          const date = offset === 0 ? raw("deployedAt") : raw(`Date.now() ${offset < 0 ? "-" : "+"} ${Math.abs(offset)}`);
          return snippet(["RelativeTime"], jsx("RelativeTime", {
            date,
            numeric: unless(v.numeric, "auto"),
            threshold: v.threshold === "none" ? undefined : raw(v.threshold === "7d" ? "7 * 24 * 60 * 60 * 1000" : "30 * 24 * 60 * 60 * 1000"),
            locale: v.locale === PAGE_LOCALE ? undefined : v.locale,
            justNow: v.justNow || undefined,
            live: v.live ? undefined : raw("false"),
          }));
        }}
      />

      <Examples>
        <Example
          title={tr("활동 피드", "Activity feed")}
          description={tr("7일이 지난 항목은 threshold로 날짜를 보입니다.", "With threshold, items older than 7 days show a date.")}
          code={`<ul className="grid gap-3">
  {activity.map((a) => (
    <li key={a.id} className="flex items-start gap-3">
      <Avatar name={a.who} size="sm" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-medium">{a.who}</span>${tr(" 님이 ", " ")}{a.what}
        <br />
        <RelativeTime date={a.at} threshold={7 * 24 * 60 * 60 * 1000} className="text-xs text-text-hint" />
      </p>
    </li>
  ))}
</ul>`}
        >
          <Activity />
        </Example>

        <Example
          title={tr("서버에서도 부르는 함수", "Functions for the server too")}
          description={tr("React 없는 순수 함수라 서버에서도 부를 수 있습니다.", "Pure functions with no React, so you can call them on the server. Their locale defaults to \"ko-KR\"; pass one to change it.")}
          code={tr(`import { formatAbsolute, formatRelative } from "@yakihyuk0728/stratum-ui";

formatRelative(at);                          // "2시간 전"
formatRelative(at, Date.now(), "en-US");     // "2 hours ago"
formatAbsolute(at);                          // "2026년 11월 30일 월요일 오후 1:04"
formatAbsolute(at, "ko-KR", { dateStyle: "medium" }); // "2026. 11. 30."`, `import { formatAbsolute, formatRelative } from "@yakihyuk0728/stratum-ui";

formatRelative(at, Date.now(), "en-US");     // "2 hours ago"
formatRelative(at);                          // "2시간 전" (locale defaults to "ko-KR")
formatAbsolute(at, "en-US");                 // "Monday, November 30, 2026 at 1:04 PM"
formatAbsolute(at, "en-US", { dateStyle: "medium" }); // "Nov 30, 2026"`)}
        >
          <Helpers />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="RelativeTime"
          note={tr("<time datetime>으로 그립니다. title이 없으면 전체 날짜가 제목이 됩니다.", "Renders a <time datetime>. Without a title, the full date becomes its title.")}
          rows={[
            { name: "date", type: "Date | string | number", required: true, description: tr("가리키는 순간. ISO 문자열이나 epoch ms도 됩니다.", "The moment it refers to. An ISO string or epoch ms works too.") },
            { name: "numeric", type: '"auto" | "always"', default: '"auto"', description: tr("auto는 달력상 맞을 때만 어제·지난주·작년, 아니면 숫자. 주는 Calendar처럼 locale의 첫 요일부터 셉니다(ko-KR·en-US는 일요일, en-GB·de-DE는 월요일). always는 늘 숫자.", "auto says “yesterday”, “last week” or “last year” only when the calendar agrees, and numbers otherwise. Weeks start on the locale’s first day, as in Calendar (Sunday in ko-KR and en-US, Monday in en-GB and de-DE). always always uses numbers.") },
            { name: "threshold", type: "number", description: tr("이만큼(ms, 앞뒤 모두) 떨어지면 날짜로 보입니다.", "Beyond this distance (ms, past or future), shows a date instead.") },
            { name: "format", type: "Intl.DateTimeFormatOptions", default: '{ dateStyle: "medium" }', description: tr("threshold를 넘었을 때 날짜 형식.", "The date format past the threshold.") },
            { name: "timeZone", type: "string", description: tr("날짜 표시와 auto 낱말이 따르는 달력의 시간대. 기본은 브라우저.", "The time zone for the date and the auto words' calendar. The browser's by default.") },
            { name: "justNow", type: "string", default: tr('"방금"', '"now"'), description: tr("45초 안쪽 과거의 문구. 한국어가 아니면 그 언어의 \"지금\".", "The text for under 45 seconds ago. The locale's word for “now” (\"방금\" in Korean).") },
            { name: "locale", type: "string", default: tr('LocaleProvider → <html lang> → "ko-KR"', 'LocaleProvider → <html lang> → "ko-KR"'), description: tr("날짜를 쓰는 로캘.", "The locale to format in.") },
            { name: "now", type: "Date | string | number", description: tr("서버 렌더 시각. 없으면 하이드레이션 전까지 날짜(UTC)를 보입니다.", "The server render time. Without it, shows the date (UTC) until hydration.") },
            { name: "live", type: "boolean", default: "true", description: tr("마운트된 동안 문구를 갱신합니다. 타이머는 하나를 나눠 씁니다.", "Keeps the text current while mounted, on one shared timer.") },
          ]}
        />
        <PropsTable
          title="formatRelative · formatAbsolute"
          rows={[
            { name: "formatRelative", type: "(date: DateInput, now?: DateInput, locale?: string, options?: FormatRelativeOptions) => string", default: 'now = Date.now(), locale = "ko-KR"', description: tr("\"3분 전\" 같은 문구. 단위는 흐른 시간으로 정합니다. 잘못된 날짜는 \"\".", "Text like \"3 minutes ago\", in a unit picked from the elapsed time. \"\" for an invalid date.") },
            { name: "formatAbsolute", type: "(date: DateInput, locale?: string, format?: Intl.DateTimeFormatOptions, timeZone?: string) => string", default: '{ dateStyle: "full", timeStyle: "short" }', description: tr("전체 날짜와 시간. 잘못된 날짜는 \"\".", "The full date and time. \"\" for an invalid date.") },
          ]}
        />
      </Props>
    </>
  );
}
