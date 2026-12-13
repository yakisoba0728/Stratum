import { useState } from "react";
import { Cascader, Field, type CascaderOption } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const regions = (): CascaderOption[] => [
  {
    value: "seoul", label: tr("서울", "Seoul"), children: [
      { value: "gangnam", label: tr("강남구", "Gangnam"), children: [{ value: "yeoksam", label: tr("역삼동", "Yeoksam") }, { value: "samsung", label: tr("삼성동", "Samseong") }] },
      { value: "mapo", label: tr("마포구", "Mapo"), children: [{ value: "hapjeong", label: tr("합정동", "Hapjeong") }, { value: "seogyo", label: tr("서교동", "Seogyo") }] },
      { value: "jongno", label: tr("종로구", "Jongno"), disabled: true, children: [{ value: "sajik", label: tr("사직동", "Sajik") }] },
    ],
  },
  {
    value: "busan", label: tr("부산", "Busan"), children: [
      { value: "haeundae", label: tr("해운대구", "Haeundae"), children: [{ value: "u-dong", label: tr("우동", "U-dong") }] },
      { value: "suyeong", label: tr("수영구", "Suyeong"), children: [{ value: "gwangan", label: tr("광안동", "Gwangan") }] },
    ],
  },
  { value: "sejong", label: tr("세종", "Sejong") },
];

const controls = {
  searchable: ctl.bool("searchable", true, { description: tr("검색 상자. 초성으로도 찾습니다(ㄱㄴ → 강남).", "A search box. Hangul initials work too (ㄱㄴ finds 강남).") }),
  changeOnSelect: ctl.bool("changeOnSelect", false, { description: tr("중간 단계에서 멈춰도 값이 됩니다.", "A step on the way counts as a value too.") }),
  expandTrigger: ctl.radio("expandTrigger", ["click", "hover"], "click", { description: tr("다음 열을 여는 포인터 동작.", "What opens the next column with the pointer.") }),
  size: ctl.radio("size", ["md", "sm"], "md"),
  disabled: ctl.bool("disabled", false),
  rtl: rtlControl,
};

function Demo(v: { searchable: boolean; changeOnSelect: boolean; expandTrigger: "click" | "hover"; size: "md" | "sm"; disabled: boolean }) {
  const [value, setValue] = useState<string[]>(["seoul", "mapo", "hapjeong"]);
  return (
    <div style={{ width: 300 }}>
      <Field label={tr("배송 지역", "Delivery area")}>
        <Cascader
          options={regions()}
          value={value}
          onValueChange={setValue}
          searchable={v.searchable}
          changeOnSelect={v.changeOnSelect}
          expandTrigger={v.expandTrigger}
          size={v.size}
          disabled={v.disabled}
          name="region"
        />
      </Field>
    </div>
  );
}

export default function CascaderPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr("열린 채로 ↓/↑, →로 들어가고 ←로 나옵니다. 폰 폭에서는 시트에서 한 단계씩 들어갑니다.", "With it open, ↓/↑ move, → goes in and ← comes back. At phone width, a sheet steps in one level at a time.")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Demo {...v} />
          </Dir>
        )}
        code={(v) =>
          snippet(["Cascader", "Field"], dirCode(v.rtl, jsx("Field", { label: tr("배송 지역", "Delivery area") }, [
            jsx("Cascader", {
              options: raw("regions"),
              value: raw("value"),
              onValueChange: raw("setValue"),
              name: "region",
              searchable: v.searchable || undefined,
              changeOnSelect: v.changeOnSelect || undefined,
              expandTrigger: v.expandTrigger === "click" ? undefined : v.expandTrigger,
              size: v.size === "md" ? undefined : v.size,
              disabled: v.disabled || undefined,
            }),
          ])))
        }
      />

      <Examples>
        <Example
          title={tr("데이터 모양", "The data")}
          description={tr("옵션은 children으로 이어지는 트리입니다. 값은 단계마다 하나씩 든 경로 배열이고, name을 주면 단계마다 같은 이름으로 제출됩니다(formData.getAll).", "Options are a tree joined by children. The value is a path, one value per level; with name, each level is submitted under it (formData.getAll).")}
          code={`const regions = [
  {
    value: "seoul", label: "${tr("서울", "Seoul")}",
    children: [
      { value: "gangnam", label: "${tr("강남구", "Gangnam")}", children: [{ value: "yeoksam", label: "${tr("역삼동", "Yeoksam")}" }] },
      { value: "jongno", label: "${tr("종로구", "Jongno")}", disabled: true },
    ],
  },
  { value: "sejong", label: "${tr("세종", "Sejong")}" },
];

<Cascader options={regions} name="region" required defaultValue={["seoul", "gangnam", "yeoksam"]} />
// formData.getAll("region") → ["seoul", "gangnam", "yeoksam"]`}
        >
          <div style={{ width: 300 }}>
            <Cascader aria-label={tr("지역", "Area")} options={regions()} name="region" required defaultValue={["seoul", "gangnam", "yeoksam"]} />
          </div>
        </Example>
        <Example
          title={tr("마지막 단계만 보여 주기", "Show the last step only")}
          description={tr("displayRender로 트리거 글자를 바꿉니다. separator는 단계 사이 글자입니다.", "displayRender changes what the trigger shows; separator goes between the steps.")}
          code={`<Cascader options={regions} displayRender={(labels) => labels.at(-1)} />`}
        >
          <div style={{ width: 240 }}>
            <Cascader aria-label={tr("지역", "Area")} options={regions()} defaultValue={["busan", "suyeong", "gwangan"]} displayRender={(labels) => labels[labels.length - 1]} />
          </div>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Cascader"
          note={tr("네이티브 속성은 트리거 버튼으로 갑니다. Field 안에서는 라벨·설명·오류·필수·비활성을 Field에서 받습니다.", "Native attributes go to the trigger button. Inside a Field, the label, description, error, required and disabled come from the Field.")}
          rows={[
            { name: "options", type: "CascaderOption[]", required: true, description: tr("{ value, label, textValue?, disabled?, children? }의 트리.", "A tree of { value, label, textValue?, disabled?, children? }.") },
            { name: "value / defaultValue", type: "string[]", description: tr("고른 경로. 끝나지 않은 경로(changeOnSelect가 아니면)나 없는 경로는 값이 아닙니다.", "The chosen path. A path that doesn't end (without changeOnSelect) or doesn't exist is no value.") },
            { name: "onValueChange", type: "(value: string[], selected: CascaderOption[]) => void", description: tr("새 경로와 그 경로의 옵션들.", "The new path and the options along it.") },
            { name: "name / form", type: "string", description: tr("단계마다 같은 이름으로 제출. 폼 reset이면 처음 값으로.", "Each level submitted under it; a form reset brings back the first value.") },
            { name: "required / requiredMessage", type: "boolean / string", default: tr('"항목을 선택하세요."', '"Select an option."'), description: tr("비어 있으면 폼 제출을 막습니다.", "Holds back the form while empty.") },
            { name: "searchable", type: "boolean", default: "false", description: tr("경로 전체를 찾는 검색 상자(초성 포함). 열에서 글자를 쳐도 검색이 시작됩니다.", "A search box over whole paths (Hangul initials too). Typing in a column starts it as well.") },
            { name: "changeOnSelect", type: "boolean", default: "false", description: tr("중간 단계도 값이 됩니다. 패널은 그 열에 남습니다.", "A step on the way is a value too; the panel stays on its column.") },
            { name: "expandTrigger", type: '"click" | "hover"', default: '"click"', description: tr("다음 열을 여는 포인터 동작. 터치는 늘 누르기.", "What opens the next column with the pointer. Touch always taps.") },
            { name: "placeholder", type: "ReactNode", default: tr('"선택하세요"', '"Select…"'), description: tr("비어 있을 때 트리거 글자.", "The trigger's text while empty.") },
            { name: "separator", type: "string", default: '" / "', description: tr("트리거와 검색 결과에서 단계 사이 글자.", "Between the steps on the trigger and in search results.") },
            { name: "displayRender", type: "(labels, selected) => ReactNode", description: tr("트리거에 보일 것.", "What the trigger shows.") },
            { name: "size", type: '"md" | "sm"', default: '"md"', description: tr("트리거 높이.", "The trigger's height.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean / (open) => void", description: tr("Select·Popover와 같습니다.", "As on Select and Popover.") },
          ]}
        />
        <PropsTable
          title={tr("키보드", "Keyboard")}
          rows={[
            { name: "↓ ↑ · Home End", type: tr("열", "Column"), description: tr("열 안에서 움직입니다. 다음 열이 그 옵션 아래를 보여 줍니다.", "Move in the column; the next column shows what's under the option.") },
            { name: "→ · Enter · Space", type: tr("들어가기·고르기", "In · choose"), description: tr("아래가 있으면 다음 열로, 끝이면 경로를 고르고 닫습니다.", "Into the next column, or at an end choose the path and close.") },
            { name: "← · Backspace", type: tr("나오기", "Back"), description: tr("앞 열로(RTL에서는 →).", "Back a column (→ right to left).") },
            { name: tr("글자", "Letters"), type: tr("찾기", "Find"), description: tr("열 안에서 건너뛰거나, 검색 상자가 있으면 검색을 시작합니다.", "Jump within the column, or start a search when there's a search box.") },
            { name: "Esc", type: tr("닫기", "Close"), description: tr("닫고 트리거로 돌아갑니다.", "Close and return to the trigger.") },
          ]}
        />
      </Props>
    </>
  );
}
