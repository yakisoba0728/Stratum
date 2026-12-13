import { useState } from "react";
import { RadioGroup, Radio, ScrollArea } from "../../src/react";

export const title = "ScrollArea";

const events = Array.from({ length: 40 }, (_, i) => [
  "김하나님이 보고서.pdf를 올렸습니다",
  "이도윤님이 디자인 리뷰 일정을 옮겼습니다",
  "결제가 완료되었습니다: 프로 요금제",
  "박서연님이 팀에 합류했습니다",
  "배포 #482가 끝났습니다",
][i % 5]! + ` (${i + 1})`);
const columns = ["이름", "팀", "역할", "위치", "가입일", "최근 접속", "프로젝트", "상태", "메모"];

type Type = "hover" | "scroll" | "auto" | "always";

export default function ScrollAreaPage() {
  const [type, setType] = useState<Type>("hover");
  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">ScrollArea</h1>
        <p className="text-text-hint">스크롤은 브라우저 그대로(휠, 터치 관성, 키보드, 찾기)이고 막대만 얇게 덮어 그립니다. 막대가 나타나도 내용이 밀리지 않습니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-list">
        <h2 id="h-list" className="text-title font-semibold">활동 목록</h2>
        <RadioGroup label="막대 보이기" orientation="horizontal" value={type} onValueChange={(v) => setType(v as Type)}>
          {(["hover", "scroll", "auto", "always"] as const).map((t) => <Radio key={t} value={t} label={t} data-testid={`type-${t}`} />)}
        </RadioGroup>
        <ScrollArea type={type} aria-label="최근 활동" className="rounded-lg bg-surface ring" style={{ height: 240 }} data-testid="list">
          <ul className="grid">{events.map((e) => <li key={e} className="border-b border-line px-4 py-2.5 text-sm">{e}</li>)}</ul>
        </ScrollArea>
      </section>

      <section className="grid gap-3" aria-labelledby="h-edges">
        <h2 id="h-edges" className="text-title font-semibold">가장자리</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <ScrollArea edges="fade" scrollbars="vertical" aria-label="알림 (페이드)" className="rounded-lg bg-surface ring" style={{ maxHeight: 200 }} data-testid="fade">
            <ul className="grid">{events.slice(0, 12).map((e) => <li key={e} className="px-4 py-2 text-sm">{e}</li>)}</ul>
          </ScrollArea>
          <ScrollArea edges="shadow" scrollbars="vertical" aria-label="알림 (그림자)" className="rounded-lg bg-surface ring" style={{ maxHeight: 200 }} data-testid="shadow">
            <ul className="grid">{events.slice(0, 12).map((e) => <li key={e} className="px-4 py-2 text-sm">{e}</li>)}</ul>
          </ScrollArea>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="h-wide">
        <h2 id="h-wide" className="text-title font-semibold">넓은 표 (가로·세로)</h2>
        <ScrollArea type="auto" edges="shadow" aria-label="팀원 표" className="rounded-lg bg-surface ring" style={{ height: 220 }} data-testid="wide">
          <table className="text-sm" style={{ width: 1200 }}>
            <thead><tr>{columns.map((c) => <th key={c} className="border-b border-line px-3 py-2 text-start font-semibold">{c}</th>)}</tr></thead>
            <tbody>
              {Array.from({ length: 14 }, (_, r) => (
                <tr key={r}>{columns.map((c, i) => <td key={c} className="border-b border-line px-3 py-2 whitespace-nowrap">{i === 0 ? `팀원 ${r + 1}` : `${c} ${r + 1}`}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      </section>

      <section className="grid gap-3" aria-labelledby="h-short">
        <h2 id="h-short" className="text-title font-semibold">넘치지 않을 때</h2>
        <ScrollArea className="rounded-lg bg-surface ring" style={{ maxHeight: 200 }} data-testid="short">
          <p className="px-4 py-3 text-sm">짧은 메모 하나뿐이라 막대도 Tab 자리도 없습니다.</p>
        </ScrollArea>
      </section>
    </div>
  );
}
