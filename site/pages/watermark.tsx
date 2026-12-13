import { Watermark } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  content: ctl.text("content", tr("대외비", "Confidential")),
  second: ctl.text(tr("둘째 줄", "second line"), tr("김하늘 · 2026-12-14", "Ava Chen · 2026-12-14")),
  rotate: ctl.number("rotate", -22, { min: -90, max: 90, step: 1 }),
  gap: ctl.number("gap", 80, { min: 0, max: 200, step: 8, description: tr("가로 간격(세로는 0.8배).", "The horizontal gap (vertical is 0.8×).") }),
  fontSize: ctl.number("fontSize", 14, { min: 10, max: 32, step: 1 }),
  protect: ctl.bool("protect", false),
};

const Body = () => (
  <div className="grid gap-2 text-sm">
    <p className="m-0 font-semibold">{tr("4분기 결제 장애 회고", "Q4 payments incident review")}</p>
    <p className="m-0 text-text-hint">{tr("12월 3일 14:02–14:47, 카드 결제의 12%가 실패했습니다. 원인은 승인 서버의 연결 풀 고갈입니다.", "On Dec 3, 14:02–14:47, 12% of card payments failed. The cause was an exhausted connection pool on the approval server.")}</p>
    <p className="m-0 text-text-hint">{tr("재발 방지: 연결 수 경보, 풀 크기 자동 조정, 승인 서버 이중화.", "Follow-ups: connection alerts, automatic pool sizing, a second approval server.")}</p>
  </div>
);

export default function WatermarkPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("글은 --watermark-color(본문 색)로 칠해져 밝음·어둠을 따릅니다. 클릭은 통과하고, 화면 읽기 프로그램은 읽지 않고, 인쇄에도 남습니다.", "The text is painted in --watermark-color (the body text colour), so it follows light and dark. Clicks go through, screen readers skip it, and it prints.")}
        render={(v) => (
          <Watermark
            key={String(v.protect)}
            content={[v.content, v.second].filter(Boolean)}
            rotate={v.rotate}
            gap={[v.gap, Math.round(v.gap * 0.8)]}
            fontSize={v.fontSize}
            protect={v.protect}
            className="w-full rounded-lg border bg-surface p-6"
          >
            <Body />
          </Watermark>
        )}
        code={(v) => snippet(["Watermark"], jsx("Watermark", {
          content: v.second ? raw(JSON.stringify([v.content, v.second])) : v.content,
          rotate: unless(v.rotate, -22),
          gap: v.gap === 80 ? undefined : raw(`[${v.gap}, ${Math.round(v.gap * 0.8)}]`),
          fontSize: unless(v.fontSize, 14),
          protect: v.protect,
        }, "<Report />"))}
      />

      <Examples>
        <Example
          title={tr("보호는 보안이 아닙니다", "Protection is not security")}
          description={tr("protect는 페이지에서 층을 지우거나 고치면 되살립니다(MutationObserver). 개발자 도구로 스타일시트를 바꾸거나, 네트워크로 원본을 받거나, 다른 사본을 보면 막지 못합니다. 유출 추적용 표시로만 쓰고, 보여서는 안 되는 내용은 서버에서 막으세요.", "protect puts the layer back when it's removed or edited in the page (a MutationObserver). It can't stop a changed stylesheet, the raw data from the network, or another copy. Use it to mark who saw what; keep what must not be seen on the server.")}
          code={`<Watermark content={[${tr('"대외비"', '"Confidential"')}, user.name]} protect>
  <Report />
</Watermark>`}
        >
          <Watermark content={[tr("대외비", "Confidential"), tr("김하늘", "Ava Chen")]} protect className="w-full rounded-lg border p-6"><Body /></Watermark>
        </Example>

        <Example
          title={tr("이미지", "An image")}
          description={tr("로고 같은 이미지를 브라우저에서 캔버스로 돌려 반복합니다(서버 렌더에는 없음). 다른 출처의 이미지는 CORS가 필요합니다.", "An image such as a logo is turned in a canvas in the browser and repeated (nothing in the server render). A cross-origin image needs CORS.")}
          code={`<Watermark image="/logo.svg" imageWidth={120} imageHeight={40} rotate={-15} gap={[48, 40]}>
  <Draft />
</Watermark>`}
        >
          <Watermark
            image={`data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect x="1" y="1" width="38" height="38" rx="9" fill="#3b5bdb"/><text x="48" y="26" font-family="sans-serif" font-size="15" font-weight="700" fill="#3b5bdb">Stratum</text></svg>')}`}
            imageWidth={120}
            imageHeight={40}
            rotate={-15}
            gap={[48, 40]}
            className="w-full rounded-lg border p-6"
          >
            <p className="m-0 h-32 text-sm text-text-hint">{tr("시안", "Draft")}</p>
          </Watermark>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Watermark"
          note={tr("네이티브 속성은 바깥 <div>(position: relative)로 갑니다. 층은 aria-hidden이고 pointer-events: none입니다.", "Native attributes go to the outer <div> (position: relative). The layer is aria-hidden with pointer-events: none.")}
          rows={[
            { name: "content", type: "string | string[]", description: tr("반복할 글. 배열은 줄마다.", "The text to repeat; an array is one line each.") },
            { name: "image", type: "string", description: tr("글 대신 반복할 이미지.", "An image to repeat instead.") },
            { name: "imageWidth · imageHeight", type: "number", default: "120 · 64", description: tr("이미지 크기(px).", "The image's size in px.") },
            { name: "rotate", type: "number", default: "-22", description: tr("기울기(도).", "The angle, in degrees.") },
            { name: "gap", type: "[number, number]", default: "[80, 64]", description: tr("반복 사이 간격(px).", "Space between repeats, in px.") },
            { name: "fontSize", type: "number", default: "14", description: tr("글 크기(px).", "Text size in px.") },
            { name: "opacity", type: "number", default: tr("글 0.1, 이미지 0.15", "0.1 text, 0.15 image"), description: tr("층의 불투명도.", "The layer's opacity.") },
            { name: "protect", type: "boolean", default: "false", description: tr("지우거나 고치면 되살림. 보안 아님.", "Restores the layer when removed or edited. Not security.") },
          ]}
        />
      </Props>
    </>
  );
}
