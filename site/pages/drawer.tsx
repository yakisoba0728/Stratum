import { useState } from "react";
import { Avatar, Badge, Button, Checkbox, CheckboxGroup, Drawer, Field, RadioGroup, Radio, Select, Switch, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable, type Values } from "../lib/docs";
import { I } from "../lib/icons";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  side: ctl.radio("side", ["start", "end", "top", "bottom"], "end"),
  size: ctl.radio("size", ["sm", "md", "lg", "full"], "md"),
  dismissible: ctl.bool("dismissible", true, { description: "끄면 Esc·바깥 클릭·닫기 버튼을 거절합니다. 저장 버튼으로 닫아 보세요." }),
  closeButton: ctl.bool("머리의 닫기 버튼", true, { description: "Drawer.Header closeLabel={false}로 뺍니다." }),
  footer: ctl.bool("Drawer.Footer", true),
  rtl: { ...rtlControl, description: "start·end가 오른쪽·왼쪽으로 뒤바뀌고 미끄러지는 방향도 거울처럼 바뀝니다." },
};
type V = Values<typeof controls>;

const ACTIVITY = [
  ["김하늘", "‘가격 페이지 문구’를 검토로 옮겼습니다", "10분 전"],
  ["이도윤", "시안_v3.fig를 올렸습니다", "1시간 전"],
  ["박서준", "출시 일정을 12월 20일로 바꿨습니다", "어제"],
  ["최유나", "댓글 2개를 남겼습니다", "어제"],
] as const;

function DrawerDemo({ v }: { v: V }) {
  const [open, setOpen] = useState(false);
  return (
    <Drawer open={open} onOpenChange={setOpen} side={v.side} size={v.size} dismissible={v.dismissible} trigger={<Button variant="secondary" icon={I.bell}>활동 보기</Button>}>
      <Drawer.Header closeLabel={v.closeButton ? undefined : false}>
        <Drawer.Title>최근 활동</Drawer.Title>
        <Drawer.Description>‘웹사이트 개편’ 프로젝트 · 오늘</Drawer.Description>
      </Drawer.Header>
      <Drawer.Body>
        <ul className="grid gap-4 list-none">
          {ACTIVITY.map(([who, what, when]) => (
            <li key={what} className="flex items-start gap-3">
              <Avatar name={who} size="sm" />
              <div className="grid min-w-0 gap-0.5">
                <span className="text-sm"><b className="font-medium">{who}</b> 님이 {what}</span>
                <span className="text-xs text-text-hint">{when}</span>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <Switch label="새 활동을 메일로 받기" defaultChecked />
        </div>
      </Drawer.Body>
      {v.footer && (
        <Drawer.Footer>
          <Drawer.Close><Button variant="secondary">닫기</Button></Drawer.Close>
          <Button onClick={() => { setOpen(false); toast("알림 설정을 저장했습니다", { tone: "success" }); }}>저장</Button>
        </Drawer.Footer>
      )}
    </Drawer>
  );
}

const code = (v: V) =>
  snippet(["Button", "Drawer"], `const [open, setOpen] = useState(false);\n\n${dirCode(v.rtl, jsx("Drawer", {
    open: raw("open"), onOpenChange: raw("setOpen"), side: unless(v.side, "end"), size: unless(v.size, "md"),
    dismissible: v.dismissible ? undefined : raw("false"), trigger: raw("<Button variant=\"secondary\">활동 보기</Button>"),
  }, [
    jsx("Drawer.Header", { closeLabel: v.closeButton ? undefined : raw("false") }, [
      jsx("Drawer.Title", {}, "최근 활동"),
      jsx("Drawer.Description", {}, "‘웹사이트 개편’ 프로젝트 · 오늘"),
    ]),
    jsx("Drawer.Body", {}, "{/* 활동 목록 */}"),
    v.footer && jsx("Drawer.Footer", {}, [
      "<Drawer.Close><Button variant=\"secondary\">닫기</Button></Drawer.Close>",
      "<Button onClick={() => { setOpen(false); save(); }}>저장</Button>",
    ]),
  ]))}`);

function FilterDrawer() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string[]>(["progress", "review"]);
  return (
    <Drawer open={open} onOpenChange={setOpen} size="sm" trigger={<Button variant="secondary" icon={I.filter}>필터{status.length > 0 && <Badge count tone="accent">{status.length}</Badge>}</Button>}>
      <Drawer.Header>
        <Drawer.Title>작업 필터</Drawer.Title>
      </Drawer.Header>
      <Drawer.Body>
        <div className="grid gap-6">
          <CheckboxGroup label="상태" value={status} onValueChange={setStatus}>
            <Checkbox value="todo" label="대기" />
            <Checkbox value="progress" label="진행 중" />
            <Checkbox value="review" label="검토" />
            <Checkbox value="done" label="완료" />
          </CheckboxGroup>
          <Field label="담당자">
            <Select defaultValue="all" options={[{ value: "all", label: "모든 팀원" }, { value: "me", label: "나" }, { value: "none", label: "담당자 없음" }]} />
          </Field>
          <RadioGroup label="마감" defaultValue="any">
            <Radio value="any" label="상관없음" />
            <Radio value="week" label="이번 주" />
            <Radio value="late" label="지난 것만" />
          </RadioGroup>
        </div>
      </Drawer.Body>
      <Drawer.Footer>
        <Button variant="transparent" onClick={() => setStatus([])}>모두 지우기</Button>
        <Button onClick={() => { setOpen(false); toast(`필터 ${status.length}개를 적용했습니다`); }}>적용</Button>
      </Drawer.Footer>
    </Drawer>
  );
}

function ShareSheet() {
  return (
    <Drawer side="bottom" size="sm" trigger={<Button icon={I.share}>공유</Button>}>
      <Drawer.Header>
        <Drawer.Title>‘11월 정산 보고서’ 공유</Drawer.Title>
        <Drawer.Description>손잡이나 머리를 아래로 끌어서도 닫을 수 있습니다.</Drawer.Description>
      </Drawer.Header>
      <Drawer.Body>
        <div className="grid gap-2">
          <Drawer.Close><Button variant="secondary" block icon={I.link} onClick={() => toast("링크를 복사했습니다", { tone: "success" })}>링크 복사</Button></Drawer.Close>
          <Drawer.Close><Button variant="secondary" block icon={I.mail} onClick={() => toast("메일 창을 열었습니다")}>메일로 보내기</Button></Drawer.Close>
          <Drawer.Close><Button variant="secondary" block icon={I.download} onClick={() => toast("PDF를 내려받는 중입니다")}>PDF로 내려받기</Button></Drawer.Close>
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
        description="Drawer는 Dialog 위에 만든 모달입니다. 같은 모달 쌓기, 스크롤 잠금, 포커스 가두기와 복귀를 따릅니다."
        render={(v) => <Dir rtl={v.rtl}><DrawerDemo v={v} /></Dir>}
        code={code}
      />

      <Examples>
        <Example
          title="필터 패널"
          description="목록 화면 옆에서 여는 작은 패널. 적용하기 전까지 목록은 그대로입니다."
          code={`const [open, setOpen] = useState(false);
const [status, setStatus] = useState(["progress", "review"]);

<Drawer
  open={open}
  onOpenChange={setOpen}
  size="sm"
  trigger={<Button variant="secondary" icon={<FilterIcon />}>필터 <Badge count tone="accent">{status.length}</Badge></Button>}
>
  <Drawer.Header>
    <Drawer.Title>작업 필터</Drawer.Title>
  </Drawer.Header>
  <Drawer.Body>
    <CheckboxGroup label="상태" value={status} onValueChange={setStatus}>
      <Checkbox value="todo" label="대기" />
      <Checkbox value="progress" label="진행 중" />
      <Checkbox value="review" label="검토" />
      <Checkbox value="done" label="완료" />
    </CheckboxGroup>
    {/* 담당자 Select, 마감 RadioGroup … */}
  </Drawer.Body>
  <Drawer.Footer>
    <Button variant="transparent" onClick={() => setStatus([])}>모두 지우기</Button>
    <Button onClick={() => { setOpen(false); applyFilter(status); }}>적용</Button>
  </Drawer.Footer>
</Drawer>`}
        >
          <FilterDrawer />
        </Example>

        <Example
          title="아래 시트"
          description="side=&quot;bottom&quot;은 손잡이가 붙고 끌어 내려 닫을 수 있습니다. Drawer.Close로 감싼 버튼은 자기 onClick 뒤에 닫습니다."
          code={`<Drawer side="bottom" size="sm" trigger={<Button>공유</Button>}>
  <Drawer.Header>
    <Drawer.Title>‘11월 정산 보고서’ 공유</Drawer.Title>
  </Drawer.Header>
  <Drawer.Body>
    <div className="grid gap-2">
      <Drawer.Close><Button variant="secondary" block onClick={copyLink}>링크 복사</Button></Drawer.Close>
      <Drawer.Close><Button variant="secondary" block onClick={sendMail}>메일로 보내기</Button></Drawer.Close>
      <Drawer.Close><Button variant="secondary" block onClick={download}>PDF로 내려받기</Button></Drawer.Close>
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
          note="Dialog의 props(open·defaultOpen·onOpenChange·trigger·dismissible)를 모두 받습니다. size만 다릅니다."
          rows={[
            { name: "side", type: '"start" | "end" | "top" | "bottom"', default: '"end"', description: "미끄러져 나오는 가장자리. start/end는 글 방향의 왼쪽/오른쪽." },
            { name: "size", type: '"sm" | "md" | "lg" | "full"', default: '"md"', description: "start/end는 너비, top/bottom은 최대 높이(내용에 맞춰 줄어듦). --drawer-size로 직접 정해도 됩니다." },
            { name: "trigger", type: "ReactElement | ((props: TriggerProps) => ReactNode)", description: "여는 버튼. 상태 없이 열립니다." },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / boolean / (open: boolean) => void", default: "defaultOpen=false", description: "제어·비제어 열림." },
            { name: "dismissible", type: "boolean", default: "true", description: "false면 Esc·바깥 클릭·머리의 닫기 버튼·Drawer.Close·끌어 닫기를 거절합니다." },
          ]}
        />
        <PropsTable
          title="Drawer의 부품"
          rows={[
            { name: "Drawer.Header", type: "ComponentProps<\"div\"> & { closeLabel?: string | false }", default: 'closeLabel="닫기"', description: "제목 줄. 끝에 닫기 버튼(닫기 요청)이 붙고 false면 뺍니다." },
            { name: "Drawer.Title", type: "ComponentProps<\"h2\">", description: "서랍의 접근 가능한 이름." },
            { name: "Drawer.Description", type: "ComponentProps<\"p\">", description: "제목 아래 설명." },
            { name: "Drawer.Body", type: "ComponentProps<\"div\">", description: "스크롤되는 본문. 넘치면 키보드로도 스크롤됩니다." },
            { name: "Drawer.Footer", type: "ComponentProps<\"div\">", description: "아래에 붙는 동작 줄. 주 동작은 마지막에." },
            { name: "Drawer.Close", type: "{ children: ReactElement }", description: "감싼 버튼이 자기 onClick 뒤에 닫기 요청을 보냅니다(preventDefault하면 건너뜀)." },
          ]}
        />
      </Props>
    </>
  );
}
