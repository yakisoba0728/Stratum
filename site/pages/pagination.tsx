import { useState } from "react";
import { Pagination, pageItems } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  count: ctl.number("count", 18, { min: 0, max: 200, step: 1 }),
  siblings: ctl.number("siblings", 1, { min: 0, max: 3, step: 1 }),
  boundaries: ctl.number("boundaries", 1, { min: 0, max: 3, step: 1 }),
  links: ctl.bool("getHref (링크 모드)", false, { description: "항목이 링크. onPageChange가 있으니 그냥 클릭은 이동하지 않고 수식키·가운데 클릭은 새 탭." }),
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
      <p className="text-sm text-text-hint tabular-nums" aria-live="polite">{page}쪽을 보는 중</p>
    </div>
  );
}

const INVOICES = Array.from({ length: 47 }, (_, i) => ({ id: 1047 - i, month: `${2026 - Math.floor(i / 12)}년 ${12 - (i % 12)}월`, amount: 432000 - (i % 3) * 18000 }));
const PER = 5;

function InvoiceList() {
  const [page, setPage] = useState(1);
  const count = Math.ceil(INVOICES.length / PER);
  const rows = INVOICES.slice((page - 1) * PER, page * PER);
  return (
    <div className="grid w-full max-w-md gap-3">
      <ul className="m-0 list-none divide-y rounded-lg bg-surface p-0 ring">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 px-4 py-2 text-sm">
            <span>{r.month} 청구서</span>
            <span className="tabular-nums text-text-hint">₩{r.amount.toLocaleString("ko-KR")}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-text-hint tabular-nums">{INVOICES.length}건 중 {(page - 1) * PER + 1}–{Math.min(page * PER, INVOICES.length)}</span>
        <Pagination count={count} page={page} onPageChange={setPage} aria-label="청구서 페이지" />
      </div>
    </div>
  );
}

function LinkModeExample() {
  const [page, setPage] = useState(3);
  return (
    <div className="grid justify-items-center gap-3">
      <Pagination count={12} page={page} onPageChange={setPage} getHref={(p) => `#/pagination?page=${p}`} aria-label="글 목록 페이지" />
      <p className="break-words text-center text-sm text-text-hint tabular-nums">{page}쪽 · 링크 주소 <code className="font-mono">#/pagination?page={page}</code></p>
    </div>
  );
}

export default function PaginationPage() {
  return (
    <>
      <Playground
        description="화면 폭이 600px 미만이면 번호 대신 '5 / 18'로 줄어듭니다. 칸 수는 페이지가 바뀌어도 같아서 화살표가 움직이지 않습니다."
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
          title="목록 아래의 쪽 이동"
          description="항목 범위와 함께 두면 지금 어디쯤인지 알기 쉽습니다. nav의 이름은 aria-label로 바꿉니다."
          code={`const PER = 5;
const [page, setPage] = useState(1);
const rows = invoices.slice((page - 1) * PER, page * PER);

<div className="flex flex-wrap items-center justify-between gap-2">
  <span className="text-sm text-text-hint">
    {invoices.length}건 중 {(page - 1) * PER + 1}–{Math.min(page * PER, invoices.length)}
  </span>
  <Pagination
    count={Math.ceil(invoices.length / PER)}
    page={page}
    onPageChange={setPage}
    aria-label="청구서 페이지"
  />
</div>`}
        >
          <InvoiceList />
        </Example>

        <Example
          title="링크 모드: 주소가 있는 쪽"
          description="getHref를 주면 번호와 화살표가 링크가 되어 새 탭으로 열 수 있고 검색 엔진도 따라갑니다. onPageChange까지 주면 앱이 직접 이동한다는 뜻이라 그냥 클릭은 href를 따르지 않고 onPageChange만 부릅니다(Ctrl/⌘/Shift/Alt·가운데 클릭은 브라우저대로 새 탭·새 창). onPageChange 없이 쓰면 그냥 클릭도 href로 갑니다. 라우터의 Link는 renderItem으로 그립니다."
          code={`// 라우터의 링크로: 그냥 클릭은 Link가 처리하고, page는 주소에서 읽습니다.
const page = Number(searchParams.get("page") ?? 1);

<Pagination
  count={12}
  page={page}
  getHref={(p) => \`?page=\${p}\`}
  // 끝의 비활성 화살표는 href 없이 옵니다(새 탭으로도 열리지 않게).
  renderItem={(props) => (props.href ? <Link {...props} to={props.href} /> : <a {...props} />)}
/>

// 상태로 이동할 때: onPageChange를 주면 그냥 클릭이 href를 따르지 않습니다.
<Pagination count={12} page={page} onPageChange={setPage} getHref={(p) => \`?page=\${p}\`} />`}
        >
          <LinkModeExample />
        </Example>

        <Example
          title="pageItems로 직접 그리기"
          description="pageItems(page, count, siblings, boundaries)는 React 없는 순수 함수입니다. 서버에서나 다른 모양을 그릴 때 씁니다."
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
          note="<nav>의 속성도 받습니다(기본 aria-label은 &quot;페이지 이동&quot;). 양 끝 화살표는 aria-disabled라 포커스를 잃지 않습니다."
          rows={[
            { name: "count", type: "number", required: true, description: "전체 페이지 수." },
            { name: "page", type: "number", description: "현재 페이지(1부터, 제어)." },
            { name: "defaultPage", type: "number", default: "1", description: "비제어일 때 처음 페이지." },
            { name: "onPageChange", type: "(page: number) => void", description: "다른 페이지를 고를 때. 링크 모드에서 주면 앱이 이동한다는 뜻이라 그냥 클릭은 href를 따르지 않습니다(수식키·가운데 클릭은 브라우저대로)." },
            { name: "siblings", type: "number", default: "1", description: "현재 페이지 양쪽에 보일 번호 수." },
            { name: "boundaries", type: "number", default: "1", description: "양 끝에 늘 보일 번호 수." },
            { name: "previousLabel", type: "string", default: '"이전 페이지"', description: "이전 화살표의 이름." },
            { name: "nextLabel", type: "string", default: '"다음 페이지"', description: "다음 화살표의 이름." },
            { name: "pageLabel", type: "(page: number) => string", description: "번호 버튼의 이름. 기본은 숫자 그대로." },
            { name: "getHref", type: "(page: number) => string", description: "링크 모드: 각 항목(화살표 포함)이 이 주소의 <a>가 됩니다. onPageChange가 없으면 그냥 클릭도 href를 따릅니다." },
            { name: "renderItem", type: "(props: PaginationLinkProps, page: number) => ReactNode", default: "(props) => <a {...props} />", description: "링크 모드에서 라우터의 Link로 그릴 때." },
          ]}
        />
        <PropsTable
          title="pageItems(page, count, siblings?, boundaries?)"
          note="돌려주는 값: (number | &quot;start-ellipsis&quot; | &quot;end-ellipsis&quot;)[]. 넘칠 때 길이는 늘 2·boundaries + 2·siblings + 3입니다."
          rows={[
            { name: "page", type: "number", required: true, description: "현재 페이지(범위 밖이면 끝으로 맞춤)." },
            { name: "count", type: "number", required: true, description: "전체 페이지 수. 1 미만이면 빈 배열." },
            { name: "siblings", type: "number", default: "1", description: "현재 페이지 양쪽 번호 수." },
            { name: "boundaries", type: "number", default: "1", description: "양 끝 번호 수." },
          ]}
        />
      </Props>
    </>
  );
}
