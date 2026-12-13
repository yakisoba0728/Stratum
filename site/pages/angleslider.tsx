import { useState } from "react";
import { AngleSlider, Field } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  step: ctl.number("step", 1, { min: 0.5, max: 45, step: 0.5, description: tr("화살표와 끌기의 단위(°).", "The arrow-key and drag unit (°).") }),
  marks: ctl.bool("marks", true, { description: tr("45°마다 눈금. 끌 때 눈금 근처에서 붙습니다.", "A tick every 45°; dragging near one snaps to it.") }),
  size: ctl.number("size", 96, { min: 48, max: 200, step: 8 }),
  showValue: ctl.bool("showValue", true),
  disabled: ctl.bool("disabled", false),
};

const compass = () => [
  { value: 0, label: tr("북", "N") }, { value: 90, label: tr("동", "E") },
  { value: 180, label: tr("남", "S") }, { value: 270, label: tr("서", "W") },
];

function Rotate() {
  const [deg, setDeg] = useState(30);
  return (
    <div className="flex items-center gap-6">
      <Field label={tr("회전", "Rotation")}>
        <AngleSlider value={deg} onValueChange={setDeg} marks />
      </Field>
      <div className="grid size-24 place-items-center rounded-md border border-line bg-surface-2">
        <div className="grid size-14 place-items-center rounded border border-line bg-surface text-xs text-text-hint" style={{ transform: `rotate(${deg}deg)` }}>
          {tr("사진", "Photo")}
        </div>
      </div>
    </div>
  );
}

export default function AngleSliderPage() {
  return (
    <>
      <Playground
        controls={controls}
        description={tr(
          "각도를 고르는 다이얼입니다. 0°가 위, 시계 방향. 화살표는 step(1°), Shift+화살표와 PageUp/PageDown은 15°, Home은 0°, End는 359°이고 0°와 360°를 넘어가면 감깁니다. 다이얼 어디든 끌 수 있고, 359°에서 0°로 넘어갈 때 바늘은 짧은 쪽으로 돕니다.",
          "A dial for an angle, 0° at the top, clockwise. Arrows move by step (1°), Shift+arrow and PageUp/PageDown by 15°, Home to 0° and End to 359°, wrapping past 0° and 360°. Drag anywhere on the dial; going from 359° to 0° the hand turns the short way.",
        )}
        render={(v) => <AngleSlider defaultValue={45} step={v.step} marks={v.marks} size={v.size} showValue={v.showValue} disabled={v.disabled} />}
        code={(v) => snippet(["AngleSlider"], jsx("AngleSlider", {
          name: "angle",
          defaultValue: 45,
          step: unless(v.step, 1),
          marks: v.marks,
          size: unless(v.size, 96),
          showValue: v.showValue ? undefined : false,
          disabled: v.disabled,
          onValueCommit: raw("(deg) => save(deg)"),
        }))}
      />

      <Examples>
        <Example
          title={tr("제어 값과 Field", "Controlled, in a Field")}
          description={tr("onValueChange는 끄는 동안 매번, onValueCommit은 손을 뗄 때와 키마다 한 번 부릅니다. 저장 요청은 onValueCommit에 두세요.", "onValueChange fires all through a drag; onValueCommit once on release and on each key. Save in onValueCommit.")}
          code={`const [deg, setDeg] = useState(30);

<Field label="${tr("회전", "Rotation")}">
  <AngleSlider value={deg} onValueChange={setDeg} marks />
</Field>
<img style={{ transform: \`rotate(\${deg}deg)\` }} … />`}
        >
          <Rotate />
        </Example>

        <Example
          title={tr("이름 붙은 눈금과 폼", "Labelled marks in a form")}
          description={tr("marks에 { value, label }을 주면 테두리 밖에 글자가 붙습니다. name을 주면 숨은 입력이 값을 폼에 싣고, 폼 초기화는 처음 값으로 돌립니다.", "Give marks { value, label } for text outside the rim. With name a hidden input carries the value; a form reset puts back the first value.")}
          code={`<form>
  <Field label="${tr("풍향", "Wind direction")}">
    <AngleSlider
      name="wind"
      defaultValue={225}
      step={5}
      size={128}
      marks={[
        { value: 0, label: "${tr("북", "N")}" }, { value: 90, label: "${tr("동", "E")}" },
        { value: 180, label: "${tr("남", "S")}" }, { value: 270, label: "${tr("서", "W")}" },
      ]}
    />
  </Field>
  <button type="reset">${tr("초기화", "Reset")}</button>
</form>`}
        >
          <form className="flex items-center gap-6" onSubmit={(e) => e.preventDefault()}>
            <Field label={tr("풍향", "Wind direction")}>
              <AngleSlider name="wind" defaultValue={225} step={5} size={128} marks={compass()} />
            </Field>
            <button type="reset" className="btn btn-secondary btn-sm">{tr("초기화", "Reset")}</button>
          </form>
        </Example>

        <Example
          title={tr("작게, 값 숨김", "Small, without the value")}
          description={tr("도구 막대처럼 좁은 곳에서는 showValue={false}와 작은 size를 씁니다. 값은 여전히 화면 읽기 프로그램이 읽습니다(aria-valuetext).", "In a toolbar, use showValue={false} and a small size; screen readers still read the value (aria-valuetext).")}
          code={`<AngleSlider aria-label="${tr("그림자 방향", "Shadow direction")}" defaultValue={135} step={15} size={48} showValue={false} />`}
        >
          <AngleSlider aria-label={tr("그림자 방향", "Shadow direction")} defaultValue={135} step={15} size={48} showValue={false} />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="AngleSlider"
          note={tr("네이티브 속성은 바깥 <div>로 갑니다. 손잡이가 role=\"slider\"(0–359)이고 Field의 id·레이블·설명·오류를 받습니다.", "Native attributes go to the outer <div>. The thumb is role=\"slider\" (0–359) and takes the Field's id, label, description and error.")}
          rows={[
            { name: "value / defaultValue", type: "number", default: "0", description: tr("각도(°). 0이 위, 시계 방향, 0–360으로 맞춥니다.", "Degrees, 0 at the top, clockwise, brought into 0–360.") },
            { name: "onValueChange", type: "(value: number) => void", description: tr("값이 바뀔 때마다(끄는 동안 포함).", "Every change, all through a drag.") },
            { name: "onValueCommit", type: "(value: number) => void", description: tr("손을 뗄 때(움직였으면)와 키마다.", "On release (if it moved) and on each key.") },
            { name: "step / shiftStep", type: "number", default: "1 / 15", description: tr("화살표·끌기 단위 / Shift+화살표·PageUp/PageDown 단위.", "The arrow and drag unit / the Shift+arrow and PageUp/PageDown unit.") },
            { name: "marks", type: "boolean | (number | { value, label? })[]", description: tr("테두리 눈금. true면 45°마다. 끌 때 4° 안이면 붙습니다.", "Ticks on the rim; true for every 45°. A drag within 4° snaps to one.") },
            { name: "name / disabled", type: "string / boolean", description: tr("숨은 입력으로 폼에 참여. Field의 비활성을 따릅니다.", "Takes part in forms through a hidden input; follows its Field's disabled.") },
            { name: "size", type: "number", default: "96", description: tr("지름(px).", "Diameter (px).") },
            { name: "format", type: "(value: number) => string", default: tr('"45°"(locale 숫자)', '"45°" (locale number)'), description: tr("가운데 글자와 aria-valuetext.", "The middle text and aria-valuetext.") },
            { name: "showValue", type: "boolean", default: "true", description: tr("가운데 값 글자.", "The value in the middle.") },
            { name: "locale", type: "string", description: tr("숫자 형식의 locale.", "The number format's locale.") },
          ]}
        />
      </Props>
    </>
  );
}
