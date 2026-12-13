import { useState } from "react";
import { Highlight, SearchInput } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const TEXT = tr(
  "서울 사무실 일정이 바뀌었습니다. 다음 주 회의는 부산 지사에서 열립니다(VAT 포함 비용은 별도 공지).",
  "The Seoul office schedule has changed. Next week's meeting moves to the Busan branch (costs incl. VAT to follow).",
);

const controls = {
  query: ctl.text("query", tr("ㅅㅇ 일정", "seoul meeting")),
  words: ctl.bool(tr("빈칸으로 나눠 여러 낱말", "split on spaces"), true, { description: tr("배열을 주면 낱말마다 따로 찾습니다.", "An array marks each word on its own.") }),
  initials: ctl.bool("initials", true, { description: tr("ㅅㅇ가 서울을 찾습니다.", "ㅅㅇ finds 서울.") }),
  ignoreCase: ctl.bool("ignoreCase", true),
  tone: ctl.radio("tone", ["warning", "accent"], "warning"),
};

const NOTICES = tr(
  ["서울 사무실 이전 안내", "부산 지사 회의실 예약", "일정 공유 기능 업데이트", "VAT 영수증 발급 방법", "(긴급) 서버 점검 일정"],
  ["Seoul office move", "Booking a room at the Busan branch", "Calendar sharing update", "Getting a VAT receipt", "(Urgent) server maintenance"],
);

function Search() {
  const [q, setQ] = useState(tr("일정", "update"));
  const words = q.split(/\s+/).filter(Boolean);
  return (
    <div className="grid w-full max-w-sm gap-3">
      <SearchInput aria-label={tr("알림 검색", "Search notices")} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="m-0 grid list-none gap-1 p-0 text-sm">
        {NOTICES.map((n) => <li key={n}><Highlight query={words}>{n}</Highlight></li>)}
      </ul>
    </div>
  );
}

export default function HighlightPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("찾는 말을 <mark>로 감쌉니다. 정규식으로 읽지 않으므로 \"(\"·\"*\" 같은 글자도 그대로 찾습니다. Combobox 거르기와 같은 규칙으로 초성과 조합 중인 글자를 맞춥니다.", "Wraps matches in <mark>. The query is never read as a regular expression, so \"(\" or \"*\" match literally. Hangul initials and a syllable being typed match by Combobox's filtering rules.")}
        render={(v) => (
          <p className="m-0 max-w-md">
            <Highlight query={v.words ? v.query.split(/\s+/).filter(Boolean) : v.query} initials={v.initials} ignoreCase={v.ignoreCase} tone={v.tone}>{TEXT}</Highlight>
          </p>
        )}
        code={(v) => snippet(["Highlight"], jsx("Highlight", {
          query: v.words ? raw(JSON.stringify(v.query.split(/\s+/).filter(Boolean))) : v.query,
          initials: v.initials ? undefined : raw("false"),
          ignoreCase: v.ignoreCase ? undefined : raw("false"),
          tone: unless(v.tone, "warning"),
        }, "{text}"))}
      />

      <Examples>
        <Example
          title={tr("검색 결과", "Search results")}
          description={tr("입력을 빈칸으로 나눠 배열로 주면 낱말마다 표시합니다. 표시만 할 뿐 거르지는 않습니다.", "Split the input on spaces and pass an array to mark every word. It only marks; filtering is up to you.")}
          code={`const words = q.split(/\\s+/).filter(Boolean);

<SearchInput aria-label="${tr("알림 검색", "Search notices")}" value={q} onChange={(e) => setQ(e.target.value)} />
<ul>
  {notices.map((n) => <li key={n}><Highlight query={words}>{n}</Highlight></li>)}
</ul>`}
        >
          <Search />
        </Example>

        <Example
          title={tr("직접 그리기", "Drawing it yourself")}
          description={tr("highlightRanges는 같은 규칙으로 { start, end } 범위만 돌려줍니다. React 없이 서버에서도 부를 수 있습니다.", "highlightRanges returns just the { start, end } ranges by the same rules. It runs on the server too, without React.")}
          code={`import { highlightRanges } from "@yakihyuk0728/stratum-ui";

highlightRanges("${tr("서울 사무실", "Seoul office")}", "${tr("ㅅㅇ", "seo")}");
// → [{ start: 0, end: ${tr("2", "3")} }]`}
        >
          <code className="font-mono text-sm">[{"{"} start: 0, end: {tr("2", "3")} {"}"}]</code>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Highlight"
          note={tr("네이티브 속성은 바깥 <span>으로 갑니다. 표시만 요소이고 글은 이어진 하나로 읽힙니다(복사도).", "Native attributes go to the outer <span>. Only the marks are elements; the text reads (and copies) as one run.")}
          rows={[
            { name: "children", type: "string", required: true, description: tr("찾을 글.", "The text to search in.") },
            { name: "query", type: "string | string[]", required: true, description: tr("찾는 말 하나(빈칸 포함) 또는 여러 개. 비면 표시 없음.", "One term (spaces and all) or several. Empty marks nothing.") },
            { name: "ignoreCase", type: "boolean", default: "true", description: tr("대소문자 무시.", "Ignore case.") },
            { name: "initials", type: "boolean", default: "true", description: tr("한글 초성과 조합 중인 글자도 맞춤.", "Match Hangul initials and a syllable being typed.") },
            { name: "tone", type: '"warning" | "accent"', default: '"warning"', description: tr("표시 색(형광펜 노랑 또는 강조색).", "The mark colour (highlighter yellow or accent).") },
            { name: "markClassName", type: "string", description: tr("모든 <mark>의 클래스.", "Classes for every <mark>.") },
          ]}
        />
        <PropsTable
          title="highlightRanges(text, query, options?)"
          note={tr("겹치거나 붙은 범위는 합쳐서, 앞에서부터 돌려줍니다.", "Overlapping or touching ranges are merged, returned in order.")}
          rows={[
            { name: "options.ignoreCase", type: "boolean", default: "true", description: tr("대소문자 무시.", "Ignore case.") },
            { name: "options.initials", type: "boolean", default: "true", description: tr("초성 맞춤.", "Match initials.") },
          ]}
        />
      </Props>
    </>
  );
}
