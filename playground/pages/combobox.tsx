import { useEffect, useState } from "react";
import { Button } from "../../src/react/button";
import { Combobox, type ComboboxOption } from "../../src/react/combobox";
import { Field } from "../../src/react/form";
import { Checkbox } from "../../src/react/selection";

export const title = "Combobox";

const cities: ComboboxOption[] = ["서울", "부산", "인천", "대구", "대전", "광주", "울산", "세종", "수원", "춘천", "강릉", "전주", "제주"].map((c) => ({ value: c, label: c }));
const pay: ComboboxOption[] = [
  { value: "card", label: "신용카드", description: "국내외 카드, 할부 가능" },
  { value: "transfer", label: "계좌 이체", description: "입금 확인 후 처리" },
  { value: "phone", label: "휴대폰 결제", description: "월 한도 50만 원", disabled: true },
  { value: "point", label: "포인트", description: "보유 12,400P" },
];
const people = ["김민지", "이도윤", "박서연", "최하준", "정지우", "강서준", "조하은", "윤시우", "장예린", "임주원", "한지호", "오수아"];
const categories: ComboboxOption[] = ["회의", "출장", "교육", "휴가", "개인 일정"].map((c) => ({ value: c, label: c }));

// A pretend server search: answers after a short wait.
function useSearch(text: string) {
  const [state, setState] = useState<{ loading: boolean; hits: ComboboxOption[] }>({ loading: false, hits: [] });
  useEffect(() => {
    const q = text.trim();
    if (!q) return setState({ loading: false, hits: [] });
    setState((s) => ({ ...s, loading: true }));
    const t = setTimeout(() => setState({ loading: false, hits: people.filter((p) => p.includes(q)).map((p) => ({ value: p, label: p })) }), 600);
    return () => clearTimeout(t);
  }, [text]);
  return state;
}

export default function ComboboxPage() {
  const [city, setCity] = useState<string | null>("서울");
  const [method, setMethod] = useState<string | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [whoText, setWhoText] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const search = useSearch(whoText);

  return (
    <div className="grid gap-8" style={{ maxWidth: 520, paddingBottom: "50vh" }}>
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Combobox</h1>
        <p className="text-text-hint">
          입력하면 목록이 걸러집니다. <kbd>↓</kbd>·<kbd>↑</kbd>로 옮기고 <kbd>Enter</kbd>로 고르며, <kbd>Esc</kbd>는 목록을 닫고 한 번 더 누르면 비웁니다.
          초성만 쳐도 찾습니다(ㅈㅈ → 전주, 제주).
        </p>
      </header>

      <Field label="출발 도시" description="초성으로도 찾을 수 있습니다.">
        <Combobox options={cities} value={city} onValueChange={setCity} placeholder="도시 이름" name="city" data-testid="city" />
      </Field>

      <Field label="결제 수단">
        <Combobox options={pay} value={method} onValueChange={setMethod} placeholder="선택하거나 입력하세요" data-testid="pay" />
      </Field>

      <Field label="담당자" description="서버에서 찾는 흉내를 냅니다(0.6초).">
        <Combobox
          options={search.hits}
          filter={false}
          loading={search.loading}
          emptyLabel={whoText.trim() ? "찾는 사람이 없습니다" : "이름을 입력하세요"}
          inputValue={whoText}
          onInputChange={setWhoText}
          value={who}
          onValueChange={setWho}
          placeholder="이름 검색"
          data-testid="who"
        />
      </Field>

      <Field label="일정 분류" description="목록에 없으면 입력한 그대로 씁니다.">
        <Combobox options={categories} value={cat} onValueChange={setCat} allowCustom placeholder="분류" size="sm" data-testid="cat" />
      </Field>

      <p className="font-mono text-sm text-text-hint" data-testid="log">
        도시={city ?? "∅"} · 결제={method ?? "∅"} · 담당자={who ?? "∅"} · 분류={cat ?? "∅"}
      </p>

      <ControlledOpen />
      <Groups />
      <Multiple />
      <RightToLeft />
    </div>
  );
}

const channels: ComboboxOption[] = [
  { value: "inbox", label: "받은 편지함" },
  { value: "email", label: "이메일", group: "외부로 보내기", description: "하루 한 번 모아서" },
  { value: "sms", label: "문자", group: "외부로 보내기" },
  { value: "slack", label: "Slack", group: "연결한 앱" },
  { value: "teams", label: "Microsoft Teams", group: "연결한 앱" },
  { value: "webhook", label: "웹훅", group: "연결한 앱", disabled: true },
  { value: "push", label: "휴대폰 알림", group: "외부로 보내기" },
];
const teamOf: Record<string, string> = { 김민지: "디자인", 이도윤: "개발", 박서연: "개발", 최하준: "기획", 정지우: "디자인", 강서준: "개발", 조하은: "기획", 윤시우: "운영", 장예린: "운영", 임주원: "개발", 한지호: "기획", 오수아: "디자인" };
const attendees: ComboboxOption[] = people.map((p) => ({ value: p, label: p, group: teamOf[p] }));
const regions: ComboboxOption[] = [
  "강남구", "서초구", "송파구", "마포구", "용산구", "성동구", "광진구", "종로구", "중구", "동작구", "관악구", "영등포구", "강서구", "양천구", "구로구",
  "금천구", "노원구", "도봉구", "강북구", "성북구", "은평구", "서대문구", "동대문구", "중랑구", "강동구", "수원시", "성남시", "고양시", "용인시", "부천시",
].map((r) => ({ value: r, label: r }));
const manyRegions = regions.slice(0, 24).map((r) => r.value);

/** Options under headings; filtering drops a heading with nothing left. */
function Groups() {
  const [channel, setChannel] = useState<string | null>(null);
  return (
    <section className="grid gap-3" aria-labelledby="groups-h">
      <div>
        <h2 id="groups-h" className="text-base font-semibold">옵션 그룹</h2>
        <p className="text-sm text-text-hint">옵션을 제목 아래에 모읍니다. 키는 제목을 건너뛰고, 걸러서 빈 그룹은 숨깁니다.</p>
      </div>
      <Field label="알림 받을 곳">
        <Combobox options={channels} value={channel} onValueChange={setChannel} placeholder="채널" data-testid="group-combo" />
      </Field>
      <output className="font-mono text-xs text-text-hint" data-testid="group-log">채널={channel ?? "∅"}</output>
    </section>
  );
}

/** Several values as chips, in a form: one hidden input per value, a native reset brings back the default. */
function Multiple() {
  const [picked, setPicked] = useState<string[]>(["김민지"]);
  const [sent, setSent] = useState("");
  return (
    <section className="grid gap-4" aria-labelledby="multi-h">
      <div>
        <h2 id="multi-h" className="text-base font-semibold">여러 개 선택</h2>
        <p className="text-sm text-text-hint">
          고르면 칩으로 쌓이고 목록은 열린 채로 남습니다. 빈 입력란에서 <kbd>Backspace</kbd>는 마지막 칩을 지우고, <kbd>←</kbd>로 칩에 들어갑니다.
        </p>
      </div>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setSent(new FormData(e.currentTarget).getAll("attendees").join(", ") || "(없음)");
        }}
        onReset={() => setSent("")}
      >
        <Field label="회의 참석자" description="팀별로 묶여 있습니다." required>
          <Combobox multiple options={attendees} name="attendees" defaultValue={["이도윤"]} placeholder="이름 검색" data-testid="multi-form" />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" data-testid="multi-submit">보내기</Button>
          <Button type="reset" variant="secondary" data-testid="multi-reset">되돌리기</Button>
          <span className="font-mono text-sm text-text-hint" data-testid="multi-sent">{sent}</span>
        </div>
      </form>
      <Field label="공유할 사람">
        <Combobox multiple options={people.map((p) => ({ value: p, label: p }))} value={picked} onValueChange={setPicked} placeholder="이름" data-testid="multi" />
      </Field>
      <output className="font-mono text-xs text-text-hint" data-testid="multi-log">공유={JSON.stringify(picked)}</output>
      <div style={{ maxWidth: 320 }}>
        <Field label="배송 가능 지역" description="칩이 많으면 네 줄까지 늘고 그다음은 상자 안에서 스크롤됩니다.">
          <Combobox multiple options={regions} defaultValue={manyRegions} size="sm" data-testid="multi-many" />
        </Field>
      </div>
      <Field label="잠긴 칸" disabled>
        <Combobox multiple options={cities} defaultValue={["서울", "부산"]} data-testid="multi-disabled" />
      </Field>
    </section>
  );
}

/** Mirrored in a right-to-left page: the chevron and the chips' × sit at the start, ← and → swap in the chips. */
function RightToLeft() {
  const gulf: ComboboxOption[] = [
    { value: "cai", label: "القاهرة", group: "مصر" },
    { value: "alx", label: "الإسكندرية", group: "مصر" },
    { value: "ruh", label: "الرياض", group: "السعودية" },
    { value: "jed", label: "جدة", group: "السعودية" },
    { value: "dxb", label: "دبي", group: "الإمارات" },
  ];
  return (
    <section className="grid gap-3" aria-labelledby="rtl-h">
      <div>
        <h2 id="rtl-h" className="text-base font-semibold">오른쪽에서 왼쪽으로</h2>
        <p className="text-sm text-text-hint"><code>dir="rtl"</code> 안에서는 상자와 목록이 좌우로 뒤집힙니다.</p>
      </div>
      <div dir="rtl" lang="ar" className="grid gap-4">
        <Field label="المدينة">
          <Combobox options={gulf} placeholder="ابحث" openLabel="فتح القائمة" data-testid="rtl-combo" />
        </Field>
        <Field label="المدن">
          <Combobox
            multiple
            options={gulf}
            defaultValue={["cai", "dxb"]}
            openLabel="فتح القائمة"
            listLabel="المدن المختارة"
            removeLabel={(l) => `إزالة ${l}`}
            addedMessage={(l) => `تمت إضافة ${l}`}
            removedMessage={(l) => `تمت إزالة ${l}`}
            statusLabel={(n) => (n ? `${n} نتائج` : "لا نتائج")}
            emptyLabel="لا نتائج"
            loadingLabel="جارٍ التحميل…"
            data-testid="rtl-multi"
          />
        </Field>
      </div>
    </section>
  );
}

/** The list's open state held by the page: a button opens it, a checkbox makes the page refuse every change. */
function ControlledOpen() {
  const [open, setOpen] = useState(false);
  const [lock, setLock] = useState(false);
  const [venue, setVenue] = useState<string | null>(null);
  const [asks, setAsks] = useState<boolean[]>([]);
  return (
    <section className="grid gap-3" aria-labelledby="open-h">
      <div>
        <h2 id="open-h" className="text-base font-semibold">제어되는 열림</h2>
        <p className="text-sm text-text-hint">목록의 열림 상태를 페이지가 쥐고 있습니다. 버튼으로 열면 포커스가 입력란으로 갑니다.</p>
      </div>
      <Field label="워크숍 장소">
        <Combobox
          options={cities}
          value={venue}
          onValueChange={setVenue}
          open={open}
          onOpenChange={(o) => {
            setAsks((a) => [...a, o]);
            if (!lock) setOpen(o);
          }}
          placeholder="도시 이름"
          data-testid="open-combo"
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)} data-testid="open-combo-show">목록 열기</Button>
        <Checkbox label="변경 거절" checked={lock} onCheckedChange={setLock} data-testid="open-combo-lock" />
      </div>
      <output className="font-mono text-xs text-text-hint" data-testid="open-combo-log">
        open={String(open)} · onOpenChange {asks.length}번{asks.length ? ` (마지막 ${asks.at(-1)})` : ""}
      </output>
    </section>
  );
}
