import { useState } from "react";
import { Field, Transfer, type TransferOption } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const members = (): TransferOption[] => [
  { value: "kim", label: tr("김하늘", "Haneul Kim"), description: tr("프론트엔드", "Frontend") },
  { value: "lee", label: tr("이도윤", "Doyun Lee"), description: tr("백엔드", "Backend") },
  { value: "park", label: tr("박서연", "Seoyeon Park"), description: tr("휴가 중", "On leave"), disabled: true },
  { value: "choi", label: tr("최유나", "Yuna Choi"), description: tr("디자인", "Design") },
  { value: "seo", label: tr("서지민", "Jimin Seo"), description: tr("데이터", "Data") },
  { value: "jung", label: tr("정민호", "Minho Jung"), description: tr("운영", "Operations") },
];

const controls = {
  searchable: ctl.bool("searchable", true, { description: tr("양쪽 검색. 초성도 찾습니다.", "Search on both sides; Hangul initials work too.") }),
  sortable: ctl.bool("sortable", false, { description: tr("오른쪽 순서를 끌거나 키보드로 바꿉니다.", "Reorder the right side by dragging or with the keyboard.") }),
  disabled: ctl.bool("disabled", false),
  rtl: rtlControl,
};

function Demo({ searchable, sortable, disabled }: { searchable: boolean; sortable: boolean; disabled: boolean }) {
  const [value, setValue] = useState(["kim", "choi"]);
  return (
    <div style={{ width: "100%", maxWidth: 640 }}>
      <Field label={tr("프로젝트 멤버", "Project members")}>
        <Transfer options={members()} value={value} onValueChange={setValue} searchable={searchable} sortable={sortable} disabled={disabled} name="members" />
      </Field>
    </div>
  );
}

export default function TransferPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("항목을 체크하고 가운데 버튼으로 옮깁니다. 목록 안에서는 화살표·Space·Shift·Ctrl/⌘+A가 됩니다.", "Check items and move them with the buttons in the middle. In a list: arrows, Space, Shift and Ctrl/⌘+A.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Demo searchable={v.searchable} sortable={v.sortable} disabled={v.disabled} />
          </Dir>
        )}
        code={(v) =>
          snippet(["Field", "Transfer"], dirCode(v.rtl, jsx("Field", { label: tr("프로젝트 멤버", "Project members") }, [
            jsx("Transfer", {
              options: raw("members"),
              value: raw("value"),
              onValueChange: raw("setValue"),
              name: "members",
              searchable: v.searchable ? undefined : raw("false"),
              sortable: v.sortable || undefined,
              disabled: v.disabled || undefined,
            }),
          ])))
        }
      />

      <Examples>
        <Example
          title={tr("표의 열 고르기", "Choosing a table's columns")}
          description={tr("sortable이면 오른쪽이 손잡이 있는 Sortable이 되어, 보이는 열의 순서까지 정합니다. titles로 두 목록 이름을 바꿉니다.", "With sortable, the right side becomes a Sortable with grips, so it sets the visible columns' order too. titles renames the two lists.")}
          code={`<Transfer
  label="${tr("표시할 열", "Visible columns")}"
  options={columns}
  value={visible}
  onValueChange={setVisible}
  titles={["${tr("숨긴 열", "Hidden")}", "${tr("보이는 열", "Shown")}"]}
  sortable
  searchable={false}
/>`}
        >
          <Columns />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Transfer"
          note={tr("네이티브 속성은 role=\"group\" 상자로 갑니다. 옵션 모양은 Listbox·Select와 같습니다(label·textValue·disabled·description·icon).", "Native attributes go to the role=\"group\" box. Options have the Listbox and Select shape (label, textValue, disabled, description, icon).")}
          rows={[
            { name: "options", type: "TransferOption[]", required: true, description: tr("모든 항목. 왼쪽에는 value에 없는 것이 이 순서로 보입니다.", "Every item. The left side lists those not in value, in this order.") },
            { name: "value / defaultValue", type: "string[]", description: tr("오른쪽 항목들, 그 순서대로.", "The right side's items, in order.") },
            { name: "onValueChange", type: "(value: string[]) => void", description: tr("옮기거나 순서를 바꿀 때.", "On a move or a reorder.") },
            { name: "titles", type: "[ReactNode, ReactNode]", default: tr('["선택 가능", "선택됨"]', '["Available", "Selected"]'), description: tr("두 목록의 제목(목록 이름).", "The two lists' titles (their names).") },
            { name: "searchable", type: "boolean", default: "true", description: tr("양쪽 검색 상자(초성 포함).", "A search box on each side (Hangul initials too).") },
            { name: "sortable", type: "boolean", default: "false", description: tr("오른쪽 순서 바꾸기(Sortable). 검색 중에는 꺼집니다.", "Reorder the right side (Sortable); off while that side is searched.") },
            { name: "name / form", type: "string", description: tr("오른쪽 항목마다 같은 이름으로 제출. 폼 reset이면 처음 값으로.", "Each right-side item submitted under it; a form reset brings back the first value.") },
            { name: "disabled", type: "boolean", default: "false", description: tr("모두 꺼짐. Field의 disabled도 받습니다.", "All off; also taken from a Field.") },
            { name: "label", type: "string", description: tr("전체 이름(Field 안이면 Field 라벨).", "The whole's name (inside a Field, its label).") },
          ]}
        />
      </Props>
    </>
  );
}

function Columns() {
  const columns = [tr("주문 번호", "Order"), tr("고객", "Customer"), tr("상품", "Product"), tr("금액", "Amount"), tr("상태", "Status"), tr("주문일", "Date")].map((c) => ({ value: c, label: c }));
  const [visible, setVisible] = useState(() => [columns[0]!.value, columns[1]!.value, columns[3]!.value]);
  return (
    <div style={{ width: "100%", maxWidth: 640 }}>
      <Transfer label={tr("표시할 열", "Visible columns")} options={columns} value={visible} onValueChange={setVisible} titles={[tr("숨긴 열", "Hidden"), tr("보이는 열", "Shown")]} sortable searchable={false} />
    </div>
  );
}
