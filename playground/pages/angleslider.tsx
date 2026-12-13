import { useState } from "react";
import { AngleSlider } from "../../src/react/angleslider";
import { Field } from "../../src/react/form";
import { Button } from "../../src/react/button";

export const title = "AngleSlider";

const compass = [
  { value: 0, label: "N" }, { value: 45 }, { value: 90, label: "E" }, { value: 135 },
  { value: 180, label: "S" }, { value: 225 }, { value: 270, label: "W" }, { value: 315 },
];
const DIRS = ["북", "북동", "동", "남동", "남", "남서", "서", "북서"];
const direction = (v: number) => DIRS[Math.round(v / 45) % 8]!;

export default function AngleSliderPage() {
  const [rotate, setRotate] = useState(0);
  const [committed, setCommitted] = useState<number | null>(null);
  const [wind, setWind] = useState(225);
  const [sent, setSent] = useState<string | null>(null);
  return (
    <div className="grid max-w-2xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">AngleSlider</h1>
        <p className="text-text-hint">사진 회전·풍향·그림자 방향. 화살표는 1°, Shift+화살표와 PageUp/PageDown은 15°, Home은 0°, End는 359°. 0°와 360°를 넘어가면 감깁니다. 다이얼 어디든 끌 수 있고 눈금 근처에서는 눈금에 붙습니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-photo">
        <h2 id="h-photo" className="text-title font-semibold">사진 회전 (제어, 눈금 45°마다)</h2>
        <div className="flex flex-wrap items-center gap-6">
          <Field label="회전" description="끌거나 화살표로 돌립니다">
            <AngleSlider data-testid="rotate" value={rotate} onValueChange={setRotate} onValueCommit={setCommitted} marks size={112} />
          </Field>
          <div className="grid size-32 place-items-center rounded-md border border-line bg-surface-2">
            <div
              data-testid="photo"
              className="grid size-20 place-items-center rounded border border-line bg-surface text-sm text-text-hint"
              style={{ transform: `rotate(${rotate}deg)` }}
            >
              IMG_0412
            </div>
          </div>
          <div className="grid gap-2 text-sm">
            <p data-testid="rotate-value">값: {rotate}°</p>
            <p data-testid="rotate-commit" className="text-text-hint">확정: {committed == null ? "—" : `${committed}°`}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" data-testid="rotate-left" onClick={() => setRotate((r) => (r + 270) % 360)}>왼쪽으로 90°</Button>
              <Button size="sm" variant="secondary" data-testid="rotate-right" onClick={() => setRotate((r) => (r + 90) % 360)}>오른쪽으로 90°</Button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="h-wind">
        <h2 id="h-wind" className="text-title font-semibold">관측소 풍향 (폼, 방위 눈금, 5° 단위)</h2>
        <form
          data-testid="wind-form"
          className="grid gap-3"
          onSubmit={(e) => { e.preventDefault(); setSent(String(new FormData(e.currentTarget).get("wind"))); }}
        >
          <div className="flex flex-wrap items-center gap-6">
            <Field label="풍향" description={`바람이 불어오는 쪽: ${direction(wind)}`}>
              <AngleSlider data-testid="wind" name="wind" defaultValue={225} step={5} marks={compass} size={128} onValueChange={setWind} />
            </Field>
            <div className="grid gap-2 text-sm">
              <p data-testid="wind-value">{wind}° · {direction(wind)}풍</p>
              <div className="flex gap-2">
                <Button type="submit" size="sm" data-testid="wind-submit">기록</Button>
                <Button type="reset" size="sm" variant="secondary" data-testid="wind-reset" onClick={() => setWind(225)}>초기화</Button>
              </div>
              <p data-testid="wind-sent" className="text-text-hint">{sent == null ? "아직 기록하지 않음" : `기록함: ${sent}°`}</p>
            </div>
          </div>
        </form>
      </section>

      <section className="grid gap-3" aria-labelledby="h-shadow">
        <h2 id="h-shadow" className="text-title font-semibold">카드 그림자 방향 (작게, 값 숨김)</h2>
        <ShadowDemo />
      </section>

      <section className="grid gap-3" aria-labelledby="h-off">
        <h2 id="h-off" className="text-title font-semibold">비활성</h2>
        <AngleSlider data-testid="disabled" aria-label="잠긴 각도" defaultValue={135} disabled marks />
      </section>
    </div>
  );
}

function ShadowDemo() {
  const [a, setA] = useState(135);
  const rad = (a * Math.PI) / 180;
  const x = Math.round(Math.sin(rad) * 6), y = Math.round(-Math.cos(rad) * 6);
  return (
    <div className="flex items-center gap-6">
      <AngleSlider data-testid="shadow" aria-label="그림자 방향" value={a} onValueChange={setA} size={64} showValue={false} step={15} />
      <div className="rounded-md border border-line bg-surface px-4 py-3 text-sm" style={{ boxShadow: `${x}px ${y}px 12px rgb(0 0 0 / 0.18)` }}>
        그림자 {a}° ({x}px, {y}px)
      </div>
    </div>
  );
}
