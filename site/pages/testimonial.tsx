import { Avatar, Testimonial } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";

const controls = {
  variant: ctl.radio("variant", ["card", "plain"], "card"),
  size: ctl.radio("size", ["md", "lg"], "md"),
  avatar: ctl.radio("avatar", [{ value: "initials", label: "이니셜(true)" }, { value: "none", label: "없음" }], "initials"),
  quote: ctl.text("quote", "회의 일정을 맞추느라 메신저를 뒤지던 시간이 사라졌어요. 이제 빈 시간을 바로 찾습니다."),
  author: ctl.text("author", "김하나"),
  role: ctl.text("role", "디자인 리드, 누리랩"),
};

const quotes = [
  { quote: "영수증 정리가 월말 행사였는데, 지금은 카드 내역과 자동으로 맞춰져서 확인만 합니다.", author: "이도윤", role: "재무 담당, 한빛" },
  { quote: "외부 협력사와 파일을 나눌 때 권한을 프로젝트마다 나눌 수 있어서 안심이 됩니다. 기록도 남고요.", author: "박서준", role: "PM, 온다" },
  { quote: "알림이 줄었어요.", author: "최유나", role: "개발자, 모아" },
  { quote: "새로 온 팀원이 첫날부터 무엇을 해야 하는지 알 수 있었습니다. 온보딩 체크리스트를 그대로 옮겨 왔거든요.", author: "정민재", role: "운영 매니저, 가람" },
  { quote: "초성 검색이 이렇게 편할 줄 몰랐습니다.", author: "한지우", role: "마케터, 바로" },
];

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
          title="후기 격자"
          description=".testimonial-grid는 280px 이상, 최대 3열의 균형 잡힌 열에 높이가 다른 카드를 채웁니다. 읽는 순서는 열마다 위에서 아래로."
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
          title="하나만 크게, 여러 문단과 출처"
          description="섹션 안에 박아 넣는 인용은 variant=&quot;plain&quot; size=&quot;lg&quot;. quote에 <p>를 여러 개 줄 수 있고, cite는 blockquote의 출처 URL입니다. avatar에 사진 URL을 주면 불러오는 동안(또는 실패하면) 이니셜이 보이고, 요소를 직접 줄 수도 있습니다."
          code={`<Testimonial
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
/>`}
        >
          <Testimonial
            className="max-w-2xl"
            variant="plain"
            size="lg"
            cite="https://example.com/stories/seoa"
            quote={<><p>팀이 커지면서 도구를 몇 번이나 바꿨는데, 이번에는 바꿀 이유가 없었습니다.</p><p>일정과 파일, 결제가 한곳에 있으니까요.</p></>}
            author="윤서아"
            role="대표, 스튜디오 서아"
            avatar={<Avatar name="윤서아" size="xl" aria-hidden />}
          />
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Testimonial"
          note="<figure>의 속성도 받습니다(role 제외: role은 말한 사람의 직함입니다). figure > blockquote + figcaption(사진·이름·직함)으로 그립니다."
          rows={[
            { name: "quote", type: "ReactNode", required: true, description: "한 말. 문자열은 문단 하나가 되고, 여러 문단은 <p>로 줍니다." },
            { name: "author", type: "ReactNode", required: true, description: "말한 사람." },
            { name: "role", type: "ReactNode", description: "직함과 회사(\"디자인 리드, 누리랩\"). ARIA role이 아닙니다." },
            { name: "avatar", type: "string | true | ReactNode", description: "사진 URL(불러오기 전·실패 시 이니셜), true면 이니셜만, 또는 직접 만든 요소." },
            { name: "cite", type: "string", description: "인용의 출처 URL(blockquote cite)." },
            { name: "variant", type: '"card" | "plain"', default: '"card"', description: "테두리 있는 면, 또는 틀 없이 섹션에 박아 넣기." },
            { name: "size", type: '"md" | "lg"', default: '"md"', description: "lg는 인용을 lead 크기로, 사진을 xl로." },
          ]}
        />
      </Props>
    </>
  );
}
