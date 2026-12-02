import { useId, useState, type ReactNode } from "react";
import { Button, Field, Input, NumberInput, Radio, RadioGroup, Select, Switch } from "@yakihyuk0728/stratum-ui";
import { CodeBlock } from "./CodeBlock";
import { tr } from "./i18n";

// The building blocks of every component page: Section, Playground (preview + controls + live code), Example (live
// render + its static code) and PropsTable. Pages only describe their component; the frame lives here.

/* ---------- Controls ---------- */

type Option<T extends string> = T | { value: T; label: string };
interface Base { label: string; description?: string; /** Hidden while it returns false (a prop that only applies to some variants). */ when?: (v: Record<string, unknown>) => boolean }
export interface SelectControl<T extends string = string> extends Base { kind: "select" | "radio"; options: readonly Option<T>[]; default: T }
export interface BoolControl extends Base { kind: "bool"; default: boolean }
export interface TextControl extends Base { kind: "text"; default: string; placeholder?: string }
export interface NumberControl extends Base { kind: "number"; default: number; min?: number; max?: number; step?: number }
export type Control = SelectControl | BoolControl | TextControl | NumberControl;
export type Controls = Record<string, Control>;
export type Values<C extends Controls> = { [K in keyof C]: C[K]["default"] };

type Extra = Omit<Base, "label">;
/** Builders that keep each control's value type: `ctl.select("variant", ["primary", "secondary"], "primary")`. */
export const ctl = {
  /** A Select (any number of options). */
  select: <const T extends string>(label: string, options: readonly Option<T>[], def: NoInfer<T>, extra?: Extra): SelectControl<T> => ({ kind: "select", label, options, default: def, ...extra }),
  /** A horizontal RadioGroup (two to four short options). */
  radio: <const T extends string>(label: string, options: readonly Option<T>[], def: NoInfer<T>, extra?: Extra): SelectControl<T> => ({ kind: "radio", label, options, default: def, ...extra }),
  /** A Switch. */
  bool: (label: string, def = false, extra?: Extra): BoolControl => ({ kind: "bool", label, default: def, ...extra }),
  /** An Input. */
  text: (label: string, def: string, extra?: Extra & { placeholder?: string }): TextControl => ({ kind: "text", label, default: def, ...extra }),
  /** A NumberInput. */
  number: (label: string, def: number, extra?: Extra & { min?: number; max?: number; step?: number }): NumberControl => ({ kind: "number", label, default: def, ...extra }),
};

const optValue = <T extends string>(o: Option<T>) => (typeof o === "string" ? o : o.value);
const optLabel = <T extends string>(o: Option<T>) => (typeof o === "string" ? o : o.label);
const defaults = <C extends Controls>(c: C) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.default])) as Values<C>;

function ControlInput({ name, control, value, onChange }: { name: string; control: Control; value: unknown; onChange: (v: unknown) => void }) {
  const hint = control.description;
  switch (control.kind) {
    case "bool":
      return <Switch size="sm" label={control.label} description={hint} checked={value as boolean} onCheckedChange={onChange} />;
    case "radio":
      return (
        <RadioGroup label={control.label} description={hint} orientation="horizontal" value={value as string} onValueChange={onChange} name={name}>
          {control.options.map((o) => <Radio key={optValue(o)} value={optValue(o)} label={optLabel(o)} />)}
        </RadioGroup>
      );
    case "select":
      return (
        <Field label={control.label} description={hint}>
          <Select size="sm" value={value as string} onValueChange={onChange} options={control.options.map((o) => ({ value: optValue(o), label: optLabel(o) }))} />
        </Field>
      );
    case "text":
      return (
        <Field label={control.label} description={hint}>
          <Input size="sm" value={value as string} placeholder={control.placeholder} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
    case "number":
      return (
        <Field label={control.label} description={hint}>
          <NumberInput size="sm" value={value as number} min={control.min} max={control.max} step={control.step} onValueChange={(n) => onChange(n ?? control.default)} />
        </Field>
      );
  }
}

/* ---------- Page parts ---------- */

/** A titled part of a page (h2). */
export function Section({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="site-section grid min-w-0 gap-4">
      <header className="grid gap-1">
        <h2 id={id} className="text-title font-semibold">{title}</h2>
        {description && <p className="text-text-hint">{description}</p>}
      </header>
      {children}
    </section>
  );
}

export interface PlaygroundProps<C extends Controls> {
  controls: C;
  /** The live preview for the current values. */
  render: (v: Values<C>) => ReactNode;
  /** The JSX for the current values (see lib/code.ts: jsx, snippet). */
  code: (v: Values<C>) => string;
  /** Preview area layout: centred (default), from the top-left, or full width. */
  stage?: "center" | "start" | "fill";
  /** Extra classes for the preview area (a fixed height for a SplitView, say). */
  stageClassName?: string;
  title?: string;
  description?: ReactNode;
}

/** The hands-on block: the preview, a panel of Stratum controls that drive its props, and the matching code. */
export function Playground<C extends Controls>({ controls, render, code, stage = "center", stageClassName, title = tr("직접 해 보기", "Try it"), description }: PlaygroundProps<C>) {
  const [values, setValues] = useState(() => defaults(controls));
  const panel = useId();
  const changed = Object.keys(controls).some((k) => values[k] !== controls[k]!.default);
  return (
    <Section title={title} description={description}>
      <div className="site-play">
        <div className={`site-stage ${stageClassName ?? ""}`} data-stage={stage}>
          {render(values)}
        </div>
        <div role="group" aria-labelledby={panel} className="site-controls">
          <div className="flex items-center justify-between gap-2">
            <h3 id={panel} className="text-sm font-semibold">{tr("속성", "Props")}</h3>
            <Button size="sm" variant="transparent" disabled={!changed} onClick={() => setValues(defaults(controls))}>{tr("초기화", "Reset")}</Button>
          </div>
          {Object.entries(controls).map(([name, control]) =>
            control.when && !control.when(values) ? null : (
              <ControlInput key={name} name={name} control={control} value={values[name]} onChange={(v) => setValues((prev) => ({ ...prev, [name]: v }))} />
            ),
          )}
        </div>
        <CodeBlock code={code(values)} className="site-play-code" label={tr("현재 설정의 코드", "Code for the current settings")} />
      </div>
    </Section>
  );
}

export interface ExampleProps {
  title: string;
  description?: ReactNode;
  /** The source of the live render below, shown as is. */
  code: string;
  stage?: "center" | "start" | "fill";
  stageClassName?: string;
  children: ReactNode;
}

/** A real-world example: an h3, a live render and its code. */
export function Example({ title, description, code, stage = "center", stageClassName, children }: ExampleProps) {
  const id = useId();
  return (
    <article aria-labelledby={id} className="grid min-w-0 gap-3">
      <header className="grid gap-1">
        <h3 id={id} className="text-md font-semibold">{title}</h3>
        {description && <p className="text-sm text-text-hint">{description}</p>}
      </header>
      <div className="site-example">
        <div className={`site-stage ${stageClassName ?? ""}`} data-stage={stage}>{children}</div>
        <CodeBlock code={code} label={tr(`${title} 코드`, `${title} code`)} />
      </div>
    </article>
  );
}

/** Example blocks one under another. */
export function Examples({ children }: { children: ReactNode }) {
  return <Section title={tr("예시", "Examples")}>{<div className="grid gap-8">{children}</div>}</Section>;
}

export interface PropRow {
  name: string;
  /** The TypeScript type, as written in the source. */
  type: string;
  /** The default value as code ("\"primary\"", "false"), or omitted when there is none. */
  default?: string;
  description: ReactNode;
  required?: boolean;
}

/** A props summary: name, type, default and what it does. Hand-written from the component's types. */
export function PropsTable({ title, rows, note }: { title: string; rows: PropRow[]; note?: ReactNode }) {
  const id = useId();
  return (
    <div className="site-props-block grid min-w-0 gap-2">
      <h3 id={id} className="site-props-title">{title}</h3>
      {note && <p className="text-sm text-text-hint">{note}</p>}
      <table className="site-props" aria-labelledby={id}>
        {/* Fixed shares, so every table on a page lines its columns up. */}
        <colgroup><col className="site-props-name" /><col className="site-props-type" /><col className="site-props-default" /><col /></colgroup>
        <thead>
          <tr><th scope="col">{tr("이름", "Name")}</th><th scope="col">{tr("타입", "Type")}</th><th scope="col">{tr("기본값", "Default")}</th><th scope="col">{tr("설명", "Description")}</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th scope="row"><code>{r.name}</code>{r.required && <span className="site-props-req" title={tr("필수", "Required")}>{tr("필수", "Required")}</span>}</th>
              <td data-label={tr("타입", "Type")}><code>{r.type}</code></td>
              <td data-label={tr("기본값", "Default")}>{r.default ? <code>{r.default}</code> : <span className="text-text-hint">—</span>}</td>
              <td data-label={tr("설명", "Description")}>{r.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The "Props" section: one or more PropsTables. */
export function Props({ children, description }: { children: ReactNode; description?: ReactNode }) {
  return (
    <Section title="Props" description={description ?? tr("표에 없는 네이티브 속성(className, style, aria-*)도 넘길 수 있습니다.", "Native attributes not listed (className, style, aria-*) pass through too.")}>
      <div className="grid gap-8">{children}</div>
    </Section>
  );
}
