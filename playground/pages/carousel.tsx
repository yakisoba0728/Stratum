import { useState, type CSSProperties } from "react";
import { Carousel } from "../../src/react/carousel";
import { Button } from "../../src/react/button";

export const title = "Carousel";

/** A flat landscape as an SVG data URI: no network, any size. */
const scene = (sky: string, ground: string, sun: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450"><rect width="800" height="450" fill="${sky}"/><circle cx="580" cy="140" r="52" fill="${sun}"/><path d="M0 330 L240 200 L440 310 L600 230 L800 320 V450 H0Z" fill="${ground}"/></svg>`,
  )}`;

const TRIPS = [
  { place: "제주 올레길", note: "3박 4일 · 2인", img: scene("#cfe3ef", "#5d8a6a", "#f2c46d") },
  { place: "강릉 바다", note: "1박 2일 · 4인", img: scene("#d9e6f2", "#3f6d8e", "#f5d48b") },
  { place: "전주 한옥마을", note: "당일 · 2인", img: scene("#f1e4d3", "#9a6b4f", "#e9a96b") },
  { place: "설악산 단풍", note: "2박 3일 · 3인", img: scene("#e8ddd0", "#b0603a", "#f0b85c") },
  { place: "부산 야경", note: "1박 2일 · 2인", img: scene("#2b3550", "#1a2033", "#e6e1c5") },
];
const TEAM = [
  { name: "김하늘", role: "디자인 리드" }, { name: "이도윤", role: "백엔드" }, { name: "박서연", role: "프로덕트 매니저" },
  { name: "최민준", role: "프런트엔드" }, { name: "정예린", role: "데이터 분석" }, { name: "한지우", role: "고객 지원" },
];
const NOTICES = ["12월 20일 02:00–04:00 결제 시스템 점검", "팀 일정에 반복 일정이 생겼습니다", "파일 공유 링크의 기본 만료가 7일로 바뀝니다"];

export default function CarouselPage() {
  const [index, setIndex] = useState(0);
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Carousel</h1>
        <p className="text-text-hint">스크롤 스냅 위에 이전·다음 버튼, 점, 키보드(←/→)를 얹은 캐러셀입니다. 손가락으로 밀면 브라우저의 스크롤 그대로 움직입니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-trips">
        <h2 id="h-trips" className="text-title font-semibold">여행 상품 (한 장씩)</h2>
        <Carousel aria-label="추천 여행" data-testid="trips" onIndexChange={setIndex} index={index}>
          {TRIPS.map((t) => (
            <Carousel.Slide key={t.place} data-testid="trip-slide">
              <figure className="relative m-0 overflow-hidden rounded-lg">
                <img src={t.img} alt="" className="block aspect-video w-full" />
                <figcaption className="grid gap-0.5 p-4">
                  <span className="font-medium">{t.place}</span>
                  <span className="text-sm text-text-hint">{t.note}</span>
                </figcaption>
              </figure>
            </Carousel.Slide>
          ))}
        </Carousel>
        <p className="text-sm text-text-hint" data-testid="trip-index">지금 {index + 1}번째 상품</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" data-testid="trip-last" onClick={() => setIndex(TRIPS.length - 1)}>마지막 상품으로</Button>
          <Button size="sm" variant="secondary" data-testid="trip-first" onClick={() => setIndex(0)}>처음으로</Button>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="h-team">
        <h2 id="h-team" className="text-title font-semibold">팀원 (폭에 따라 1·2·3장)</h2>
        <Carousel aria-label="팀원" data-testid="team" slidesPerView={{ 0: 1, 420: 2, 640: 3 }} loop>
          {TEAM.map((p) => (
            <Carousel.Slide key={p.name}>
              <div className="grid h-full gap-1 rounded-lg border bg-surface p-4">
                <span className="font-medium">{p.name}</span>
                <span className="text-sm text-text-hint">{p.role}</span>
                <a className="link text-sm" href={`#carousel`}>프로필 보기</a>
              </div>
            </Carousel.Slide>
          ))}
        </Carousel>
      </section>

      <section className="grid gap-3" aria-labelledby="h-notice">
        <h2 id="h-notice" className="text-title font-semibold">공지 (자동 넘김 4초)</h2>
        <Carousel aria-label="공지" data-testid="notices" autoplay={4000}>
          {NOTICES.map((n) => (
            <Carousel.Slide key={n}>
              <p className="m-0 rounded-lg bg-surface-2 px-4 py-6 text-center">{n}</p>
            </Carousel.Slide>
          ))}
        </Carousel>
      </section>

      <section className="grid gap-3" aria-labelledby="h-vertical">
        <h2 id="h-vertical" className="text-title font-semibold">세로</h2>
        <Carousel aria-label="오늘 일정" data-testid="agenda" orientation="vertical" style={{ "--carousel-height": "180px" } as CSSProperties}>
          {["09:30 주간 회의", "11:00 결제 모듈 리뷰", "14:00 고객 인터뷰", "16:30 배포 점검"].map((e) => (
            <Carousel.Slide key={e}>
              <div className="grid h-full place-items-center rounded-lg border bg-surface text-md">{e}</div>
            </Carousel.Slide>
          ))}
        </Carousel>
      </section>
    </div>
  );
}
