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
    </div>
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
