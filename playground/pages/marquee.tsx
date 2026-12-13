import type { CSSProperties } from "react";
import { Marquee } from "../../src/react/marquee";

export const title = "Marquee";

const LOGOS = ["하늘페이", "도윤물류", "서연랩스", "민준푸드", "예린스튜디오", "지우모빌리티"];
const NEWS = ["12월 20일 02:00 정기 점검", "결제 수수료 인하 안내", "새 대시보드 공개", "연말 고객센터 운영 시간"];

const Logo = ({ name }: { name: string }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border bg-surface px-3 py-2 text-sm font-medium">
    <span className="inline-block h-4 w-4 rounded bg-surface-2" aria-hidden />
    {name}
  </span>
);

export default function MarqueePage() {
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Marquee</h1>
        <p className="text-text-hint">내용이 끝없이 흘러가는 띠입니다. 포인터나 포커스가 있으면 멈추고, 멈춤 버튼이 있으며, 동작 줄이기에서는 멈춘 채 스크롤됩니다. 라이브러리로만 제공하고 사이트 홈·랜딩에는 쓰지 않습니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-logos">
        <h2 id="h-logos" className="text-title font-semibold">고객사 (가장자리 흐림)</h2>
        <Marquee aria-label="고객사" fade data-testid="logos">
          {LOGOS.map((n) => <Logo key={n} name={n} />)}
        </Marquee>
      </section>

      <section className="grid gap-4" aria-labelledby="h-news">
        <h2 id="h-news" className="text-title font-semibold">소식 (링크, 반대 방향, 빠르게)</h2>
        <Marquee aria-label="소식" reverse speed={80} gap={48} data-testid="news">
          {/* Real addresses, not "#marquee": an in-page link whose target doesn't exist reads as a broken skip link once
              the band has carried it off screen (axe skip-link). */}
          {NEWS.map((n, i) => <a key={n} className="link whitespace-nowrap text-sm" href={`?notice=${i + 1}#marquee`}>{n}</a>)}
        </Marquee>
      </section>

      <section className="grid gap-4" aria-labelledby="h-vertical">
        <h2 id="h-vertical" className="text-title font-semibold">세로</h2>
        <Marquee aria-label="오늘 일정" orientation="vertical" gap={12} speed={24} style={{ "--marquee-height": "120px" } as CSSProperties} data-testid="vertical">
          {["09:30 주간 회의", "11:00 결제 리뷰", "14:00 인터뷰", "16:30 배포"].map((e) => <span key={e} className="text-sm">{e}</span>)}
        </Marquee>
      </section>
    </div>
  );
}
