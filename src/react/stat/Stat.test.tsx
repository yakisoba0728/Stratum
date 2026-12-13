import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Stat } from "./Stat.js";
import { AnimatedNumber } from "../animatednumber/AnimatedNumber.js";

describe("Stat", () => {
  it("is a description list: the label is the term, value, change and note its descriptions", () => {
    const { container } = render(
      <Stat data-testid="stat">
        <Stat.Label>이번 달 매출</Stat.Label>
        <Stat.Value><AnimatedNumber value={1250000} format={{ style: "currency", currency: "KRW" }} /></Stat.Value>
        <Stat.Delta trend="up">12%</Stat.Delta>
        <Stat.Help>지난달 대비</Stat.Help>
      </Stat>,
    );
    const dl = screen.getByTestId("stat");
    expect(dl.tagName).toBe("DL");
    expect(dl).toHaveClass("stat");
    expect(screen.getByRole("term")).toHaveTextContent("이번 달 매출");
    const defs = screen.getAllByRole("definition");
    expect(defs.map((d) => d.className)).toEqual(["stat-value", "stat-delta", "stat-help"]);
    expect(container.querySelector(".stat-value .animated-number")).not.toBeNull();
  });

  it("delta: the direction is a word, not only the arrow and colour; tone follows the trend unless given", () => {
    render(
      <dl>
        <Stat.Delta data-testid="up" trend="up">12%</Stat.Delta>
        <Stat.Delta data-testid="down" trend="down">3건</Stat.Delta>
        <Stat.Delta data-testid="cost" trend="down" tone="success">8%</Stat.Delta>
        <Stat.Delta data-testid="flat" trend="flat">0%</Stat.Delta>
        <Stat.Delta data-testid="watch" trend="up" tone="warning">4%</Stat.Delta>
        <Stat.Delta data-testid="en" trend="up" trendLabel="increase">5%</Stat.Delta>
        <Stat.Delta data-testid="none" trend="up" trendLabel="">5%</Stat.Delta>
      </dl>,
    );
    expect(screen.getByTestId("up")).toHaveTextContent(/^12% 증가$/);
    expect(screen.getByTestId("up")).toHaveAttribute("data-tone", "success");
    expect(screen.getByTestId("up")).toHaveAttribute("data-trend", "up");
    expect(screen.getByTestId("up").querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByTestId("down")).toHaveTextContent(/^3건 감소$/);
    expect(screen.getByTestId("down")).toHaveAttribute("data-tone", "danger");
    expect(screen.getByTestId("cost")).toHaveAttribute("data-tone", "success");
    expect(screen.getByTestId("flat")).toHaveTextContent(/^0% 변동 없음$/);
    expect(screen.getByTestId("flat")).toHaveAttribute("data-tone", "neutral");
    expect(screen.getByTestId("watch")).toHaveAttribute("data-tone", "warning");
    expect(screen.getByTestId("en")).toHaveTextContent(/^5% increase$/);
    expect(screen.getByTestId("none")).toHaveTextContent(/^5%$/);
  });

  it("chart slot and named parts", () => {
    render(
      <Stat>
        <Stat.Label>활성 사용자</Stat.Label>
        <Stat.Value>8,204</Stat.Value>
        <Stat.Chart data-testid="chart"><svg aria-hidden /></Stat.Chart>
      </Stat>,
    );
    expect(screen.getByTestId("chart").tagName).toBe("DD");
    expect(screen.getByTestId("chart")).toHaveClass("stat-chart");
  });

  it("status: the tone on the list, a StatusDot before the label and the status word read after it", () => {
    const { container } = render(
      <Stat status="degraded" data-testid="s">
        <Stat.Label>응답 시간</Stat.Label>
        <Stat.Value>840ms</Stat.Value>
      </Stat>,
    );
    const dl = screen.getByTestId("s");
    expect(dl).toHaveAttribute("data-tone", "warning");
    expect(dl).toHaveAttribute("data-status", "degraded");
    const term = screen.getByRole("term");
    expect(term.querySelector(".statusdot")).toHaveAttribute("data-tone", "warning");
    expect(term).toHaveTextContent(/^응답 시간, 성능 저하$/);
    expect(container.querySelector(".stat-status-word")).not.toBeNull();
  });

  it("tone without the dot; no status leaves the label as it was; the chart's placement", () => {
    render(
      <>
        <Stat tone="danger" dot={false} data-testid="a"><Stat.Label>오류율</Stat.Label></Stat>
        <Stat data-testid="b"><Stat.Label>방문</Stat.Label><Stat.Chart placement="end" data-testid="c"><svg aria-hidden /></Stat.Chart></Stat>
      </>,
    );
    expect(screen.getByTestId("a")).toHaveAttribute("data-tone", "danger");
    expect(screen.getByTestId("a").querySelector(".statusdot")).toBeNull();
    expect(screen.getByTestId("a")).toHaveTextContent("오류율, 오류");
    expect(screen.getByTestId("b")).not.toHaveAttribute("data-tone");
    expect(screen.getByTestId("b").querySelector("dt")!.innerHTML).toBe("방문");
    expect(screen.getByTestId("c")).toHaveAttribute("data-placement", "end");
  });
});
