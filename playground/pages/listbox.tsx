import { useState, type ReactNode } from "react";
import { Button } from "../../src/react/button";
import { Field } from "../../src/react/form";
import { Listbox, type ListboxOption } from "../../src/react/listbox";

export const title = "Listbox";

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const Mail = () => <Svg><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></Svg>;
const Bell = () => <Svg><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></Svg>;
const Phone = () => <Svg><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></Svg>;
const Chat = () => <Svg><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z" /></Svg>;

const card = "grid content-start gap-3 rounded-lg bg-surface p-5 ring";

const people: ListboxOption[] = [
  { value: "haneul", label: "김하늘", description: "디자이너 · 서울" },
  { value: "jun", label: "이준", description: "개발자 · 부산" },
  { value: "seoyeon", label: "박서연", description: "휴가 중 (12월 2일까지)", disabled: true },
  { value: "min", label: "최민", description: "기획자 · 원격" },
  { value: "daeun", label: "정다은", description: "마케터 · 서울" },
];

const channels: ListboxOption[] = [
  { value: "mail-mention", label: "멘션", group: "메일", icon: <Mail /> },
  { value: "mail-digest", label: "하루 요약", group: "메일", icon: <Mail /> },
  { value: "mail-billing", label: "결제 영수증", group: "메일", icon: <Mail /> },
  { value: "push-mention", label: "멘션", group: "푸시 알림", icon: <Bell /> },
  { value: "push-deadline", label: "마감 하루 전", group: "푸시 알림", icon: <Bell /> },
  { value: "push-file", label: "파일 공유", group: "푸시 알림", icon: <Bell /> },
  { value: "sms-login", label: "새 기기 로그인", group: "문자", icon: <Phone />, description: "보안 알림은 끌 수 없습니다", disabled: true },
  { value: "chat-standup", label: "아침 회의 알림", group: "메신저", icon: <Chat /> },
  { value: "chat-release", label: "배포 소식", group: "메신저", icon: <Chat /> },
];

const COLUMNS = ["이름", "담당자", "상태", "마감일", "우선순위", "태그", "만든 날", "수정한 날", "첨부 파일"];

/** Two lists and the buttons between them: the base of a "transfer" (columns to show, people to invite). */
function Transfer() {
  const [shown, setShown] = useState(["이름", "상태", "마감일"]);
  const [pickL, setPickL] = useState<string[]>([]);
  const [pickR, setPickR] = useState<string[]>([]);
  const hidden = COLUMNS.filter((c) => !shown.includes(c));
  const opts = (xs: string[]) => xs.map((c) => ({ value: c, label: c }));
  return (
    <section className={card} aria-labelledby="tr-h">
      <h2 id="tr-h" className="text-base font-semibold">열 고르기 (옮기기 목록)</h2>
      <div className="grid items-center gap-3" style={{ gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)" }}>
        <Listbox label="숨긴 열" selectionMode="multiple" options={opts(hidden)} value={pickL} onValueChange={setPickL} style={{ height: 220 }} emptyLabel="모두 보입니다" data-testid="hidden-cols" />
        <div className="grid gap-2">
          <Button size="sm" variant="secondary" disabled={!pickL.length} onClick={() => { setShown(COLUMNS.filter((c) => shown.includes(c) || pickL.includes(c))); setPickL([]); }} data-testid="show-cols">보이기 →</Button>
          <Button size="sm" variant="secondary" disabled={!pickR.length} onClick={() => { setShown(shown.filter((c) => !pickR.includes(c))); setPickR([]); }} data-testid="hide-cols">← 숨기기</Button>
        </div>
        <Listbox label="보이는 열" selectionMode="multiple" options={opts(shown)} value={pickR} onValueChange={setPickR} style={{ height: 220 }} emptyLabel="보이는 열이 없습니다" data-testid="shown-cols" />
      </div>
    </section>
  );
}

export default function ListboxPage() {
  const [who, setWho] = useState(["jun"]);
  const [notify, setNotify] = useState(["mail-mention", "push-mention", "push-deadline"]);
  return (
    <div className="grid gap-6" style={{ maxWidth: 880 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Listbox</h1>
        <p className="text-text-hint">
          늘 펼쳐져 있는 선택 목록입니다. Tab 한 번으로 들어가 ↑·↓로 옮기고(하나 고르기는 옮기는 대로 선택), 글자를 치면 그 항목으로 갑니다(초성도 됩니다).
          여러 개 고르기는 Space로 켜고 끄며, Shift+↑·↓로 넓히고 <kbd>Ctrl A</kbd>로 모두 고릅니다.
        </p>
      </header>
      <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        <section className={card} aria-labelledby="one-h">
          <h2 id="one-h" className="text-base font-semibold">하나 고르기</h2>
          <Field label="담당자" description="휴가 중인 사람은 고를 수 없습니다.">
            <Listbox options={people} value={who} onValueChange={setWho} data-testid="assignee" />
          </Field>
          <output className="font-mono text-xs text-text-hint" data-testid="assignee-log">{who.join(", ") || "없음"}</output>
        </section>
        <section className={card} aria-labelledby="many-h">
          <h2 id="many-h" className="text-base font-semibold">여러 개 고르기 · 그룹</h2>
          <Listbox label="알림 받을 곳" selectionMode="multiple" options={channels} value={notify} onValueChange={setNotify} style={{ maxHeight: 280 }} data-testid="channels" />
          <output className="font-mono text-xs text-text-hint" data-testid="channels-log">{notify.length}개 선택</output>
        </section>
      </div>
      <Transfer />
      <section className={card} aria-labelledby="row-h">
        <h2 id="row-h" className="text-base font-semibold">가로 목록</h2>
        <Listbox label="글자 크기" orientation="horizontal" defaultValue={["m"]} options={[{ value: "s", label: "작게" }, { value: "m", label: "보통" }, { value: "l", label: "크게" }, { value: "xl", label: "아주 크게" }]} data-testid="sizes" />
      </section>
    </div>
  );
}
