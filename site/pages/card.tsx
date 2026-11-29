import { Avatar, AvatarGroup, Badge, Button, Card, IconButton, Menu, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";

const controls = {
  structure: ctl.radio("구성", [{ value: "parts", label: "Header·Body·Footer" }, { value: "plain", label: "그냥 상자" }], "parts"),
  variant: ctl.radio("variant", ["outline", "elevated"], "outline"),
  padding: ctl.select("padding", ["none", "sm", "md", "lg"], "md"),
  interactive: ctl.bool("interactive", false, { description: "제목의 .card-link가 카드 전체를 덮습니다." }),
  title: ctl.text("제목", "웹사이트 개편"),
};

const projects = [
  { id: "web", name: "웹사이트 개편", meta: "파일 48개 · 어제 수정", badge: <Badge tone="accent" dot>진행 중</Badge> },
  { id: "pay", name: "결제 흐름 정리", meta: "파일 12개 · 3일 전 수정", badge: <Badge tone="warning" dot>검토 대기</Badge> },
  { id: "app", name: "모바일 앱 1.4", meta: "파일 203개 · 지난주 수정", badge: <Badge tone="success" dot>배포됨</Badge> },
];

export default function CardPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => {
          const title = v.interactive
            ? <a className="card-link" href="#/card" onClick={(e) => { e.preventDefault(); toast(`${v.title} 열기`); }}>{v.title}</a>
            : v.title;
          return v.structure === "plain" ? (
            <Card variant={v.variant} padding={v.padding} interactive={v.interactive} className="w-full max-w-sm">
              <p className="font-semibold">{title}</p>
              <p className="text-sm text-text-hint">새 정보 구조와 디자인으로 회사 사이트를 바꿉니다.</p>
            </Card>
          ) : (
            <Card variant={v.variant} padding={v.padding} interactive={v.interactive} className="w-full max-w-sm">
              <Card.Header>
                <Card.Title>{title}</Card.Title>
                <Card.Description>새 정보 구조와 디자인으로 회사 사이트를 바꿉니다.</Card.Description>
                <Badge tone="accent" dot>진행 중</Badge>
              </Card.Header>
              <Card.Body>
                <p className="text-sm">작업 24개 중 18개 완료 · 12월 20일 출시</p>
              </Card.Body>
              <Card.Footer>
                <AvatarGroup size="sm" max={3}>
                  <Avatar name="김하늘" /><Avatar name="이도윤" /><Avatar name="박서준" /><Avatar name="최유나" />
                </AvatarGroup>
                <Button size="sm" variant="secondary" className="ml-auto" onClick={() => toast("초대 링크를 복사했습니다", { tone: "success" })}>초대</Button>
              </Card.Footer>
            </Card>
          );
        }}
        code={(v) => {
          const title = v.interactive ? jsx("a", { className: "card-link", href: "/projects/web" }, v.title) : v.title;
          const props = { variant: unless(v.variant, "outline"), padding: unless(v.padding, "md"), interactive: v.interactive };
          return snippet(v.structure === "plain" ? ["Card"] : ["Card", "Badge", "Avatar", "AvatarGroup", "Button"], v.structure === "plain"
            ? jsx("Card", props, [jsx("p", { className: "font-semibold" }, title), jsx("p", { className: "text-sm text-text-hint" }, "새 정보 구조와 디자인으로 회사 사이트를 바꿉니다.")])
            : jsx("Card", props, [
                jsx("Card.Header", {}, [
                  jsx("Card.Title", {}, title),
                  jsx("Card.Description", {}, "새 정보 구조와 디자인으로 회사 사이트를 바꿉니다."),
                  jsx("Badge", { tone: "accent", dot: true }, "진행 중"),
                ]),
                jsx("Card.Body", {}, "<p className=\"text-sm\">작업 24개 중 18개 완료 · 12월 20일 출시</p>"),
                jsx("Card.Footer", {}, [
                  jsx("AvatarGroup", { size: "sm", max: 3 }, ["김하늘", "이도윤", "박서준", "최유나"].map((n) => jsx("Avatar", { name: n }))),
                  jsx("Button", { size: "sm", variant: "secondary", className: "ml-auto" }, "초대"),
                ]),
              ]));
        }}
      />

      <Examples>
        <Example
          title="누를 수 있는 프로젝트 카드 목록"
          description="interactive 카드의 제목 링크(.card-link)가 카드 전체로 늘어납니다. 안의 메뉴 버튼은 그 위에 남아 따로 눌립니다."
          code={`<div className="grid w-full gap-3 md:grid-cols-3">
  {projects.map((p) => (
    <Card key={p.id} interactive>
      <Card.Header>
        <Card.Title>
          <a className="card-link" href={\`/projects/\${p.id}\`}>{p.name}</a>
        </Card.Title>
        <Card.Description>{p.meta}</Card.Description>
        <Menu align="end" trigger={<IconButton size="xs" label={\`\${p.name} 더 보기\`} icon={<MoreIcon />} />}>
          <Menu.Item>이름 바꾸기</Menu.Item>
          <Menu.Item tone="danger">보관</Menu.Item>
        </Menu>
      </Card.Header>
      <Card.Body>{p.badge}</Card.Body>
    </Card>
  ))}
</div>`}
          stage="fill"
        >
          <div className="grid w-full gap-3 md:grid-cols-3">
            {projects.map((p) => (
              <Card key={p.id} interactive>
                <Card.Header>
                  <Card.Title>
                    <a className="card-link" href="#/card" onClick={(e) => { e.preventDefault(); toast(`${p.name} 열기`); }}>{p.name}</a>
                  </Card.Title>
                  <Card.Description>{p.meta}</Card.Description>
                  <Menu align="end" trigger={<IconButton size="xs" label={`${p.name} 더 보기`} icon={I.more} />}>
                    <Menu.Item icon={I.edit} onSelect={() => toast("이름 바꾸기")}>이름 바꾸기</Menu.Item>
                    <Menu.Item icon={I.archive} tone="danger" onSelect={() => toast(`${p.name}을(를) 보관했습니다`)}>보관</Menu.Item>
                  </Menu>
                </Card.Header>
                <Card.Body>{p.badge}</Card.Body>
              </Card>
            ))}
          </div>
        </Example>

        <Example
          title="요금 요약"
          description="elevated는 떠 있는 면과 부드러운 그림자입니다. padding=&quot;lg&quot;는 부품마다 24px."
          code={`<Card variant="elevated" padding="lg" className="w-full max-w-sm">
  <Card.Header>
    <Card.Title>Team 요금제</Card.Title>
    <Card.Description>좌석 24개 · 다음 결제일 12월 1일</Card.Description>
  </Card.Header>
  <Card.Body>
    <p className="text-display font-bold">₩432,000<span className="text-sm text-text-hint"> / 월</span></p>
  </Card.Body>
  <Card.Footer>
    <Button size="sm" variant="secondary">청구서 보기</Button>
    <Button size="sm">요금제 바꾸기</Button>
  </Card.Footer>
</Card>`}
        >
          <Card variant="elevated" padding="lg" className="w-full max-w-sm">
            <Card.Header>
              <Card.Title>Team 요금제</Card.Title>
              <Card.Description>좌석 24개 · 다음 결제일 12월 1일</Card.Description>
            </Card.Header>
            <Card.Body>
              <p className="text-display font-bold">₩432,000<span className="text-sm text-text-hint"> / 월</span></p>
            </Card.Body>
            <Card.Footer>
              <Button size="sm" variant="secondary">청구서 보기</Button>
              <Button size="sm">요금제 바꾸기</Button>
            </Card.Footer>
          </Card>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Card"
          note="<div>로 그리며 네이티브 속성을 받습니다. 부품은 Card.Header·Title·Description·Body·Footer(이름 있는 export CardHeader 등도 있음)."
          rows={[
            { name: "variant", type: '"outline" | "elevated"', default: '"outline"', description: "outline은 1px 테두리, elevated는 떠 있는 면과 그림자." },
            { name: "padding", type: '"none" | "sm" | "md" | "lg"', default: '"md"', description: "0·12·16·24px. 부품이 있으면 카드 대신 각 부품에 적용됩니다." },
            { name: "interactive", type: "boolean", description: "카드 전체가 하나의 대상: 포인터·포커스 모양. 안에 .card-link를 두면 그 링크가 카드 전체를 덮습니다." },
          ]}
        />
        <PropsTable
          title="Card.Title"
          rows={[
            { name: "level", type: "2 | 3 | 4 | 5 | 6", default: "3", description: "제목 요소의 수준(h2–h6). 페이지 구조에 맞춥니다." },
          ]}
        />
        <PropsTable
          title="Card.Header · Card.Description · Card.Body · Card.Footer"
          rows={[
            { name: "Card.Header", type: "ComponentProps<\"div\">", description: "제목과 설명. 그 밖의 요소(배지, 메뉴 버튼)는 오른쪽에 섭니다." },
            { name: "Card.Description", type: "ComponentProps<\"p\">", description: "제목 아래 힌트 색 문장." },
            { name: "Card.Body", type: "ComponentProps<\"div\">", description: "본문. 머리 바로 아래면 윗여백을 줄입니다." },
            { name: "Card.Footer", type: "ComponentProps<\"div\">", description: "구분선 아래 동작·메타 줄(flex, 줄바꿈)." },
          ]}
        />
      </Props>
    </>
  );
}
