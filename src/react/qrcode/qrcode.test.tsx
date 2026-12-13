import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocaleProvider } from "../locale/LocaleProvider.js";
import { alignmentPositions, dataCodewords, detectMode, encodeQR, rsGenerator, rsRemainder } from "./encode.js";
import { QRCode, qrPath } from "./QRCode.js";
import { FORCED_MASKS, REFERENCE, type ReferenceSymbol } from "./test-vectors.js";

/** The matrix as the vectors write it: one hex string per row, most significant bit = leftmost module. */
const rowsOf = (m: { size: number; modules: Uint8Array }) =>
  Array.from({ length: m.size }, (_, y) => {
    let n = 0n;
    for (let x = 0; x < m.size; x++) n = (n << 1n) | BigInt(m.modules[y * m.size + x]!);
    return n.toString(16).padStart(Math.ceil(m.size / 4), "0");
  });
const check = (v: ReferenceSymbol, mask?: number) => {
  const qr = encodeQR(v.text, { level: v.level, mask });
  expect({ version: qr.version, mode: qr.mode, mask: qr.mask }).toEqual({ version: v.version, mode: v.mode, mask: v.mask });
  expect(rowsOf(qr)).toEqual(v.rows);
};

describe("encodeQR", () => {
  it.each(REFERENCE.map((v) => [`${v.mode} ${v.level} v${v.version}: ${v.text.slice(0, 24)}`, v] as const))(
    "matches the reference encoder module for module, its own mask choice too: %s",
    (_, v) => check(v),
  );
  it.each(FORCED_MASKS.map((v) => [v.mask, v] as const))("each of the eight masks: %i", (_, v) => check(v, v.mask));

  it("picks the narrowest mode and the smallest version", () => {
    expect(detectMode("0123456789")).toBe("numeric");
    expect(detectMode("HTTPS://X.KR/A1")).toBe("alphanumeric");
    expect(detectMode("https://x.kr")).toBe("byte");
    expect(detectMode("결제 12,000원")).toBe("byte");
    expect(encodeQR("A".repeat(25), { level: "L" }).version).toBe(1);
    expect(encodeQR("A".repeat(26), { level: "L" }).version).toBe(2);
    expect(encodeQR("x".repeat(2953), { level: "L" }).version).toBe(40);
    expect(() => encodeQR("x".repeat(2954), { level: "L" })).toThrow(RangeError);
  });

  it("tables and Reed–Solomon agree with the standard", () => {
    expect(dataCodewords(1, "M")).toBe(16);
    expect(dataCodewords(40, "H")).toBe(1276);
    expect(alignmentPositions(7)).toEqual([6, 22, 38]);
    expect(alignmentPositions(32)).toEqual([6, 34, 60, 86, 112, 138]);
    // The degree-7 generator from Annex A (as coefficients after the leading 1).
    expect(rsGenerator(7)).toEqual([127, 122, 154, 164, 11, 68, 117]);
    // "HELLO WORLD" 1-M data codewords → its ten EC codewords (Thonky's worked example).
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(rsRemainder(data, rsGenerator(10))).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });
});

describe("QRCode", () => {
  it("an SVG image named by its value, with a quiet zone of 4 by default", () => {
    render(<QRCode value="https://stratum.dev" data-testid="qr" />);
    const img = screen.getByRole("img", { name: "QR 코드: https://stratum.dev" });
    const qr = encodeQR("https://stratum.dev");
    expect(img).toHaveAttribute("viewBox", `0 0 ${qr.size + 8} ${qr.size + 8}`);
    expect(img).toHaveAttribute("width", "160");
    expect(img.querySelector(".qrcode-modules")).toHaveAttribute("d", qrPath(qr, 4));
    expect(screen.getByTestId("qr")).toHaveStyle({ "--qr-size": "160px" });
  });

  it("one rectangle per run of dark modules", () => {
    const d = qrPath({ size: 3, modules: Uint8Array.from([1, 1, 0, 0, 1, 1, 1, 0, 1]) }, 1);
    expect(d).toBe("M1 1h2v1h-2zM2 2h2v1h-2zM1 3h1v1h-1zM3 3h1v1h-1z");
  });

  it("size, margin and colours; a label replaces the default name; English", () => {
    render(<LocaleProvider locale="en-US"><QRCode value="12345" size={96} margin={2} color="var(--color-accent)" background="white" label="Pay at the counter" data-testid="qr" /></LocaleProvider>);
    const img = screen.getByRole("img", { name: "Pay at the counter" });
    expect(img).toHaveAttribute("viewBox", "0 0 25 25");
    expect(screen.getByTestId("qr").style.getPropertyValue("--qr-fg")).toBe("var(--color-accent)");
    expect(screen.getByTestId("qr").style.getPropertyValue("--qr-bg")).toBe("white");
  });

  it("a logo clears the modules under it and warns once below level H", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<QRCode value="https://stratum.dev/a/long/path" logo={<img alt="" src="logo.svg" />} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('level="H"'));
    const withHole = screen.getByRole("img").querySelector("path")!.getAttribute("d")!;
    rerender(<QRCode value="https://stratum.dev/a/long/path" level="H" logo={<img alt="" src="logo.svg" />} />);
    rerender(<QRCode value="https://stratum.dev/a/long/path" logo={<img alt="" src="logo.svg" />} />);
    expect(warn).toHaveBeenCalledTimes(1);
    const full = qrPath(encodeQR("https://stratum.dev/a/long/path"), 4);
    expect(withHole.length).toBeLessThan(full.length);
    expect(document.querySelector(".qrcode-logo img")).not.toBeNull();
    warn.mockRestore();
  });

  it("loading: busy with a spinner; expired: a note and a refresh button", async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    const { rerender } = render(<QRCode value="otp://1" status="loading" data-testid="qr" />);
    expect(screen.getByTestId("qr")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("progressbar", { name: "불러오는 중" })).toBeInTheDocument();
    rerender(<QRCode value="otp://1" status="expired" onRefresh={onRefresh} data-testid="qr" />);
    expect(screen.getByText("만료된 코드입니다")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "새로 고침" }));
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it("too long: says so instead of throwing", () => {
    render(<QRCode value={"x".repeat(3000)} level="H" />);
    expect(screen.getByRole("img", { name: "QR 코드에 담기에 너무 깁니다" })).toBeInTheDocument();
  });
});
