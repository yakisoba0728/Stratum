import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { enMessages, koMessages, LocaleProvider, Pagination, type Messages, type PartialMessages } from "../index.js";
import { useMessages } from "./LocaleProvider.js";
import type { MessageSection } from "./messages.js";
import { paginationMessages } from "../pagination/messages.js";

type Section = MessageSection<keyof Messages>;

// Every section, as the component folders export them (`combobox/messages.ts` → comboboxMessages…).
const modules = import.meta.glob<Record<string, Section>>("../*/messages.ts", { eager: true });
const sections = Object.values(modules).flatMap((m) => Object.values(m));
const names = sections.map((s) => s.name);

const root = join(import.meta.dirname, "..");
const sectionFiles = readdirSync(root)
  .filter((d) => d !== "locale" && existsSync(join(root, d, "messages.ts")))
  .map((d) => join(d, "messages.ts"));
const importsOf = (src: string) => [...src.matchAll(/^import (type )?[^;]*? from "([^"]+)";/gm)].map((m) => ({ type: !!m[1], from: m[2]! }));

describe("built-in text sections", () => {
  it("each component folder's sections make up koMessages and enMessages, section for section", () => {
    expect(sectionFiles.length).toBeGreaterThan(60);
    expect(new Set(names).size).toBe(names.length);
    expect(names.toSorted()).toEqual(Object.keys(koMessages).toSorted());
    expect(names.toSorted()).toEqual(Object.keys(enMessages).toSorted());
    for (const s of sections) {
      expect(koMessages[s.name], s.name).toBe(s.ko);
      expect(enMessages[s.name], s.name).toBe(s.en);
    }
  });

  it("Korean and English give the same entries, of the same kind (text, or a function in both)", () => {
    for (const s of sections) {
      expect(Object.keys(s.en).toSorted(), s.name).toEqual(Object.keys(s.ko).toSorted());
      for (const [key, value] of Object.entries(s.ko)) {
        expect(typeof (s.en as Record<string, unknown>)[key], `${s.name}.${key}`).toBe(typeof value);
      }
    }
  });

  it("a section's file imports no component: only the text helpers and its own folder's pure helpers", () => {
    for (const file of sectionFiles) {
      for (const { type, from } of importsOf(readFileSync(join(root, file), "utf8"))) {
        if (type || from === "../locale/text.js") continue;
        // Its own folder's helper (timerangepicker/ranges.js, fileupload/files.js): plain functions, no React.
        expect(from, file).toMatch(/^\.\/[\w-]+\.js$/);
        const helper = readFileSync(join(root, file, "..", from.replace(/\.js$/, ".ts")), "utf8");
        expect(importsOf(helper).filter((i) => !i.type), `${file} → ${from}`).toEqual([]);
      }
    }
  });

  it("the types file and the provider bring in no text: only koMessages/enMessages (tables.ts) gather every section", () => {
    const types = importsOf(readFileSync(join(root, "locale/messages.ts"), "utf8"));
    expect(types.every((i) => i.type)).toBe(true);
    const provider = importsOf(readFileSync(join(root, "locale/LocaleProvider.tsx"), "utf8"));
    expect(provider.filter((i) => !i.type).map((i) => i.from).toSorted()).toEqual(["../internal/platform.js", "react"]);
  });
});

describe("useMessages", () => {
  function probe() {
    const seen: Messages["pagination"][] = [];
    function Probe() {
      seen.push(useMessages(paginationMessages));
      return null;
    }
    return { seen, Probe };
  }

  it("hands back the section's own table, in the provider's language, the same object every render", () => {
    const { seen, Probe } = probe();
    const { rerender } = render(<Probe />);
    rerender(<Probe />);
    expect(seen[0]).toBe(paginationMessages.ko);
    expect(seen[1]).toBe(seen[0]);
    rerender(<LocaleProvider locale="en-GB"><Probe /></LocaleProvider>);
    expect(seen.at(-1)).toBe(paginationMessages.en);
  });

  it("with overrides: the table under them, merged once and kept while the provider's messages are the same", () => {
    const { seen, Probe } = probe();
    const messages: PartialMessages = { pagination: { prev: "Back" } };
    const tree = (m: PartialMessages) => (
      <LocaleProvider locale="en-US" messages={m}>
        <Probe />
        <Probe />
      </LocaleProvider>
    );
    const { rerender } = render(tree(messages));
    rerender(tree(messages));
    expect(seen[0]).toEqual({ ...paginationMessages.en, prev: "Back" });
    expect(seen.every((m) => m === seen[0])).toBe(true);
    // New messages: a new merge, with the new text.
    rerender(tree({ pagination: { prev: "Earlier" } }));
    expect(seen.at(-1)).not.toBe(seen[0]);
    expect(seen.at(-1)!.prev).toBe("Earlier");
    expect(paginationMessages.en.prev).toBe("Previous page");
  });

  it("a provider without a locale of its own lays its messages over the outer one's, within a section too", () => {
    render(
      <LocaleProvider locale="en-US" messages={{ pagination: { prev: "Back" } }}>
        <LocaleProvider locale="" messages={{ pagination: { next: "Onward" } }}>
          <Pagination count={5} />
        </LocaleProvider>
      </LocaleProvider>,
    );
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Onward" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();
  });
});
