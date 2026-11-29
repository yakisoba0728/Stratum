import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Alert, AlertActions, AlertDescription, AlertTitle } from "./index.js";

describe("Alert", () => {
  it("is a plain block by default: no live role, the tone as data, native props passed", () => {
    render(<Alert data-testid="a" tone="warning" title="결제 수단이 곧 만료됩니다" id="card-expiry">다음 달 3일까지 카드를 바꿔 주세요.</Alert>);
    const a = screen.getByTestId("a");
    expect(a).toHaveClass("alert");
    expect(a).not.toHaveAttribute("role");
    expect(a).toHaveAttribute("data-tone", "warning");
    expect(a).toHaveAttribute("id", "card-expiry");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(a.querySelector(".alert-title")).toHaveTextContent("결제 수단이 곧 만료됩니다");
    expect(a.querySelector(".alert-content")).toHaveTextContent("다음 달 3일까지 카드를 바꿔 주세요.");
  });

  it("announces itself only when asked: live polite is a status, assertive an alert", () => {
    const { rerender } = render(<Alert live="polite">파일 3개를 올렸습니다</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("파일 3개를 올렸습니다");
    rerender(<Alert live="assertive" tone="danger">결제에 실패했습니다</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("결제에 실패했습니다");
    // An explicit role still wins (native attributes pass through).
    rerender(<Alert role="note">참고</Alert>);
    expect(screen.getByRole("note")).toBeInTheDocument();
  });

  it("shows the tone's icon, hidden from assistive tech; a custom icon replaces it and null hides it", () => {
    const { container, rerender } = render(<Alert tone="success">저장했습니다</Alert>);
    const icon = container.querySelector(".alert-icon")!;
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon.querySelector("svg")).not.toBeNull();
    const tones = ["neutral", "info", "success", "warning", "danger"] as const;
    const marks = tones.map((tone) => {
      rerender(<Alert tone={tone}>알림</Alert>);
      return container.querySelector(".alert-icon svg")!.innerHTML;
    });
    // info and neutral share the info mark; the others each have their own.
    expect(new Set(marks).size).toBe(4);
    rerender(<Alert icon={<svg data-testid="bell" />}>새 알림</Alert>);
    expect(screen.getByTestId("bell").parentElement).toHaveClass("alert-icon");
    rerender(<Alert icon={null}>아이콘 없음</Alert>);
    expect(container.querySelector(".alert-icon")).toBeNull();
  });

  it("renders the action slot and a close button only with onDismiss; the close label is Korean and overridable", async () => {
    const onDismiss = vi.fn();
    const { rerender } = render(<Alert action={<button>카드 변경</button>}>만료 예정</Alert>);
    expect(screen.getByRole("button", { name: "카드 변경" }).parentElement).toHaveClass("alert-actions");
    expect(screen.queryByRole("button", { name: "닫기" })).toBeNull();
    rerender(<Alert onDismiss={onDismiss}>만료 예정</Alert>);
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    rerender(<Alert onDismiss={onDismiss} dismissLabel="Dismiss">Expiring</Alert>);
    screen.getByRole("button", { name: "Dismiss" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it("composes from parts, by dot or by name", () => {
    const { container } = render(
      <Alert tone="info">
        <Alert.Title>새 팀원이 합류했습니다</Alert.Title>
        <AlertDescription>김하나 님이 디자인 팀에 들어왔습니다.</AlertDescription>
        <AlertActions><a href="#team">팀 보기</a></AlertActions>
      </Alert>,
    );
    const content = container.querySelector(".alert-content")!;
    expect([...content.children].map((c) => c.className)).toEqual(["alert-title", "alert-description", "alert-actions"]);
    expect(AlertTitle).toBe(Alert.Title);
    expect(content.querySelector(".alert-title")!.tagName).toBe("P");
  });

  it("a title can be a heading of `level`, from the prop or on Alert.Title", () => {
    const { unmount } = render(<Alert title="점검 안내" level={2}>12월 7일 새벽에 알림이 늦어질 수 있습니다.</Alert>);
    expect(screen.getByRole("heading", { level: 2, name: "점검 안내" })).toHaveClass("alert-title");
    unmount();
    render(<Alert><Alert.Title level={4}>결제 실패</Alert.Title>카드를 확인해 주세요.</Alert>);
    expect(screen.getByRole("heading", { level: 4, name: "결제 실패" })).toHaveClass("alert-title");
  });
});
