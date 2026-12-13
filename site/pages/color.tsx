import { useState } from "react";
import { ColorArea, ColorField, ColorPicker, ColorSlider, ColorSwatch, ColorSwatchPicker, Field, LocaleProvider, contrastRatio, formatColor, parseColor, type ColorFormat } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";
import { Dir, dirCode, rtlControl } from "../lib/rtl";

const BRAND = tr("브랜드 색", "Brand color");
const SWATCHES = ["#ef4444", "#f59e0b", "#16a34a", "#2563eb", "#a855f7"];

const controls = {
  alpha: ctl.bool(tr("불투명도 슬라이더 (alpha)", "Opacity slider (alpha)"), false),
  format: ctl.radio("format", ["hex", "rgb", "hsl"], "hex"),
  swatches: ctl.bool("swatches", true),
  size: ctl.radio("size", ["md", "sm"], "md"),
  disabled: ctl.bool("disabled", false),
  locale: ctl.select("locale", ["ko-KR", "en-US"], tr("ko-KR", "en-US")),
  rtl: rtlControl,
};

function PartsExample() {
  const [color, setColor] = useState("#2563eb");
  const c = parseColor(color);
  const white = { r: 255, g: 255, b: 255, a: 1 };
  return (
    <div className="grid w-full max-w-xs gap-3">
      <ColorArea value={color} onValueChange={setColor} />
      <ColorSlider channel="hue" value={color} onValueChange={setColor} label={tr("색상", "Hue")} />
      <ColorSlider channel="alpha" value={color} onValueChange={setColor} label={tr("불투명도", "Opacity")} />
      <div className="flex items-center gap-3">
        <ColorSwatch color={color} size="lg" />
        <span className="font-mono text-sm">{color}</span>
        {c && <span className="text-xs text-text-hint">{tr("흰 글자 대비", "Contrast with white")} {contrastRatio(c, white).toFixed(2)}:1</span>}
      </div>
    </div>
  );
}

function FieldExample() {
  const [format, setFormat] = useState<ColorFormat>("hex");
  const [color, setColor] = useState("#dc2626");
  const c = parseColor(color);
  return (
    <div className="grid w-full max-w-xs gap-3">
      <Field label={tr("결제 실패 알림 색", "Payment-failure alert color")} description={tr("#fa0, rgb(…), hsl(…), color: #fff; 모두 됩니다", "#fa0, rgb(…), hsl(…) or color: #fff; all work")}>
        <ColorField value={color} onValueChange={setColor} format={format} />
      </Field>
      <div className="flex gap-2 text-xs">
        {(["hex", "rgb", "hsl"] as const).map((f) => (
          <button key={f} type="button" className="btn btn-sm btn-secondary" aria-pressed={f === format} onClick={() => setFormat(f)}>{f}</button>
        ))}
      </div>
      {c && <p className="m-0 font-mono text-xs text-text-hint">{formatColor(c, "rgb")}</p>}
    </div>
  );
}

export default function ColorPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="start"
        description={tr(
          "색 고르기. 트리거가 색과 값을 보여 주고, 패널에서 채도·명도 영역, 색상·불투명도, 값 입력, 견본으로 고릅니다. 값은 hex(투명하면 #rrggbbaa).",
          "Pick a color. The trigger shows the color and its value; the panel has a saturation/brightness area, hue and opacity, a value field and swatches. The value is hex (#rrggbbaa when not opaque).",
        )}
        render={(v) => (
          <Dir rtl={v.rtl}>
            <LocaleProvider locale={v.locale}>
              <div className="w-full max-w-xs">
                <Field label={BRAND}>
                  <ColorPicker
                    defaultValue="#336791"
                    alpha={v.alpha}
                    format={v.format as ColorFormat}
                    swatches={v.swatches ? SWATCHES : undefined}
                    size={v.size}
                    disabled={v.disabled}
                  />
                </Field>
              </div>
            </LocaleProvider>
          </Dir>
        )}
        code={(v) => snippet(["ColorPicker", "Field"], dirCode(v.rtl, jsx("Field", { label: BRAND }, jsx("ColorPicker", {
          name: "brand",
          defaultValue: "#336791",
          alpha: v.alpha,
          format: unless(v.format, "hex"),
          swatches: v.swatches ? raw(`[${SWATCHES.map((s) => `"${s}"`).join(", ")}]`) : undefined,
          size: unless(v.size, "md"),
          disabled: v.disabled,
        }))))}
      />

      <Examples>
        <Example
          title={tr("부품 따로", "The parts on their own")}
          description={tr(
            "ColorArea(채도×명도, 화살표·Shift·PageUp/Down), ColorSlider(색상·불투명도), ColorSwatch. 같은 hex를 나눠 쓰면 함께 움직입니다. contrastRatio로 글자 대비도 잽니다.",
            "ColorArea (saturation × brightness: arrows, Shift, PageUp/Down), ColorSlider (hue, opacity), ColorSwatch. Sharing one hex, they move together. contrastRatio measures text contrast.",
          )}
          stage="start"
          code={`const [color, setColor] = useState("#2563eb");

<ColorArea value={color} onValueChange={setColor} />
<ColorSlider channel="hue" value={color} onValueChange={setColor} label="${tr("색상", "Hue")}" />
<ColorSlider channel="alpha" value={color} onValueChange={setColor} label="${tr("불투명도", "Opacity")}" />
<ColorSwatch color={color} size="lg" />`}
        >
          <PartsExample />
        </Example>

        <Example
          title={tr("견본 고르기", "Swatches")}
          description={tr("radiogroup: Tab 한 번, 화살표로 옮기며 고릅니다. name으로 폼 제출.", "A radio group: one Tab stop, arrows move and choose. name submits it.")}
          stage="start"
          code={`<ColorSwatchPicker
  aria-label="${tr("라벨 색", "Label color")}"
  name="label"
  defaultValue="#2563eb"
  colors={[{ value: "#ef4444", label: "${tr("긴급", "Urgent")}" }, …]}
  shape="circle"
/>`}
        >
          <ColorSwatchPicker aria-label={tr("라벨 색", "Label color")} defaultValue="#2563eb" shape="circle" colors={SWATCHES.map((value, i) => ({ value, label: [tr("긴급", "Urgent"), tr("대기", "Waiting"), tr("완료", "Done"), tr("진행", "Doing"), tr("디자인", "Design")][i] }))} />
        </Example>

        <Example
          title={tr("값 입력 칸", "A value field")}
          description={tr("ColorField는 붙여 넣은 CSS(color: #fff;)를 값만 남기고, 흐리면 format대로 정리합니다. 읽을 수 없는 글은 Field 오류.", "ColorField keeps only the value of pasted CSS (color: #fff;) and tidies to its format on blur. Unreadable text is a Field error.")}
          stage="start"
          code={`<Field label="${tr("결제 실패 알림 색", "Payment-failure alert color")}">
  <ColorField value={color} onValueChange={setColor} format="${tr("hex", "hex")}" />
</Field>`}
        >
          <FieldExample />
        </Example>

        <Example
          title={tr("패널 직접 짜기", "Your own panel")}
          description={tr("children에 ColorPicker.Area·Slider·Field·Swatches를 두면 피커의 색을 나눠 씁니다.", "Put ColorPicker.Area, .Slider, .Field and .Swatches in children: they share the picker's color.")}
          stage="start"
          code={`<ColorPicker defaultValue="#16a34a" aria-label="${tr("팀 색", "Team color")}">
  <ColorPicker.Slider channel="hue" />
  <ColorPicker.Swatches colors={swatches} />
  <ColorPicker.Field aria-label="hex" />
</ColorPicker>`}
        >
          <ColorPicker defaultValue="#16a34a" aria-label={tr("팀 색", "Team color")}>
            <ColorPicker.Slider channel="hue" />
            <ColorPicker.Swatches aria-label={tr("추천 색", "Suggested colors")} colors={SWATCHES} />
            <ColorPicker.Field aria-label="hex" />
          </ColorPicker>
        </Example>
      </Examples>

      <Props description={tr("값은 모두 hex 문자열(\"#336791\", 투명하면 \"#33679180\")입니다.", "Every value is a hex string (\"#336791\", or \"#33679180\" when not opaque).")}>
        <PropsTable
          title="ColorPicker"
          note={tr("네이티브 속성은 바깥 <div>로, ref는 트리거 버튼으로 갑니다. Field 안에서는 라벨과 값이 트리거의 이름입니다.", "Native attributes go to the outer <div>, the ref to the trigger button. In a Field the label and the value name the trigger.")}
          rows={[
            { name: "value / defaultValue / onValueChange", type: "string", default: '"#336791"', description: tr("색(hex).", "The color (hex).") },
            { name: "onValueCommit", type: "(value) => void", description: tr("끌기를 놓을 때, 키 한 번, 입력 정리, 견본 고름.", "A drag released, a key step, a typed value tidied, a swatch picked.") },
            { name: "alpha", type: "boolean", default: "false", description: tr("불투명도 슬라이더.", "An opacity slider.") },
            { name: "format / defaultFormat / onFormatChange", type: '"hex" | "rgb" | "hsl"', default: '"hex"', description: tr("값 칸과 트리거의 표기.", "How the field and trigger write it.") },
            { name: "formats", type: "ColorFormat[]", default: tr("셋 다", "all three"), description: tr("전환에 낼 표기(하나면 전환 없음).", "Formats offered (one hides the switch).") },
            { name: "swatches", type: "(string | { value, label?, disabled? })[]", description: tr("패널 아래 견본.", "Swatches at the panel's foot.") },
            { name: "name / form / disabled / size", type: "string / string / boolean / \"md\" | \"sm\"", description: tr("폼 제출(hex)과 모양.", "Form submission (hex) and look.") },
            { name: "open / defaultOpen / onOpenChange", type: "boolean", description: tr("패널 열림.", "Whether the panel is open.") },
            { name: "children", type: "ReactNode", description: tr("패널 내용(ColorPicker.Area·Slider·Field·Swatches).", "The panel's content (ColorPicker.Area, .Slider, .Field, .Swatches).") },
          ]}
        />
        <PropsTable
          title={tr("부품", "Parts")}
          rows={[
            { name: "ColorArea", type: "value, onValueChange, onValueCommit, name, xLabel, yLabel", description: tr("채도(가로)·명도(세로) 두 슬라이더, Tab 한 번. RTL은 가로를 뒤집습니다.", "Two sliders, saturation across and brightness up, one Tab stop. Mirrored right to left.") },
            { name: "ColorSlider", type: 'channel: "hue" | "alpha", label, showValue, orientation', description: tr("색상 0–360°, 불투명도 0–100%. Shift·Page는 15°/10%.", "Hue 0–360°, opacity 0–100%. Shift and Page step 15° / 10%.") },
            { name: "ColorSwatch", type: 'color, size, shape, label', description: tr("색 견본(role img, hex로 이름). 투명하면 체크무늬 위.", "A color sample (role img, named by its hex), over a checkerboard when not opaque.") },
            { name: "ColorSwatchPicker (.Item)", type: "value, colors, name, size, shape", description: tr("견본 radiogroup.", "A radio group of swatches.") },
            { name: "ColorField", type: "value, format, alpha, swatch, invalidMessage, name", description: tr("hex·rgb()·hsl() 입력, 붙여 넣은 CSS 정리.", "Types hex, rgb(), hsl(); cleans pasted CSS.") },
          ]}
        />
        <PropsTable
          title={tr("함수", "Functions")}
          note={tr("순수 함수라 서버에서도 부를 수 있습니다. 채널: r g b 0–255, a 0–1, h 0–360, s v l 0–100.", "Pure: safe on a server. Channels: r g b 0–255, a 0–1, h 0–360, s v l 0–100.")}
          rows={[
            { name: "parseColor", type: "(text) => RGBA | null", description: tr("hex(3–8자리, # 없어도), rgb(), hsl(), transparent.", "Hex (3–8 digits, with or without #), rgb(), hsl(), transparent.") },
            { name: "formatHex / formatRgb / formatHsl / formatColor", type: "(rgba, …) => string", description: tr("문자열로.", "To text.") },
            { name: "normalizeHex", type: "(text) => string | null", description: tr("읽을 수 있는 색을 hex로.", "Any readable color as hex.") },
            { name: "rgbToHsv / hsvToRgb / rgbToHsl / hslToRgb / hsvToHsl / hslToHsv", type: "(color) => color", description: tr("색 공간 변환.", "Color space conversions.") },
            { name: "luminance / contrastRatio", type: "(rgba) => number / (a, b) => number", description: tr("WCAG 상대 휘도와 대비(1–21).", "WCAG relative luminance and contrast (1–21).") },
            { name: "cleanColorText", type: "(text) => string", description: tr("붙여 넣은 CSS 선언을 값만.", "A pasted CSS declaration down to its value.") },
          ]}
        />
      </Props>
    </>
  );
}
