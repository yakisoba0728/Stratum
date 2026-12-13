import { useState } from "react";
import { Button, Image, Lightbox } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

/** A room as an SVG data URI (no network): a wall, a window and a floor. */
const room = (wall: string, floor: string, light: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600" width="900" height="600"><rect width="900" height="600" fill="${wall}"/><rect x="520" y="90" width="260" height="300" rx="6" fill="${light}"/><path d="M650 90v300M520 240h260" stroke="${wall}" stroke-width="10"/><rect y="430" width="900" height="170" fill="${floor}"/><rect x="90" y="330" width="300" height="120" rx="14" fill="${floor}" opacity=".7"/></svg>`,
  )}`;

const ROOMS = [
  { src: room("#e9e4dc", "#b89a7a", "#cfe0ea"), alt: tr("거실, 남향 큰 창", "Living room with a large south window") },
  { src: room("#dfe5e1", "#8f8170", "#d8e6ee"), alt: tr("침실, 붙박이장", "Bedroom with built-in closet") },
  { src: room("#efe8e1", "#a7896a", "#e3ecf1"), alt: tr("주방, 아일랜드 식탁", "Kitchen with an island") },
  { src: room("#e3e0ea", "#7f7a8c", "#d9e4ec"), alt: tr("서재", "Study") },
];

const controls = {
  ratio: ctl.radio("ratio", ["16/9", "4/3", "1", tr("없음", "none")], "16/9"),
  fit: ctl.radio("fit", ["cover", "contain"], "cover"),
  preview: ctl.bool("preview", true, { description: tr("누르면 Lightbox로 크게 봅니다.", "Press to view it larger in a Lightbox.") }),
  broken: ctl.bool(tr("잘못된 src", "broken src"), false),
  placeholder: ctl.bool("placeholder", true),
};

function Controlled() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>{tr("사진 4장 보기", "View 4 photos")}</Button>
      <Lightbox images={ROOMS.map((r) => ({ ...r, width: 900, height: 600 }))} open={open} onOpenChange={setOpen} loop />
    </>
  );
}

export default function ImagePage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("불러오는 동안 Skeleton 색의 자리를 두고, 실패하면 대체 표시로 바뀝니다. 기본은 지연 로딩(loading=\"lazy\")입니다.", "A Skeleton-toned placeholder holds the space while it loads, and a fallback takes over if it fails. Lazy by default (loading=\"lazy\").")}
        render={(v) => (
          <div className="w-full max-w-md">
            <Image
              key={`${v.broken}`}
              src={v.broken ? "/missing.jpg" : ROOMS[0]!.src}
              alt={ROOMS[0]!.alt}
              ratio={v.ratio === "16/9" ? 16 / 9 : v.ratio === "4/3" ? 4 / 3 : v.ratio === "1" ? 1 : undefined}
              fit={v.fit}
              preview={v.preview}
              placeholder={v.placeholder}
              width={900}
              height={600}
            />
          </div>
        )}
        code={(v) => snippet(["Image"], jsx("Image", {
          src: v.broken ? "/missing.jpg" : "/rooms/living.jpg",
          alt: ROOMS[0]!.alt,
          ratio: v.ratio === "16/9" ? raw("16 / 9") : v.ratio === "4/3" ? raw("4 / 3") : v.ratio === "1" ? 1 : undefined,
          fit: unless(v.fit, "cover"),
          preview: v.preview,
          placeholder: v.placeholder ? undefined : raw("false"),
          width: 900,
          height: 600,
        }))}
      />

      <Examples>
        <Example
          title={tr("사진 묶음", "A set of photos")}
          description={tr("Image.Group 안의 Image는 하나의 Lightbox로 이어집니다. ←/→·밀기로 넘기고, 확대(버튼·휠·두 손가락)한 채 끌어 봅니다. 누른 썸네일에서 커지며 열리고 닫히면 그 썸네일로 포커스가 돌아갑니다.", "Images inside an Image.Group share one Lightbox: ←/→ or a swipe moves between them, and you can zoom (buttons, wheel, pinch) and drag. It grows out of the thumbnail you pressed, and focus returns to it on close.")}
          stage="fill"
          code={`<Image.Group loop>
  <div className="grid grid-cols-4 gap-2">
    {photos.map((p) => (
      <Image key={p.src} src={p.src} alt={p.alt} ratio={1} width={900} height={600} />
    ))}
  </div>
</Image.Group>`}
        >
          <Image.Group loop>
            <div className="grid w-full max-w-lg grid-cols-4 gap-2">
              {ROOMS.map((r) => <Image key={r.alt} src={r.src} alt={r.alt} ratio={1} width={900} height={600} className="rounded-md" />)}
            </div>
          </Image.Group>
        </Example>

        <Example
          title={tr("대체 이미지와 대체 표시", "Fallback image or fallback content")}
          description={tr("fallback에 주소를 주면 한 번 더 시도하고, 그것도 실패하거나 노드를 주면 그 내용을 보입니다. 기본 대체 표시는 alt를 이름으로 가집니다.", "Give fallback a URL to try once more; if that fails too, or you give a node, it's shown instead. The default fallback is named by alt.")}
          code={`<Image src="/missing.jpg" alt="${tr("대표 사진", "Cover photo")}" ratio={4 / 3} fallback={backupSrc} />
<Image src="/missing.jpg" alt="${tr("대표 사진", "Cover photo")}" ratio={4 / 3} />`}
        >
          <div className="grid w-full max-w-md grid-cols-2 gap-3">
            <Image src="/missing.jpg" alt={tr("대표 사진", "Cover photo")} ratio={4 / 3} fallback={ROOMS[2]!.src} />
            <Image src="/missing.jpg" alt={tr("대표 사진", "Cover photo")} ratio={4 / 3} />
          </div>
        </Example>

        <Example
          title={tr("Lightbox만 쓰기", "Lightbox on its own")}
          description={tr("Image 없이 열고 닫음을 직접 다룹니다. Dialog 위에 만들어져 포커스 가둠·Esc·바깥 스크롤 잠금이 같습니다.", "Open and close it yourself, without Image. It's built on Dialog: the same focus trap, Esc and scroll lock.")}
          code={`const [open, setOpen] = useState(false);

<Button onClick={() => setOpen(true)}>${tr("사진 4장 보기", "View 4 photos")}</Button>
<Lightbox images={photos} open={open} onOpenChange={setOpen} loop />`}
        >
          <Controlled />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Image"
          note={tr("className·style은 틀(<span>)로, 나머지 네이티브 속성과 ref는 <img>로 갑니다.", "className and style go to the frame (<span>); other native attributes and ref go to the <img>.")}
          rows={[
            { name: "src", type: "string", description: tr("이미지 주소.", "The image URL.") },
            { name: "alt", type: "string", required: true, description: tr("대체 글. 장식이면 \"\".", "Alternative text; \"\" for decoration.") },
            { name: "ratio", type: "number | string", description: tr("가로세로 비율(16 / 9, \"4 / 3\"). 불러오기 전에도 자리를 잡습니다.", "Aspect ratio (16 / 9, \"4 / 3\"). Holds the space before it loads.") },
            { name: "fit", type: '"cover" | "contain"', default: '"cover"', description: tr("비율 상자를 채우는 방법.", "How it fills the ratio box.") },
            { name: "fallback", type: "string | ReactNode", description: tr("실패하면: 주소는 한 번 더 시도, 노드는 그대로 보임.", "On failure: a URL is tried once more, a node is shown.") },
            { name: "placeholder", type: "boolean", default: "true", description: tr("불러오는 동안 Skeleton 색 자리.", "A Skeleton-toned placeholder while loading.") },
            { name: "preview", type: "boolean", default: tr("false (Image.Group 안에서는 true)", "false (true inside an Image.Group)"), description: tr("버튼으로 감싸 누르면 Lightbox로 엽니다. Image.Group 안이면 묶음으로.", "Wraps it in a button that opens a Lightbox; inside an Image.Group, the whole set.") },
            { name: "previewSrc", type: "string", description: tr("크게 볼 때 쓸 더 큰 이미지.", "A larger image for the preview.") },
            { name: "caption", type: "ReactNode", description: tr("Lightbox 아래 설명.", "A caption under it in the Lightbox.") },
            { name: "previewLabel", type: "string", default: tr('"{alt} 크게 보기"', '"View {alt} larger"'), description: tr("미리보기 버튼 이름.", "The preview button's name.") },
            { name: "loading · decoding", type: "string", default: '"lazy" · "async"', description: tr("<img> 기본값.", "The <img> defaults.") },
          ]}
        />
        <PropsTable
          title="Image.Group"
          note={tr("자기 요소를 그리지 않습니다. 아래 Lightbox 속성 중 loop·maxZoom·onIndexChange·onOpenChange·aria-label이 지나갑니다.", "Renders no element. Of the Lightbox props below, loop, maxZoom, onIndexChange, onOpenChange and aria-label pass through.")}
          rows={[{ name: "children", type: "ReactNode", description: tr("Image가 들어 있는 내용(깊이 상관없음, 문서 순서대로).", "Content containing Images, at any depth, in document order.") }]}
        />
        <PropsTable
          title="Lightbox"
          note={tr("Dialog 속성(onOpenChange, trigger, aria-label 등)도 받습니다.", "Also takes Dialog props (onOpenChange, trigger, aria-label and so on).")}
          rows={[
            { name: "images", type: "{ src, alt, caption?, width?, height? }[]", required: true, description: tr("보일 이미지.", "The images to show.") },
            { name: "open · defaultOpen", type: "boolean", description: tr("열림(제어·비제어).", "Open state (controlled or not).") },
            { name: "index · defaultIndex", type: "number", default: "0", description: tr("보이는 이미지.", "The image shown.") },
            { name: "onIndexChange", type: "(index: number) => void", description: tr("넘길 때.", "When it moves.") },
            { name: "loop", type: "boolean", default: "false", description: tr("끝에서 처음으로.", "Wraps around.") },
            { name: "maxZoom", type: "number", default: "4", description: tr("최대 배율.", "The largest zoom.") },
            { name: "origin", type: "Element | (index) => Element", description: tr("커지며 열릴 출발점(썸네일). 없으면 제자리에서 나타남. 동작 줄이기에서는 페이드.", "Where it grows from (a thumbnail). Without it, it fades in place; a fade under reduced motion too.") },
          ]}
        />
      </Props>
    </>
  );
}
