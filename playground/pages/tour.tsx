import { useRef, useState } from "react";
import { Button } from "../../src/react/button";
import { Tour, type TourStep } from "../../src/react/tour";

export const title = "Tour";

const card = "grid gap-3 rounded-lg bg-surface p-5 ring";

export default function TourPage() {
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState(true);
  const [step, setStep] = useState(0);
  const [log, setLog] = useState("");
  const [wide, setWide] = useState(false);

  const steps: TourStep[] = [
    { target: search, title: "주문 검색", description: "주문 번호나 고객 이름으로 찾습니다. ㄱㅎ처럼 초성도 됩니다." },
    { target: "#tour-filters", title: "필터", description: "상태와 기간으로 좁힙니다.", side: "end" },
    { target: "#tour-export", title: "내보내기", description: "지금 보이는 주문을 CSV로 받습니다. 화면 아래에 있으면 스크롤해서 보여 줍니다.", side: "top" },
    { title: "준비 끝", description: "도움말 메뉴에서 언제든 다시 볼 수 있습니다." },
  ];

  return (
    <div className="grid max-w-3xl gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Tour</h1>
        <p className="text-text-hint">처음 온 사람에게 화면을 단계별로 안내합니다. 대상 주변만 밝게 두고 옆에 말풍선을 띄웁니다.</p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" data-testid="tour-start" onClick={() => { setStep(0); setLog(""); setOpen(true); }}>둘러보기 시작</Button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={modal} onChange={(e) => setModal(e.target.checked)} data-testid="tour-modal" /> 모달
        </label>
        <span className="text-sm text-text-hint">단계: <output data-testid="tour-step">{open ? step + 1 : "닫힘"}</output> · <output data-testid="tour-log">{log || "없음"}</output></span>
      </div>

      <section className={card} aria-labelledby="h-orders">
        <h2 id="h-orders" className="text-base font-semibold">주문</h2>
        <div className="flex flex-wrap gap-2">
          <input ref={search} className="field-control" aria-label="주문 검색" placeholder="주문 검색" style={{ flex: "1 1 240px" }} data-testid="tour-search" />
          <div id="tour-filters" className="flex gap-2" data-testid="tour-filters">
            <Button size="sm" variant="secondary">상태</Button>
            <Button size="sm" variant="secondary" onClick={() => setWide((w) => !w)} data-testid="tour-grow">기간</Button>
          </div>
        </div>
        <div style={{ height: wide ? 120 : 0, transition: "height 200ms" }} />
        <ul className="grid gap-1 text-sm" style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {Array.from({ length: 30 }, (_, i) => (
            <li key={i} style={{ padding: "10px 0", borderBottom: "1px solid var(--color-line)" }}>#{1040 + i} · {["김하늘", "이도윤", "박서연"][i % 3]}</li>
          ))}
        </ul>
        <div>
          <Button id="tour-export" size="sm" variant="secondary" data-testid="tour-export">CSV 내보내기</Button>
        </div>
      </section>

      <Tour
        steps={steps}
        open={open}
        onOpenChange={(o) => { setOpen(o); if (!o) setLog((l) => l || "닫음"); }}
        step={step}
        onStepChange={setStep}
        onFinish={() => setLog("완료")}
        modal={modal}
        data-testid="tour"
      />
    </div>
  );
}
