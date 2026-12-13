import { Image, ImageGroup } from "../../src/react/image";

export const title = "Image · Lightbox";

/** A flat scene as an SVG data URI: no network, any size. */
const scene = (sky: string, ground: string, sun: string, w = 1200, h = 800) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${sky}"/><circle cx="${w * 0.72}" cy="${h * 0.3}" r="${h * 0.11}" fill="${sun}"/><path d="M0 ${h * 0.74} L${w * 0.3} ${h * 0.46} L${w * 0.55} ${h * 0.7} L${w * 0.76} ${h * 0.52} L${w} ${h * 0.72} V${h} H0Z" fill="${ground}"/></svg>`,
  )}`;
const room = (wall: string, floor: string, accent: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900" width="900" height="900"><rect width="900" height="900" fill="${wall}"/><rect y="610" width="900" height="290" fill="${floor}"/><rect x="120" y="420" width="380" height="200" rx="18" fill="${accent}"/><rect x="600" y="180" width="180" height="240" rx="6" fill="#ffffff" opacity=".55"/></svg>`,
  )}`;

const PHOTOS = [
  { src: room("#e9e4dc", "#b89c7d", "#6b7f99"), alt: "거실: 회색 소파와 창", caption: "거실 · 남향" },
  { src: room("#dfe7e2", "#9fae9a", "#c08a5b"), alt: "주방: 나무 식탁", caption: "주방 · 아일랜드 식탁" },
  { src: room("#ece3ea", "#a99aa7", "#5c6b5d"), alt: "침실: 초록 침구", caption: "침실 · 붙박이장" },
  { src: room("#e3e6ec", "#8f99a8", "#d1b06b"), alt: "서재: 노란 의자", caption: "서재" },
];

export default function ImagePage() {
  return (
    <div className="grid max-w-4xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Image · Lightbox</h1>
        <p className="text-text-hint">비율을 지키는 틀, 불러오는 동안의 자리, 실패 시 대체. 누르면 썸네일에서 커지는 전체 화면 보기(확대, 끌기, ←/→).</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-basic">
        <h2 id="h-basic" className="text-title font-semibold">비율과 대체</h2>
        <div className="grid grid-cols-3 gap-4 max-sm:grid-cols-1">
          <figure className="m-0 grid gap-2">
            <Image data-testid="cover" src={scene("#cfe3ef", "#5d8a6a", "#f2c46d")} alt="산과 해가 있는 풍경" ratio={16 / 9} />
            <figcaption className="text-sm text-text-hint">16:9, cover</figcaption>
          </figure>
          <figure className="m-0 grid gap-2">
            <Image data-testid="broken" src="/no-such-image.png" alt="팀 단체 사진" ratio="4 / 3" />
            <figcaption className="text-sm text-text-hint">실패: 기본 대체</figcaption>
          </figure>
          <figure className="m-0 grid gap-2">
            <Image data-testid="backup" src="/no-such-avatar.png" fallback={scene("#e8ddd0", "#b0603a", "#f0b85c", 400, 300)} alt="대체 표지" ratio="4 / 3" />
            <figcaption className="text-sm text-text-hint">실패: 다른 주소로</figcaption>
          </figure>
        </div>
        <Image data-testid="contain" src={scene("#2b3550", "#1a2033", "#e6e1c5", 600, 900)} alt="세로로 긴 야경" ratio={16 / 9} fit="contain" className="bg-surface-2" />
      </section>

      <section className="grid gap-4" aria-labelledby="h-preview">
        <h2 id="h-preview" className="text-title font-semibold">미리보기</h2>
        <div className="max-w-xs">
          <Image data-testid="single" src={scene("#d9e6f2", "#3f6d8e", "#f5d48b")} alt="강릉 바다" ratio={3 / 2} preview caption="강릉 · 11월" />
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-gallery">
        <h2 id="h-gallery" className="text-title font-semibold">매물 사진 (묶음)</h2>
        <ImageGroup aria-label="매물 사진">
          <div className="grid grid-cols-4 gap-2 max-sm:grid-cols-2" data-testid="gallery">
            {PHOTOS.map((p) => <Image key={p.alt} src={p.src} alt={p.alt} caption={p.caption} ratio={1} width={900} height={900} />)}
          </div>
        </ImageGroup>
      </section>
    </div>
  );
}
