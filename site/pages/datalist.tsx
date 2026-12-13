import { Badge, DataList } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const ROWS = tr(
  [["주문 번호", "A-1042"], ["받는 분", "김하늘"], ["연락처", "010-1234-5678"], ["쿠폰", ""], ["결제 금액", "₩48,000"], ["배송지", "서울시 마포구 월드컵북로 396"]],
  [["Order", "A-1042"], ["Recipient", "Ava Chen"], ["Phone", "(415) 555-0132"], ["Coupon", ""], ["Total", "$48.00"], ["Ship to", "500 Howard St, San Francisco"]],
);

const controls = {
  layout: ctl.radio("layout", ["horizontal", "vertical"], "horizontal"),
  columns: ctl.number("columns", 2, { min: 1, max: 6, step: 1 }),
  variant: ctl.radio("variant", ["plain", "bordered"], "plain"),
  size: ctl.radio("size", ["md", "sm"], "md"),
  fullAddress: ctl.bool(tr("배송지 span=\"full\"", "address span=\"full\""), true),
  rtl: rtlControl,
};

export default function DataListPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr("열 수는 목록 자신의 폭으로 접힙니다(960px 미만 최대 3, 640px 미만 2, 400px 미만 1). 값이 없으면 \"—\"(화면 읽기 프로그램에는 \"없음\").", "Columns fold by the list's own width (at most 3 under 960px, 2 under 640px, 1 under 400px). An empty value shows \"—\" (read as \"None\").")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <div className="w-full">
              <DataList layout={v.layout} columns={v.columns} variant={v.variant} size={v.size}>
                {ROWS.map(([label, value], i) => (
                  <DataList.Item key={label} label={label} span={i === 5 && v.fullAddress ? "full" : undefined}>{value}</DataList.Item>
                ))}
              </DataList>
            </div>
          </Dir>
        )}
        code={(v) => snippet(["DataList"], dirCode(v.rtl, jsx("DataList", {
          layout: unless(v.layout, "horizontal"), columns: unless(v.columns, 1), variant: unless(v.variant, "plain"), size: unless(v.size, "md"),
        }, ROWS.map(([label, value], i) => jsx("DataList.Item", { label, span: i === 5 && v.fullAddress ? "full" : undefined }, value || "{null}")))))}
      />

      <Examples>
        <Example
          title={tr("상세 패널", "A details panel")}
          description={tr("값에는 무엇이든 넣습니다. 가로 배치는 한 열의 라벨 폭을 가장 긴 라벨에 맞춥니다.", "Values can be anything. Horizontal layout lines a column's labels up at the longest one.")}
          stage="fill"
          code={`<DataList>
  <DataList.Item label="${tr("상태", "Status")}"><Badge tone="success">${tr("배송 중", "Shipped")}</Badge></DataList.Item>
  <DataList.Item label="${tr("주문 번호", "Order")}"><span className="font-mono">A-1042</span></DataList.Item>
  <DataList.Item label="${tr("메모", "Note")}">{null}</DataList.Item>
</DataList>`}
        >
          <div className="w-full max-w-sm">
            <DataList>
              <DataList.Item label={tr("상태", "Status")}><Badge tone="success">{tr("배송 중", "Shipped")}</Badge></DataList.Item>
              <DataList.Item label={tr("주문 번호", "Order")}><span className="font-mono">A-1042</span></DataList.Item>
              <DataList.Item label={tr("메모", "Note")}>{null}</DataList.Item>
            </DataList>
          </div>
        </Example>

        <Example
          title={tr("테두리 표 모양", "Bordered, like a table")}
          description={tr("variant=\"bordered\"는 칸마다 선을 긋고 라벨에 옅은 바탕을 깝니다. span으로 칸을 걸칩니다.", "variant=\"bordered\" draws a line around every cell and tints the labels. span makes an item take several columns.")}
          stage="fill"
          code={`<DataList variant="bordered" layout="vertical" columns={3}>
  <DataList.Item label="${tr("이름", "Name")}">${tr("이도윤", "Noah Kim")}</DataList.Item>
  <DataList.Item label="${tr("역할", "Role")}">${tr("관리자", "Admin")}</DataList.Item>
  <DataList.Item label="${tr("2단계 인증", "Two-factor")}">${tr("켜짐", "On")}</DataList.Item>
  <DataList.Item label="${tr("마지막 로그인", "Last sign-in")}" span={2}>${tr("12월 14일 09:12 · 서울", "Dec 14, 09:12 · Seoul")}</DataList.Item>
  <DataList.Item label="${tr("소개", "Bio")}" emptyValue="${tr("아직 없음", "Not yet")}">{""}</DataList.Item>
</DataList>`}
        >
          <div className="w-full">
            <DataList variant="bordered" layout="vertical" columns={3}>
              <DataList.Item label={tr("이름", "Name")}>{tr("이도윤", "Noah Kim")}</DataList.Item>
              <DataList.Item label={tr("역할", "Role")}>{tr("관리자", "Admin")}</DataList.Item>
              <DataList.Item label={tr("2단계 인증", "Two-factor")}>{tr("켜짐", "On")}</DataList.Item>
              <DataList.Item label={tr("마지막 로그인", "Last sign-in")} span={2}>{tr("12월 14일 09:12 · 서울", "Dec 14, 09:12 · Seoul")}</DataList.Item>
              <DataList.Item label={tr("소개", "Bio")} emptyValue={tr("아직 없음", "Not yet")}>{""}</DataList.Item>
            </DataList>
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="DataList"
          note={tr("네이티브 속성은 <dl>로 갑니다. <dl>은 컨테이너 쿼리용 틀(.datalist-frame) 안에 그려집니다.", "Native attributes go to the <dl>, drawn inside a frame (.datalist-frame) that is the container for its queries.")}
          rows={[
            { name: "layout", type: '"horizontal" | "vertical"', default: '"horizontal"', description: tr("라벨 옆에 값, 또는 라벨 아래에 값.", "The value beside its label, or under it.") },
            { name: "columns", type: "number", default: "1", description: tr("쌍의 열 수(1–6). 목록이 좁으면 줄어듭니다.", "Columns of pairs (1–6). Fewer when the list is narrow.") },
            { name: "variant", type: '"plain" | "bordered"', default: '"plain"', description: tr("글자만, 또는 선과 라벨 바탕이 있는 표 모양.", "Text only, or a table-like box with lines and tinted labels.") },
            { name: "size", type: '"sm" | "md"', default: '"md"', description: tr("글자와 간격.", "Text and spacing.") },
            { name: "emptyValue", type: "ReactNode", default: '"—"', description: tr("값이 없는 항목에 보일 것.", "Shown for an item without a value.") },
            { name: "emptyLabel", type: "string", default: tr('"없음"', '"None"'), description: tr("기본 \"—\" 대신 읽는 낱말.", "The word read for the default \"—\".") },
          ]}
        />
        <PropsTable
          title="DataList.Item"
          note={tr("네이티브 속성은 <dt>·<dd>를 감싼 <div>로 갑니다.", "Native attributes go to the <div> around the <dt> and <dd>.")}
          rows={[
            { name: "label", type: "ReactNode", required: true, description: tr("무엇인지(<dt>).", "What it is (the <dt>).") },
            { name: "children", type: "ReactNode", description: tr("값(<dd>). undefined·null·false·\"\"이면 빈 값.", "The value (the <dd>). undefined, null, false or \"\" is empty.") },
            { name: "span", type: 'number | "full"', description: tr("걸치는 열 수(열 수로 잘림) 또는 한 줄 전체.", "Columns it takes (clamped to the columns), or the whole row.") },
            { name: "emptyValue", type: "ReactNode", description: tr("이 항목의 빈 값 표시(목록 것보다 우선).", "This item's empty value (over the list's).") },
            { name: "labelProps · valueProps", type: "ComponentProps<\"dt\" | \"dd\">", description: tr("<dt>·<dd>에 줄 속성.", "Attributes for the <dt> and <dd>.") },
          ]}
        />
      </Props>
    </>
  );
}
