import { useState, type CSSProperties } from "react";
import { Meter } from "../../src/react/meter";
import { Button } from "../../src/react/button";

export const title = "Meter";

const gb = (v: number) => `${v} GB / 50 GB`;

export default function MeterPage() {
  const [used, setUsed] = useState(18);
  const [battery, setBattery] = useState(64);

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Meter</h1>
        <p className="text-text-hint">정해진 범위 안의 양(저장 공간, 할당량, 점수)을 보여 줍니다. 진행 중인 작업이 아니라서 Progress가 아니라 meter 역할이고, 기준값(low·high·optimum)에 따라 초록·주황·빨강으로 바뀝니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-linear">
        <h2 id="h-linear" className="text-title font-semibold">막대</h2>
        <Meter data-testid="storage" label="저장 공간" value={used} max={50} low={30} high={45} optimum={0} valueText={gb} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" data-testid="storage-less" onClick={() => setUsed((u) => Math.max(0, u - 10))}>10 GB 비우기</Button>
          <Button size="sm" variant="secondary" data-testid="storage-more" onClick={() => setUsed((u) => Math.min(50, u + 10))}>10 GB 올리기</Button>
        </div>
        <Meter data-testid="seats" label="팀 좌석" value={7} max={10} valueText={(v) => `10석 중 ${v}석`} />
        <Meter data-testid="strength" label="비밀번호 강도" value={2} max={4} low={2} high={3} optimum={4} valueText={(v) => ["매우 약함", "약함", "보통", "강함", "매우 강함"][v] ?? ""} />
      </section>

      <section className="grid gap-4" aria-labelledby="h-circle">
        <h2 id="h-circle" className="text-title font-semibold">원형</h2>
        <div className="flex flex-wrap items-start gap-8">
          <Meter data-testid="battery" variant="circle" label="배터리" value={battery} low={20} high={50} optimum={100} />
          <Meter variant="circle" label="이번 달 알림 발송" value={8200} max={10000} low={7000} high={9500} optimum={0} />
          <Meter variant="circle" aria-label="CPU" value={23} style={{ "--meter-size": "40px" } as CSSProperties} showValue={false} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" data-testid="battery-low" onClick={() => setBattery(12)}>12%로</Button>
          <Button size="sm" variant="secondary" data-testid="battery-mid" onClick={() => setBattery(35)}>35%로</Button>
          <Button size="sm" variant="secondary" data-testid="battery-full" onClick={() => setBattery(100)}>100%로</Button>
        </div>
      </section>
    </div>
  );
}
