import { useState } from "react";
import { Field, Input, SignaturePad } from "@yakihyuk0728/stratum-ui";
import { jsx, raw, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  format: ctl.radio("format", ["png", "svg"], "png", { description: tr("값(data URL)의 형식. PNG는 두 배 크기에 투명 바탕.", "The value's (data URL) format. PNG is twice the size on a transparent ground.") }),
  height: ctl.number("height", 180, { min: 100, max: 320, step: 20 }),
  maxWidth: ctl.number("maxWidth", 3.5, { min: 1, max: 8, step: 0.5 }),
  disabled: ctl.bool("disabled", false),
};

function Preview() {
  const [url, setUrl] = useState<string | null>(null);
  return (
    <div className="grid w-full gap-3">
      <SignaturePad label={tr("수령인 서명", "Recipient's signature")} onChange={setUrl} height={150} />
      <div className="flex min-h-16 items-center gap-3 text-sm text-text-hint">
        {url ? <img src={url} alt={tr("서명 미리보기", "Signature preview")} className="h-16 w-auto" /> : tr("그리면 여기에 이미지가 나옵니다.", "Draw and the image shows here.")}
      </div>
    </div>
  );
}

export default function SignaturePadPage() {
  return (
    <>
      <Playground
        controls={controls}
        stage="fill"
        description={tr(
          "마우스·손가락·펜으로 서명합니다. 빠르게 그으면 가늘어지고 펜은 압력을 따르며, 점 사이를 매끄러운 곡선으로 잇습니다. 화면 픽셀 비율로 그려 선명하고, 크기가 바뀌어도 획은 그대로입니다. Ctrl+Z는 마지막 획 취소, Delete는 모두 지우기.",
          "Sign with a mouse, finger or pen. A fast stroke thins and a pen follows its pressure; points join in smooth curves. It draws at the screen's pixel ratio, and strokes survive a resize. Ctrl+Z undoes the last stroke; Delete clears it all.",
        )}
        render={(v) => <div className="w-full max-w-lg"><SignaturePad format={v.format} height={v.height} maxWidth={v.maxWidth} disabled={v.disabled} /></div>}
        code={(v) => snippet(["SignaturePad"], jsx("SignaturePad", {
          name: "signature",
          format: unless(v.format, "png"),
          height: unless(v.height, 180),
          maxWidth: unless(v.maxWidth, 3.5),
          disabled: v.disabled,
          onChange: raw("(dataUrl) => setSignature(dataUrl)"),
        }))}
      />

      <Examples>
        <Example
          title={tr("값 받기", "Getting the value")}
          description={tr("onChange는 획을 그리거나 지울 때마다 data URL(비면 null)을 줍니다. 내보내는 잉크는 기본 검정이라 다크 모드에서 그려도 종이에서 읽힙니다(exportColor).", "onChange gets a data URL (null when empty) after each stroke, undo or clear. The exported ink is black by default, so a signature drawn in dark mode still reads on paper (exportColor).")}
          stage="fill"
          code={`const [url, setUrl] = useState(null);

<SignaturePad label="${tr("수령인 서명", "Recipient's signature")}" onChange={setUrl} />
{url && <img src={url} alt="${tr("서명 미리보기", "Signature preview")}" />}`}
        >
          <Preview />
        </Example>

        <Example
          title={tr("폼과 Field, 키보드 대안", "In a form and a Field, with a keyboard alternative")}
          description={tr("name을 주면 숨은 입력이 data URL을 폼에 싣고, required와 Field의 오류·설명, 폼 초기화가 그대로 동작합니다. 포인터로 그릴 수 없는 사람을 위해 alternative에 이름 입력 같은 다른 방법을 두세요.", "With name, a hidden input carries the data URL in the form; required, the Field's error and description, and form reset all work. For people who can't draw with a pointer, put another way to sign in alternative, such as typing a name.")}
          stage="fill"
          code={`<Field label="${tr("계약자 서명", "Signature")}" required>
  <SignaturePad
    name="signature"
    format="svg"
    alternative={
      <Field label="${tr("서명을 그릴 수 없다면 이름을 입력하세요", "Can't draw? Type your full name")}">
        <Input name="typed-signature" autoComplete="name" />
      </Field>
    }
  />
</Field>`}
        >
          <form className="grid w-full max-w-lg gap-3" onSubmit={(e) => e.preventDefault()}>
            <Field label={tr("계약자 서명", "Signature")} required>
              <SignaturePad
                name="signature"
                format="svg"
                height={150}
                alternative={<Field label={tr("서명을 그릴 수 없다면 이름을 입력하세요", "Can't draw? Type your full name")}><Input name="typed-signature" autoComplete="name" /></Field>}
              />
            </Field>
          </form>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="SignaturePad"
          note={tr("네이티브 속성은 바깥 <div>로 갑니다. 그리는 면은 role=\"img\"이고 상태(\"서명 없음\" / \"서명함, 획 2개\")와 사용법을 설명으로 읽습니다.", "Native attributes go to the outer <div>. The surface is role=\"img\" and reads its state (\"Not signed\" / \"Signed, 2 strokes\") and how to use it as its description.")}
          rows={[
            { name: "onChange", type: "(dataUrl: string | null) => void", description: tr("획·실행 취소·지우기마다 data URL, 비면 null.", "A data URL after each stroke, undo or clear; null when empty.") },
            { name: "format", type: '"png" | "svg"', default: '"png"', description: tr("data URL의 형식.", "The data URL's format.") },
            { name: "name / required / disabled", type: "string / boolean / boolean", description: tr("숨은 입력으로 폼에 참여. Field의 값을 따릅니다.", "Takes part in forms through a hidden input; follows its Field.") },
            { name: "strokes / defaultStrokes / onStrokesChange", type: "SignatureStroke[]", description: tr("획 자체(제어·비제어). 점은 패드 너비 단위라 크기가 바뀌어도 유지.", "The strokes themselves (controlled or not); points are in pad widths, so they survive a resize.") },
            { name: "height", type: "number", default: "180", description: tr("높이(px). 너비는 부모를 채웁니다.", "Height (px); the width fills the parent.") },
            { name: "minWidth / maxWidth", type: "number", default: "1 / 3.5", description: tr("선 굵기 범위(px).", "The line's width range (px).") },
            { name: "exportColor", type: "string", default: '"black"', description: tr("내보내는 이미지의 잉크 색.", "The exported image's ink.") },
            { name: "placeholder / label", type: "ReactNode / string", default: tr('"여기에 서명하세요" / "서명"', '"Sign here" / "Signature"'), description: tr("빈 면의 글자, Field 밖에서의 이름.", "The empty pad's text; the name outside a Field.") },
            { name: "alternative", type: "ReactNode", description: tr("키보드 대안(이름 입력 등).", "A keyboard alternative (a typed name…).") },
          ]}
        />
        <PropsTable
          title={tr("도우미", "Helpers")}
          rows={[
            { name: "signatureToSVG(strokes, { width, height, color })", type: "string", description: tr("SVG 문서.", "An SVG document.") },
            { name: "signatureToSVGDataURL / signatureToPNGDataURL", type: "string | null", description: tr("data URL(PNG는 브라우저에서만).", "Data URLs (PNG in the browser only).") },
          ]}
        />
      </Props>
    </>
  );
}
