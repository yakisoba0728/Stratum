import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "../../src/react/button";
import { Badge } from "../../src/react/badge";
import { Select } from "../../src/react/form";
import { SplitView, useSplitViewNavigation } from "../../src/react/splitview";
import "./splitview.css";

export const title = "SplitView";

type Item = { id: string } & Record<string, string>;
type Field = { name: string; label: string; kind?: "text" | "email" | "select" | "picker" | "textarea"; options?: string[]; required?: boolean; hint?: string };

interface DemoProps {
  testId: string;
  heading: string;
  unit: string;
  listLabel: string;
  initial: Item[];
  fields: Field[];
  row: (item: Item) => ReactNode;
  title: (item: Item) => string;
  subtitle: (item: Item) => string;
  meta: (item: Item) => [string, string][];
}

const pick = (item: Item | undefined, fields: Field[]) => Object.fromEntries(fields.map((f) => [f.name, item?.[f.name] ?? ""]));
const Tick = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ width: 18, height: 18, animation: "st-pop var(--dur-slow) var(--ease-spring)" }}><path d="M20 6 9 17l-5-5" /></svg>
);
const Kbd = ({ children }: { children: ReactNode }) => <kbd className="rounded-xs bg-surface-2 px-1.5 font-mono text-xs text-text-hint">{children}</kbd>;

/** A list beside an editable detail: save (busy → tick), revert, and the unsaved-changes guard. */
function Demo({ testId, heading, unit, listLabel, initial, fields, row, title, subtitle, meta }: DemoProps) {
  const [items, setItems] = useState(initial);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState(initial[0].id);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [savedAt, setSavedAt] = useState<Record<string, string>>({});
  const doneT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const listRef = useRef<HTMLDivElement>(null);

  const current = items.find((i) => i.id === currentId);
  const changed = current ? fields.filter((f) => draft[f.name] !== current[f.name]).map((f) => f.name) : [];
  const dirty = changed.length > 0;
  const invalid = fields.some((f) => f.required && !draft[f.name]?.trim());

  const select = (id: string | null) => {
    setCurrentId(id);
    if (id) setFocusId(id);
    setDraft(pick(items.find((i) => i.id === id), fields));
    setDone(false);
  };
  const ids = items.map((i) => i.id);
  const nav = useSplitViewNavigation(ids, currentId, select);

  // Moving with ↑ / ↓ while open keeps focus on the row that became current.
  useLayoutEffect(() => {
    if (currentId && listRef.current?.contains(document.activeElement)) listRef.current.querySelector<HTMLElement>(`[data-id="${currentId}"]`)?.focus({ preventScroll: true });
  }, [currentId]);

  const onRowKey = (e: KeyboardEvent<HTMLDivElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      nav.go(id);
      return;
    }
    const to = ids[ids.indexOf(id) + (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : NaN)];
    if (!to) return;
    e.preventDefault();
    if (currentId) return nav.go(to);
    setFocusId(to);
    listRef.current?.querySelector<HTMLElement>(`[data-id="${to}"]`)?.focus();
  };

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving || !dirty || invalid || !current) return;
    const id = current.id, values = draft;
    setSaving(true);
    setTimeout(() => {
      setItems((list) => list.map((i) => (i.id === id ? { ...i, ...values } : i)));
      setSavedAt((s) => ({ ...s, [id]: "방금" }));
      setSaving(false);
      setDone(true);
      clearTimeout(doneT.current);
      doneT.current = setTimeout(() => setDone(false), 1600);
    }, 900);
  };
  const status = saving ? "저장하는 중…" : dirty ? `저장하지 않은 변경 ${changed.length}건` : done ? "저장했습니다" : "저장됨";

  return (
    <section aria-label={`${heading} 목록과 상세`} className="overflow-hidden rounded-lg bg-surface ring" style={{ height: 560 }}>
      <SplitView
        data-testid={testId}
        open={!!current}
        onOpenChange={(open) => !open && select(null)}
        dirty={dirty}
        onRequestClose={() => !saving}
        onDiscard={() => setDraft(pick(current, fields))}
        navigation={nav}
      >
        <SplitView.List>
          <div className="flex flex-none items-center gap-2.5 overflow-hidden border-b border-line pr-4 pl-5 whitespace-nowrap" style={{ height: 56 }}>
            <h2 className="text-base font-semibold">{heading}</h2>
            <span className="text-sm text-text-hint">{items.length}{unit}</span>
            <span className="pg-splitview-hide-520 ml-auto flex items-center gap-1.5 text-sm text-text-hint">
              <Kbd>J</Kbd><Kbd>K</Kbd> 항목 이동 <Kbd>Esc</Kbd> 닫기
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto" style={{ overscrollBehavior: "contain" }}>
            <div role="listbox" aria-label={listLabel} ref={listRef}>
              {items.map((it) => {
                const on = it.id === currentId;
                return (
                  <div
                    key={it.id}
                    data-id={it.id}
                    role="option"
                    aria-selected={on}
                    aria-current={on || undefined}
                    tabIndex={it.id === (currentId ?? focusId) ? 0 : -1}
                    onClick={() => nav.go(it.id)}
                    onKeyDown={(e) => onRowKey(e, it.id)}
                    className="pg-splitview-row relative flex cursor-pointer items-center gap-4 pr-2 pl-5 whitespace-nowrap"
                  >
                    {row(it)}
                  </div>
                );
              })}
            </div>
          </div>
        </SplitView.List>
        <SplitView.Pane>
          {current && (
            <>
              <SplitView.PaneHeader title={title(current)} subtitle={subtitle(current)} />
              <form className="contents" noValidate onSubmit={save} onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "s") {
                  e.preventDefault();
                  e.currentTarget.requestSubmit();
                }
              }}>
                <SplitView.PaneBody>
                  <div className="grid" style={{ gap: 28 }}>
                    <div className="grid gap-4">
                      {fields.map((f) => {
                        const id = `${testId}-${f.name}`, bad = f.required && !draft[f.name]?.trim();
                        const props = {
                          id, name: f.name, className: "field-control", value: draft[f.name] ?? "",
                          "aria-invalid": bad || undefined, "aria-describedby": f.hint || bad ? `${id}-hint` : undefined,
                          onChange: (e: { currentTarget: { value: string } }) => {
                            const v = e.currentTarget.value;
                            setDraft((d) => ({ ...d, [f.name]: v }));
                          },
                        };
                        return (
                          <div key={f.name} className="field" data-changed={changed.includes(f.name) || undefined}>
                            <label className="field-label" htmlFor={id}>
                              {f.label}
                              {f.required && <span className="field-required" aria-hidden>*</span>}
                            </label>
                            {f.kind === "picker" ? (
                              <Select id={id} name={f.name} options={f.options!.map((o) => ({ value: o, label: o }))} value={draft[f.name] ?? ""} aria-describedby={props["aria-describedby"]}
                                onValueChange={(v) => setDraft((d) => ({ ...d, [f.name]: v }))} />
                            ) : f.kind === "select" ? (
                              <select {...props}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
                            ) : f.kind === "textarea" ? (
                              <textarea {...props} rows={5} />
                            ) : (
                              <input {...props} type={f.kind ?? "text"} autoComplete="off" required={f.required} />
                            )}
                            {bad ? <span className="field-error" id={`${id}-hint`}>{f.label}을(를) 입력하세요.</span> : f.hint && <span className="field-hint" id={`${id}-hint`}>{f.hint}</span>}
                          </div>
                        );
                      })}
                    </div>
                    <div className="grid gap-4">
                      <h3 className="text-xs font-semibold tracking-wide text-text-hint">정보</h3>
                      <dl className="grid gap-x-6 gap-y-2 text-sm" style={{ gridTemplateColumns: "max-content 1fr" }}>
                        {[...meta(current), ["마지막 저장", savedAt[current.id] ?? "—"]].map(([k, v]) => (
                          <div key={k} className="contents">
                            <dt className="text-text-hint">{k}</dt>
                            <dd className="tabular-nums">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>
                </SplitView.PaneBody>
                <SplitView.PaneFooter>
                  <SplitView.Status state={saving || dirty ? "dirty" : done ? "saved" : "idle"}>{status}</SplitView.Status>
                  <Button variant="secondary" disabled={!dirty || saving} onClick={() => setDraft(pick(current, fields))}>되돌리기</Button>
                  <Button type="submit" className="relative" aria-busy={saving || undefined} disabled={saving || (!done && (!dirty || invalid))} aria-keyshortcuts="Meta+S Control+S">
                    <span className={saving || done ? "opacity-0" : undefined}>저장</span>
                    {(saving || done) && (
                      <span className="absolute inset-0 grid" style={{ placeItems: "center" }} aria-hidden>
                        {saving ? <span className="btn-spinner" style={{ width: 18, height: 18 }} /> : <Tick />}
                      </span>
                    )}
                  </Button>
                </SplitView.PaneFooter>
              </form>
            </>
          )}
        </SplitView.Pane>
      </SplitView>
    </section>
  );
}

// ---- Data ------------------------------------------------------------------------------------------------------------
const TITLES = ["결제가 두 번 청구됐어요", "비밀번호 재설정 메일이 오지 않아요", "팀원 초대 링크가 만료됐어요", "영수증 회사명 변경 요청", "모바일 앱에서 사진 업로드가 멈춰요", "요금제 변경 시 일할 계산 문의", "계정이 잠겼어요", "데이터 내보내기 형식 문의", "알림이 너무 자주 와요", "다크 모드에서 글자가 흐려요",
  "환불 진행 상황 확인", "API 호출 한도 늘리기", "로그인 화면이 계속 새로 고침돼요", "세금계산서 발행 요청", "기능 제안: 일정 공유", "배송지 주소를 바꾸고 싶어요", "2단계 인증 기기 분실", "연간 결제로 바꾸면 할인되나요", "첨부 파일이 열리지 않아요", "주문 취소 요청",
  "프로필 사진이 바뀌지 않아요", "웹훅이 두 번 호출돼요", "쿠폰 코드가 적용되지 않아요", "탈퇴 후 데이터 보관 기간", "검색 결과가 비어 있어요", "결제 수단 등록 오류", "공유 링크 권한 문의", "앱 언어 설정이 초기화돼요", "대량 초대 CSV 형식", "서비스 점검 일정 문의"];
const OWNERS = ["김하늘", "이도윤", "박서연", "최민준", "정유나", "한지우"];
const CUSTOMERS = ["윤서아", "강민호", "오지은", "임태양", "서하린", "조은우"];
const STATUS: Record<string, "success" | "warning" | "neutral" | "danger"> = { "답변 완료": "success", "검토 중": "warning", 대기: "neutral", 긴급: "danger" };
const inquiries: Item[] = TITLES.map((title, i) => ({
  id: `#${1048 - i}`, title, status: Object.keys(STATUS)[[0, 1, 0, 2, 1, 0, 3, 0, 2, 0][i % 10]], owner: OWNERS[(i * 5) % OWNERS.length],
  body: `${title}.\n\n어제부터 같은 문제가 계속됩니다. 확인 부탁드립니다.`, customer: CUSTOMERS[i % CUSTOMERS.length], channel: ["이메일", "채팅", "전화"][i % 3], day: String(23 - Math.floor(i * 0.7)),
}));

const NAMES = ["김하늘", "이도윤", "박서연", "최민준", "정유나", "한지우", "윤서아", "강민호", "오지은", "임태양", "서하린", "조은우", "신예린", "문태오"];
const ROLES = ["관리자", "편집자", "뷰어"];
const TEAMS = ["디자인", "개발", "마케팅", "운영"];
const members: Item[] = NAMES.map((name, i) => ({
  id: `m${i + 1}`, name, email: `member${i + 1}@example.com`, role: ROLES[i % 5 === 0 ? 0 : i % 3 === 0 ? 2 : 1], team: TEAMS[i % TEAMS.length],
  note: i % 2 ? "" : `${TEAMS[i % TEAMS.length]} 팀 온보딩 담당입니다.`, joined: `2026년 ${(i % 11) + 1}월 ${(i * 3) % 27 + 1}일`, projects: String((i * 7) % 9 + 1),
}));

export default function SplitViewPage() {
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">SplitView</h1>
        <p className="text-text-hint" style={{ maxWidth: 760 }}>
          목록–상세 레이아웃. 항목을 누르면 오른쪽 가장자리에서 상세 칸이 열리고 목록이 함께 좁아집니다. 열린 채로 다른 항목을 누르거나 <Kbd>J</Kbd>·<Kbd>K</Kbd>, 머리글의 ↑·↓로 옮기고, 경계선을 끌어 폭을 바꿉니다(두 번 누르면 기본 폭, 포커스한 뒤 ←·→). <Kbd>Esc</Kbd>로 닫고, 고친 채 닫거나 옮기면 바닥글에서 먼저 묻습니다. 900px 이하에서는 전체 화면 시트가 되어 오른쪽으로 밀어 닫습니다.
        </p>
      </header>

      <Demo
        testId="inbox"
        heading="문의"
        unit="건"
        listLabel="문의 목록"
        initial={inquiries}
        fields={[
          { name: "title", label: "제목", required: true, hint: "목록과 검색 결과에 보입니다." },
          { name: "status", label: "상태", kind: "select", options: Object.keys(STATUS) },
          { name: "owner", label: "담당자", kind: "select", options: OWNERS },
          { name: "body", label: "내용", kind: "textarea", hint: "고객이 보낸 원문입니다." },
        ]}
        row={(r) => (
          <>
            <span className="pg-splitview-hide-380 flex-none font-mono text-sm text-text-hint" style={{ width: 64 }}>{r.id}</span>
            <span className="pg-splitview-title font-medium">{r.title}</span>
            <span className="flex-none" style={{ width: 84 }}><Badge tone={STATUS[r.status]} dot>{r.status}</Badge></span>
            <span className="pg-splitview-hide-480 flex-none pr-3 text-right text-sm text-text-hint" style={{ width: 76 }}>11월 {r.day}일</span>
          </>
        )}
        title={(r) => r.title}
        subtitle={(r) => r.id}
        meta={(r) => [["번호", r.id], ["접수일", `2026년 11월 ${r.day}일`], ["고객", `${r.customer} · ${r.channel}`]]}
      />

      <Demo
        testId="team"
        heading="팀원"
        unit="명"
        listLabel="팀원 목록"
        initial={members}
        fields={[
          { name: "name", label: "이름", required: true },
          { name: "email", label: "이메일", kind: "email", hint: "초대와 알림을 받는 주소입니다." },
          { name: "role", label: "역할", kind: "select", options: ROLES },
          { name: "team", label: "팀", kind: "picker", options: TEAMS },
          { name: "note", label: "메모", kind: "textarea" },
        ]}
        row={(m) => (
          <>
            <span className="grid flex-none rounded-full bg-surface-2 text-xs font-semibold" style={{ width: 28, height: 28, placeItems: "center" }} aria-hidden>{m.name[0]}</span>
            <span className="pg-splitview-title"><span className="font-medium">{m.name}</span> <span className="pg-splitview-hide-420 text-sm text-text-hint">{m.email}</span></span>
            <span className="flex-none" style={{ width: 72 }}><Badge tone={m.role === "관리자" ? "accent" : "neutral"}>{m.role}</Badge></span>
            <span className="pg-splitview-hide-480 flex-none pr-3 text-right text-sm text-text-hint" style={{ width: 64 }}>{m.team}</span>
          </>
        )}
        title={(m) => m.name}
        subtitle={(m) => m.email}
        meta={(m) => [["팀", m.team], ["합류일", m.joined], ["참여 프로젝트", `${m.projects}개`]]}
      />

      <Framed />
    </div>
  );
}

const FILES = ["2026 회계 보고서.pdf", "시안_v3.fig", "회의록_1121.md"];

/** A SplitView inside a small frame (a panel of a bigger page): sheet="never" keeps it side by side at any width. */
function Framed() {
  const [file, setFile] = useState<string | null>(null);
  return (
    <section className="grid gap-3" aria-labelledby="framed-h">
      <h2 id="framed-h" className="text-title font-semibold">틀 안의 SplitView (sheet="never")</h2>
      <div className="overflow-hidden rounded-lg bg-surface ring" style={{ height: 240, maxWidth: 620 }} data-testid="framed-box">
        <SplitView sheet="never" open={file !== null} onOpenChange={(o) => !o && setFile(null)} defaultSize={260} minSize={200} shortcuts={false} data-testid="framed">
          <SplitView.List>
            {FILES.map((f) => (
              <button key={f} type="button" className="pg-splitview-row relative flex w-full items-center border-0 bg-transparent px-4 text-left" aria-current={f === file || undefined} onClick={() => setFile(f)}>
                {f}
              </button>
            ))}
          </SplitView.List>
          <SplitView.Pane>
            {file && (
              <>
                <SplitView.PaneHeader title={file} />
                <SplitView.PaneBody><p className="text-sm text-text-hint">공유 파일 · 마지막 수정 어제</p></SplitView.PaneBody>
              </>
            )}
          </SplitView.Pane>
        </SplitView>
      </div>
    </section>
  );
}
