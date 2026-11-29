import { useMemo, useState } from "react";
import { Avatar, Badge, Button, RelativeTime, formatAbsolute, formatRelative, type RelativeTimeProps } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const OFFSETS = [
  { value: "0", label: "지금" },
  { value: String(-3 * MIN), label: "3분 전" },
  { value: String(-5 * HOUR), label: "5시간 전" },
  { value: String(-DAY - 2 * HOUR), label: "하루 전" },
  { value: String(-9 * DAY), label: "9일 전" },
  { value: String(-75 * DAY), label: "75일 전" },
  { value: String(-400 * DAY), label: "400일 전" },
  { value: String(2 * HOUR), label: "2시간 후" },
  { value: String(3 * DAY), label: "3일 후" },
] as const;

const controls = {
  offset: ctl.select("date (지금으로부터)", OFFSETS, "0"),
  numeric: ctl.radio("numeric", ["auto", "always"], "auto"),
  threshold: ctl.select("threshold", [{ value: "none", label: "없음" }, { value: "7d", label: "7일 (7 * 86400000)" }, { value: "30d", label: "30일" }], "none"),
  locale: ctl.select("locale", [{ value: "ko-KR", label: "ko-KR" }, { value: "en-US", label: "en-US" }, { value: "ja-JP", label: "ja-JP" }], "ko-KR"),
  justNow: ctl.text("justNow", "", { placeholder: "기본: 방금" }),
  live: ctl.bool("live", true),
};

const THRESH = { none: undefined, "7d": 7 * DAY, "30d": 30 * DAY } as const;

const activity = [
  { who: "김하늘", what: "‘가격 페이지 문구’에 댓글을 남겼습니다", ago: 40 * 1000 },
  { who: "이도윤", what: "시안_v3.fig를 올렸습니다", ago: 12 * MIN },
  { who: "박서준", what: "‘결제 흐름 정리’를 완료로 바꿨습니다", ago: 3 * HOUR },
  { who: "최유나", what: "팀에 들어왔습니다", ago: DAY + 3 * HOUR },
  { who: "정민재", what: "12월 청구서를 내려받았습니다", ago: 12 * DAY },
];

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
            <span className="font-medium">{a.who}</span> 님이 {a.what}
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
  const rows = useMemo(() => [
    ["formatRelative(at)", formatRelative(at)],
    ["formatRelative(at, Date.now(), \"en-US\")", formatRelative(at, Date.now(), "en-US")],
    ["formatAbsolute(at)", formatAbsolute(at)],
    ["formatAbsolute(at, \"ko-KR\", { dateStyle: \"medium\" })", formatAbsolute(at, "ko-KR", { dateStyle: "medium" })],
  ], [at]);
  return (
    <div className="grid w-full max-w-lg gap-3">
      <dl className="grid gap-2">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-0.5">
            <dt className="font-mono text-xs text-text-hint break-words">{k}</dt>
            <dd className="text-sm">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setAt((t) => t - DAY)}>하루 앞으로</Button>
        <Button size="sm" variant="transparent" onClick={() => setAt(Date.now() - 2 * HOUR)}>되돌리기</Button>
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
              <Badge>배포</Badge>
              <span>마지막 배포:</span>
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
            locale: v.locale === "ko-KR" ? undefined : v.locale,
            justNow: v.justNow || undefined,
            live: v.live ? undefined : raw("false"),
          }));
        }}
      />

      <Examples>
        <Example
          title="활동 피드"
          description="모든 RelativeTime이 타이머 하나를 나눠 씁니다. 7일을 넘은 항목은 threshold로 날짜를 보입니다. 포인터를 올리면 제목에 전체 날짜."
          code={`<ul className="grid gap-3">
  {activity.map((a) => (
    <li key={a.id} className="flex items-start gap-3">
      <Avatar name={a.who} size="sm" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-medium">{a.who}</span> 님이 {a.what}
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
          title="서버에서도 부르는 함수"
          description="formatRelative·formatAbsolute는 React도 DOM도 없는 순수 함수라 서버 컴포넌트, 메일 본문, CSV에도 씁니다."
          code={`import { formatAbsolute, formatRelative } from "@yakihyuk0728/stratum-ui";

formatRelative(at);                          // "2시간 전"
formatRelative(at, Date.now(), "en-US");     // "2 hours ago"
formatAbsolute(at);                          // "2026년 11월 30일 월요일 오후 1:04"
formatAbsolute(at, "ko-KR", { dateStyle: "medium" }); // "2026. 11. 30."`}
        >
          <Helpers />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="RelativeTime"
          note="<time datetime>으로 그리며 네이티브 속성을 받습니다. title이 없으면 전체 날짜·시간이 제목이 됩니다."
          rows={[
            { name: "date", type: "Date | string | number", required: true, description: "가리키는 순간: Date, ISO 문자열, epoch ms." },
            { name: "numeric", type: '"auto" | "always"', default: '"auto"', description: "auto는 어제·지난주·작년, always는 1일 전·1주 전·1년 전." },
            { name: "threshold", type: "number", description: "이만큼(ms, 앞뒤 모두) 떨어지면 상대 시간 대신 날짜를 보입니다." },
            { name: "format", type: "Intl.DateTimeFormatOptions", default: '{ dateStyle: "medium" }', description: "threshold를 넘었을 때 날짜 형식." },
            { name: "timeZone", type: "string", description: "날짜 표시의 시간대(상대 시간은 시간대와 무관)." },
            { name: "justNow", type: "string", default: '"방금"', description: "45초 안쪽의 과거를 뭐라고 할지. 한국어가 아니면 그 언어의 \"지금\"." },
            { name: "locale", type: "string", description: "기본은 <html lang>, 없으면 \"ko-KR\"." },
            { name: "now", type: "Date | string | number", description: "서버 렌더 시각. 주면 서버와 하이드레이션 렌더가 같은 상대 문구를 그립니다. 없으면 그동안 날짜(UTC)를 보입니다." },
            { name: "live", type: "boolean", default: "true", description: "마운트된 동안 문구를 갱신(모든 인스턴스가 타이머 하나 공유, 탭이 다시 보이면 한꺼번에)." },
          ]}
        />
        <PropsTable
          title="formatRelative · formatAbsolute"
          rows={[
            { name: "formatRelative", type: "(date: DateInput, now?: DateInput, locale?: string, options?: FormatRelativeOptions) => string", default: 'now = Date.now(), locale = "ko-KR"', description: "\"방금\", \"3분 전\", \"어제\", \"3개월 후\". 단위는 달력이 아니라 흐른 시간으로 정합니다. 잘못된 날짜는 \"\"." },
            { name: "formatAbsolute", type: "(date: DateInput, locale?: string, format?: Intl.DateTimeFormatOptions, timeZone?: string) => string", default: '{ dateStyle: "full", timeStyle: "short" }', description: "전체 날짜·시간 문자열. 잘못된 날짜는 \"\"." },
          ]}
        />
      </Props>
    </>
  );
}
