import { Avatar, AvatarGroup, Badge, Button, Card, IconButton, Menu, toast } from "@yakihyuk0728/stratum-ui";
import { jsx, snippet, unless } from "../lib/code";
import { ctl, Example, Examples, Playground, Props, PropsTable } from "../lib/docs";
import { I } from "../lib/icons";
import { tr } from "../lib/i18n";

const controls = {
  structure: ctl.radio(tr("구성", "Structure"), [{ value: "parts", label: "Header·Body·Footer" }, { value: "plain", label: tr("그냥 상자", "Plain box") }], "parts"),
  variant: ctl.radio("variant", ["outline", "elevated"], "outline"),
  padding: ctl.select("padding", ["none", "sm", "md", "lg"], "md"),
  interactive: ctl.bool("interactive", false, { description: tr("제목의 .card-link가 카드 전체를 덮습니다.", "The title's .card-link covers the whole card.") }),
  title: ctl.text(tr("제목", "Title"), tr("웹사이트 개편", "Website redesign")),
};

const DESC = tr("새 정보 구조와 디자인으로 회사 사이트를 바꿉니다.", "A new structure and design for the company site.");
const PROGRESS = tr("작업 24개 중 18개 완료 · 12월 20일 출시", "18 of 24 tasks done · Launches Dec 20");
const IN_PROGRESS = tr("진행 중", "In progress");
const INVITE = tr("초대", "Invite");
const PEOPLE = tr(["김하늘", "이도윤", "박서준", "최유나"], ["Olivia Chen", "Daniel Park", "Maya Patel", "Ethan Brooks"]);

const projects = [
  { id: "web", name: tr("웹사이트 개편", "Website redesign"), meta: tr("파일 48개 · 어제 수정", "48 files · Edited yesterday"), badge: <Badge tone="accent" dot>{IN_PROGRESS}</Badge> },
  { id: "pay", name: tr("결제 흐름 정리", "Checkout cleanup"), meta: tr("파일 12개 · 3일 전 수정", "12 files · Edited 3 days ago"), badge: <Badge tone="warning" dot>{tr("검토 대기", "In review")}</Badge> },
  { id: "app", name: tr("모바일 앱 1.4", "Mobile app 1.4"), meta: tr("파일 203개 · 지난주 수정", "203 files · Edited last week"), badge: <Badge tone="success" dot>{tr("배포됨", "Shipped")}</Badge> },
];

export default function CardPage() {
  return (
    <>
      <Playground
        controls={controls}
        render={(v) => {
          const title = v.interactive
            ? <a className="card-link" href="#/card" onClick={(e) => { e.preventDefault(); toast(tr(`${v.title} 열기`, `Open ${v.title}`)); }}>{v.title}</a>
            : v.title;
          return v.structure === "plain" ? (
            <Card variant={v.variant} padding={v.padding} interactive={v.interactive} className="w-full max-w-sm">
              <p className="font-semibold">{title}</p>
              <p className="text-sm text-text-hint">{DESC}</p>
            </Card>
          ) : (
            <Card variant={v.variant} padding={v.padding} interactive={v.interactive} className="w-full max-w-sm">
              <Card.Header>
                <Card.Title>{title}</Card.Title>
                <Card.Description>{DESC}</Card.Description>
                <Badge tone="accent" dot>{IN_PROGRESS}</Badge>
              </Card.Header>
              <Card.Body>
                <p className="text-sm">{PROGRESS}</p>
              </Card.Body>
              <Card.Footer>
                <AvatarGroup size="sm" max={3}>
                  {PEOPLE.map((n) => <Avatar key={n} name={n} />)}
                </AvatarGroup>
                <Button size="sm" variant="secondary" className="ml-auto" onClick={() => toast(tr("초대 링크를 복사했습니다", "Invite link copied"), { tone: "success" })}>{INVITE}</Button>
              </Card.Footer>
            </Card>
          );
        }}
        code={(v) => {
          const title = v.interactive ? jsx("a", { className: "card-link", href: "/projects/web" }, v.title) : v.title;
          const props = { variant: unless(v.variant, "outline"), padding: unless(v.padding, "md"), interactive: v.interactive };
          return snippet(v.structure === "plain" ? ["Card"] : ["Card", "Badge", "Avatar", "AvatarGroup", "Button"], v.structure === "plain"
            ? jsx("Card", props, [jsx("p", { className: "font-semibold" }, title), jsx("p", { className: "text-sm text-text-hint" }, DESC)])
            : jsx("Card", props, [
                jsx("Card.Header", {}, [
                  jsx("Card.Title", {}, title),
                  jsx("Card.Description", {}, DESC),
                  jsx("Badge", { tone: "accent", dot: true }, IN_PROGRESS),
                ]),
                jsx("Card.Body", {}, `<p className="text-sm">${PROGRESS}</p>`),
                jsx("Card.Footer", {}, [
                  jsx("AvatarGroup", { size: "sm", max: 3 }, PEOPLE.map((n) => jsx("Avatar", { name: n }))),
                  jsx("Button", { size: "sm", variant: "secondary", className: "ml-auto" }, INVITE),
                ]),
              ]));
        }}
      />

      <Examples>
        <Example
          title={tr("누를 수 있는 카드", "Clickable cards")}
          description={tr("어디를 눌러도 제목 링크로 갑니다. 메뉴 버튼은 따로 눌립니다.", "A click anywhere follows the title link. The menu button still works on its own.")}
          code={`<div className="grid w-full gap-3 md:grid-cols-3">
  {projects.map((p) => (
    <Card key={p.id} interactive>
      <Card.Header>
        <Card.Title>
          <a className="card-link" href={\`/projects/\${p.id}\`}>{p.name}</a>
        </Card.Title>
        <Card.Description>{p.meta}</Card.Description>
        <Menu align="end" trigger={<IconButton size="xs" label={\`${tr("${p.name} 더 보기", "More for ${p.name}")}\`} icon={<MoreIcon />} />}>
          <Menu.Item>${tr("이름 바꾸기", "Rename")}</Menu.Item>
          <Menu.Item tone="danger">${tr("보관", "Archive")}</Menu.Item>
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
                    <a className="card-link" href="#/card" onClick={(e) => { e.preventDefault(); toast(tr(`${p.name} 열기`, `Open ${p.name}`)); }}>{p.name}</a>
                  </Card.Title>
                  <Card.Description>{p.meta}</Card.Description>
                  <Menu align="end" trigger={<IconButton size="xs" label={tr(`${p.name} 더 보기`, `More for ${p.name}`)} icon={I.more} />}>
                    <Menu.Item icon={I.edit} onSelect={() => toast(tr("이름 바꾸기", "Rename"))}>{tr("이름 바꾸기", "Rename")}</Menu.Item>
                    <Menu.Item icon={I.archive} tone="danger" onSelect={() => toast(tr(`${p.name}을(를) 보관했습니다`, `Archived ${p.name}`))}>{tr("보관", "Archive")}</Menu.Item>
                  </Menu>
                </Card.Header>
                <Card.Body>{p.badge}</Card.Body>
              </Card>
            ))}
          </div>
        </Example>

        <Example
          title={tr("요금 요약", "Plan summary")}
          description={tr("padding=\"lg\"는 부품마다 24px입니다.", "padding=\"lg\" is 24px on each part.")}
          code={`<Card variant="elevated" padding="lg" className="w-full max-w-sm">
  <Card.Header>
    <Card.Title>${tr("Team 요금제", "Team plan")}</Card.Title>
    <Card.Description>${tr("좌석 24개 · 다음 결제일 12월 1일", "24 seats · Next charge Dec 1")}</Card.Description>
  </Card.Header>
  <Card.Body>
    <p className="text-display font-bold">${tr("₩432,000", "$432")}<span className="text-sm text-text-hint">${tr(" / 월", " / mo")}</span></p>
  </Card.Body>
  <Card.Footer>
    <Button size="sm" variant="secondary">${tr("청구서 보기", "View invoices")}</Button>
    <Button size="sm">${tr("요금제 바꾸기", "Change plan")}</Button>
  </Card.Footer>
</Card>`}
        >
          <Card variant="elevated" padding="lg" className="w-full max-w-sm">
            <Card.Header>
              <Card.Title>{tr("Team 요금제", "Team plan")}</Card.Title>
              <Card.Description>{tr("좌석 24개 · 다음 결제일 12월 1일", "24 seats · Next charge Dec 1")}</Card.Description>
            </Card.Header>
            <Card.Body>
              <p className="text-display font-bold">{tr("₩432,000", "$432")}<span className="text-sm text-text-hint">{tr(" / 월", " / mo")}</span></p>
            </Card.Body>
            <Card.Footer>
              <Button size="sm" variant="secondary">{tr("청구서 보기", "View invoices")}</Button>
              <Button size="sm">{tr("요금제 바꾸기", "Change plan")}</Button>
            </Card.Footer>
          </Card>
        </Example>
      </Examples>

      <Props>
        <PropsTable
          title="Card"
          note={tr("<div>의 속성을 받습니다. 부품은 CardHeader 같은 이름 있는 export로도 씁니다.", "Takes <div> attributes. Parts are also available as named exports like CardHeader.")}
          rows={[
            { name: "variant", type: '"outline" | "elevated"', default: '"outline"', description: tr("outline은 1px 테두리, elevated는 떠 있는 면과 그림자.", "outline has a 1px border; elevated is a raised surface with a shadow.") },
            { name: "padding", type: '"none" | "sm" | "md" | "lg"', default: '"md"', description: tr("0·12·16·24px. 부품이 있으면 카드 대신 각 부품에 적용됩니다.", "0, 12, 16 or 24px. With parts, it applies to each part instead of the card.") },
            { name: "interactive", type: "boolean", description: tr("카드 전체가 누를 대상. 안의 .card-link가 카드를 덮습니다.", "Makes the whole card clickable. The .card-link inside covers the card.") },
          ]}
        />
        <PropsTable
          title="Card.Title"
          rows={[
            { name: "level", type: "2 | 3 | 4 | 5 | 6", default: "3", description: tr("제목 요소의 수준(h2–h6).", "Heading level (h2–h6).") },
          ]}
        />
        <PropsTable
          title="Card.Header · Card.Description · Card.Body · Card.Footer"
          rows={[
            { name: "Card.Header", type: "ComponentProps<\"div\">", description: tr("제목과 설명. 다른 요소는 오른쪽에 섭니다.", "Title and description. Anything else sits on the right.") },
            { name: "Card.Description", type: "ComponentProps<\"p\">", description: tr("제목 아래 힌트 색 문장.", "A hint-colored line under the title.") },
            { name: "Card.Body", type: "ComponentProps<\"div\">", description: tr("본문. 머리 바로 아래면 윗여백을 줄입니다.", "The body. Tightens its top padding right under a header.") },
            { name: "Card.Footer", type: "ComponentProps<\"div\">", description: tr("구분선 아래 동작·메타 줄(flex, 줄바꿈).", "A row of actions or meta below a divider (flex, wraps).") },
          ]}
        />
      </Props>
    </>
  );
}
