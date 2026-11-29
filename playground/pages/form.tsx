import { startTransition, useActionState, useRef, useState, type ReactNode } from "react";
import { Button } from "../../src/react/button";
import { Checkbox } from "../../src/react/selection";
import { Field, Fieldset, Form, FormSection, Input, NumberInput, PasswordInput, SaveBar, SearchInput, Select, Textarea, useFormDirty, type ValidationErrors } from "../../src/react/form";
import { Combobox } from "../../src/react/combobox";
import { TagInput } from "../../src/react/taginput";
import { DatePicker } from "../../src/react/datepicker";
import "./form.css";

export const title = "Form";

const visibility = [
  { value: "private", label: "비공개" },
  { value: "team", label: "팀만" },
  { value: "public", label: "전체 공개" },
];
const languages = [
  { value: "ko", label: "한국어" },
  { value: "en", label: "English" },
  { value: "ja", label: "日本語", textValue: "nihongo" },
];
const digest = [
  { value: "instant", label: "바로 알림" },
  { value: "hourly", label: "한 시간마다 모아서" },
  { value: "daily", label: "하루 한 번 (오전 9시)" },
  { value: "weekly", label: "매주 월요일", disabled: true },
  { value: "off", label: "받지 않음" },
];
const months = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"].map((m, i) => ({ value: String(i + 1), label: m }));

const initial = {
  slug: "spring-offsite",
  visibility: "team",
  lang: "ko",
  about: "팀 워크숍 일정과 준비물을 함께 정리합니다.",
  digest: "hourly",
  daily: 20 as number | null,
  maxSize: 10 as number | null,
  mime: "image/*, application/pdf",
  webhook: "hooks.example.com/offsite",
  secret: "",
};

const SECTIONS: Record<string, string> = {
  slug: "프로젝트 주소", visibility: "공개 범위", lang: "기본 언어", about: "소개", digest: "알림 묶음", daily: "하루 알림 한도",
  maxSize: "최대 크기", mime: "허용 형식", webhook: "웹훅 주소", secret: "서명 키",
};

export default function FormPage() {
  const f = useFormDirty(initial);
  const v = f.values;
  const [guard, setGuard] = useState(0);
  const [fail, setFail] = useState(false);
  const [log, setLog] = useState("");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const failRef = useRef(fail);
  failRef.current = fail;

  const term = query.trim().toLowerCase();
  const hits = Object.entries(SECTIONS).filter(([, label]) => !term || label.toLowerCase().includes(term)).map(([k]) => k);
  // Search dims the settings that don't match (a demo of SearchInput, not part of the library).
  const dim = (key: string) => (term && !hits.includes(key) ? "pg-form-dim pg-form-dimmed" : "pg-form-dim");

  const leave = () => {
    if (f.count) return setGuard((g) => g + 1);
    setLog("프로젝트 목록으로 이동했습니다 (흉내)");
  };

  return (
    <div className="grid gap-8" style={{ paddingBottom: 160 }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Form</h1>
        <p className="text-text-hint" style={{ maxWidth: 680 }}>
          칸을 벗어나면 그 자리에서 검사하고, 바꾼 칸이 생기면 아래에서 저장 줄이 올라옵니다. <kbd>⌘S</kbd>·<kbd>Ctrl S</kbd>로 저장하고, <kbd>/</kbd>나 <kbd>⌘K</kbd>로 설정 검색에 갑니다.
          저장하지 않고 "프로젝트 목록"으로 나가려 하면 저장 줄이 흔들리며 알려 줍니다.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href="#form" className="pg-form-leave text-sm text-text-hint no-underline" data-testid="leave" onClick={(e) => { e.preventDefault(); leave(); }}>← 프로젝트 목록</a>
        <SearchInput className="ml-auto" style={{ maxWidth: 340 }} aria-label="설정 검색" placeholder="설정 검색" shortcut value={query} onChange={(e) => setQuery(e.target.value)} data-testid="search" />
      </div>
      <p className="font-mono text-sm text-text-hint" style={{ marginTop: -24, minHeight: 18 }} aria-live="polite" data-testid="log">
        {term ? (hits.length ? `${hits.length}개 설정이 "${query.trim()}"와 맞습니다` : "맞는 설정이 없습니다") : log}
      </p>

      <form aria-labelledby="form-h" className="rounded-lg bg-surface ring" data-testid="settings">
        <div className="pg-form-head flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="form-h" className="text-title font-semibold">봄 워크숍 · 프로젝트 설정</h2>
          <code className="font-mono text-xs text-text-hint">{f.saved.slug}</code>
          <span className="ml-auto"><Checkbox label="서버 오류 흉내" checked={fail} onCheckedChange={setFail} data-testid="fail" /></span>
        </div>

        <FormSection title="기본 정보" description="프로젝트 주소와 소개는 초대받은 사람과 공개 페이지에 보입니다. 주소를 바꾸면 이전 링크는 더 이상 열리지 않습니다.">
          <Field label="프로젝트 주소" required description="영문 소문자로 시작하고 소문자·숫자·-만 씁니다." className={dim("slug")}>
            <Input name="slug" className="mono" value={v.slug} pattern="[a-z][a-z0-9\-]*" autoComplete="off" spellCheck={false} onChange={(e) => f.set("slug", e.target.value)} data-testid="slug" />
          </Field>
          <div className="form-row">
            <Field label="공개 범위" required description="전체 공개로 바꾸면 링크를 아는 누구나 볼 수 있습니다." className={dim("visibility")}>
              <Select name="visibility" options={visibility} value={v.visibility} onValueChange={(x) => f.set("visibility", x)} data-testid="visibility" />
            </Field>
            <Field label="기본 언어" className={dim("lang")}>
              <Select name="lang" options={languages} value={v.lang} onValueChange={(x) => f.set("lang", x)} data-testid="lang" />
            </Field>
          </div>
          <Field label="소개" description="공개 페이지 맨 위에 보입니다. 200자까지 씁니다." className={dim("about")}>
            <Textarea name="about" limit={200} value={v.about} spellCheck={false} onChange={(e) => f.set("about", e.target.value)} data-testid="about" />
          </Field>
          <div className="flex items-start gap-2">
            <Field label="초대 코드" description="팀원에게 보내면 이 코드로 참여합니다. 직접 바꿀 수는 없습니다." className="flex-1">
              <Input className="mono" value="JOIN-8F2A-91C3" readOnly />
            </Field>
            <Button variant="secondary" className="mt-6" onClick={() => { void navigator.clipboard?.writeText("JOIN-8F2A-91C3").catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1400); }}>
              <span key={String(copied)} className="pg-form-rise">{copied ? "복사함" : "복사"}</span>
            </Button>
          </div>
        </FormSection>

        <FormSection title="알림" description="새 댓글과 일정 변경을 받는 방법입니다.">
          <div className="form-row">
            <Field label="알림 묶음" className={dim("digest")}>
              <Select name="digest" options={digest} value={v.digest} onValueChange={(x) => f.set("digest", x)} data-testid="digest" />
            </Field>
            <Field label="하루 알림 한도" description="5에서 100까지, 5씩 바뀝니다." className={dim("daily")}>
              <NumberInput name="daily" min={5} max={100} step={5} suffix="개" value={v.daily} onValueChange={(x) => f.set("daily", x)} data-testid="daily" />
            </Field>
          </div>
        </FormSection>

        <FormSection title="업로드와 결제 연동" description="첨부 파일 제한, 그리고 결제가 끝나면 알릴 주소입니다.">
          <Fieldset legend="파일 업로드">
            <div className="form-row">
              <Field label="최대 크기" className={dim("maxSize")}>
                <NumberInput name="maxSize" min={1} max={100} suffix="MB" value={v.maxSize} onValueChange={(x) => f.set("maxSize", x)} data-testid="maxSize" />
              </Field>
              <Field label="허용 형식" className={dim("mime")}>
                <Input name="mime" className="mono" value={v.mime} autoComplete="off" spellCheck={false} onChange={(e) => f.set("mime", e.target.value)} />
              </Field>
            </div>
          </Fieldset>
          <Field label="웹훅 주소" description="비워 두면 알리지 않습니다. https://는 붙여 넣어도 알아서 뺍니다." className={dim("webhook")}>
            <Input
              name="webhook" className="mono" prefix="https://" value={v.webhook} autoComplete="off" spellCheck={false} pattern="[^\s\/.]+(\.[^\s\/.]+)+(\/\S*)?"
              onChange={(e) => f.set("webhook", e.target.value.replace(/^https?:\/\//i, ""))} data-testid="webhook"
            />
          </Field>
          <Field label="서명 키" description="결제 알림 요청에 서명합니다. 비워 두면 서명하지 않습니다." className={dim("secret")}>
            <PasswordInput name="secret" className="mono" placeholder="12자 이상" minLength={12} autoComplete="new-password" revealLabel="서명 키 보기" value={v.secret} onChange={(e) => f.set("secret", e.target.value)} data-testid="secret" />
          </Field>
        </FormSection>

        <SaveBar
          data-testid="savebar"
          count={f.count}
          guard={guard}
          onDiscard={() => { f.revert(); setLog("변경을 버리고 프로젝트 목록으로 이동했습니다 (흉내)"); }}
          onRevert={() => { const back = f.revert(); setLog(`${back.length}개 칸을 되돌렸습니다`); return back; }}
          onSave={async () => {
            const snap = f.values;
            await new Promise((r) => setTimeout(r, 900));
            if (failRef.current) throw new Error("503");
            f.commit(snap);
          }}
        />
      </form>

      <Gallery />

      <section className="grid gap-3" aria-labelledby="narrow-h">
        <h2 id="narrow-h" className="text-title font-semibold">좁은 자리의 FormSection</h2>
        <p className="text-sm text-text-hint">화면이 넓어도 섹션 자체가 좁으면(사이드 패널, 대화상자) 제목 아래로 칸이 내려갑니다.</p>
        <div className="rounded-lg bg-surface ring" style={{ maxWidth: 480 }} data-testid="narrow-sections">
          <FormSection title="결제 카드" description="영수증에 보이는 이름입니다." data-testid="narrow-section">
            <Field label="카드 별칭"><Input placeholder="회사 카드" /></Field>
          </FormSection>
        </div>
        <div className="rounded-lg bg-surface ring" style={{ maxWidth: 900 }}>
          <FormSection title="알림 메일" description="결제 알림을 받을 주소입니다." data-testid="wide-section">
            <Field label="받는 주소"><Input type="email" placeholder="billing@example.com" /></Field>
          </FormSection>
        </div>
      </section>

      <ServerValidation />
      <SelectExtras />
    </div>
  );
}

// ---- 서버 검증 (Form validationErrors + Field validate + useActionState) ------------------------------------------------
type InviteState = { errors?: ValidationErrors; done?: string; tries: number };
const teams = [
  { value: "design", label: "디자인" },
  { value: "pay", label: "결제" },
  { value: "growth", label: "성장" },
];
const TAKEN = ["haneul@example.com", "doyun@example.com"];
const FULL = ["pay", "growth"];
/** A stand-in for a server action: it answers after a moment, with errors by field name or a done message. */
async function invite(prev: InviteState, data: FormData): Promise<InviteState> {
  await new Promise((r) => setTimeout(r, 700));
  const errors: ValidationErrors = {};
  const email = String(data.get("email"));
  if (TAKEN.includes(email)) errors.email = "이미 초대한 주소입니다.";
  if (FULL.includes(String(data.get("team")))) errors.team = "이 팀은 자리가 가득 찼습니다.";
  if (Number(data.get("seats")) > 5) errors.seats = ["남은 좌석은 5개입니다.", "관리자에게 좌석을 더 요청하세요."];
  const tries = prev.tries + 1;
  return Object.keys(errors).length ? { errors, tries } : { done: `${email} 님을 초대했습니다.`, tries };
}
const weekend = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return d.getDay() === 0 || d.getDay() === 6;
};

/**
 * A form that a "server" checks: the answer's errors land in the matching Fields (the first focused), each clears once
 * its value changes. Each Field also has its own `validate`, run after the browser's checks with the same timing.
 */
function ServerValidation() {
  const [state, action, pending] = useActionState(invite, { tries: 0 });
  const bad = state.errors ? Object.keys(state.errors).length : 0;
  return (
    <section className="grid gap-3" aria-labelledby="server-h">
      <h2 id="server-h" className="text-title font-semibold">서버 검증 (useActionState)</h2>
      <p className="text-sm text-text-hint" style={{ maxWidth: 680 }}>
        보내면 0.7초 뒤 서버가 칸별 오류를 돌려줍니다(이미 초대한 주소, 가득 찬 팀, 남은 좌석). 오류는 그 칸 아래에 뜨고 첫 칸으로 포커스가 가며, 값을 고치면 사라집니다(고치기 전에는 다시 보낼 수 없습니다). 결제·성장 팀은 가득 찼고 디자인 팀은 자리가 있습니다.
        회사 메일만, 라벨 3개까지, 주말 시작 불가는 각 Field의 <code>validate</code>가 보내기 전에 막습니다.
      </p>
      <Form
        aria-labelledby="server-h"
        className="grid gap-5 rounded-lg bg-surface p-5 ring"
        validationErrors={state.errors}
        // Keeps what was typed (an `action` prop would reset uncontrolled fields after each answer).
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => action(data));
        }}
        data-testid="invite"
      >
        <div className="form-row">
          <Field label="이메일" required validate={(v) => (v.endsWith("@example.com") ? null : "회사 메일(@example.com)만 초대할 수 있습니다.")}>
            <Input name="email" type="email" defaultValue="haneul@example.com" autoComplete="off" data-testid="invite-email" />
          </Field>
          <Field label="팀">
            <Combobox name="team" options={teams} defaultValue="pay" data-testid="invite-team" />
          </Field>
        </div>
        <div className="form-row">
          <Field label="라벨" name="labels" description="3개까지 붙일 수 있습니다." validate={(_, all) => (all.length > 3 ? `라벨이 ${all.length - 3}개 많습니다.` : null)}>
            <TagInput name="labels" defaultValue={["디자인", "온보딩"]} data-testid="invite-labels" />
          </Field>
          <Field label="시작일" validate={(v) => (v && weekend(v) ? "주말에는 시작할 수 없습니다." : null)}>
            <DatePicker name="start" defaultValue="2026-12-07" data-testid="invite-start" />
          </Field>
          <Field label="좌석">
            <NumberInput name="seats" min={1} max={20} defaultValue={8} suffix="석" data-testid="invite-seats" />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={pending} data-testid="invite-send">초대 보내기</Button>
          <p className="text-sm text-text-hint" role="status" data-testid="invite-status">
            {pending ? "서버가 확인하는 중…" : state.done ?? (bad ? `${state.tries}번째 답: 고칠 칸이 ${bad}개 있습니다.` : "")}
          </p>
        </div>
      </Form>
    </section>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-lg bg-surface p-5 ring" aria-label={title}>
      <h2 className="text-sm font-medium text-text-hint">{title}</h2>
      <div className="grid items-start gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>{children}</div>
    </section>
  );
}

function Gallery() {
  const [month, setMonth] = useState("");
  return (
    <div className="grid gap-6" data-testid="gallery">
      <Panel title="입력">
        <Field label="표시 이름" description="팀원에게 보이는 이름입니다."><Input defaultValue="김하늘" /></Field>
        <Field label="작은 크기"><Input size="sm" placeholder="태그 이름" /></Field>
        <Field label="금액" required><Input prefix="₩" suffix="원" inputMode="numeric" defaultValue="49,000" /></Field>
        <Field label="이메일" error="이메일 주소 형식이 아닙니다."><Input type="email" defaultValue="haneul@" data-testid="g-email" /></Field>
        <Field label="결제 계정 (읽기 전용)"><Input readOnly defaultValue="acct_29F3" className="mono" /></Field>
        <Field label="사용 안 함" disabled><Input defaultValue="잠긴 값" /></Field>
      </Panel>
      <Panel title="검색 · 비밀번호 · 숫자">
        <Field label="파일 검색"><SearchInput placeholder="파일 이름" defaultValue="견적서" /></Field>
        <Field label="작은 검색"><SearchInput size="sm" placeholder="팀원 검색" /></Field>
        <Field label="새 비밀번호" description="12자 이상, Caps Lock이 켜지면 알려 줍니다."><PasswordInput autoComplete="new-password" /></Field>
        <Field label="참석 인원"><NumberInput defaultValue={4} min={1} max={12} suffix="명" data-testid="g-people" /></Field>
        <Field label="할인율"><NumberInput size="sm" defaultValue={0.5} min={0} max={1} step={0.05} /></Field>
      </Panel>
      <Panel title="선택 · 긴 글">
        <Field label="결제 월" required description="선택하지 않으면 저장할 수 없습니다.">
          <Select options={months} value={month} onValueChange={setMonth} placeholder="월을 고르세요" />
        </Field>
        <Field label="알림 묶음 (작게)"><Select size="sm" options={digest} defaultValue="daily" /></Field>
        <Field label="사용 안 함" disabled><Select options={visibility} defaultValue="private" /></Field>
        <Field label="회의 메모"><Textarea limit={60} placeholder="안건과 결정 사항" minRows={2} /></Field>
      </Panel>
      <ControlledOpen />
    </div>
  );
}

/** The list's open state held by the page: a button opens it, a checkbox makes the page refuse every change. */
function ControlledOpen() {
  const [open, setOpen] = useState(false);
  const [lock, setLock] = useState(false);
  const [plan, setPlan] = useState("daily");
  const [asks, setAsks] = useState<boolean[]>([]);
  return (
    <Panel title="제어되는 열림">
      <Field label="알림 묶음 (제어)" description="열림 상태를 페이지가 쥐고 있습니다.">
        <Select
          options={digest}
          value={plan}
          onValueChange={setPlan}
          open={open}
          onOpenChange={(o) => {
            setAsks((a) => [...a, o]);
            if (!lock) setOpen(o);
          }}
          data-testid="open-select"
        />
      </Field>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)} data-testid="open-select-show">목록 열기</Button>
          <Checkbox label="변경 거절" checked={lock} onCheckedChange={setLock} data-testid="open-select-lock" />
        </div>
        <output className="font-mono text-xs text-text-hint" data-testid="open-select-log">
          open={String(open)} · onOpenChange {asks.length}번{asks.length ? ` (마지막 ${asks.at(-1)})` : ""}
        </output>
      </div>
    </Panel>
  );
}

const Svg = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const GLOBE = <Svg d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />;
const BOLT = <Svg d="M13 2 3 14h9l-1 8 10-12h-9z" />;
const PIN = <Svg d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />;

const regions = [
  { value: "auto", label: "가장 가까운 곳", icon: BOLT, description: "접속한 위치로 고릅니다" },
  { value: "seoul", label: "서울", group: "아시아", icon: PIN, description: "ap-northeast-2" },
  { value: "tokyo", label: "도쿄", group: "아시아", icon: PIN, description: "ap-northeast-1" },
  { value: "singapore", label: "싱가포르", group: "아시아", icon: PIN, description: "점검 중", disabled: true },
  { value: "frankfurt", label: "프랑크푸르트", group: "유럽", icon: GLOBE, description: "eu-central-1" },
  { value: "virginia", label: "버지니아", group: "북미", icon: GLOBE, description: "us-east-1" },
  { value: "oregon", label: "오리건", group: "북미", icon: GLOBE, description: "us-west-2" },
];
const zones = [
  ["아시아", ["서울", "도쿄", "상하이", "홍콩", "싱가포르", "방콕", "뭄바이", "두바이"]],
  ["유럽", ["런던", "파리", "베를린", "마드리드", "로마", "스톡홀름", "이스탄불"]],
  ["아메리카", ["뉴욕", "시카고", "덴버", "로스앤젤레스", "토론토", "멕시코시티", "상파울루"]],
  ["오세아니아", ["시드니", "오클랜드"]],
].flatMap(([group, cities]) => (cities as string[]).map((c) => ({ value: c, label: c, group: group as string })));
const sorts = [
  { value: "recent", label: "최근 수정순" },
  { value: "name", label: "이름순" },
  { value: "size", label: "크기순" },
  { value: "owner", label: "만든 사람순" },
];

/** Select's groups, descriptions and icons; a trigger sized to its widest option; a list as wide as its content. */
function SelectExtras() {
  const [region, setRegion] = useState("seoul");
  const [sort, setSort] = useState("recent");
  return (
    <section className="grid gap-3" aria-labelledby="select-x-h">
      <h2 id="select-x-h" className="text-title font-semibold">Select: 그룹 · 설명 · 아이콘 · 폭</h2>
      <p className="text-sm text-text-hint">그룹 머리글은 목록을 스크롤해도 위에 붙어 있고, 화살표와 글자 찾기는 보이는 순서를 따릅니다. 설명은 이름 뒤에 읽힙니다.</p>
      <div className="grid gap-5 rounded-lg bg-surface p-5 ring" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
        <Field label="데이터 위치" description="새 프로젝트의 파일을 둘 지역입니다.">
          <Select options={regions} value={region} onValueChange={setRegion} data-testid="region" />
        </Field>
        <Field label="시간대 (긴 목록)">
          <Select options={zones} defaultValue="서울" data-testid="zone" />
        </Field>
        <div className="grid gap-2">
          <span className="text-sm text-text-hint">내용에 맞춘 폭</span>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span id="sort-l">정렬</span>
            <Select aria-labelledby="sort-l" size="sm" fitContent matchTriggerWidth={false} options={sorts} value={sort} onValueChange={setSort} data-testid="sort" />
            <span className="font-mono text-xs text-text-hint" data-testid="sort-log">{sort}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
