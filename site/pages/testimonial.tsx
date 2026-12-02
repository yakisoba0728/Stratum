import { Avatar, Testimonial } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { tr } from "../lib/i18n";

const controls = {
  variant: ctl.radio("variant", ["card", "plain"], "card"),
  size: ctl.radio("size", ["md", "lg"], "md"),
  avatar: ctl.radio("avatar", [{ value: "initials", label: tr("이니셜(true)", "Initials (true)") }, { value: "none", label: tr("없음", "None") }], "initials"),
  quote: ctl.text("quote", tr("회의 일정을 맞추느라 메신저를 뒤지던 시간이 사라졌어요. 이제 빈 시간을 바로 찾습니다.", "No more digging through chats to schedule meetings. Now we find open slots right away.")),
  author: ctl.text("author", tr("김하나", "Alex Kim")),
  role: ctl.text("role", tr("디자인 리드, 누리랩", "Design lead, Nuri Labs")),
};

const quotes = tr([
  { quote: "영수증 정리가 월말 행사였는데, 지금은 카드 내역과 자동으로 맞춰져서 확인만 합니다.", author: "이도윤", role: "재무 담당, 한빛" },
  { quote: "외부 협력사와 파일을 나눌 때 권한을 프로젝트마다 나눌 수 있어서 안심이 됩니다. 기록도 남고요.", author: "박서준", role: "PM, 온다" },
  { quote: "알림이 줄었어요.", author: "최유나", role: "개발자, 모아" },
  { quote: "새로 온 팀원이 첫날부터 무엇을 해야 하는지 알 수 있었습니다. 온보딩 체크리스트를 그대로 옮겨 왔거든요.", author: "정민재", role: "운영 매니저, 가람" },
  { quote: "초성 검색이 이렇게 편할 줄 몰랐습니다.", author: "한지우", role: "마케터, 바로" },
], [
  { quote: "Sorting receipts used to be a month-end ritual. Now they match the card statement automatically and I just review.", author: "Jordan Lee", role: "Finance, Brightline" },
  { quote: "We can set file permissions per project when sharing with outside partners, so I feel safe. And there's a record, too.", author: "Sam Park", role: "PM, Onda" },
  { quote: "Fewer notifications.", author: "Taylor Choi", role: "Developer, Moa" },
  { quote: "New hires knew what to do from day one. We brought our onboarding checklist over as is.", author: "Chris Jung", role: "Operations manager, Garam" },
  { quote: "I didn't expect search to be this fast.", author: "Riley Han", role: "Marketer, Baro" },
]);

export default function TestimonialPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => (
          <Testimonial
            className={v.size === "lg" ? "max-w-2xl" : "max-w-md"}
            variant={v.variant}
            size={v.size}
            quote={v.quote}
            author={v.author}
            role={v.role || undefined}
            avatar={v.avatar === "initials" ? true : undefined}
          />
        )}
        code={(v) => snippet(["Testimonial"], jsx("Testimonial", {
          variant: unless(v.variant, "card"), size: unless(v.size, "md"), quote: v.quote, author: v.author, role: v.role || undefined,
          avatar: v.avatar === "initials" ? true : undefined,
        }))}
      />

      <Examples>
        <Example
          title={tr("후기 격자", "Testimonial grid")}
          description={tr("280px 이상, 최대 3열입니다. 읽는 순서는 열마다 위에서 아래로.", "Columns at least 280px wide, up to 3. Reading order runs top to bottom in each column.")}
          stage="fill"
          code={`<div className="testimonial-grid">
  {quotes.map((q) => (
    <Testimonial key={q.author} quote={q.quote} author={q.author} role={q.role} avatar={q.photo} />
  ))}
</div>`}
        >
          <div className="testimonial-grid">
            {quotes.map((q) => <Testimonial key={q.author} {...q} avatar />)}
          </div>
        </Example>

        <Example
          title={tr("하나만 크게", "One large quote")}
          description={tr("섹션 안 인용은 variant=\"plain\" size=\"lg\"로.", "For a quote inside a section, use variant=\"plain\" size=\"lg\".")}
          code={tr(`<Testimonial
  variant="plain"
  size="lg"
  cite="https://example.com/stories/seoa"
  quote={<>
    <p>팀이 커지면서 도구를 몇 번이나 바꿨는데, 이번에는 바꿀 이유가 없었습니다.</p>
    <p>일정과 파일, 결제가 한곳에 있으니까요.</p>
  </>}
  author="윤서아"
  role="대표, 스튜디오 서아"
  avatar={<Avatar name="윤서아" size="xl" />}
/>`, `<Testimonial
  variant="plain"
  size="lg"
  cite="https://example.com/stories/seoa"
  quote={<>
    <p>We switched tools several times as the team grew. This time there was no reason to.</p>
    <p>Schedules, files and billing are all in one place.</p>
  </>}
  author="Jamie Yoon"
  role="CEO, Studio Seoa"
  avatar={<Avatar name="Jamie Yoon" size="xl" />}
/>`)}
        >
          <Testimonial
            className="max-w-2xl"
            variant="plain"
            size="lg"
            cite="https://example.com/stories/seoa"
            quote={tr(<><p>팀이 커지면서 도구를 몇 번이나 바꿨는데, 이번에는 바꿀 이유가 없었습니다.</p><p>일정과 파일, 결제가 한곳에 있으니까요.</p></>, <><p>We switched tools several times as the team grew. This time there was no reason to.</p><p>Schedules, files and billing are all in one place.</p></>)}
            author={tr("윤서아", "Jamie Yoon")}
            role={tr("대표, 스튜디오 서아", "CEO, Studio Seoa")}
            avatar={<Avatar name={tr("윤서아", "Jamie Yoon")} size="xl" aria-hidden />}
          />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Testimonial"
          note={tr("<figure> 속성도 받습니다(role 제외). figure > blockquote + figcaption으로 그립니다.", "Also accepts <figure> props (except role). Renders figure > blockquote + figcaption.")}
          rows={[
            { name: "quote", type: "ReactNode", required: true, description: tr("한 말. 여러 문단은 <p>로 줍니다.", "What was said. Wrap multiple paragraphs in <p>.") },
            { name: "author", type: "ReactNode", required: true, description: tr("말한 사람.", "Who said it.") },
            { name: "role", type: "ReactNode", description: tr("직함과 회사(\"디자인 리드, 누리랩\"). ARIA role이 아닙니다.", "Title and company (\"Design lead, Nuri Labs\"). Not an ARIA role.") },
            { name: "avatar", type: "string | true | ReactNode", description: tr("사진 URL(실패하면 이니셜). true면 이니셜만, 요소도 됩니다.", "A photo URL (falls back to initials). true shows initials only; an element works too.") },
            { name: "cite", type: "string", description: tr("인용의 출처 URL(blockquote cite).", "The quote's source URL (blockquote cite).") },
            { name: "variant", type: '"card" | "plain"', default: '"card"', description: tr("card는 테두리 있는 면, plain은 틀 없이.", "card is a bordered surface; plain has no frame.") },
            { name: "size", type: '"md" | "lg"', default: '"md"', description: tr("lg는 인용을 lead 크기로, 사진을 xl로.", "lg sets the quote at lead size and the photo at xl.") },
          ]}
        />
      </Props>
    </>
  );
}
