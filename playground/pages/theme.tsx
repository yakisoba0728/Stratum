import { useEffect, useState, type CSSProperties } from "react";
import tokensCss from "../../src/css/tokens.css?raw";
import {
  Badge, Breadcrumb, Button, Checkbox, CheckboxGroup, DataTable, Dialog, Field, Fieldset, IconButton, Input, Menu, Popover, Progress, Radio, RadioGroup,
  SegmentedControl, Select, Slider, Switch, Tabs, Textarea, Toaster, toast, type Column, type RowId,
} from "../../src/react";
import "./theme.css";

export const title = "테마";

// Every `--name: value;` on the first :root block of tokens.css (the light/dark formulas, not resolved colours).
const TOKENS = [...(tokensCss.split(/\n\}/)[0] ?? "").matchAll(/^\s*--([\w-]+):\s*(.+);$/gm)].map(([, name, value]) => ({ name: name!, value: value! }));
const token = (name: string) => TOKENS.find((t) => t.name === name)?.value ?? "";

const USES: Record<string, string> = {
  accent: "강조색. 주 버튼, 선택, 포커스, 링크의 원본",
  "accent-text": "강조색 위 글자",
  "accent-hover": "강조색 hover (accent에서 파생)",
  "accent-active": "강조색 누름 (accent에서 파생)",
  "accent-soft": "선택된 항목·현재 메뉴 배경",
  "accent-faint": "아주 옅은 강조 배경",
  "focus-ring": "포커스 고리",
  selection: "텍스트 선택",
  success: "성공",
  "success-soft": "성공 배경",
  warning: "경고",
  "warning-soft": "경고 배경",
  danger: "위험·오류",
  "danger-text": "위험색 위 글자",
  "danger-hover": "위험 버튼 hover",
  "danger-active": "위험 버튼 누름",
  "danger-soft": "위험 배경",
  bg: "페이지 배경 (강조색이 살짝 섞임)",
  surface: "카드·패널 면",
  "surface-raised": "떠 있는 면 (메뉴, 팝오버, 다이얼로그)",
  "surface-1": "한 단계 들어간 면",
  "surface-2": "두 단계 들어간 면 (코드, 트랙)",
  "surface-3": "세 단계 들어간 면",
  line: "구분선·테두리",
  hover: "hover 배경",
  text: "본문 글자",
  "text-hint": "보조 글자",
  "text-disabled": "비활성 글자",
  "border-control": "입력·체크박스 테두리",
  backdrop: "모달 배경막",
  "shadow-near": "그림자 가까운 층",
  "shadow-far": "그림자 먼 층",
  thumb: "슬라이더·스위치 손잡이 (어두운 테마에서 회색)",
  knob: "스위치 손잡이",
  tooltip: "툴팁 배경",
  "tooltip-text": "툴팁 글자",
  "tooltip-hint": "툴팁 보조 글자",
  "tooltip-kbd": "툴팁 단축키 배경",
  fill: "중립 채움: 칩·키캡·개수·secondary 버튼 (반투명이라 어느 면 위에서나 보임)",
  "fill-strong": "중립 채움 hover·누름",
  "accent-fill": "반투명 강조 채움: 현재 페이지, 키보드 하이라이트",
  "line-overlay": "떠 있는 패널의 가장자리 고리 (shadow-2)",
};

// Light and dark values per preset, so the accent keeps its contrast with --color-accent-text in both schemes.
const PRESETS = [
  { id: "default", label: "기본", light: "#336791", dark: "#8db4dc" },
  { id: "violet", label: "보라", light: "#6a45c2", dark: "#b9a2f0" },
  { id: "teal", label: "청록", light: "#0b7366", dark: "#5cc7b5" },
  { id: "orange", label: "주황", light: "#a8440d", dark: "#f0a070" },
  { id: "pink", label: "분홍", light: "#a82d64", dark: "#f08cb8" },
];
const HEX = /^#[0-9a-f]{6}$/i;
// A single picked colour: as is in light, lifted toward white in dark (the dark accent carries dark text).
const fromHex = (hex: string) => `light-dark(${hex}, color-mix(in oklab, ${hex}, #fff 45%))`;

type Member = { id: string; name: string; role: string };
const MEMBERS: Member[] = [
  { id: "m1", name: "김하늘", role: "디자인" },
  { id: "m2", name: "이도윤", role: "재무" },
];
const COLUMNS: Column<Member>[] = [
  { key: "name", header: "이름", width: 140 },
  { key: "role", header: "팀", width: "minmax(120px, 1fr)" },
];
const Plus = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M5 12h14M12 5v14" /></svg>
);

function Preview() {
  const [dialog, setDialog] = useState(false);
  const [range, setRange] = useState("week");
  const [plan, setPlan] = useState("monthly");
  const [team, setTeam] = useState<string[]>(["haneul"]);
  const [selected, setSelected] = useState<ReadonlySet<RowId>>(new Set(["m1"]));
  return (
    <section className="grid gap-4 rounded-lg bg-surface p-6 ring" aria-labelledby="theme-preview">
      <Breadcrumb><Breadcrumb.Item href="#theme">작업 공간</Breadcrumb.Item><Breadcrumb.Item current>미리보기</Breadcrumb.Item></Breadcrumb>
      <h2 id="theme-preview" className="text-title font-semibold">컴포넌트</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Button icon={<Plus />} data-testid="primary">저장</Button>
        <Button variant="secondary">취소</Button>
        <Button variant="transparent">건너뛰기</Button>
        <Button variant="danger">삭제</Button>
        <Button size="sm" icon={<Plus />}>팀원 초대</Button>
        <IconButton label="새 항목" icon={<Plus />} />
        <Menu data-testid="menu" trigger={<Button variant="secondary" data-testid="menu-trigger">더 보기<Menu.Chevron /></Button>}>
          <Menu.Item onSelect={() => toast("복제했습니다.", { tone: "success" })}>복제</Menu.Item>
          <Menu.Item onSelect={() => toast("보관했습니다.", { tone: "success" })}>보관하기</Menu.Item>
        </Menu>
        <Popover title="알림 설정" data-testid="popover" trigger={<Button variant="secondary" data-testid="popover-trigger">알림 설정</Button>}
          content={<Switch label="댓글 알림" defaultChecked />} />
        <Button variant="secondary" onClick={() => setDialog(true)} data-testid="open-dialog">일정 편집</Button>
        <Button variant="transparent" onClick={() => toast("결제 영수증을 보냈습니다.", { tone: "info" })} data-testid="fire-toast">알림 띄우기</Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge>뷰어</Badge>
        <Badge tone="accent" data-testid="badge">관리자</Badge>
        <Badge tone="success" dot>결제 완료</Badge>
        <Badge tone="warning" dot>대기</Badge>
        <Badge tone="danger" count>3</Badge>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="grid self-start gap-3">
          <Switch label="회의 알림 받기" defaultChecked data-testid="switch" />
          <Checkbox label="주간 요약 메일" defaultChecked data-testid="checkbox" />
          <CheckboxGroup label="일정에 초대할 팀원" selectAll value={team} onValueChange={setTeam} name="team">
            <Checkbox value="haneul" label="김하늘" />
            <Checkbox value="doyun" label="이도윤" />
          </CheckboxGroup>
          <RadioGroup label="결제 주기" value={plan} onValueChange={setPlan}>
            <Radio value="monthly" label="매월" />
            <Radio value="yearly" label="매년" description="2개월 무료" />
          </RadioGroup>
          <Slider aria-label="음량" defaultValue={60} />
          <Progress value={40} label="업로드 진행률" />
        </div>
        <Fieldset legend="프로젝트" className="grid self-start gap-3">
          <Field label="프로젝트 이름"><Input defaultValue="웹사이트 개편" data-testid="input" /></Field>
          <Field label="공개 범위"><Select options={[{ value: "team", label: "팀" }, { value: "all", label: "전체" }]} defaultValue="team" /></Field>
          <Field label="메모"><Textarea placeholder="팀원에게 남길 말" rows={2} data-testid="textarea" /></Field>
        </Fieldset>
      </div>
      <Tabs defaultValue="members">
        <Tabs.List aria-label="프로젝트 보기" data-testid="tabs">
          <Tabs.Tab value="members" badge={2}>팀원</Tabs.Tab>
          <Tabs.Tab value="schedule">일정</Tabs.Tab>
          <Tabs.Tab value="files">파일</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panels>
          <Tabs.Panel value="members">
            <section className="data-table-card mt-3" aria-label="팀원 목록">
              <DataTable aria-label="팀원" columns={COLUMNS} rows={MEMBERS} getRowId={(m) => m.id} selected={selected} onSelectedChange={setSelected} rowLabel={(m) => m.name} data-testid="table" />
            </section>
          </Tabs.Panel>
          <Tabs.Panel value="schedule"><p className="pt-3">11월 25일 (화) 14:00 주간 회의</p></Tabs.Panel>
          <Tabs.Panel value="files"><p className="pt-3">파일 3개</p></Tabs.Panel>
        </Tabs.Panels>
      </Tabs>
      <SegmentedControl aria-label="기간" data-testid="segmented" value={range} onValueChange={setRange}
        options={[{ value: "day", label: "일" }, { value: "week", label: "주" }, { value: "month", label: "월" }]} />
      <Dialog open={dialog} onOpenChange={setDialog} data-testid="dialog">
        <form method="dialog" onSubmit={(e) => { e.preventDefault(); setDialog(false); }}>
          <Dialog.Body>
            <Dialog.Title>일정 편집</Dialog.Title>
            <Dialog.Description>바꾼 내용은 참석자에게 알림으로 갑니다.</Dialog.Description>
            <Field label="일정 이름"><Input name="name" defaultValue="주간 회의" data-autofocus /></Field>
          </Dialog.Body>
          <Dialog.Actions>
            <Button type="button" variant="secondary" onClick={() => setDialog(false)}>취소</Button>
            <Button type="submit">저장</Button>
          </Dialog.Actions>
        </form>
      </Dialog>
    </section>
  );
}

function Tokens() {
  const [moved, setMoved] = useState(false);
  const colors = TOKENS.filter((t) => t.name.startsWith("color-"));
  const pick = (prefix: string) => TOKENS.filter((t) => t.name.startsWith(prefix) && !t.name.endsWith("--line-height"));
  return (
    <>
      <section className="grid gap-3" aria-labelledby="theme-colors">
        <h2 id="theme-colors" className="text-title font-semibold">색 토큰</h2>
        <p className="text-text-hint">유틸리티 이름은 토큰 이름 그대로입니다: <code className="font-mono">text-text-hint</code>, <code className="font-mono">bg-surface-2</code>, <code className="font-mono">border-accent</code>.</p>
        <div className="overflow-x-auto rounded-lg ring" tabIndex={0} role="region" aria-label="색 토큰 표">
          <table className="pg-theme-table w-full text-sm" data-testid="colors">
            <thead><tr><th scope="col">견본</th><th scope="col">이름</th><th scope="col">용도</th><th scope="col">값</th></tr></thead>
            <tbody>
              {colors.map((t) => {
                const name = t.name.slice(6);
                return (
                  <tr key={t.name}>
                    <td><span className="pg-theme-swatch block size-6 rounded-sm" style={{ background: `var(--${t.name})` }} /></td>
                    <td className="font-mono whitespace-nowrap">--{t.name}</td>
                    <td>{USES[name] ?? ""}</td>
                    <td className="font-mono text-xs text-text-hint">{t.value}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="theme-text">
        <h2 id="theme-text" className="text-title font-semibold">글자 크기</h2>
        <div className="grid gap-2" data-testid="type-scale">
          {pick("text-").map((t) => (
            <div key={t.name} className="flex flex-wrap items-baseline gap-4">
              <span className="w-full font-mono text-xs text-text-hint sm:w-auto pg-theme-label">text-{t.name.slice(5)} · {t.value} / {token(`${t.name}--line-height`)}</span>
              <span style={{ fontSize: `var(--${t.name})`, lineHeight: `var(--${t.name}--line-height)` }}>다람쥐 헌 쳇바퀴에 타고파</span>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="theme-shape">
        <h2 id="theme-shape" className="text-title font-semibold">반경과 그림자</h2>
        <div className="flex flex-wrap gap-4">
          {pick("radius-").map((t) => (
            <figure key={t.name} className="grid justify-center gap-1 text-center">
              <span className="block size-12 bg-accent-soft border border-accent" style={{ borderRadius: `var(--${t.name})` }} />
              <figcaption className="font-mono text-xs text-text-hint">rounded-{t.name.slice(7)}<br />{t.value}</figcaption>
            </figure>
          ))}
          {pick("shadow-").map((t) => (
            <figure key={t.name} className="grid justify-center gap-1 text-center">
              <span className="block size-12 rounded-md bg-surface-raised" style={{ boxShadow: `var(--${t.name})` }} />
              <figcaption className="font-mono text-xs text-text-hint">{t.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="theme-motion">
        <h2 id="theme-motion" className="text-title font-semibold">모션</h2>
        <p className="text-text-hint">나타나는 것은 <code className="font-mono">--ease-out</code>, 사라지는 것은 더 짧게 <code className="font-mono">--ease-in</code>, 가장자리에 붙은 면은 <code className="font-mono">--ease-emph</code>, 작은 팝은 <code className="font-mono">--ease-spring</code>.</p>
        <div><Button variant="secondary" size="sm" onClick={() => setMoved((m) => !m)} aria-pressed={moved} data-testid="play">움직여 보기</Button></div>
        <div className="grid gap-2" data-moved={moved || undefined} data-testid="motion">
          {[...pick("ease-").map((t) => [t.name, `var(--${t.name})`, "var(--dur-slow)"]), ...pick("dur").map((t) => [t.name, "var(--ease-out)", `var(--${t.name})`])].map(([name, ease, dur]) => (
            <div key={name} className="flex items-center gap-3">
              <span className="pg-theme-label font-mono text-xs text-text-hint">--{name} · {token(name!)}</span>
              <span className="pg-theme-track relative flex-1 rounded-full bg-surface-2">
                <span className="pg-theme-dot absolute rounded-full bg-accent" style={{ transitionTimingFunction: ease, transitionDuration: dur } as CSSProperties} />
              </span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export default function ThemePage() {
  const [preset, setPreset] = useState("default");
  const [hex, setHex] = useState("#336791");
  const [scheme, setScheme] = useState("system");
  const p = PRESETS.find((x) => x.id === preset);
  const accent = p ? (p.id === "default" ? "" : `light-dark(${p.light}, ${p.dark})`) : fromHex(hex);

  // The accent goes on the document root: the derived tokens (hover, soft, bg tint…) are computed there.
  useEffect(() => {
    const root = document.documentElement.style;
    if (accent) root.setProperty("--color-accent", accent);
    else root.removeProperty("--color-accent");
    return () => { root.removeProperty("--color-accent"); };
  }, [accent]);

  const custom = (value: string) => {
    setHex(value);
    if (HEX.test(value)) setPreset("custom");
  };

  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">테마</h1>
        <p className="text-text-hint">
          색은 <code className="font-mono">light-dark()</code>와 <code className="font-mono">color-mix()</code> 식이라 <code className="font-mono">--color-accent</code> 하나만 바꾸면 hover·soft·배경 tint가 함께 따라옵니다.
          앱 전체의 라이트·다크는 <code className="font-mono">{'<html data-theme="light|dark">'}</code>로 고정합니다(왼쪽 아래 "테마" 선택).
        </p>
      </header>

      <section className="grid gap-4" aria-labelledby="theme-accent">
        <h2 id="theme-accent" className="text-title font-semibold">강조색</h2>
        <div role="group" aria-label="강조색 프리셋" className="pg-theme-presets flex flex-wrap items-center gap-2" data-testid="presets">
          {PRESETS.map((x) => (
            <Button key={x.id} variant="secondary" size="sm" aria-pressed={preset === x.id} onClick={() => { setPreset(x.id); setHex(x.light); }} data-testid={`preset-${x.id}`}
              icon={<span className="pg-theme-chip block rounded-full" style={{ background: `light-dark(${x.light}, ${x.dark})` }} />}>
              {x.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            직접 고르기
            <input type="color" className="pg-theme-picker" value={HEX.test(hex) ? hex : "#336791"} onChange={(e) => custom(e.target.value)} data-testid="picker" />
          </label>
          <Field label="HEX" description="#RRGGBB" className="w-auto">
            <Input value={hex} onChange={(e) => custom(e.target.value)} spellCheck={false} className="font-mono" data-testid="hex" />
          </Field>
        </div>
        <p className="text-sm text-text-hint">
          적용된 값: <code className="font-mono" data-testid="applied">{accent ? `--color-accent: ${accent};` : `--color-accent: ${token("color-accent")}; (기본)`}</code>
        </p>
        <div className="grid gap-1">
          <span className="text-sm">미리보기 영역만 라이트·다크 고정</span>
          <div className="flex"><SegmentedControl aria-label="미리보기 색 체계" value={scheme} onValueChange={setScheme} data-testid="scheme"
            options={[{ value: "system", label: "시스템" }, { value: "light", label: "라이트" }, { value: "dark", label: "다크" }]} /></div>
        </div>
      </section>

      {/* color-scheme on a region: light-dark() resolves where a token is used, so everything inside follows it. */}
      <div className="grid gap-8 rounded-lg bg-bg p-6 text-text ring max-md:p-4" style={scheme === "system" ? undefined : { colorScheme: scheme }} data-testid="preview">
        <Preview />
        <Tokens />
      </div>
      <Toaster />
    </div>
  );
}
