import { useState } from "react";
import { Tag, TagGroup } from "../../src/react/tag";
import { Button } from "../../src/react/button";

export const title = "Tag · TagGroup";

const STAR = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
);
const LABELS = ["디자인", "긴급", "다음 주", "결제", "회의록", "번역"];

export default function TagPage() {
  const [filters, setFilters] = useState(["PDF", "이미지", "지난 7일"]);
  const [labels, setLabels] = useState(LABELS);
  const [size, setSize] = useState<string[]>(["m"]);
  const [topics, setTopics] = useState<string[]>(["travel"]);
  const [free, setFree] = useState(false);

  return (
    <div className="grid max-w-3xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Tag · TagGroup</h1>
        <p className="text-text-hint">짧은 라벨·키워드·필터를 칩으로 보여 줍니다. TagInput의 칩과 같은 모양이고, Badge처럼 톤이 있습니다. TagGroup은 화살표로 옮겨 다니고 Space로 고르고 Delete로 지웁니다.</p>
      </header>

      <section className="grid gap-3" aria-labelledby="h-static">
        <h2 id="h-static" className="text-title font-semibold">Tag</h2>
        <div className="flex flex-wrap items-center gap-2" data-testid="static">
          <Tag>보관됨</Tag>
          <Tag tone="accent">진행 중</Tag>
          <Tag tone="success">결제 완료</Tag>
          <Tag tone="warning">검토 대기</Tag>
          <Tag tone="danger">실패</Tag>
          <Tag icon={STAR} tone="accent">즐겨찾기</Tag>
          <Tag size="sm">작은 태그</Tag>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-testid="filters">
          {filters.map((f) => <Tag key={f} onRemove={() => setFilters((x) => x.filter((y) => y !== f))}>{f}</Tag>)}
          {filters.length === 0 && <span className="text-sm text-text-hint">필터 없음</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tag selected={free} onSelectedChange={setFree} data-testid="toggle">무료 배송</Tag>
          <Tag defaultSelected tone="success">오늘 출발</Tag>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="h-remove">
        <h2 id="h-remove" className="text-title font-semibold">지울 수 있는 TagGroup</h2>
        <TagGroup data-testid="group-remove" label="파일 라벨" onRemove={(v) => setLabels((l) => l.filter((x) => x !== v))}>
          {labels.map((l) => <TagGroup.Item key={l} value={l} tone={l === "긴급" ? "danger" : "neutral"}>{l}</TagGroup.Item>)}
        </TagGroup>
        <div>
          <Button size="sm" variant="secondary" data-testid="reset" onClick={() => setLabels(LABELS)}>다시 채우기</Button>
        </div>
      </section>

      <section className="grid gap-3" aria-labelledby="h-single">
        <h2 id="h-single" className="text-title font-semibold">하나만 고르기</h2>
        <TagGroup data-testid="group-single" label="사이즈" selectionMode="single" value={size} onValueChange={setSize}>
          <TagGroup.Item value="s">S</TagGroup.Item>
          <TagGroup.Item value="m">M</TagGroup.Item>
          <TagGroup.Item value="l">L</TagGroup.Item>
          <TagGroup.Item value="xl" disabled>XL (품절)</TagGroup.Item>
        </TagGroup>
        <p className="text-sm text-text-hint" data-testid="single-value">고른 사이즈: {size.join(", ") || "없음"}</p>
      </section>

      <section className="grid gap-3" aria-labelledby="h-multi">
        <h2 id="h-multi" className="text-title font-semibold">여러 개 고르기</h2>
        <TagGroup data-testid="group-multi" label="관심사" selectionMode="multiple" value={topics} onValueChange={setTopics} size="sm">
          <TagGroup.Item value="photo">사진</TagGroup.Item>
          <TagGroup.Item value="travel">여행</TagGroup.Item>
          <TagGroup.Item value="music">음악</TagGroup.Item>
          <TagGroup.Item value="cooking">요리</TagGroup.Item>
          <TagGroup.Item value="running">달리기</TagGroup.Item>
        </TagGroup>
        <p className="text-sm text-text-hint" data-testid="multi-value">고른 관심사: {topics.join(", ") || "없음"}</p>
      </section>
    </div>
  );
}
