import { useState, type CSSProperties } from "react";
import { Button, Field, Rating } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const controls = {
  count: ctl.number("count", 5, { min: 3, max: 10, step: 1 }),
  allowHalf: ctl.bool("allowHalf", false),
  clearable: ctl.bool("clearable", true, { description: tr("같은 별을 다시 누르면 지웁니다.", "Pressing the same star again clears it.") }),
  readOnly: ctl.bool("readOnly", false),
  disabled: ctl.bool("disabled", false),
  size: ctl.radio("size", ["sm", "md", "lg"], "md"),
  rtl: rtlControl,
};

const WORDS = tr(["", "별로예요", "아쉬워요", "보통이에요", "좋아요", "최고예요"], ["", "Poor", "Fair", "Okay", "Good", "Great"]);
const Heart = () => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2.1 0 3.6 1.2 5.4 3.2C13.8 6.2 15.3 5 17.4 5 21 5 23 8.6 21.6 11.8 19.5 16.4 12 21 12 21Z" /></svg>;

function Preview() {
  const [value, setValue] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="flex items-center gap-3">
      <Rating label={tr("숙소 평점", "Stay rating")} size="lg" value={value} onValueChange={setValue} onHoverChange={setHover} />
      <span className="text-sm text-text-hint" aria-hidden>{WORDS[Math.ceil(hover ?? value)]}</span>
    </div>
  );
}

function Review() {
  const [sent, setSent] = useState("");
  return (
    <form
      className="grid w-full max-w-sm gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setSent(JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))));
      }}
    >
      <Field label={tr("배송", "Delivery")} required>
        <Rating name="delivery" />
      </Field>
      <Field label={tr("상품", "Product")} description={tr("반 개 단위", "In halves")}>
        <Rating name="product" allowHalf defaultValue={3.5} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit">{tr("보내기", "Submit")}</Button>
        <Button type="reset" variant="secondary">{tr("초기화", "Reset")}</Button>
      </div>
      <output className="font-mono text-sm text-text-hint">{sent}</output>
    </form>
  );
}

export default function RatingPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr("라디오 그룹입니다. 탭으로 한 번 들어와 ←/→(Home·End)로 고르고, 포인터를 올리면 미리 보입니다. 읽기 전용은 \"5점 만점에 4점\" 같은 이미지 하나로 읽힙니다.", "A radio group: Tab in once, then ←/→ (Home, End) to choose; hovering previews. Read-only reads as one image, like \"Rated 4 out of 5\".")}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <Rating
              key={`${v.count}-${v.allowHalf}`}
              label={tr("평점", "Rating")}
              count={v.count}
              defaultValue={v.allowHalf ? 3.5 : 3}
              allowHalf={v.allowHalf}
              clearable={v.clearable}
              readOnly={v.readOnly}
              disabled={v.disabled}
              size={v.size}
            />
          </Dir>
        )}
        code={(v) => snippet(["Rating"], dirCode(v.rtl, jsx("Rating", {
          label: tr("평점", "Rating"),
          count: unless(v.count, 5),
          defaultValue: v.allowHalf ? 3.5 : 3,
          allowHalf: v.allowHalf,
          clearable: v.clearable ? undefined : raw("false"),
          readOnly: v.readOnly,
          disabled: v.disabled,
          size: unless(v.size, "md"),
        })))}
      />

      <Examples>
        <Example
          title={tr("폼과 Field", "In a form, with Field")}
          description={tr("name을 주면 숨은 라디오가 값을 보냅니다(0이면 보내지 않음). Field의 라벨·설명·필수가 그룹에 붙고, 폼을 초기화하면 처음 값으로 돌아갑니다.", "With a name, hidden radios submit the value (nothing for 0). Field's label, description and required attach to the group, and a form reset restores the first value.")}
          code={`<form onSubmit={…}>
  <Field label="${tr("배송", "Delivery")}" required>
    <Rating name="delivery" />
  </Field>
  <Field label="${tr("상품", "Product")}" description="${tr("반 개 단위", "In halves")}">
    <Rating name="product" allowHalf defaultValue={3.5} />
  </Field>
  <Button type="submit">${tr("보내기", "Submit")}</Button>
  <Button type="reset" variant="secondary">${tr("초기화", "Reset")}</Button>
</form>`}
        >
          <Review />
        </Example>

        <Example
          title={tr("미리보기 글", "Words for the preview")}
          description={tr("onHoverChange는 포인터가 가리키는 값(벗어나면 null)을 알려 줍니다.", "onHoverChange reports the value under the pointer (null when it leaves).")}
          code={`const [value, setValue] = useState(0);
const [hover, setHover] = useState<number | null>(null);

<Rating label="${tr("숙소 평점", "Stay rating")}" size="lg" value={value} onValueChange={setValue} onHoverChange={setHover} />
<span aria-hidden>{words[Math.ceil(hover ?? value)]}</span>`}
        >
          <Preview />
        </Example>

        <Example
          title={tr("아이콘 바꾸기", "Another icon")}
          description={tr("icon(채움)과 emptyIcon(빈 것; 없으면 icon을 흐리게)을 줍니다. 색은 --rating-color입니다.", "Give icon (filled) and emptyIcon (empty; icon dimmed by default). The colour is --rating-color.")}
          code={`<Rating label="${tr("관심", "Interest")}" count={3} icon={<HeartIcon />} defaultValue={2} style={{ "--rating-color": "var(--color-danger)" }} />`}
        >
          <Rating label={tr("관심", "Interest")} count={3} icon={<Heart />} defaultValue={2} style={{ "--rating-color": "var(--color-danger)" } as CSSProperties} />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Rating"
          note={tr("네이티브 속성은 그룹(<div role=\"radiogroup\">)으로 갑니다.", "Native attributes go to the group (<div role=\"radiogroup\">).")}
          rows={[
            { name: "value", type: "number", description: tr("제어 값(0은 비어 있음).", "Controlled value (0 is empty).") },
            { name: "defaultValue", type: "number", default: "0", description: tr("비제어 시작 값.", "Uncontrolled starting value.") },
            { name: "onValueChange", type: "(value: number) => void", description: tr("고르거나 지울 때.", "When chosen or cleared.") },
            { name: "count", type: "number", default: "5", description: tr("별 개수.", "How many stars.") },
            { name: "allowHalf", type: "boolean", default: "false", description: tr("반 개 단위.", "Half steps.") },
            { name: "clearable", type: "boolean", default: "true", description: tr("고른 별을 다시 누르면(또는 1에서 ←) 0으로.", "Pressing the chosen star again (or ← from 1) clears it.") },
            { name: "readOnly", type: "boolean", default: "false", description: tr("보여 주기만: 소수도 그대로 채웁니다.", "Display only; fills fractions exactly.") },
            { name: "disabled · required", type: "boolean", default: "false", description: tr("Field에서도 받습니다.", "Also taken from a Field.") },
            { name: "name · form", type: "string", description: tr("폼으로 보낼 이름과 폼 id.", "The name to submit, and a form id.") },
            { name: "icon · emptyIcon", type: "ReactNode", description: tr("채운 아이콘과 빈 아이콘.", "The filled and empty icons.") },
            { name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: tr("16 · 20 · 28px.", "16, 20 or 28px.") },
            { name: "label", type: "string", default: tr('"평점"', '"Rating"'), description: tr("그룹 이름(Field 안에서는 Field 라벨).", "The group's name (the Field's label inside a Field).") },
            { name: "getValueLabel", type: "(value: number) => string", default: tr('"3점"', '"3 stars"'), description: tr("각 라디오 이름.", "Each radio's name.") },
            { name: "onHoverChange", type: "(value: number | null) => void", description: tr("포인터 미리보기 값.", "The pointer preview value.") },
          ]}
        />
      </Props>
    </>
  );
}
