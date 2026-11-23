import { useRef, useState, type FormEvent } from "react";
import { Button } from "../../src/react";
// shortcut: imported from the folder until the lead adds `export * from "./selection"` to src/react/index.ts.
import { Checkbox, CheckboxGroup, Radio, RadioGroup, Switch } from "../../src/react/selection";
import "./selection.css";

export const title = "Selection";

const card = "grid gap-4 rounded-lg bg-surface p-5 ring";
const row = "flex w-full gap-4 border-b py-3 pg-selection-row";

export default function SelectionPage() {
  const [mail, setMail] = useState(true);
  const [log, setLog] = useState("");
  const [team, setTeam] = useState<string[]>(["jiwoo", "minseo"]);
  const [plan, setPlan] = useState("monthly");
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState(false);
  const [done, setDone] = useState("");
  const agreeRef = useRef<HTMLInputElement>(null);

  const say = (name: string) => (on: boolean) => setLog(`${name} → ${on ? "켬" : "끔"}`);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // checkValidity fires the native `invalid` event on the unchecked required box, which shakes it.
    if (!e.currentTarget.checkValidity()) {
      setAgreeError(true);
      agreeRef.current?.focus();
      return;
    }
    setDone("계속합니다");
  };

  return (
    <div className="grid gap-8" style={{ maxWidth: 880 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Selection</h1>
        <p className="text-text-hint">Checkbox · CheckboxGroup · RadioGroup · Switch. 모두 실제 입력 요소라 Tab으로 옮기고 Space로 바꾸며, 라디오 묶음 안에서는 화살표로 고릅니다.</p>
      </header>

      <section className={card} aria-labelledby="notify-h">
        <h2 id="notify-h" className="text-sm font-medium text-text-hint">알림 설정</h2>
        <div className="grid">
          <Switch className={row} labelPosition="start" label="이메일 알림" description="아래 일이 생기면 메일로 알려 줍니다." checked={mail}
            onCheckedChange={(on) => { setMail(on); say("이메일 알림")(on); }} data-testid="mail" />
          <div role="group" aria-label="메일로 받을 알림" className="grid border-b pb-2">
            <Checkbox label="댓글과 멘션" defaultChecked disabled={!mail} data-testid="dep" />
            <Checkbox label="일정 변경" disabled={!mail} />
            <Checkbox label="결제 영수증" defaultChecked disabled={!mail} />
          </div>
          <Switch className={row} labelPosition="start" label="주간 요약 받기" description="매주 월요일 아침에 지난주 활동을 정리해 보냅니다." onCheckedChange={say("주간 요약 받기")} data-testid="weekly" />
          <Switch className={row} labelPosition="start" label="푸시 알림" description="휴대폰과 데스크톱에 바로 띄웁니다." defaultChecked onCheckedChange={say("푸시 알림")} />
          <Switch className={row} labelPosition="start" label="방해 금지 시간" description="관리자만 바꿀 수 있습니다." disabled />
        </div>
        <p className="pg-selection-line font-mono text-sm text-text-hint" aria-live="polite" data-testid="log">{log}</p>
        <div className="flex flex-wrap gap-x-6">
          <Switch size="sm" label="작은 스위치" defaultChecked data-testid="small" />
          <Switch size="sm" label="꺼진 작은 스위치" />
        </div>
      </section>

      <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        <section className={card}>
          <CheckboxGroup label="프로젝트에 초대할 팀원" selectAll value={team} onValueChange={setTeam} name="team">
            <Checkbox value="jiwoo" label="김지우" description="디자인" />
            <Checkbox value="minseo" label="박민서" description="프론트엔드" />
            <Checkbox value="hayoon" label="이하윤" description="마케팅" />
            <Checkbox value="doyun" label="최도윤" description="재무" />
          </CheckboxGroup>
          <p className="font-mono text-sm text-text-hint" data-testid="team">{team.length}명 선택</p>
        </section>

        <section className={card}>
          <RadioGroup label="결제 주기" value={plan} onValueChange={setPlan} data-testid="plan">
            <Radio value="monthly" label="매월" description="₩12,000 · 언제든 해지할 수 있습니다." />
            <Radio value="quarterly" label="분기" description="지금 요금제에서는 쓸 수 없습니다." disabled />
            <Radio value="yearly" label="매년" description="₩120,000 · 2개월 무료" />
          </RadioGroup>
          <p className="font-mono text-sm text-text-hint" aria-live="polite" data-testid="plan-value">결제 주기 → {plan === "yearly" ? "매년" : "매월"}</p>
        </section>
      </div>

      <section className={card} aria-labelledby="agree-h">
        <h2 id="agree-h" className="text-sm font-medium text-text-hint">가입 마무리</h2>
        <form noValidate onSubmit={submit} className="grid gap-2" style={{ justifyItems: "start" }}>
          <Checkbox ref={agreeRef} required label="서비스 이용약관과 개인정보 처리방침에 동의합니다" checked={agreed}
            onCheckedChange={(on) => { setAgreed(on); if (on) setAgreeError(false); }}
            error={agreeError ? "동의해야 계속할 수 있습니다." : null} data-testid="agree" />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Button type="submit" size="sm">계속</Button>
            <Checkbox label="보안 알림 받기 (항상 켜짐)" checked disabled readOnly />
          </div>
        </form>
        <p className="pg-selection-line font-mono text-sm text-text-hint" aria-live="polite" data-testid="done">{done}</p>
      </section>
    </div>
  );
}
