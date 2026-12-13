import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LocaleProvider } from "../locale/index.js";
import { DataList, DataListItem } from "./DataList.js";

describe("DataList", () => {
  it("a <dl> of <div>s, each a <dt> term and its <dd> definition", () => {
    const { container } = render(
      <DataList aria-label="주문" data-testid="dl" className="extra">
        <DataList.Item label="주문 번호">A-1042</DataList.Item>
        <DataList.Item label="배송지">서울시 마포구</DataList.Item>
      </DataList>,
    );
    const dl = screen.getByTestId("dl");
    expect(dl.tagName).toBe("DL");
    expect(dl).toHaveClass("datalist", "extra");
    expect(dl).toHaveAttribute("data-layout", "horizontal");
    expect(dl).toHaveAttribute("data-columns", "1");
    expect(dl.parentElement).toHaveClass("datalist-frame");
    expect(screen.getAllByRole("term").map((t) => t.textContent)).toEqual(["주문 번호", "배송지"]);
    expect(screen.getAllByRole("definition").map((t) => t.textContent)).toEqual(["A-1042", "서울시 마포구"]);
    expect(container.querySelectorAll("dl > div.datalist-item > dt + dd")).toHaveLength(2);
  });

  it("layout, columns (clamped to 1–6), variant and size become data attributes", () => {
    render(<DataList layout="vertical" columns={9} variant="bordered" size="sm" data-testid="dl"><DataList.Item label="a">b</DataList.Item></DataList>);
    const dl = screen.getByTestId("dl");
    expect(dl).toHaveAttribute("data-layout", "vertical");
    expect(dl).toHaveAttribute("data-columns", "6");
    expect(dl).toHaveAttribute("data-variant", "bordered");
    expect(dl).toHaveAttribute("data-size", "sm");
  });

  it("span is clamped to the columns; full takes the row; one column has no span", () => {
    render(
      <DataList columns={3}>
        <DataList.Item label="메모" span={5} data-testid="a">긴 메모</DataList.Item>
        <DataList.Item label="첨부" span="full" data-testid="b">report.pdf</DataList.Item>
        <DataList.Item label="담당" span={1} data-testid="c">이도윤</DataList.Item>
      </DataList>,
    );
    expect(screen.getByTestId("a")).toHaveAttribute("data-span", "3");
    expect(screen.getByTestId("b")).toHaveAttribute("data-span", "full");
    expect(screen.getByTestId("c")).not.toHaveAttribute("data-span");
  });

  it("an empty value shows a dash, read as '없음'; the list's or the item's own empty value wins", () => {
    render(
      <DataList emptyValue="미정">
        <DataList.Item label="결제일">{null}</DataList.Item>
        <DataList.Item label="쿠폰" emptyValue="사용 안 함">{""}</DataList.Item>
        <DataList.Item label="수량">{0}</DataList.Item>
      </DataList>,
    );
    const values = screen.getAllByRole("definition");
    expect(values[0]).toHaveTextContent("미정");
    expect(values[0]).toHaveAttribute("data-empty");
    expect(values[1]).toHaveTextContent("사용 안 함");
    expect(values[2]).toHaveTextContent("0"); // zero is a value
    expect(values[2]).not.toHaveAttribute("data-empty");
  });

  it("the default empty value: a hidden dash and a word, in the provider's language", () => {
    const { rerender } = render(<DataList><DataListItem label="전화">{undefined}</DataListItem></DataList>);
    const dd = screen.getByRole("definition");
    expect(dd.querySelector("[aria-hidden]")).toHaveTextContent("—");
    expect(dd.querySelector(".datalist-empty-label")).toHaveTextContent("없음");
    rerender(<LocaleProvider locale="en"><DataList><DataListItem label="Phone">{undefined}</DataListItem></DataList></LocaleProvider>);
    expect(screen.getByRole("definition").querySelector(".datalist-empty-label")).toHaveTextContent("None");
    rerender(<DataList emptyLabel="정보 없음"><DataListItem label="전화">{false}</DataListItem></DataList>);
    expect(screen.getByRole("definition").querySelector(".datalist-empty-label")).toHaveTextContent("정보 없음");
  });

  it("label and value props reach the <dt> and <dd>", () => {
    render(<DataList><DataList.Item label="상태" labelProps={{ id: "l" }} valueProps={{ className: "v", "aria-describedby": "l" }}>진행 중</DataList.Item></DataList>);
    expect(screen.getByRole("term")).toHaveAttribute("id", "l");
    expect(screen.getByRole("definition")).toHaveClass("datalist-value", "v");
  });
});
