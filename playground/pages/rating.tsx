import { useState } from "react";
import { Rating } from "../../src/react/rating";
import { Field, Form } from "../../src/react/form";
import { Button } from "../../src/react/button";

export const title = "Rating";

const HEART = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 20.5 4.2 12.9a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1z" /></svg>
);
const WORDS = ["", "별로예요", "그저 그래요", "괜찮아요", "좋아요", "최고예요"];

export default function RatingPage() {
  const [sent, setSent] = useState("");
  const [hover, setHover] = useState<number | null>(null);
  const [value, setValue] = useState(4);
  return (
    <div className="grid max-w-2xl gap-10">
      <header className="grid gap-1">
        <h1 className="text-display font-semibold">Rating</h1>
        <p className="text-text-hint">네이티브 라디오로 만든 별점입니다. 같은 값을 다시 누르면 지워지고, 포인터를 올리면 미리 보여 줍니다.</p>
      </header>

      <section className="grid gap-4" aria-labelledby="h-review">
        <h2 id="h-review" className="text-title font-semibold">리뷰 남기기</h2>
        <Form
          data-testid="review-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSent(JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))));
          }}
          className="grid gap-4"
        >
          <Field label="배송 만족도" description="같은 별을 다시 누르면 지워집니다." required>
            <Rating name="delivery" data-testid="delivery" />
          </Field>
          <Field label="상품 만족도">
            <Rating name="product" allowHalf defaultValue={3.5} data-testid="product" />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" data-testid="submit">보내기</Button>
            <Button type="reset" size="sm" variant="secondary" data-testid="reset">초기화</Button>
          </div>
          <output className="font-mono text-sm" data-testid="sent">{sent}</output>
        </Form>
      </section>

      <section className="grid gap-4" aria-labelledby="h-hover">
        <h2 id="h-hover" className="text-title font-semibold">미리보기 글</h2>
        <div className="flex items-center gap-3">
          <Rating label="숙소 평점" value={value} onValueChange={setValue} onHoverChange={setHover} size="lg" data-testid="stay" />
          <span className="text-sm text-text-hint" data-testid="stay-word" aria-live="polite">{WORDS[Math.ceil(hover ?? value)]}</span>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="h-show">
        <h2 id="h-show" className="text-title font-semibold">표시만 (읽기 전용)</h2>
        <div className="flex items-center gap-2">
          <Rating readOnly value={4.3} size="sm" data-testid="readonly" />
          <span className="text-sm text-text-hint">4.3 · 리뷰 128개</span>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Rating label="추천 강도" icon={HEART} count={3} defaultValue={2} data-testid="hearts" />
          <Rating label="비활성" defaultValue={2} disabled />
        </div>
      </section>
    </div>
  );
}
