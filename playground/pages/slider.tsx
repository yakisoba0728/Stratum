import { useState, type FormEvent } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
// shortcut: imported from the folder (and its CSS by hand) until the lead adds slider to src/react/index.ts and components/index.css.
import { Slider } from "../../src/react/slider";
import "../../src/css/components/slider.css";

export const title = "Slider";

const card = "grid gap-5 rounded-lg bg-surface p-5 shadow-[0_0_0_1px_var(--color-line)]";
const won = (v: number) => `₩${v.toLocaleString("ko-KR")}`;

export default function SliderPage() {
  const [volume, setVolume] = useState(40);
  const [price, setPrice] = useState<[number, number]>([20000, 80000]);
  const [sent, setSent] = useState("");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setSent(`밝기=${data.get("brightness")} · 시간=${data.getAll("hours").join("~")}`);
  };

  return (
    <div className="grid max-w-[720px] gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Slider</h1>
        <p className="text-text-hint">
          네이티브 range 입력 위에 그린 슬라이더입니다. 트랙을 누르면 손잡이가 그 자리로 미끄러지고, 끌면 그대로 따라옵니다. 화살표 · PageUp/PageDown · Home/End, Shift+화살표로 크게 움직입니다.
        </p>
      </header>

      <section className={card} aria-labelledby="media-h">
        <h2 id="media-h" className="text-sm font-medium text-text-hint">재생</h2>
        <Field label="음량">
          <Slider value={volume} onValueChange={setVolume} format={(v) => `${v}%`} data-testid="volume" />
        </Field>
        <p className="font-mono text-sm text-text-hint" data-testid="volume-value">음량 {volume}%</p>
        <Field label="재생 속도" description="0.25배씩 바뀝니다.">
          <Slider defaultValue={1} min={0.5} max={2} step={0.25} marks={[{ value: 0.5, label: "0.5×" }, { value: 1, label: "1×" }, { value: 1.5, label: "1.5×" }, { value: 2, label: "2×" }]} format={(v) => `${v}×`} data-testid="speed" />
        </Field>
      </section>

      <section className={card} aria-labelledby="filter-h">
        <h2 id="filter-h" className="text-sm font-medium text-text-hint">상품 찾기</h2>
        <Field label="가격">
          <Slider value={price} onValueChange={setPrice} min={0} max={100000} step={1000} format={won} data-testid="price" />
        </Field>
        <p className="font-mono text-sm text-text-hint" data-testid="price-value">{won(price[0])} ~ {won(price[1])}</p>
        <Field label="평점">
          <Slider defaultValue={3} min={1} max={5} marks bubble={false} format={(v) => `별 ${v}개`} data-testid="rating" />
        </Field>
        <Field label="배송 지역 (준비 중)" disabled>
          <Slider defaultValue={30} />
        </Field>
      </section>

      <section className={card} aria-labelledby="form-h">
        <h2 id="form-h" className="text-sm font-medium text-text-hint">기기 설정</h2>
        <form onSubmit={submit} className="grid gap-5">
          <Field label="화면 밝기">
            <Slider name="brightness" defaultValue={70} step={10} marks format={(v) => `${v}%`} data-testid="brightness" />
          </Field>
          <Field label="방해 금지 시간">
            <Slider name="hours" defaultValue={[22, 24]} min={0} max={24} marks={[0, 6, 12, 18, 24].map((h) => ({ value: h, label: `${h}시` }))} thumbLabels={["시작", "끝"]} format={(v) => `${v}시`} data-testid="hours" />
          </Field>
          <div><Button type="submit" size="sm">저장</Button></div>
        </form>
        <p className="min-h-[18px] font-mono text-sm text-text-hint" aria-live="polite" data-testid="sent">{sent}</p>
      </section>
    </div>
  );
}
