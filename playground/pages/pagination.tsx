import { useEffect, useState, type ComponentProps } from "react";
import { Pagination } from "../../src/react/pagination";

export const title = "Pagination";

const notices = Array.from({ length: 87 }, (_, i) => `알림 ${i + 1} · ${["결제 완료", "새 팀원 합류", "파일 공유", "일정 변경"][i % 4]}`);

const fromUrl = (key: string) => Number(new URLSearchParams(location.search).get(key)) || 1;
const linkTo = (key: string, p: number) => {
  const q = new URLSearchParams(location.search);
  q.set(key, String(p));
  return `?${q}#pagination`; // keeps the playground on this page
};

/** A stand-in for a router's Link: pushState instead of a page load (module-level, so the element survives re-renders). */
const RouterLink = ({ href = "", onClick, ...props }: ComponentProps<"a">) => (
  <a
    {...props}
    href={href || undefined}
    data-router-link=""
    onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || !href || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      history.pushState(null, "", href);
      dispatchEvent(new PopStateEvent("popstate"));
    }}
  />
);

/** The page in the URL, kept current through pushState and back/forward. */
function useUrlPage(key: string) {
  const [page, setPage] = useState(() => fromUrl(key));
  useEffect(() => {
    const on = () => setPage(fromUrl(key));
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, [key]);
  return page;
}

export default function PaginationPage() {
  const files = useUrlPage("files");
  const [page, setPage] = useState(1);
  const [own, setOwn] = useState(1);
  const per = 5;
  const count = Math.ceil(notices.length / per);
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Pagination</h1>
        <p className="text-text-hint">페이지 번호와 이전/다음, 긴 범위는 말줄임으로 줄입니다. 번호 칸 수가 일정해서 다음 버튼이 움직이지 않습니다. 폰 폭에서는 “3 / 18”로 줄어듭니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="controlled-h">
        <h2 id="controlled-h" className="text-title font-semibold">알림 목록 (제어)</h2>
        <ul className="grid divide-y m-0 p-0 rounded-lg border bg-surface" style={{ listStyle: "none" }} data-testid="list">
          {notices.slice((page - 1) * per, page * per).map((n) => <li key={n} className="px-4 py-2.5">{n}</li>)}
        </ul>
        <Pagination data-testid="controlled" aria-label="알림 페이지" count={count} page={page} onPageChange={setPage} />
      </section>

      <section className="grid gap-3" aria-labelledby="variants-h">
        <h2 id="variants-h" className="text-title font-semibold">비제어 · 짧은 범위 · 넓은 창</h2>
        <Pagination data-testid="short" aria-label="파일 페이지" count={5} defaultPage={3} />
        <Pagination aria-label="프로젝트 페이지" count={240} defaultPage={120} siblings={2} />
      </section>

      <section className="grid gap-3" aria-labelledby="links-h">
        <h2 id="links-h" className="text-title font-semibold">링크 모드</h2>
        <p className="text-sm text-text-hint">
          <code>getHref</code>를 주면 버튼 대신 링크가 됩니다. 새 탭으로 열 수 있고, 현재 페이지는 <code>aria-current="page"</code>입니다.
          위는 주소가 바뀌며 페이지를 다시 불러오고, 아래는 <code>renderItem</code>으로 라우터 Link(여기서는 pushState 흉내)를 끼웠습니다.
        </p>
        <Pagination data-testid="links" aria-label="공지 페이지" count={12} page={fromUrl("notice")} getHref={(p) => linkTo("notice", p)} />
        <p className="font-mono text-sm text-text-hint" data-testid="links-page">공지 {fromUrl("notice")}쪽</p>
        <Pagination
          data-testid="router"
          aria-label="공유 파일 페이지"
          count={30}
          page={files}
          getHref={(p) => linkTo("files", p)}
          renderItem={(props) => <RouterLink {...props} />}
        />
        <p className="font-mono text-sm text-text-hint" data-testid="router-page">파일 {files}쪽</p>
      </section>

      <section className="grid gap-3" aria-labelledby="own-h">
        <h2 id="own-h" className="text-title font-semibold">링크 모드 + onPageChange</h2>
        <p className="text-sm text-text-hint">
          <code>onPageChange</code>를 함께 주면 앱이 직접 옮기므로 그냥 누르면 주소가 바뀌지 않습니다. Ctrl/⌘·가운데 클릭은 그대로 새 탭으로 엽니다.
        </p>
        <Pagination data-testid="own" aria-label="일정 페이지" count={9} page={own} onPageChange={setOwn} getHref={(p) => linkTo("plan", p)} />
        <p className="font-mono text-sm text-text-hint" data-testid="own-page">일정 {own}쪽</p>
      </section>
    </div>
  );
}
