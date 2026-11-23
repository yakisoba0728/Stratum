import { StrictMode } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import IntegrationPage from "../../../playground/pages/integration.js";
import { installPopoverShim } from "../popover/test-popover.js";
import { toast } from "../toast/index.js";
import { topModal } from "./layers.js";

// The composite playground screen under StrictMode (effects and ref callbacks run twice on mount): every overlay
// still opens once per input, the modal stack and the scroll lock balance out, and nothing is attached twice.
beforeAll(() => {
  installPopoverShim();
  document.documentElement.dataset.motion = "reduce";
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

describe("integration page in StrictMode", () => {
  it("menu → dialog → Escape, one toggle per click, and the modal stack and scroll lock balance", async () => {
    render(<StrictMode><IntegrationPage /></StrictMode>);
    const more = screen.getByTestId("project-more");
    const menu = screen.getByTestId("project-menu");
    expect(more).toHaveAttribute("popovertarget", menu.id);
    let toggles = 0;
    menu.addEventListener("toggle", () => toggles++);
    await userEvent.click(more);
    expect(toggles).toBe(1);
    expect(more).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(within(menu).getByRole("menuitem", { name: "프로젝트 설정" }));
    const dialog = screen.getByTestId("settings-dialog");
    expect(dialog).toHaveAttribute("open");
    expect(topModal()).toBe(dialog);
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(dialog).toHaveAccessibleName("프로젝트 설정");
    await userEvent.keyboard("{Escape}");
    expect(dialog).not.toHaveAttribute("open");
    expect(topModal()).toBeNull();
    expect(document.documentElement.style.overflow).toBe("");
    act(() => void toast.dismiss());
  });

  it("the first tab's panel shows, a popover opens once, and a tooltip is attached once", async () => {
    render(<StrictMode><IntegrationPage /></StrictMode>);
    expect(screen.getByRole("tab", { name: /팀원/ })).toHaveAttribute("aria-selected", "true");
    const view = screen.getByTestId("view");
    const panel = screen.getByTestId("view-popover");
    let toggles = 0;
    panel.addEventListener("toggle", () => toggles++);
    await userEvent.click(view);
    expect(toggles).toBe(1);
    expect(view).toHaveAttribute("aria-expanded", "true");
    expect(panel.contains(document.activeElement)).toBe(true);
    act(() => panel.hidePopover());
    // Keyboard focus shows the tooltip once; one Escape puts it away.
    const refresh = screen.getByTestId("refresh");
    act(() => refresh.focus());
    const tip = document.getElementById("st-tooltip")!;
    expect(tip.matches(":popover-open")).toBe(true);
    expect(tip).toHaveTextContent("새로 고침⌘R");
    fireEvent.keyDown(refresh, { key: "Escape" });
    expect(tip.matches(":popover-open")).toBe(false);
  });
});
