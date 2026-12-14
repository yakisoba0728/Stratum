import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { installPopoverShim } from "../popover/test-popover.js";
import {
  AnimatedNumber, Calendar, Combobox, CommandPalette, ConfirmDialog, CopyButton, DatePicker, DateRangePicker, FileUpload,
  LocaleProvider, Meter, Pagination, Popover, RelativeTime, SaveBar, SelectionBar, Slider, Stepper, Toaster, toast, type PartialMessages,
} from "../index.js";

beforeAll(() => {
  installPopoverShim();
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));
afterEach(() => {
  document.documentElement.removeAttribute("lang");
  act(() => toast.dismiss());
});

const cities = ["Seoul", "Busan", "Suwon"].map((c) => ({ value: c, label: c }));
const steps = [{ title: "Account" }, { title: "Team" }, { title: "Billing" }];
const en = (children: ReactNode, messages?: PartialMessages) => <LocaleProvider locale="en-US" messages={messages}>{children}</LocaleProvider>;
const hidden = { hidden: true };

describe("LocaleProvider", () => {
  it("without a provider, components speak Korean and format in ko-KR", () => {
    render(
      <>
        <Pagination count={5} />
        <Calendar defaultValue="2026-11-23" />
        <Stepper steps={steps} value={1} />
        <Slider aria-label="가격" defaultValue={[10, 90]} />
        <CopyButton value="x" />
        <AnimatedNumber value={1234.5} />
      </>,
    );
    expect(screen.getByRole("navigation", { name: "페이지 이동" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이전 페이지" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "날짜 선택" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이전 달" })).toBeInTheDocument();
    expect(document.querySelector(".calendar-title")!.textContent).toBe("2026년 11월");
    expect(screen.getByRole("list", { name: "진행 단계" })).toBeInTheDocument();
    expect(document.querySelector(".stepper-summary-count")!.textContent).toBe("단계 2/3");
    expect(screen.getByRole("slider", { name: "가격 최솟값" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "복사" })).toBeInTheDocument();
    expect(document.body.textContent).toContain("1,234.5");
  });

  describe('locale="en-US"', () => {
    it("Combobox: empty text, status and the open button", async () => {
      render(en(<Combobox aria-label="City" options={cities} />));
      const input = screen.getByRole("combobox", { name: "City" });
      expect(screen.getByRole("button", { name: "Show options", hidden: true })).toBeInTheDocument();
      await userEvent.type(input, "s");
      expect(screen.getByRole("status")).toHaveTextContent("3 results");
      await userEvent.type(input, "u");
      expect(screen.getByRole("status")).toHaveTextContent("1 result");
      await userEvent.type(input, "zz");
      expect(document.querySelector(".combobox-list")).toHaveTextContent("No results");
      expect(screen.getByRole("status")).toHaveTextContent("No results");
    });

    it("one name for the chosen items: Combobox's chip list and SelectionBar's region are both \"Selected items\"", () => {
      render(
        en(
          <>
            <Combobox multiple aria-label="Cities" options={cities} defaultValue={["Seoul"]} />
            <SelectionBar count={2} />
          </>,
        ),
      );
      expect(screen.getByRole("list", { name: "Selected items" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Selected items" })).toHaveTextContent("2 selected");
    });

    it("CommandPalette: name, placeholder and key hints", () => {
      render(en(<CommandPalette defaultOpen items={[{ id: "new", label: "New file", onSelect: () => {} }]} />));
      expect(screen.getByRole("dialog", { name: "Command palette" })).toBeInTheDocument();
      expect(screen.getByRole("combobox")).toHaveAttribute("placeholder", "Search commands");
      expect(document.querySelector(".command-palette-hints")!.textContent).toBe("↑↓ Navigate↵ Runesc Close");
    });

    it("close buttons: Toaster, Popover, ConfirmDialog's actions and phrase", () => {
      render(
        en(
          <>
            <Toaster />
            <Popover trigger={(p) => <button {...p}>?</button>} title="Help" content={<p>Text</p>} />
            <ConfirmDialog defaultOpen title="Delete project?" requireText="delete" />
          </>,
        ),
      );
      act(() => void toast("Saved"));
      expect(document.querySelector(".toaster")).toHaveAttribute("aria-label", "Notifications");
      expect(screen.getAllByRole("button", { name: "Close", ...hidden }).length).toBeGreaterThanOrEqual(2);
      expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
      expect(screen.getByText(/to confirm/).textContent).toBe("Type delete to confirm");
      expect(screen.getByText("delete")).toHaveClass("mono");
    });

    it("FileUpload drop zone, Pagination, Stepper, Slider thumbs, CopyButton", () => {
      render(
        en(
          <>
            <FileUpload />
            <Pagination count={5} />
            <Stepper steps={steps} value={1} />
            <Slider aria-label="Price" defaultValue={[10, 90]} />
            <CopyButton value="x" />
          </>,
        ),
      );
      expect(document.querySelector(".dropzone-title")!.textContent).toBe("Drop files here or click to browse");
      expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Previous page" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next page" })).toBeInTheDocument();
      expect(within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem")[0]).toHaveTextContent("Account, completed");
      expect(document.querySelector(".stepper-summary-count")!.textContent).toBe("Step 2 of 3");
      expect(screen.getByRole("slider", { name: "Price Minimum" })).toBeInTheDocument();
      expect(screen.getByRole("slider", { name: "Price Maximum" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    });

    it("Calendar and the date pickers: labels and the month title in the provider's locale", () => {
      render(
        en(
          <>
            <Calendar defaultValue="2026-11-23" />
            <DatePicker aria-label="Due" defaultValue="2026-11-23" />
            <DateRangePicker />
          </>,
        ),
      );
      expect(screen.getByRole("group", { name: "Choose a date" })).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: "Previous month", ...hidden }).length).toBeGreaterThan(0);
      expect(document.querySelector(".calendar-title")!.textContent).toBe("November 2026");
      expect(screen.getAllByRole("button", { name: "Open calendar" })).toHaveLength(2);
      expect(screen.getByRole("textbox", { name: "Start date" })).toBeInTheDocument();
      expect(screen.getByRole("textbox", { name: "End date" })).toBeInTheDocument();
    });

    it("SaveBar", () => {
      render(en(<form><SaveBar count={2} onSave={() => {}} onRevert={() => {}} docked={false} /></form>));
      const bar = screen.getByRole("region", { name: "Save", ...hidden });
      expect(bar).toHaveTextContent("Unsaved changes: 2");
      expect(screen.getByRole("button", { name: "Revert", ...hidden })).toBeInTheDocument();
    });

    it("Intl formatting follows the provider: AnimatedNumber, Meter", () => {
      render(
        <LocaleProvider locale="de-DE">
          <AnimatedNumber value={1234.5} />
          <Meter aria-label="Storage" value={42} showValue />
        </LocaleProvider>,
      );
      expect(document.body.textContent).toContain("1.234,5");
      expect(document.body.textContent).toMatch(/42\s%/);
    });
  });

  it("the provider's locale beats <html lang> where components follow the page (RelativeTime)", () => {
    document.documentElement.lang = "ko";
    render(
      <>
        <RelativeTime date={Date.now() - 3 * 60_000} />
        <LocaleProvider locale="en-US"><RelativeTime date={Date.now() - 3 * 60_000} /></LocaleProvider>
      </>,
    );
    const [ko, en] = document.querySelectorAll("time");
    expect(ko.textContent).toBe("3분 전");
    expect(en.textContent).toBe("3 minutes ago");
  });

  it("a component that follows the page updates as soon as <html lang> changes (RelativeTime)", async () => {
    document.documentElement.lang = "ko";
    render(<RelativeTime date={Date.now() - 3 * 60_000} />);
    expect(document.querySelector("time")!.textContent).toBe("3분 전");
    // Nothing re-renders it: the change alone must reach it.
    await act(async () => void (document.documentElement.lang = "en"));
    expect(document.querySelector("time")!.textContent).toBe("3 minutes ago");
  });

  it("`messages` beats the built-in table, section by section", () => {
    render(
      en(<><Pagination count={5} /><CopyButton value="x" /></>, { pagination: { prev: "Back" }, copyButton: { label: "Copy link" } }),
    );
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    // Keys left out still come from the table.
    expect(screen.getByRole("button", { name: "Next page" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
  });

  it("a prop beats both", () => {
    render(en(<Pagination count={5} previousLabel="Newer" aria-label="Pages" />, { pagination: { prev: "Back" } }));
    expect(screen.getByRole("button", { name: "Newer" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Pages" })).toBeInTheDocument();
  });

  it("a nested provider replaces the outer one (its messages too)", () => {
    render(
      en(
        <LocaleProvider locale="ko-KR">
          <Pagination count={5} />
          <Calendar defaultValue="2026-11-23" />
        </LocaleProvider>,
        { pagination: { prev: "Back" } },
      ),
    );
    expect(screen.getByRole("button", { name: "이전 페이지" })).toBeInTheDocument();
    expect(document.querySelector(".calendar-title")!.textContent).toBe("2026년 11월");
  });

  it("an override left undefined keeps the table's text (it doesn't blank it, or crash a function entry)", async () => {
    // Partial<…> lets a key be undefined: `{ empty: flag ? "…" : undefined }`.
    render(en(<><Combobox aria-label="City" options={cities} /><Pagination count={5} /></>, { combobox: { empty: undefined, status: undefined }, pagination: { prev: undefined } }));
    expect(screen.getByRole("button", { name: "Previous page" })).toBeInTheDocument();
    await userEvent.type(screen.getByRole("combobox", { name: "City" }), "zz");
    expect(document.querySelector(".combobox-list")).toHaveTextContent("No results");
    expect(screen.getByRole("status")).toHaveTextContent("No results");
  });

  it('locale="" is no locale: the outer provider\'s text and formatting, else none (Korean, Intl from the page)', () => {
    document.documentElement.lang = "en";
    const { unmount } = render(
      <LocaleProvider locale="">
        <Pagination count={5} />
        <Calendar defaultValue="2026-11-23" />
        <RelativeTime date={Date.now() - 3 * 60_000} />
      </LocaleProvider>,
    );
    // As without a provider: Korean text and ko-KR dates, the page's <html lang> where components follow it.
    expect(screen.getByRole("button", { name: "이전 페이지" })).toBeInTheDocument();
    expect(document.querySelector(".calendar-title")!.textContent).toBe("2026년 11월");
    expect(document.querySelector("time")!.textContent).toBe("3 minutes ago");
    unmount();
    render(
      en(
        <LocaleProvider locale="" messages={{ pagination: { next: "Onward" } }}>
          <Pagination count={5} />
          <Calendar defaultValue="2026-11-23" />
        </LocaleProvider>,
      ),
    );
    // Inside an en-US provider: its English text and formatting, with this provider's messages on top.
    expect(screen.getByRole("button", { name: "Previous page" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Onward" })).toBeInTheDocument();
    expect(document.querySelector(".calendar-title")!.textContent).toBe("November 2026");
  });

  it("a malformed Korean tag (ko_KR) keeps the Korean text, as its Intl formatting falls back to ko-KR", () => {
    render(
      <LocaleProvider locale="ko_KR">
        <Calendar defaultValue="2026-11-23" />
        <Pagination count={5} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("button", { name: "이전 페이지" })).toBeInTheDocument();
    expect(document.querySelector(".calendar-title")!.textContent).toBe("2026년 11월");
  });

  it("an unknown language gets the English text, with Intl in that language", () => {
    render(
      <LocaleProvider locale="ja">
        <Calendar defaultValue="2026-11-23" />
        <Pagination count={5} />
      </LocaleProvider>,
    );
    expect(screen.getByRole("button", { name: "Previous month" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeInTheDocument();
    expect(document.querySelector(".calendar-title")!.textContent).toBe("2026年11月");
  });
});
