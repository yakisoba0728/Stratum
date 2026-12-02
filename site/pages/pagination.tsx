import { useState } from "react";
import { Pagination, pageItems } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  count: ctl.number("count", 18, { min: 0, max: 200, step: 1 }),
  siblings: ctl.number("siblings", 1, { min: 0, max: 3, step: 1 }),
  boundaries: ctl.number("boundaries", 1, { min: 0, max: 3, step: 1 }),
  links: ctl.bool(tr("getHref (링크 모드)", "getHref (link mode)"), false, { description: tr("항목이 링크가 됩니다. 가운데 클릭으로 새 탭.", "Items become links; middle-click opens a new tab.") }),
};

function Demo({ count, siblings, boundaries, links }: { count: number; siblings: number; boundaries: number; links: boolean }) {
  const [page, setPage] = useState(5);
  return (
    <div className="grid justify-items-center gap-3">
      <Pagination
        count={count}
        page={page}
        onPageChange={setPage}
        siblings={siblings}
        boundaries={boundaries}
        // Link mode with onPageChange: a plain click calls it and stays (the app navigates); modified and middle clicks
        // follow the href the browser's way (a new tab or window).
        getHref={links ? (p) => `#/pagination?page=${p}` : undefined}
      />
      <p className="text-sm text-text-hint tabular-nums" aria-live="polite">{tr(`${page}쪽을 보는 중`, `Viewing page ${page}`)}</p>
    </div>
  );
}

const INVOICES = Array.from({ length: 47 }, (_, i) => {
  const year = 2026 - Math.floor(i / 12), month = 12 - (i % 12);
  return {
    id: 1047 - i,
    month: tr(`${year}년 ${month}월`, new Date(year, month - 1).toLocaleString("en-US", { month: "long", year: "numeric" })),
    amount: tr(432000 - (i % 3) * 18000, 329 - (i % 3) * 14),
  };
});
const PER = 5;
const INVOICE_PAGES = tr("청구서 페이지", "Invoice pages");

function InvoiceList() {
  const [page, setPage] = useState(1);
  const count = Math.ceil(INVOICES.length / PER);
  const rows = INVOICES.slice((page - 1) * PER, page * PER);
  const from = (page - 1) * PER + 1, to = Math.min(page * PER, INVOICES.length);
  return (
    <div className="grid w-full max-w-md gap-3">
      <ul className="m-0 list-none divide-y rounded-lg bg-surface p-0 ring">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 px-4 py-2 text-sm">
            <span>{tr(`${r.month} 청구서`, `${r.month} invoice`)}</span>
            <span className="tabular-nums text-text-hint">{tr(`₩${r.amount.toLocaleString("ko-KR")}`, `$${r.amount.toFixed(2)}`)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-text-hint tabular-nums">{tr(`${INVOICES.length}건 중 ${from}–${to}`, `${from}–${to} of ${INVOICES.length}`)}</span>
        <Pagination count={count} page={page} onPageChange={setPage} aria-label={INVOICE_PAGES} />
      </div>
    </div>
  );
}

function LinkModeExample() {
  const [page, setPage] = useState(3);
  return (
    <div className="grid justify-items-center gap-3">
      <Pagination count={12} page={page} onPageChange={setPage} getHref={(p) => `#/pagination?page=${p}`} aria-label={tr("글 목록 페이지", "Post list pages")} />
      <p className="wrap-anywhere text-center text-sm text-text-hint tabular-nums">{tr(`${page}쪽 · 링크 주소`, `Page ${page} · Link`)} <code className="font-mono">#/pagination?page={page}</code></p>
    </div>
  );
}

export default function PaginationPage() {
  return (
    <>
      <Playground
        description={tr("600px 미만에서는 '5 / 18'로 줄어듭니다.", "Below 600px it shrinks to “5 / 18”.")}
        controls={controls}
        render={(v) => <Demo {...v} />}
        code={(v) =>
          snippet(["Pagination"], `const [page, setPage] = useState(5);\n\n${jsx("Pagination", {
            count: v.count,
            page: raw("page"),
            onPageChange: raw("setPage"),
            siblings: unless(v.siblings, 1),
            boundaries: unless(v.boundaries, 1),
            getHref: v.links ? raw("(p) => `?page=${p}`") : undefined,
          })}`)
        }
      />

      <Examples>
        <Example
          title={tr("목록 아래의 쪽 이동", "Paging under a list")}
          description={tr("nav 이름은 aria-label로 바꿉니다.", "Rename the nav with aria-label.")}
          code={`const PER = 5;
const [page, setPage] = useState(1);
const rows = invoices.slice((page - 1) * PER, page * PER);

<div className="flex flex-wrap items-center justify-between gap-2">
  <span className="text-sm text-text-hint">
    ${tr("{invoices.length}건 중 {(page - 1) * PER + 1}–{Math.min(page * PER, invoices.length)}", "{(page - 1) * PER + 1}–{Math.min(page * PER, invoices.length)} of {invoices.length}")}
  </span>
  <Pagination
    count={Math.ceil(invoices.length / PER)}
    page={page}
    onPageChange={setPage}
    aria-label="${INVOICE_PAGES}"
  />
</div>`}
        >
          <InvoiceList />
        </Example>

        <Example
          title={tr("링크 모드", "Link mode")}
          description={tr("getHref를 주면 링크가 됩니다. 라우터 Link는 renderItem으로.", "With getHref, items become links. Use renderItem for a router's Link.")}
          code={tr(`// 라우터의 링크로: 그냥 클릭은 Link가 처리하고, page는 주소에서 읽습니다.
const page = Number(searchParams.get("page") ?? 1);

<Pagination
  count={12}
  page={page}
  getHref={(p) => \`?page=\${p}\`}
  // 끝의 비활성 화살표는 href 없이 옵니다(새 탭으로도 열리지 않게).
  renderItem={(props) => (props.href ? <Link {...props} to={props.href} /> : <a {...props} />)}
/>

// 상태로 이동할 때: onPageChange를 주면 그냥 클릭이 href를 따르지 않습니다.
<Pagination count={12} page={page} onPageChange={setPage} getHref={(p) => \`?page=\${p}\`} />`, `// With a router's links: Link handles plain clicks, and the page comes from the URL.
const page = Number(searchParams.get("page") ?? 1);

<Pagination
  count={12}
  page={page}
  getHref={(p) => \`?page=\${p}\`}
  // Disabled arrows at the ends come without an href (so they can't open in a new tab either).
  renderItem={(props) => (props.href ? <Link {...props} to={props.href} /> : <a {...props} />)}
/>

// Paging with state: with onPageChange, a plain click doesn't follow the href.
<Pagination count={12} page={page} onPageChange={setPage} getHref={(p) => \`?page=\${p}\`} />`)}
        >
          <LinkModeExample />
        </Example>

        <Example
          title={tr("pageItems로 직접 그리기", "Draw your own with pageItems")}
          description={tr("React 없는 순수 함수라 서버에서도 씁니다.", "A pure function with no React, so it works on the server too.")}
          code={`pageItems(1, 20)   // [1, 2, 3, 4, 5, "end-ellipsis", 20]
pageItems(10, 20)  // [1, "start-ellipsis", 9, 10, 11, "end-ellipsis", 20]
pageItems(10, 20, 2, 0)`}
        >
          <pre className="m-0 font-mono text-sm">
            {[[1, 20], [10, 20], [10, 20, 2, 0]].map((a) => `pageItems(${a.join(", ")}) → ${JSON.stringify(pageItems(a[0]!, a[1]!, a[2], a[3]))}`).join("\n")}
          </pre>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Pagination"
          note={tr("<nav> 속성을 받습니다(기본 aria-label은 \"페이지 이동\"). 끝 화살표는 aria-disabled라 포커스가 남습니다.", "Takes <nav> attributes (the default aria-label is \"Pagination\"). The end arrows use aria-disabled, so they stay focusable.")}
          rows={[
            { name: "count", type: "number", required: true, description: tr("전체 페이지 수.", "The total number of pages.") },
            { name: "page", type: "number", description: tr("현재 페이지(1부터, 제어).", "The current page (from 1, controlled).") },
            { name: "defaultPage", type: "number", default: "1", description: tr("비제어일 때 처음 페이지.", "The initial page when uncontrolled.") },
            { name: "onPageChange", type: "(page: number) => void", description: tr("다른 페이지를 고를 때. 링크 모드에서 주면 그냥 클릭은 href를 따르지 않습니다.", "Called when another page is chosen. In link mode, a plain click then doesn't follow the href.") },
            { name: "siblings", type: "number", default: "1", description: tr("현재 페이지 양쪽에 보일 번호 수.", "How many numbers show on each side of the current page.") },
            { name: "boundaries", type: "number", default: "1", description: tr("양 끝에 늘 보일 번호 수.", "How many numbers always show at each end.") },
            { name: "previousLabel", type: "string", default: tr('"이전 페이지"', '"Previous page"'), description: tr("이전 화살표의 이름.", "The previous arrow's name.") },
            { name: "nextLabel", type: "string", default: tr('"다음 페이지"', '"Next page"'), description: tr("다음 화살표의 이름.", "The next arrow's name.") },
            { name: "pageLabel", type: "(page: number) => string", description: tr("번호 버튼의 이름. 기본은 숫자 그대로.", "The name of each number button. Just the number by default.") },
            { name: "getHref", type: "(page: number) => string", description: tr("링크 모드: 각 항목이 이 주소의 <a>가 됩니다.", "Link mode: each item becomes an <a> to this URL.") },
            { name: "renderItem", type: "(props: PaginationLinkProps, page: number) => ReactNode", default: "(props) => <a {...props} />", description: tr("링크 모드에서 라우터의 Link로 그릴 때.", "For drawing items with a router's Link in link mode.") },
          ]}
        />
        <PropsTable
          title="pageItems(page, count, siblings?, boundaries?)"
          note={tr("돌려주는 값: (number | \"start-ellipsis\" | \"end-ellipsis\")[]. 넘칠 때 길이는 늘 2·boundaries + 2·siblings + 3입니다.", "Returns (number | \"start-ellipsis\" | \"end-ellipsis\")[]. When it overflows, the length is always 2·boundaries + 2·siblings + 3.")}
          rows={[
            { name: "page", type: "number", required: true, description: tr("현재 페이지(범위 밖이면 끝으로 맞춤).", "The current page (clamped to the ends when out of range).") },
            { name: "count", type: "number", required: true, description: tr("전체 페이지 수. 1 미만이면 빈 배열.", "The total pages. An empty array below 1.") },
            { name: "siblings", type: "number", default: "1", description: tr("현재 페이지 양쪽 번호 수.", "Numbers on each side of the current page.") },
            { name: "boundaries", type: "number", default: "1", description: tr("양 끝 번호 수.", "Numbers at each end.") },
          ]}
        />
      </Props>
    </>
  );
}
