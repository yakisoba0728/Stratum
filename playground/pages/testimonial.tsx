import { Testimonial } from "../../src/react/testimonial";

export const title = "Testimonial";

const quotes = [
  { quote: "회의 일정을 맞추느라 메신저를 뒤지던 시간이 사라졌어요. 이제 빈 시간을 바로 찾습니다.", author: "김하나", role: "디자인 리드, 누리랩" },
  { quote: "영수증 정리가 월말 행사였는데, 지금은 카드 내역과 자동으로 맞춰져서 확인만 합니다.", author: "이도윤", role: "재무 담당, 한빛" },
  { quote: "외부 협력사와 파일을 나눌 때 권한을 프로젝트마다 나눌 수 있어서 안심이 됩니다. 기록도 남고요.", author: "박서준", role: "PM, 온다" },
  { quote: "알림이 줄었어요.", author: "최유나", role: "개발자, 모아" },
  { quote: "새로 온 팀원이 첫날부터 무엇을 해야 하는지 알 수 있었습니다. 온보딩 체크리스트를 그대로 옮겨 왔거든요.", author: "정민재", role: "운영 매니저, 가람" },
  { quote: "초성 검색이 이렇게 편할 줄 몰랐습니다.", author: "한지우", role: "마케터, 바로" },
];

export default function TestimonialPage() {
  return (
    <div className="grid gap-10">
      <header className="grid max-w-3xl gap-1">
        <h1 className="text-display font-semibold">Testimonial</h1>
        <p className="text-text-hint">
          고객 후기: <code className="font-mono">figure</code> 안의 <code className="font-mono">blockquote</code>와, 누가 했는지 알리는 <code className="font-mono">figcaption</code>(사진, 이름, 역할).
          여러 개는 <code className="font-mono">.testimonial-grid</code>(균형 잡힌 열, 280px 이상, 최대 3열)로 놓습니다.
        </p>
      </header>

      <section className="grid gap-4" aria-labelledby="ts-featured">
        <h2 id="ts-featured" className="text-title font-semibold">하나만 크게</h2>
        <Testimonial
          data-testid="featured"
          variant="plain"
          size="lg"
          className="max-w-2xl"
          quote="팀이 커지면서 도구를 몇 번이나 바꿨는데, 이번에는 바꿀 이유가 없었습니다. 일정과 파일, 결제가 한곳에 있으니까요."
          author="윤서아"
          role="대표, 스튜디오 서아"
          avatar
        />
      </section>

      <section className="grid gap-4" aria-labelledby="ts-grid">
        <h2 id="ts-grid" className="text-title font-semibold">격자</h2>
        <div className="testimonial-grid" data-testid="grid">
          {quotes.map((q) => <Testimonial key={q.author} {...q} avatar />)}
        </div>
      </section>
    </div>
  );
}
