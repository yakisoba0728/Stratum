import { IconButton, Separator } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";

const controls = {
  orientation: ctl.radio("orientation", ["horizontal", "vertical"], "horizontal"),
  decorative: ctl.bool("decorative", true, { description: tr("끄면 role=\"separator\"로 읽힙니다.", "Off: announced as role=\"separator\".") }),
};

export default function SeparatorPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) =>
          v.orientation === "horizontal" ? (
            <div className="grid w-full max-w-sm gap-3 rounded-lg bg-surface p-4 ring">
              <p className="text-sm font-medium">{tr("프로젝트 설정", "Project settings")}</p>
              <Separator decorative={v.decorative} />
              <p className="text-sm text-text-hint">{tr("이름, 주소, 공개 범위를 바꿉니다.", "Change the name, URL and visibility.")}</p>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-lg bg-surface px-4 py-2 ring">
              <span className="text-sm">{tr("파일 3개", "3 files")}</span>
              <Separator orientation="vertical" decorative={v.decorative} />
              <span className="text-sm text-text-hint">12.4 MB</span>
              <Separator orientation="vertical" decorative={v.decorative} />
              <span className="text-sm text-text-hint">{tr("어제 수정", "Edited yesterday")}</span>
            </div>
          )
        }
        code={(v) => {
          const sep = jsx("Separator", { orientation: unless(v.orientation, "horizontal"), decorative: v.decorative ? undefined : raw("false") });
          return snippet(["Separator"], v.orientation === "horizontal"
            ? jsx("div", { className: "grid gap-3" }, [tr("<p>프로젝트 설정</p>", "<p>Project settings</p>"), sep, tr("<p>이름, 주소, 공개 범위를 바꿉니다.</p>", "<p>Change the name, URL and visibility.</p>")])
            : jsx("div", { className: "flex items-center gap-3" }, [tr("<span>파일 3개</span>", "<span>3 files</span>"), sep, "<span>12.4 MB</span>"]));
        }}
      />

      <Examples>
        <Example
          title={tr("버튼 묶음 나누기", "Splitting a button group")}
          description={tr("묶음을 실제로 나누는 선이면 decorative={false}로 둡니다.", "When the line really splits the group, set decorative={false}.")}
          code={tr(`<div role="group" aria-label="편집" className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
  <IconButton label="새로 고침" icon={<RefreshIcon />} />
  <IconButton label="복사" icon={<CopyIcon />} />
  <Separator orientation="vertical" decorative={false} className="mx-1" />
  <IconButton label="링크" icon={<LinkIcon />} />
  <IconButton label="공유" icon={<ShareIcon />} />
</div>`, `<div role="group" aria-label="Edit" className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
  <IconButton label="Refresh" icon={<RefreshIcon />} />
  <IconButton label="Copy" icon={<CopyIcon />} />
  <Separator orientation="vertical" decorative={false} className="mx-1" />
  <IconButton label="Link" icon={<LinkIcon />} />
  <IconButton label="Share" icon={<ShareIcon />} />
</div>`)}
        >
          <div role="group" aria-label={tr("편집", "Edit")} className="flex items-center gap-1 rounded-lg bg-surface p-1 ring">
            <IconButton label={tr("새로 고침", "Refresh")} icon={I.refresh} />
            <IconButton label={tr("복사", "Copy")} icon={I.copy} />
            <Separator orientation="vertical" decorative={false} className="mx-1" />
            <IconButton label={tr("링크", "Link")} icon={I.link} />
            <IconButton label={tr("공유", "Share")} icon={I.share} />
          </div>
        </Example>

        <Example
          title={tr("메뉴처럼 쌓인 목록", "A stacked, menu-like list")}
          description={tr("여백이 없습니다. 간격은 부모의 gap이나 my-*로.", "It has no margin. Space it with the parent's gap or my-*.")}
          code={tr(`<div className="grid w-full max-w-xs rounded-lg bg-surface py-2 ring">
  <p className="px-4 py-2 text-sm">내 프로필</p>
  <p className="px-4 py-2 text-sm">알림 설정</p>
  <Separator className="my-2" />
  <p className="px-4 py-2 text-sm text-danger">로그아웃</p>
</div>`, `<div className="grid w-full max-w-xs rounded-lg bg-surface py-2 ring">
  <p className="px-4 py-2 text-sm">Profile</p>
  <p className="px-4 py-2 text-sm">Notification settings</p>
  <Separator className="my-2" />
  <p className="px-4 py-2 text-sm text-danger">Log out</p>
</div>`)}
        >
          <div className="grid w-full max-w-xs rounded-lg bg-surface py-2 ring">
            <p className="px-4 py-2 text-sm">{tr("내 프로필", "Profile")}</p>
            <p className="px-4 py-2 text-sm">{tr("알림 설정", "Notification settings")}</p>
            <Separator className="my-2" />
            <p className="px-4 py-2 text-sm text-danger">{tr("로그아웃", "Log out")}</p>
          </div>
        </Example>

        <Example
          title={tr("글 줄 안의 세로선", "Vertical lines in a line of text")}
          description={tr("<span>이라 <p>나 버튼 안에도 둘 수 있습니다.", "It's a <span>, so it can sit inside a <p> or a button.")}
          code={tr(`<p className="flex items-center gap-2 text-sm text-text-hint">
  김하늘 <Separator orientation="vertical" /> 3분 전 <Separator orientation="vertical" /> 댓글 4
</p>`, `<p className="flex items-center gap-2 text-sm text-text-hint">
  Alex Kim <Separator orientation="vertical" /> 3 min ago <Separator orientation="vertical" /> 4 comments
</p>`)}
        >
          <p className="flex items-center gap-2 text-sm text-text-hint">
            {tr("김하늘", "Alex Kim")} <Separator orientation="vertical" /> {tr("3분 전", "3 min ago")} <Separator orientation="vertical" /> {tr("댓글 4", "4 comments")}
          </p>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Separator"
          note={tr("<span>으로 그려 <p> 안에서도 올바른 HTML입니다. 네이티브 속성을 받습니다.", "Renders a <span>, so it's valid HTML inside a <p>. Accepts native props.")}
          rows={[
            { name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("가로는 줄을 가득, 세로는 flex 줄의 높이(최소 1em).", "Horizontal fills the line; vertical takes the flex line's height (at least 1em).") },
            { name: "decorative", type: "boolean", default: "true", description: tr("true면 role=\"none\"(보조 기술이 건너뜀). false면 role=\"separator\"와 aria-orientation.", "true: role=\"none\" (assistive tech skips it). false: role=\"separator\" with aria-orientation.") },
          ]}
        />
      </Props>
    </>
  );
}
