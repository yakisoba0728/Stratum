import { useState, type FormEvent } from "react";
import { Button } from "../../src/react/button";
import { ColorArea, ColorField, ColorPicker, ColorSlider, ColorSwatch, ColorSwatchPicker } from "../../src/react/color";
import { Field } from "../../src/react/form";
import { LocaleProvider } from "../../src/react/locale";

export const title = "Color";

const LABELS = [
  { value: "#ef4444", label: "긴급" },
  { value: "#f59e0b", label: "대기" },
  { value: "#16a34a", label: "완료" },
  { value: "#2563eb", label: "진행" },
  { value: "#a855f7", label: "디자인" },
  { value: "#64748b", label: "보관", disabled: true },
];

export default function ColorPage() {
  const [mix, setMix] = useState("#2563eb");
  const [committed, setCommitted] = useState("");
  const [sent, setSent] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSent(new URLSearchParams(new FormData(e.currentTarget) as unknown as Record<string, string>).toString());
  };

  return (
    <div className="grid gap-6" style={{ maxWidth: 960 }}>
      <header>
        <h1 className="m-0 text-title font-semibold">Color</h1>
        <p className="m-0 text-sm text-text-hint">
          색 고르기: 채도·명도 영역, 색상·불투명도 슬라이더, 견본 고르기, hex·rgb()·hsl() 입력 칸, 그 모두를 담은 ColorPicker. 값은 hex(투명하면 #rrggbbaa).
        </p>
      </header>

      <form className="grid max-w-xl gap-5 rounded-lg bg-surface p-5 shadow-1" onSubmit={submit} data-testid="form">
        <h2 className="m-0 text-base font-semibold">워크스페이스 브랜드</h2>
        <Field label="브랜드 색" description="버튼, 링크, 알림 배지에 쓰입니다">
          <ColorPicker name="brand" defaultValue="#336791" alpha swatches={LABELS.slice(0, 5).map((l) => l.value)} data-testid="brand" />
        </Field>
        <Field label="프로젝트 라벨 색">
          <ColorSwatchPicker name="label" defaultValue="#2563eb" colors={LABELS} shape="circle" data-testid="labels" />
        </Field>
        <Field label="결제 실패 알림 색" required>
          <ColorField name="alert" defaultValue="#dc2626" data-testid="alert" />
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit">저장</Button>
          <Button type="reset" variant="secondary">되돌리기</Button>
          <output className="font-mono text-xs text-text-hint" data-testid="sent">{sent}</output>
        </div>
      </form>

      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
        <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" data-testid="mixer">
          <h2 className="m-0 text-base font-semibold">파일 폴더 색 (부품 따로)</h2>
          <ColorArea value={mix} onValueChange={setMix} onValueCommit={setCommitted} />
          <ColorSlider channel="hue" value={mix} onValueChange={setMix} onValueCommit={setCommitted} label="색상" />
          <ColorSlider channel="alpha" value={mix} onValueChange={setMix} onValueCommit={setCommitted} label="불투명도" />
          <div className="flex items-center gap-3">
            <ColorSwatch color={mix} size="lg" />
            <ColorField aria-label="폴더 색" value={mix} onValueChange={(v) => v && setMix(v)} size="sm" swatch={false} format="hsl" />
          </div>
          <p className="m-0 font-mono text-xs text-text-hint">
            <span data-testid="mix">{mix}</span> · 확정 <span data-testid="committed">{committed}</span>
          </p>
        </section>

        <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" dir="rtl" data-testid="rtl">
          <h2 className="m-0 text-base font-semibold">من اليمين إلى اليسار</h2>
          <ColorArea defaultValue="#ff0000" aria-label="لون" />
          <ColorSlider channel="hue" defaultValue="#ff0000" aria-label="درجة اللون" />
        </section>

        <section className="grid gap-3 rounded-lg bg-surface p-4 shadow-1" data-testid="en">
          <h2 className="m-0 text-base font-semibold">Calendar color (en-US, rgb)</h2>
          <LocaleProvider locale="en-US">
            <Field label="Calendar color">
              <ColorPicker defaultValue="#0ea5e9" defaultFormat="rgb" size="sm" />
            </Field>
          </LocaleProvider>
        </section>
      </div>
    </div>
  );
}
