import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { Footer } from "./Footer.js";

describe("Footer", () => {
  it("is a contentinfo footer whose columns are navigation landmarks named by their headings", () => {
    render(
      <Footer data-testid="f">
        <Footer.Columns>
          <div className="footer-brand"><p>일정과 파일을 한곳에서.</p></div>
          <Footer.Column title="제품" links={[{ label: "기능", href: "/features" }, { label: "상태", href: "https://status.example.com", props: { target: "_blank", rel: "noopener" } }]} />
          <Footer.Column title="회사" level={3}>
            <Footer.Link href="/about">소개</Footer.Link>
            <Footer.Link href="/careers" aria-current="page">채용</Footer.Link>
          </Footer.Column>
        </Footer.Columns>
        <Footer.Bottom><p>© 2026 스트라텀</p></Footer.Bottom>
      </Footer>,
    );
    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveClass("footer");
    expect(footer.firstElementChild).toHaveClass("footer-inner", "container");
    const product = screen.getByRole("navigation", { name: "제품" });
    expect(within(product).getByRole("heading", { level: 2, name: "제품" })).toHaveClass("footer-column-title");
    const links = within(product).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/features", "https://status.example.com"]);
    expect(links[1]).toHaveAttribute("target", "_blank");
    expect(links[0]).toHaveClass("footer-link");
    expect(within(product).getByRole("list")).toHaveClass("footer-links");
    const company = screen.getByRole("navigation", { name: "회사" });
    expect(within(company).getByRole("heading", { level: 3 })).toBeInTheDocument();
    expect(within(company).getByRole("link", { name: "채용" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("© 2026 스트라텀").parentElement).toHaveClass("footer-bottom");
  });

  it("takes a container size", () => {
    render(<Footer size="md"><Footer.Bottom>바닥</Footer.Bottom></Footer>);
    expect(screen.getByRole("contentinfo").firstElementChild).toHaveClass("container", "container-md");
  });
});
