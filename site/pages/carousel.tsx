import type { CSSProperties } from "react";
import { Carousel } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

/** A flat landscape as an SVG data URI (no network). */
const scene = (sky: string, ground: string, sun: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450"><rect width="800" height="450" fill="${sky}"/><circle cx="580" cy="140" r="52" fill="${sun}"/><path d="M0 330 L240 200 L440 310 L600 230 L800 320 V450 H0Z" fill="${ground}"/></svg>`,
  )}`;

const TRIPS = tr(
  [["제주 올레길", "3박 4일"], ["강릉 바다", "1박 2일"], ["전주 한옥마을", "당일"], ["설악산 단풍", "2박 3일"], ["부산 야경", "1박 2일"]],
  [["Big Sur coast", "4 days"], ["Kyoto temples", "3 days"], ["Lisbon old town", "Day trip"], ["Banff lakes", "5 days"], ["Cape Town", "6 days"]],
);
const SKIES = [["#cfe3ef", "#5d8a6a", "#f2c46d"], ["#d9e6f2", "#3f6d8e", "#f5d48b"], ["#f1e4d3", "#9a6b4f", "#e9a96b"], ["#e8ddd0", "#b0603a", "#f0b85c"], ["#2b3550", "#1a2033", "#e6e1c5"]] as const;
const TEAM = tr(
  [["김하늘", "디자인 리드"], ["이도윤", "백엔드"], ["박서연", "프로덕트"], ["최민준", "프런트엔드"], ["정예린", "데이터"], ["한지우", "고객 지원"]],
  [["Ava Chen", "Design lead"], ["Noah Kim", "Backend"], ["Mia Lopez", "Product"], ["Liam Park", "Frontend"], ["Zoe Adams", "Data"], ["Ethan Ross", "Support"]],
);
const NOTICES = tr(
  ["12월 20일 02:00–04:00 결제 시스템 점검", "팀 일정에 반복 일정이 생겼습니다", "공유 링크의 기본 만료가 7일로 바뀝니다"],
  ["Payments maintenance on Dec 20, 02:00–04:00", "Team calendars now support repeating events", "Shared links now expire after 7 days by default"],
);

const controls = {
  slidesPerView: ctl.number("slidesPerView", 1, { min: 1, max: 3, step: 1 }),
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  loop: ctl.bool("loop", false),
  autoplay: ctl.bool("autoplay", false, { description: tr("5초마다 넘어갑니다. 멈춤 버튼이 생깁니다.", "Moves on every 5 seconds, with a pause button.") }),
  controls: ctl.bool("controls", true),
  indicators: ctl.bool("indicators", true),
  rtl: rtlControl,
};

function Trip({ i }: { i: number }) {
  const [place, note] = TRIPS[i]!;
  const [sky, ground, sun] = SKIES[i]!;
  return (
    <figure className="m-0 grid overflow-hidden rounded-lg border bg-surface">
      <img src={scene(sky, ground, sun)} alt="" className="block aspect-video w-full" />
      <figcaption className="grid gap-0.5 p-3">
        <span className="font-medium">{place}</span>
        <span className="text-sm text-text-hint">{note}</span>
      </figcaption>
    </figure>
  );
}

export default function CarouselPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("슬라이드는 스크롤 스냅으로 움직입니다. 밀기·트랙패드는 브라우저 스크롤 그대로이고, 버튼·점·←/→는 부드럽게 옮깁니다.", "Slides move by scroll snapping. Swipes and trackpads are the browser's own scrolling; the buttons, dots and ←/→ scroll smoothly.")}
        stage="fill"
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full max-w-xl">
              <Carousel
                key={`${v.orientation}-${v.autoplay}`}
                aria-label={tr("추천 여행", "Featured trips")}
                slidesPerView={v.slidesPerView}
                orientation={v.orientation}
                loop={v.loop}
                autoplay={v.autoplay}
                controls={v.controls}
                indicators={v.indicators}
                style={v.orientation === "vertical" ? ({ "--carousel-height": "300px" } as CSSProperties) : undefined}
              >
                {TRIPS.map((_, i) => <Carousel.Slide key={i}><Trip i={i} /></Carousel.Slide>)}
              </Carousel>
            </div>
          </Dir>
        )}
        code={(v) => snippet(["Carousel"], dirCode(v.rtl, jsx("Carousel", {
          "aria-label": tr("추천 여행", "Featured trips"),
          slidesPerView: unless(v.slidesPerView, 1),
          orientation: unless(v.orientation, "horizontal"),
          loop: v.loop,
          autoplay: v.autoplay,
          controls: v.controls ? undefined : raw("false"),
          indicators: v.indicators ? undefined : raw("false"),
        }, [`{trips.map((t) => (\n  <Carousel.Slide key={t.id}>\n    <TripCard trip={t} />\n  </Carousel.Slide>\n))}`])))}
      />

      <Examples>
        <Example
          title={tr("폭에 따라 여러 장", "Several at once, by width")}
          description={tr("slidesPerView에 객체를 주면 캐러셀 자신의 폭으로 고릅니다. 서버 렌더는 가장 작은 값입니다.", "Give slidesPerView an object to pick by the carousel's own width. The server renders the smallest.")}
          stage="fill"
          code={`<Carousel aria-label="${tr("팀원", "Team")}" slidesPerView={{ 0: 1, 420: 2, 640: 3 }} loop>
  {team.map((p) => (
    <Carousel.Slide key={p.id}>
      <ProfileCard person={p} />
    </Carousel.Slide>
  ))}
</Carousel>`}
        >
          <div className="w-full">
            <Carousel aria-label={tr("팀원", "Team")} slidesPerView={{ 0: 1, 420: 2, 640: 3 }} loop>
              {TEAM.map(([name, role]) => (
                <Carousel.Slide key={name}>
                  <div className="grid h-full gap-1 rounded-lg border bg-surface p-4">
                    <span className="font-medium">{name}</span>
                    <span className="text-sm text-text-hint">{role}</span>
                  </div>
                </Carousel.Slide>
              ))}
            </Carousel>
          </div>
        </Example>

        <Example
          title={tr("자동 넘김", "Automatic slide show")}
          description={tr("기본은 꺼져 있습니다. 켜면 멈춤 버튼이 탭 순서 맨 앞에 오고, 포인터나 포커스가 있으면 멈추며, 동작 줄이기에서는 사용자가 시작할 때까지 기다립니다. 도는 동안에는 슬라이드를 읽지 않습니다(aria-live=off).", "Off by default. When on, a pause button comes first in the tab order, the pointer or focus pauses it, and under reduced motion it waits for the user to start it. Slides aren't announced while it runs (aria-live=off).")}
          stage="fill"
          code={`<Carousel aria-label="${tr("공지", "Notices")}" autoplay={4000}>
  {notices.map((n) => (
    <Carousel.Slide key={n.id}>{n.text}</Carousel.Slide>
  ))}
</Carousel>`}
        >
          <div className="w-full max-w-lg">
            <Carousel aria-label={tr("공지", "Notices")} autoplay={4000}>
              {NOTICES.map((n) => <Carousel.Slide key={n}><p className="m-0 rounded-lg bg-surface-2 px-4 py-6 text-center">{n}</p></Carousel.Slide>)}
            </Carousel>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Carousel"
          note={tr("네이티브 속성은 <section>으로 갑니다. aria-label로 이름을 주세요(APG: 캐러셀은 이름 있는 영역).", "Native attributes go to the <section>. Name it with aria-label (APG: a carousel is a named region).")}
          rows={[
            { name: "children", type: "ReactNode", description: tr("Carousel.Slide들.", "Carousel.Slide elements.") },
            { name: "index", type: "number", description: tr("제어: 보이는 첫 슬라이드.", "Controlled: the first slide in view.") },
            { name: "defaultIndex", type: "number", default: "0", description: tr("비제어 시작 위치.", "Uncontrolled starting slide.") },
            { name: "onIndexChange", type: "(index: number) => void", description: tr("버튼·키·점·밀기·자동 넘김으로 바뀔 때.", "When a button, key, dot, swipe or the slide show moves it.") },
            { name: "slidesPerView", type: "number | Record<number, number>", default: "1", description: tr("한 번에 보이는 장 수, 또는 { 폭: 장 수 }(캐러셀 자신의 폭).", "Slides in view, or { width: count } by the carousel's own width.") },
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("세로는 --carousel-height(기본 320px)만큼 높습니다.", "Vertical is --carousel-height tall (320px by default).") },
            { name: "loop", type: "boolean", default: "false", description: tr("끝에서 처음으로, 처음에서 끝으로 돌아갑니다.", "Wraps from the last slide to the first and back.") },
            { name: "autoplay", type: "boolean | number", default: "false", description: tr("자동 넘김(true는 5000ms). 멈춤 버튼, 포인터·포커스에 멈춤, 동작 줄이기에서는 시작하지 않음.", "Automatic slide show (true is 5000ms). Pause button; pauses for pointer and focus; doesn't start under reduced motion.") },
            { name: "controls", type: "boolean", default: "true", description: tr("이전·다음 버튼.", "Previous and next buttons.") },
            { name: "indicators", type: "boolean", default: "true", description: tr("위치마다 점.", "A dot per position.") },
            { name: "prevLabel · nextLabel", type: "string", default: tr('"이전 슬라이드" · "다음 슬라이드"', '"Previous slide" · "Next slide"'), description: tr("버튼 이름.", "The buttons' names.") },
            { name: "slideLabel", type: "(index, total) => string", default: tr('"3 / 8"', '"3 of 8"'), description: tr("슬라이드 이름.", "Each slide's name.") },
            { name: "indicatorLabel", type: "(index) => string", default: tr('"3번 슬라이드"', '"Slide 3"'), description: tr("점 이름.", "Each dot's name.") },
            { name: "playLabel · pauseLabel", type: "string", default: tr('"자동 넘김 시작" · "자동 넘김 멈춤"', '"Start slide rotation" · "Stop slide rotation"'), description: tr("자동 넘김 버튼 이름.", "The slide-show button's names.") },
          ]}
        />
        <PropsTable
          title="Carousel.Slide"
          note={tr("role=\"group\"과 aria-roledescription(\"슬라이드\")을 받고, 위치(\"3 / 8\")로 이름 붙습니다. aria-label을 주면 그것이 이깁니다.", "Gets role=\"group\" and aria-roledescription (\"slide\"), named by its position (\"3 of 8\"). An aria-label of your own wins.")}
          rows={[{ name: "children", type: "ReactNode", description: tr("슬라이드 내용.", "The slide's content.") }]}
        />
      </Props>
    </>
  );
}
