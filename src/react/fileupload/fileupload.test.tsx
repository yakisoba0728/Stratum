import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { Field } from "../form/index.js";
import { FileUpload, acceptsFile, formatBytes } from "./index.js";

beforeEach(() => void (document.documentElement.dataset.motion = "reduce"));

const file = (name: string, size = 10, type = "") => new File([new Uint8Array(size)], name, { type });
const pick = (input: HTMLElement, files: File[]) => fireEvent.change(input, { target: { files } });
const names = () => screen.queryAllByRole("listitem").map((li) => li.querySelector(".upload-item-name")!.textContent);

describe("helpers", () => {
  it("accept matches extensions, wildcards and exact types", () => {
    expect(acceptsFile(file("a.PDF"), ".pdf")).toBe(true);
    expect(acceptsFile(file("a.png", 1, "image/png"), "image/*")).toBe(true);
    expect(acceptsFile(file("a.csv", 1, "text/csv"), "image/*, text/csv")).toBe(true);
    expect(acceptsFile(file("a.exe", 1, "application/x-msdownload"), ".pdf,image/*")).toBe(false);
    expect(acceptsFile(file("a.exe"), "")).toBe(true);
  });
  it("formats sizes", () => {
    expect(formatBytes(12)).toBe("12 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(820 * 1024)).toBe("820 KB");
    expect(formatBytes(10 * 1024 * 1024)).toBe("10 MB");
  });
});

describe("FileUpload", () => {
  it("a labelled native file input; picked files are listed and reported", () => {
    const change = vi.fn();
    render(<Field label="첨부"><FileUpload multiple onFilesChange={change} hint="10MB까지" /></Field>);
    const input = screen.getByLabelText("첨부 파일을 끌어 놓거나 눌러서 고르세요");
    expect(input).toHaveAttribute("type", "file");
    expect(input).toHaveAccessibleDescription("10MB까지");
    const a = file("회의록.pdf", 2048);
    pick(input, [a]);
    expect(change).toHaveBeenLastCalledWith([a]);
    expect(names()).toEqual(["회의록.pdf"]);
    expect(screen.getByText("2 KB")).toBeInTheDocument();
  });

  it("rejects by type, size and count with messages, and skips duplicates", () => {
    const reject = vi.fn();
    const { container } = render(<FileUpload multiple accept="image/*" maxSize={100} maxFiles={2} onReject={reject} />);
    const input = container.querySelector("input")!;
    const ok1 = file("바다.png", 10, "image/png");
    pick(input, [ok1, file("메모.txt", 10, "text/plain"), file("큰사진.jpg", 500, "image/jpeg"), ok1]);
    expect(names()).toEqual(["바다.png"]);
    expect(screen.getByRole("alert")).toHaveTextContent("메모.txt: 받을 수 없는 형식입니다.");
    expect(screen.getByRole("alert")).toHaveTextContent("큰사진.jpg: 100 B보다 큽니다.");
    expect(reject.mock.calls[0][0].map((r: { reason: string }) => r.reason)).toEqual(["type", "size"]);
    expect(input).toHaveAccessibleDescription(/메모.txt/);
    pick(input, [file("산.png", 1, "image/png"), file("숲.png", 1, "image/png")]);
    expect(names()).toEqual(["바다.png", "산.png"]);
    expect(screen.getByRole("alert")).toHaveTextContent("숲.png: 최대 2개까지 올릴 수 있습니다.");
  });

  it("without multiple a new file replaces the old one; a bad one keeps it", () => {
    const { container } = render(<FileUpload accept=".pdf" />);
    const input = container.querySelector("input")!;
    pick(input, [file("a.pdf")]);
    pick(input, [file("b.pdf")]);
    expect(names()).toEqual(["b.pdf"]);
    pick(input, [file("c.zip")]);
    expect(names()).toEqual(["b.pdf"]);
  });

  it("dropping files adds them; the zone lights up only while files are over it", () => {
    const { container } = render(<FileUpload multiple />);
    const zone = container.querySelector<HTMLElement>(".dropzone")!;
    const f = file("일정.ics");
    const dataTransfer = { types: ["Files"], files: [f], dropEffect: "" };
    fireEvent.dragEnter(zone, { dataTransfer });
    expect(zone).toHaveAttribute("data-over");
    fireEvent.dragEnter(zone.querySelector("svg")!, { dataTransfer });
    fireEvent.dragLeave(zone, { dataTransfer });
    expect(zone).toHaveAttribute("data-over"); // still over a child
    fireEvent.drop(zone, { dataTransfer });
    expect(zone).not.toHaveAttribute("data-over");
    expect(names()).toEqual(["일정.ics"]);
    fireEvent.dragEnter(zone, { dataTransfer: { types: ["text/plain"], files: [] } });
    expect(zone).not.toHaveAttribute("data-over");
  });

  it("progress, error and an action slot per file; remove moves focus on", async () => {
    const a = file("a.png");
    const b = file("b.png");
    const change = vi.fn();
    render(
      <FileUpload
        multiple
        defaultFiles={[a, b]}
        onFilesChange={change}
        fileStatus={(f) => (f === a ? { progress: 42 } : { progress: 60, error: "실패했습니다", action: <button type="button">다시 시도</button> })}
      />,
    );
    expect(screen.getByRole("progressbar", { name: "a.png 업로드" })).toHaveAttribute("aria-valuenow", "42");
    expect(screen.getByText(/42%/)).toBeInTheDocument();
    expect(screen.getByText("실패했습니다")).toHaveAttribute("role", "alert");
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "a.png 삭제" }));
    expect(change).toHaveBeenLastCalledWith([b]);
    expect(screen.getByRole("button", { name: "b.png 삭제" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "b.png 삭제" }));
    expect(screen.queryByRole("list")).toBeNull();
    expect(document.activeElement).toHaveAttribute("type", "file");
  });

  it("with motion, a removed row stays inert in its place until its fold finishes; one put back stands again", async () => {
    delete document.documentElement.dataset.motion;
    // jsdom has no WAAPI: each animation finishes when the test says so.
    const runs: { finish: () => void; cancel: () => void }[] = [];
    const animate = vi.fn(function () {
      let finish!: () => void, fail!: (e: Error) => void;
      const finished = new Promise<void>((res, rej) => ((finish = res), (fail = rej)));
      const run = { finished, finish, cancel: () => fail(new Error("cancel")) };
      runs.push(run);
      return run as unknown as Animation;
    });
    Element.prototype.animate = animate;
    const a = file("a.png"), b = file("b.png"), c = file("c.png");
    let put: (f: File[]) => void = () => {};
    function Controlled() {
      const [files, setFiles] = useState([a, b, c]);
      put = setFiles;
      return <FileUpload multiple files={files} onFilesChange={setFiles} />;
    }
    render(<Controlled />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "b.png 삭제" }));
    const items = () => [...document.querySelectorAll(".upload-item")];
    expect(items().map((li) => [li.querySelector(".upload-item-name")!.textContent, li.hasAttribute("data-leaving"), li.hasAttribute("inert")])).toEqual([
      ["a.png", false, false], ["b.png", true, true], ["c.png", false, false],
    ]);
    expect(animate).toHaveBeenCalledTimes(1);
    // Focus skips the leaving row's button.
    expect(screen.getByRole("button", { name: "c.png 삭제" })).toHaveFocus();
    await act(async () => runs[0].finish());
    expect(names()).toEqual(["a.png", "c.png"]);
    // Removed and put back from outside before the fold ends: the fold is cancelled and the row stands.
    act(() => put([a]));
    expect(items()[1]).toHaveAttribute("data-leaving");
    act(() => put([a, c]));
    await act(async () => {});
    expect(items().some((li) => li.hasAttribute("data-leaving"))).toBe(false);
    expect(names()).toEqual(["a.png", "c.png"]);
    // The last row folds too (the list stays until it has gone).
    act(() => put([]));
    expect(names()).toEqual(["a.png", "c.png"]);
    await act(async () => runs.slice(-2).forEach((r) => r.finish()));
    expect(screen.queryByRole("list")).toBeNull();
    delete (Element.prototype as { animate?: unknown }).animate;
  });

  it("disabled: no picking, no dropping, no removing", () => {
    const { container } = render(<FileUpload disabled aria-label="계약서" defaultFiles={[file("x.pdf")]} />);
    expect(screen.getByLabelText("계약서")).toBeDisabled();
    expect(screen.getByRole("button", { name: "x.pdf 삭제" })).toBeDisabled();
    const zone = container.querySelector<HTMLElement>(".dropzone")!;
    fireEvent.drop(zone, { dataTransfer: { types: ["Files"], files: [file("y.pdf")] } });
    expect(names()).toEqual(["x.pdf"]);
  });

  it("a drop or a removal is an input event on the form (a pick already is, natively)", async () => {
    const seen = vi.fn();
    const { container } = render(<form><Field label="첨부"><FileUpload multiple defaultFiles={[file("a.pdf")]} /></Field></form>);
    container.querySelector("form")!.addEventListener("input", (e) => seen((e.target as HTMLElement).getAttribute("type")));
    fireEvent.drop(container.querySelector(".dropzone")!, { dataTransfer: { types: ["Files"], files: [file("b.pdf")] } });
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen).toHaveBeenLastCalledWith("file");
    await userEvent.setup().click(screen.getByRole("button", { name: "a.pdf 삭제" }));
    expect(seen).toHaveBeenCalledTimes(2);
    pick(container.querySelector("input")!, [file("c.pdf")]);
    expect(seen).toHaveBeenCalledTimes(2);
    expect(names()).toEqual(["b.pdf", "c.pdf"]);
  });

  it("a form reset brings back the first files and clears the rejections (controlled: through onFilesChange)", async () => {
    const a = file("a.pdf");
    const change = vi.fn();
    function Controlled() {
      const [files, setFiles] = useState<File[]>([]);
      return <FileUpload aria-label="증빙" multiple files={files} onFilesChange={(f) => { change(f); setFiles(f); }} />;
    }
    const { container } = render(<form><FileUpload aria-label="계약서" accept=".pdf" defaultFiles={[a]} /><Controlled /></form>);
    pick(screen.getByLabelText("계약서"), [file("b.pdf")]);
    pick(screen.getByLabelText("계약서"), [file("c.zip")]);
    pick(screen.getByLabelText("증빙"), [file("d.png")]);
    expect(names()).toEqual(["b.pdf", "d.png"]);
    expect(container.querySelector(".field-reveal[data-open]")).toHaveTextContent("c.zip");
    act(() => container.querySelector("form")!.reset());
    await act(() => new Promise((r) => setTimeout(r)));
    expect(names()).toEqual(["a.pdf"]);
    expect(change).toHaveBeenLastCalledWith([]);
    expect(container.querySelector(".field-reveal[data-open]")).toBeNull();
  });
});

describe("FileUpload in a disabled fieldset", () => {
  it("takes no dropped file and doesn't light up: its input is disabled by the fieldset, which React doesn't know", () => {
    const onFilesChange = vi.fn();
    const { container } = render(
      <fieldset disabled>
        <FileUpload aria-label="첨부" onFilesChange={onFilesChange} />
      </fieldset>,
    );
    const zone = container.querySelector<HTMLElement>(".dropzone")!;
    const dataTransfer = { types: ["Files"], files: [file("a.pdf")], dropEffect: "" };
    fireEvent.dragEnter(zone, { dataTransfer });
    expect(zone).not.toHaveAttribute("data-over");
    fireEvent.dragOver(zone, { dataTransfer });
    expect(dataTransfer.dropEffect).toBe("none");
    fireEvent.drop(zone, { dataTransfer });
    expect(onFilesChange).not.toHaveBeenCalled();
    expect(names()).toEqual([]);
  });
});
