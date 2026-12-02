import { useState } from "react";
import { Avatar, Badge, Button, Checkbox, CheckboxGroup, Drawer, Field, RadioGroup, Radio, Select, Switch, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";
import { tr } from "../lib/i18n";

const controls = {
  side: ctl.radio("side", ["start", "end", "top", "bottom"], "end"),
  size: ctl.radio("size", ["sm", "md", "lg", "full"], "md"),
  dismissible: ctl.bool("dismissible", true, { description: tr("끄면 Esc로 닫히지 않습니다. 저장 버튼으로 닫아 보세요.", "When off, Esc won't close it. Close it with the Save button.") }),
  closeButton: ctl.bool(tr("머리의 닫기 버튼", "Close button in header"), true, { description: tr("Drawer.Header closeLabel={false}로 뺍니다.", "Remove it with Drawer.Header closeLabel={false}.") }),
  footer: ctl.bool("Drawer.Footer", true),
  rtl: { ...rtlControl, description: tr("start·end와 미끄러지는 방향이 거울처럼 바뀝니다.", "start/end and the slide direction mirror.") },
};
type V = Values<typeof controls>;

const ACTIVITY: readonly (readonly [string, string, string])[] = tr([
  ["김하늘", "‘가격 페이지 문구’를 검토로 옮겼습니다", "10분 전"],
  ["이도윤", "시안_v3.fig를 올렸습니다", "1시간 전"],
  ["박서준", "출시 일정을 12월 20일로 바꿨습니다", "어제"],
  ["최유나", "댓글 2개를 남겼습니다", "어제"],
], [
  ["Olivia Chen", "moved “Pricing page copy” to review", "10 min ago"],
  ["Daniel Park", "uploaded mockup_v3.fig", "1 hour ago"],
  ["Maya Patel", "moved the launch to December 20", "Yesterday"],
  ["Ethan Brooks", "left 2 comments", "Yesterday"],
]);

const D = {
  showActivity: tr("활동 보기", "View activity"),
  recent: tr("최근 활동", "Recent activity"),
  project: tr("‘웹사이트 개편’ 프로젝트 · 오늘", "“Website redesign” project · Today"),
  close: tr("닫기", "Close"),
  save: tr("저장", "Save"),
  filter: tr("필터", "Filter"),
  taskFilter: tr("작업 필터", "Task filters"),
  status: tr("상태", "Status"),
  todo: tr("대기", "To do"),
  progress: tr("진행 중", "In progress"),
  review: tr("검토", "In review"),
  done: tr("완료", "Done"),
  clearAll: tr("모두 지우기", "Clear all"),
  apply: tr("적용", "Apply"),
  share: tr("공유", "Share"),
  shareTitle: tr("‘11월 정산 보고서’ 공유", "Share “November settlement report”"),
  copyLink: tr("링크 복사", "Copy link"),
  mail: tr("메일로 보내기", "Send by email"),
  pdf: tr("PDF로 내려받기", "Download as PDF"),
};

function DrawerDemo({ v }: { v: V }) {
  const [open, setOpen] = useState(false);
  return (
    <Drawer open={open} onOpenChange={setOpen} side={v.side} size={v.size} dismissible={v.dismissible} trigger={<Button variant="secondary" icon={I.bell}>{D.showActivity}</Button>}>
      <Drawer.Header closeLabel={v.closeButton ? undefined : false}>
        <Drawer.Title>{D.recent}</Drawer.Title>
        <Drawer.Description>{D.project}</Drawer.Description>
      </Drawer.Header>
      <Drawer.Body>
        <ul className="grid gap-4 list-none">
          {ACTIVITY.map(([who, what, when]) => (
            <li key={what} className="flex items-start gap-3">
              <Avatar name={who} size="sm" />
              <div className="grid min-w-0 gap-0.5">
                <span className="text-sm"><b className="font-medium">{who}</b>{tr(" 님이 ", " ")}{what}</span>
                <span className="text-xs text-text-hint">{when}</span>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <Switch label={tr("새 활동을 메일로 받기", "Email me new activity")} defaultChecked />
        </div>
      </Drawer.Body>
      {v.footer && (
        <Drawer.Footer>
          <Drawer.Close><Button variant="secondary">{D.close}</Button></Drawer.Close>
          <Button onClick={() => { setOpen(false); toast(tr("알림 설정을 저장했습니다", "Notification settings saved"), { tone: "success" }); }}>{D.save}</Button>
        </Drawer.Footer>
      )}
    </Drawer>
  );
}

const code = (v: V) =>
  snippet(["Button", "Drawer"], `const [open, setOpen] = useState(false);\n\n${dirCode(v.rtl, jsx("Drawer", {
    open: raw("open"), onOpenChange: raw("setOpen"), side: unless(v.side, "end"), size: unless(v.size, "md"),
    dismissible: v.dismissible ? undefined : raw("false"), trigger: raw(`<Button variant="secondary">${D.showActivity}</Button>`),
  }, [
    jsx("Drawer.Header", { closeLabel: v.closeButton ? undefined : raw("false") }, [
      jsx("Drawer.Title", {}, D.recent),
      jsx("Drawer.Description", {}, D.project),
    ]),
    jsx("Drawer.Body", {}, `{/* ${tr("활동 목록", "activity list")} */}`),
    v.footer && jsx("Drawer.Footer", {}, [
      `<Drawer.Close><Button variant="secondary">${D.close}</Button></Drawer.Close>`,
      `<Button onClick={() => { setOpen(false); save(); }}>${D.save}</Button>`,
    ]),
  ]))}`);

function FilterDrawer() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string[]>(["progress", "review"]);
  return (
    <Drawer open={open} onOpenChange={setOpen} size="sm" trigger={<Button variant="secondary" icon={I.filter}>{D.filter}{status.length > 0 && <Badge count tone="accent">{status.length}</Badge>}</Button>}>
      <Drawer.Header>
        <Drawer.Title>{D.taskFilter}</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body>
        <div className="grid gap-6">
          <CheckboxGroup label={D.status} value={status} onValueChange={setStatus}>
            <Checkbox value="todo" label={D.todo} />
            <Checkbox value="progress" label={D.progress} />
            <Checkbox value="review" label={D.review} />
            <Checkbox value="done" label={D.done} />
          </CheckboxGroup>
          <Field label={tr("담당자", "Assignee")}>
            <Select defaultValue="all" options={[{ value: "all", label: tr("모든 팀원", "Everyone") }, { value: "me", label: tr("나", "Me") }, { value: "none", label: tr("담당자 없음", "Unassigned") }]} />
          </Field>
          <RadioGroup label={tr("마감", "Due")} defaultValue="any">
            <Radio value="any" label={tr("상관없음", "Any time")} />
            <Radio value="week" label={tr("이번 주", "This week")} />
            <Radio value="late" label={tr("지난 것만", "Overdue only")} />
          </RadioGroup>
        </div>
      </Drawer.Body>
      <Drawer.Footer>
        <Button variant="transparent" onClick={() => setStatus([])}>{D.clearAll}</Button>
        <Button onClick={() => { setOpen(false); toast(tr(`필터 ${status.length}개를 적용했습니다`, `Applied ${status.length} filters`)); }}>{D.apply}</Button>
      </Drawer.Footer>
    </Drawer>
  );
}

function ShareSheet() {
  return (
    <Drawer side="bottom" size="sm" trigger={<Button icon={I.share}>{D.share}</Button>}>
      <Drawer.Header>
        <Drawer.Title>{D.shareTitle}</Drawer.Title>
        <Drawer.Description>{tr("손잡이나 머리를 아래로 끌어서도 닫을 수 있습니다.", "You can also drag the handle or header down to close it.")}</Drawer.Description>
      </Drawer.Header>
      <Drawer.Body>
        <div className="grid gap-2">
          <Drawer.Close><Button variant="secondary" block icon={I.link} onClick={() => toast(tr("링크를 복사했습니다", "Link copied"), { tone: "success" })}>{D.copyLink}</Button></Drawer.Close>
          <Drawer.Close><Button variant="secondary" block icon={I.mail} onClick={() => toast(tr("메일 창을 열었습니다", "Opened a new email"))}>{D.mail}</Button></Drawer.Close>
          <Drawer.Close><Button variant="secondary" block icon={I.download} onClick={() => toast(tr("PDF를 내려받는 중입니다", "Downloading PDF"))}>{D.pdf}</Button></Drawer.Close>
        </div>
      </Drawer.Body>
    </Drawer>
  );
}

export default function DrawerPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("Dialog 위에 만든 모달이라 포커스와 스크롤 처리가 같습니다.", "A modal built on Dialog, so focus and scroll behave the same.")}
        render={(v) => <Dir rtl={v.rtl}><DrawerDemo v={v} /></Dir>}
        code={code}
      />

      <Examples>
        <Example
          title={tr("필터 패널", "Filter panel")}
          description={tr("적용하기 전까지 목록은 그대로입니다.", "The list stays as is until you apply.")}
          code={`const [open, setOpen] = useState(false);
const [status, setStatus] = useState(["progress", "review"]);

<Drawer
  open={open}
  onOpenChange={setOpen}
  size="sm"
  trigger={<Button variant="secondary" icon={<FilterIcon />}>${D.filter} <Badge count tone="accent">{status.length}</Badge></Button>}
>
  <Drawer.Header>
    <Drawer.Title>${D.taskFilter}</Drawer.Title>
  </Drawer.Header>
  <Drawer.Body>
    <CheckboxGroup label="${D.status}" value={status} onValueChange={setStatus}>
      <Checkbox value="todo" label="${D.todo}" />
      <Checkbox value="progress" label="${D.progress}" />
      <Checkbox value="review" label="${D.review}" />
      <Checkbox value="done" label="${D.done}" />
    </CheckboxGroup>
    {/* ${tr("담당자 Select, 마감 RadioGroup …", "assignee Select, due date RadioGroup …")} */}
  </Drawer.Body>
  <Drawer.Footer>
    <Button variant="transparent" onClick={() => setStatus([])}>${D.clearAll}</Button>
    <Button onClick={() => { setOpen(false); applyFilter(status); }}>${D.apply}</Button>
  </Drawer.Footer>
</Drawer>`}
        >
          <FilterDrawer />
        </Example>

        <Example
          title={tr("아래 시트", "Bottom sheet")}
          description={tr("손잡이를 끌어 내려 닫아 보세요.", "Drag the handle down to close it.")}
          code={`<Drawer side="bottom" size="sm" trigger={<Button>${D.share}</Button>}>
  <Drawer.Header>
    <Drawer.Title>${D.shareTitle}</Drawer.Title>
  </Drawer.Header>
  <Drawer.Body>
    <div className="grid gap-2">
      <Drawer.Close><Button variant="secondary" block onClick={copyLink}>${D.copyLink}</Button></Drawer.Close>
      <Drawer.Close><Button variant="secondary" block onClick={sendMail}>${D.mail}</Button></Drawer.Close>
      <Drawer.Close><Button variant="secondary" block onClick={download}>${D.pdf}</Button></Drawer.Close>
    </div>
  </Drawer.Body>
</Drawer>`}
        >
          <ShareSheet />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Drawer"
          note={tr("Dialog의 props를 모두 받습니다. size만 다릅니다.", "Takes all of Dialog's props; only size differs.")}
          rows={[
            { name: "side", type: '"start" | "end" | "top" | "bottom"', default: '"end"', description: tr("미끄러져 나오는 가장자리. start/end는 글 방향의 왼쪽/오른쪽.", "The edge it slides from. start/end follow the text direction.") },
            { name: "size", type: '"sm" | "md" | "lg" | "full"', default: '"md"', description: tr("start/end는 너비, top/bottom은 최대 높이. --drawer-size로도 정합니다.", "Width for start/end, max height for top/bottom. Also set with --drawer-size.") },
            { name: "trigger", type: "ReactElement | ((props: TriggerProps) => ReactNode)", description: tr("여는 버튼. 상태 없이 열립니다.", "The opening button. Opens without state.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen=false", description: tr("제어·비제어 열림.", "Controlled or uncontrolled open state.") },
            { name: "dismissible", type: "boolean", default: "true", description: tr("false면 닫기 요청을 모두 거절합니다(Esc, 끌어 닫기 등).", "When false, refuses every close request (Esc, drag to close, and so on).") },
          ]}
        />
        <PropsTable
          title={tr("Drawer의 부품", "Drawer parts")}
          rows={[
            { name: "Drawer.Header", type: "ComponentProps<\"div\"> & { closeLabel?: string | false }", default: tr('closeLabel="닫기"', 'closeLabel="Close"'), description: tr("제목 줄. 끝에 닫기 버튼이 붙고, false면 뺍니다.", "The title row, with a close button at the end; false removes it.") },
            { name: "Drawer.Title", type: "ComponentProps<\"h2\">", description: tr("서랍의 접근 가능한 이름.", "Accessible name of the drawer.") },
            { name: "Drawer.Description", type: "ComponentProps<\"p\">", description: tr("제목 아래 설명.", "Description under the title.") },
            { name: "Drawer.Body", type: "ComponentProps<\"div\">", description: tr("스크롤되는 본문. 키보드로도 스크롤됩니다.", "The scrolling body. Keyboard-scrollable too.") },
            { name: "Drawer.Footer", type: "ComponentProps<\"div\">", description: tr("아래에 붙는 동작 줄. 주 동작은 마지막에.", "Action row pinned to the bottom. Put the primary action last.") },
            { name: "Drawer.Close", type: "{ children: ReactElement }", description: tr("감싼 버튼의 onClick 뒤에 닫습니다. preventDefault하면 건너뜁니다.", "Closes after the wrapped button's onClick; preventDefault skips it.") },
          ]}
        />
      </Props>
    </>
  );
}
