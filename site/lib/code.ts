// Prints JSX source for the code panels, so a snippet always matches the preview's current control values.

/** A prop written as an expression: `onClick={() => save()}`. */
export interface Raw { readonly raw: string }
export const raw = (code: string): Raw => ({ raw: code });

export type PropValue = string | number | boolean | null | undefined | Raw;

/** `value`, or undefined when it equals the component's default (so the snippet leaves the prop out). */
export const unless = <T,>(value: T, fallback: T): T | undefined => (value === fallback ? undefined : value);

const WIDTH = 80;

export const indent = (text: string, by = 2) =>
  text.split("\n").map((line) => (line ? " ".repeat(by) + line : line)).join("\n");

function attr(name: string, value: PropValue): string | null {
  if (value === undefined || value === null || value === false) return null;
  if (value === true) return name;
  if (typeof value === "number") return `${name}={${value}}`;
  if (typeof value === "string") return /["\n\\{}]/.test(value) ? `${name}={${JSON.stringify(value)}}` : `${name}="${value}"`;
  return `${name}={${value.raw}}`;
}

/**
 * One element: `jsx("Button", { variant: "secondary", disabled: true }, "저장")`. Props that are undefined, null or
 * false are left out; children are a string (text or nested JSX) or a list of them, one per line.
 */
export function jsx(tag: string, props: Record<string, PropValue> = {}, children?: string | (string | false | null | undefined)[] | null): string {
  const attrs = Object.entries(props).map(([k, v]) => attr(k, v)).filter((a): a is string => a !== null);
  const kids = (Array.isArray(children) ? children.filter((c): c is string => !!c).join("\n") : children ?? "").trimEnd();
  const flat = attrs.length ? ` ${attrs.join(" ")}` : "";
  const multiline = attrs.some((a) => a.includes("\n")) || `<${tag}${flat}>`.length > WIDTH;
  const open = multiline ? `<${tag}\n${indent(attrs.join("\n"))}\n` : `<${tag}${flat}`;
  if (!kids) return `${open}${multiline ? "" : " "}/>`;
  const head = `${open}>`;
  if (!multiline && !kids.includes("\n") && `${head}${kids}</${tag}>`.length <= WIDTH) return `${head}${kids}</${tag}>`;
  return `${head}\n${indent(kids)}\n</${tag}>`;
}

/** The import line for a snippet: `imports("Button", "IconButton")`. */
export const imports = (...names: string[]) =>
  `import { ${[...new Set(names)].join(", ")} } from "@yakihyuk0728/stratum-ui";`;

/** A whole snippet: the import line, a blank line, then the body. */
export const snippet = (names: string[], body: string) => `${imports(...names)}\n\n${body}`;
