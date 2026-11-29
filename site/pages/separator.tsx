import { IconButton, Separator } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  decorative: ctl.bool("decorative", true, { description: "끄면 role=\"separator\"로 읽힙니다." }),
};

export default function SeparatorPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) =>
          v.orientation === "horizontal" ? (
            <div className="grid w-full max-w-sm gap-3 rounded-lg bg-surface p-4 ring">
              <p className="text-sm font-medium">프로젝트 설정</p>
              <Separator decorative={v.decorative} />
              <p className="text-sm text-text-hint">이름, 주소, 공개 범위를 바꿉니다.</p>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-lg bg-surface px-4 py-2 ring">
              <span className="text-sm">파일 3개</span>
              <Separator orientation="vertical" decorative={v.decorative} />
              <span className="text-sm text-text-hint">12.4 MB</span>
              <Separator orientation="vertical" decorative={v.decorative} />
              <span className="text-sm text-text-hint">어제 수정</span>
            </div>
          )
        }
        code={(v) => {
          const sep = jsx("Separator", { orientation: unless(v.orientation, "horizontal"), decorative: v.decorative ? undefined : raw("false") });
          return snippet(["Separator"], v.orientation === "horizontal"
            ? jsx("div", { className: "grid gap-3" }, ["<p>프로젝트 설정</p>", sep, "<p>이름, 주소, 공개 범위를 바꿉니다.</p>"])
            : jsx("div", { className: "flex items-center gap-3" }, ["<span>파일 3개</span>", sep, "<span>12.4 MB</span>"]));
        }}
      />

      <Examples>
        <Example
          title="버튼 묶음 나누기"
          description="세로 구분선은 flex 줄의 높이만큼 늘어납니다. 실제로 묶음을 나누는 선은 decorative={false}로 스크린리더에 알립니다. 화살표 키로 오가는 도구 모음이 필요하면 Toolbar와 Toolbar.Separator를 씁니다."
          code={`<div role="group" aria-label="편집" className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
  <IconButton label="새로 고침" icon={<RefreshIcon />} />
  <IconButton label="복사" icon={<CopyIcon />} />
  <Separator orientation="vertical" decorative={false} className="mx-1" />
  <IconButton label="링크" icon={<LinkIcon />} />
  <IconButton label="공유" icon={<ShareIcon />} />
</div>`}
        >
          <div role="group" aria-label="편집" className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
            <IconButton label="새로 고침" icon={I.refresh} />
            <IconButton label="복사" icon={I.copy} />
            <Separator orientation="vertical" decorative={false} className="mx-1" />
            <IconButton label="링크" icon={I.link} />
            <IconButton label="공유" icon={I.share} />
          </div>
        </Example>

        <Example
          title="메뉴처럼 쌓인 목록"
          description="Separator는 여백이 없습니다. 간격은 부모의 gap이나 my-* 유틸리티로 줍니다."
          code={`<div className="grid w-full max-w-xs rounded-lg bg-surface py-2 ring">
  <p className="px-4 py-2 text-sm">내 프로필</p>
  <p className="px-4 py-2 text-sm">알림 설정</p>
  <Separator className="my-2" />
  <p className="px-4 py-2 text-sm text-danger">로그아웃</p>
</div>`}
        >
          <div className="grid w-full max-w-xs rounded-lg bg-surface py-2 ring">
            <p className="px-4 py-2 text-sm">내 프로필</p>
            <p className="px-4 py-2 text-sm">알림 설정</p>
            <Separator className="my-2" />
            <p className="px-4 py-2 text-sm text-danger">로그아웃</p>
          </div>
        </Example>

        <Example
          title="글 줄 안의 세로선"
          description="Separator는 <span>이라 <p>나 버튼 안에도 둘 수 있습니다. 글 줄 안의 세로선은 글자 높이(1em)입니다."
          code={`<p className="flex items-center gap-2 text-sm text-text-hint">
  김하늘 <Separator orientation="vertical" /> 3분 전 <Separator orientation="vertical" /> 댓글 4
</p>`}
        >
          <p className="flex items-center gap-2 text-sm text-text-hint">
            김하늘 <Separator orientation="vertical" /> 3분 전 <Separator orientation="vertical" /> 댓글 4
          </p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Separator"
          note="<span>(가로는 block, 세로는 inline-block)으로 그려 <p>·버튼 안에서도 올바른 HTML입니다. 네이티브 속성을 받습니다. 1px --color-line 선."
          rows={[
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "가로는 줄을 가득, 세로는 flex 줄의 높이(최소 1em)." },
            { name: "decorative", type: "boolean", default: "true", description: "true면 role=\"none\"(보조 기술이 건너뜀). false면 role=\"separator\"와 aria-orientation." },
          ]}
        />
      </Props>
    </>
  );
}
