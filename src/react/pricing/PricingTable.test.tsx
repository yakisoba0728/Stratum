import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { PricingTable, PricingPlan } from "./PricingTable.js";
import { Button } from "../button/index.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const plans = (
  <>
    <PricingTable.Plan name="무료" price="₩0" description="혼자 쓰기" features={["프로젝트 3개", { label: "팀 공유", included: false }]} cta={<Button href="/signup" variant="secondary">시작하기</Button>} />
    <PricingTable.Plan name="팀" price={{ monthly: "₩12,000", yearly: "₩120,000" }} highlighted features={["무제한 프로젝트", "팀 공유"]} cta={<Button href="/signup">팀 만들기</Button>} />
  </>
);

describe("PricingTable", () => {
  it("is a list of plans, each with a heading, price, call to action and a list of features", () => {
    render(<PricingTable>{plans}</PricingTable>);
    const list = screen.getAllByRole("list")[0]!;
    expect(list).toHaveClass("pricing-plans");
    const items = within(list).getAllByRole("listitem").filter((li) => li.classList.contains("plan"));
    expect(items).toHaveLength(2);
    const free = items[0]!;
    expect(within(free).getByRole("heading", { level: 3, name: "무료" })).toHaveClass("plan-name");
    expect(free.querySelector(".plan-amount")).toHaveTextContent("₩0");
    expect(free.querySelector(".plan-period")).toBeNull();
    expect(within(free).getByRole("link", { name: "시작하기" }).closest(".plan-cta")).not.toBeNull();
    const features = within(free).getByRole("list");
    expect(features).toHaveClass("plan-features");
    const [has, lacks] = within(features).getAllByRole("listitem");
    expect(has).toHaveTextContent("프로젝트 3개");
    expect(has).not.toHaveAttribute("data-included");
    // An excluded feature is read as such, not only drawn dimmed.
    expect(lacks).toHaveAttribute("data-included", "false");
    expect(lacks).toHaveTextContent("제외: 팀 공유");
    // No switch without billing props.
    expect(document.querySelector(".segmented")).toBeNull();
  });

  it("children go in one box at the card's foot (as separate items, a second one opened a column of its own)", () => {
    render(
      <PricingTable>
        <PricingPlan name="기업" price="문의" data-testid="biz">
          <p>부가세 별도</p>
          <a href="/terms">약관</a>
        </PricingPlan>
        <PricingPlan name="팀" price="₩12,000" data-testid="team">{null}{false}</PricingPlan>
      </PricingTable>,
    );
    const biz = screen.getByTestId("biz");
    const extra = biz.lastElementChild!;
    expect(extra).toHaveClass("plan-extra");
    expect([...extra.children].map((c) => c.tagName)).toEqual(["P", "A"]);
    expect(biz.querySelectorAll(":scope > .plan-extra")).toHaveLength(1);
    // Nothing to show, no box.
    expect(screen.getByTestId("team").querySelector(".plan-extra")).toBeNull();
  });

  it("the highlighted plan gets the 추천 badge; badge can rename or hide it", () => {
    render(
      <PricingTable>
        <PricingPlan name="팀" price="₩12,000" highlighted />
        <PricingPlan name="기업" price="문의" badge="맞춤" />
        <PricingPlan name="프로" price="₩20,000" highlighted badge={false} level={2} />
      </PricingTable>,
    );
    const [team, biz, pro] = screen.getAllByRole("listitem");
    expect(team).toHaveAttribute("data-highlighted", "");
    expect(team!.querySelector(".plan-badge")).toHaveTextContent("추천");
    expect(team!.querySelector(".plan-badge")).toHaveClass("badge", "badge-accent");
    expect(biz).not.toHaveAttribute("data-highlighted");
    expect(biz!.querySelector(".plan-badge")).toHaveTextContent("맞춤");
    expect(pro!.querySelector(".plan-badge")).toBeNull();
    expect(within(pro!).getByRole("heading", { level: 2 })).toHaveTextContent("프로");
  });

  it("a billing switch changes every price that has one per billing, with the option's period", async () => {
    const onBillingChange = vi.fn();
    render(<PricingTable defaultBilling="monthly" onBillingChange={onBillingChange}>{plans}</PricingTable>);
    const team = screen.getByRole("heading", { name: "팀" }).closest(".plan")!;
    expect(team.querySelector(".plan-amount")).toHaveTextContent("₩12,000");
    expect(team.querySelector(".plan-period")).toHaveTextContent("/월");
    const yearly = screen.getByRole("button", { name: "연간" });
    expect(yearly).toHaveAttribute("aria-pressed", "false");
    expect(yearly.closest(".segmented")).toHaveAccessibleName("결제 주기");
    await userEvent.click(yearly);
    expect(onBillingChange).toHaveBeenCalledWith("yearly");
    expect(team.querySelector(".plan-amount")).toHaveTextContent("₩120,000");
    expect(team.querySelector(".plan-period")).toHaveTextContent("/년");
    // A fixed price stays as it is, with no period.
    const free = screen.getByRole("heading", { name: "무료" }).closest(".plan")!;
    expect(free.querySelector(".plan-amount")).toHaveTextContent("₩0");
    expect(free.querySelector(".plan-period")).toBeNull();
  });

  it("is controllable, takes its own options and periods, and a plan's period wins", async () => {
    function Controlled() {
      const [billing, setBilling] = useState("quarter");
      return (
        <PricingTable
          billing={billing}
          onBillingChange={setBilling}
          billingLabel="청구 주기"
          billingOptions={[{ value: "quarter", label: "분기", period: "/분기" }, { value: "year", label: "연간 (2개월 무료)", period: "/년" }]}
        >
          <PricingPlan name="팀" price={{ quarter: "₩33,000", year: "₩120,000" }} />
          <PricingPlan name="기업" price={{ quarter: "₩90,000", year: "₩300,000" }} period={{ quarter: "/분기, 10석", year: "/년, 10석" }} />
        </PricingTable>
      );
    }
    render(<Controlled />);
    expect(screen.getByRole("group", { name: "청구 주기" })).toBeInTheDocument();
    const periods = () => [...document.querySelectorAll(".plan-period")].map((p) => p.textContent);
    expect(periods()).toEqual(["/분기", "/분기, 10석"]);
    await userEvent.click(screen.getByRole("button", { name: "연간 (2개월 무료)" }));
    expect(periods()).toEqual(["/년", "/년, 10석"]);
    expect([...document.querySelectorAll(".plan-amount")].map((p) => p.textContent)).toEqual(["₩120,000", "₩300,000"]);
  });

  it("billingSwitch={false} hides the switch; a plan on its own shows its first price", () => {
    render(<PricingTable defaultBilling="yearly" billingSwitch={false}>{plans}</PricingTable>);
    expect(document.querySelector(".segmented")).toBeNull();
    expect(screen.getByRole("heading", { name: "팀" }).closest(".plan")!.querySelector(".plan-amount")).toHaveTextContent("₩120,000");
  });
});
