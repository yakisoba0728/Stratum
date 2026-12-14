import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { duration, reducedMotion, staggerDelay } from "../internal/motion.js";
import { useFormReset } from "../internal/reset.js";
import { ChoiceRow, hasContent, pop, useControllable, useGroupText, useShake, type ChoiceProps } from "./Choice.js";
import { useMergedRefs } from "../internal/refs.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { checkboxMessages } from "./messages.js";

export interface CheckboxProps extends ChoiceProps {
  /** Shows a bar instead of the tick ("some selected"); the input reports `mixed`. */
  indeterminate?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Trailing content on the row, e.g. a count or a badge. */
  after?: ReactNode;
}

interface Item { value: string; disabled: boolean }
interface GroupContext {
  name?: string;
  value: string[];
  /** While a select-all cascade runs: how long each turning child's box waits before it follows (ms). */
  delays: Map<string, number> | null;
  toggle: (value: string, on: boolean) => void;
  register: (value: string, disabled: boolean) => void;
  unregister: (value: string) => void;
}
const Group = createContext<GroupContext | null>(null);
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((v) => b.includes(v));

/** A native checkbox, drawn. Inside a CheckboxGroup its checked state comes from the group's value (by `value`). */
export function Checkbox({ indeterminate = false, onCheckedChange, onChange, ref, ...props }: CheckboxProps) {
  const group = useContext(Group);
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const box = useRef<HTMLSpanElement>(null);
  const value = props.value == null ? undefined : String(props.value);
  const grouped = group && value !== undefined ? group : null;
  const checked = grouped ? grouped.value.includes(value!) : props.checked;
  // Its input already holds the new state (form data follows the value at once); only the drawn box waits its turn.
  const delay = grouped?.delays?.get(value!);

  useLayoutEffect(() => {
    if (input.current) input.current.indeterminate = indeterminate;
  });
  // register/unregister are stable; the context object itself changes with every value.
  const { register, unregister } = grouped ?? {};
  useLayoutEffect(() => {
    if (unregister) return () => unregister(value!);
  }, [unregister, value]);
  useLayoutEffect(() => {
    register?.(value!, !!props.disabled);
  }, [register, value, props.disabled]);

  // Controlled: pop when it turns on (not on mount). Uncontrolled pops in onChange.
  const was = useRef({ checked, on: checked || indeterminate });
  useEffect(() => {
    const on = !!checked || indeterminate;
    if (checked !== undefined && ((checked && !was.current.checked) || (on && !was.current.on))) pop(box.current, delay);
    was.current = { checked, on };
  }, [checked, indeterminate]);

  return (
    <ChoiceRow
      {...props}
      kind="check"
      type="checkbox"
      ref={inputRef}
      name={props.name ?? grouped?.name}
      checked={checked}
      style={delay ? ({ ...props.style, "--cascade": `${delay}ms` } as CSSProperties) : props.style}
      onChange={(e) => {
        if (checked === undefined && e.target.checked) pop(box.current);
        grouped?.toggle(value!, e.target.checked);
        onChange?.(e);
        onCheckedChange?.(e.target.checked);
      }}
      visual={
        <span ref={box} className="check-box" aria-hidden>
          <svg viewBox="0 0 18 18"><path className="check-tick" pathLength={1} d="M5 9.4 7.7 12 13 6.2" /><path className="check-bar" d="M5.5 9h7" /></svg>
        </span>
      }
    />
  );
}

export interface CheckboxGroupProps extends Omit<ComponentProps<"fieldset">, "defaultValue" | "onChange"> {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  /** The checked children's `value`s. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Given to every child checkbox that has no name of its own. */
  name?: string;
  /**
   * Adds a parent checkbox above the children: checked when all are, mixed when some are, and clicking it checks or
   * clears every enabled child (at once, in the value and the form data; their boxes follow one stagger step apart).
   * `true` uses the label "모두 선택" / "Select all".
   */
  selectAll?: boolean | ReactNode;
  /** Shows "checked / total" on the select-all row. */
  showCount?: boolean;
  orientation?: "vertical" | "horizontal";
}

export function CheckboxGroup({
  label, description, error, value: valueProp, defaultValue = [], onValueChange, name, selectAll, showCount = true,
  orientation = "vertical", className, children, ...rest
}: CheckboxGroupProps) {
  const m = useMessages(checkboxMessages);
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [initial] = useState(() => valueProp ?? defaultValue);
  const [items, setItems] = useState<Item[]>([]);
  // A select-all's cascade: the children it turns (in order), when each one's box follows, and how many have so far
  // (for the count). It only draws: `value`, the inputs' checked state and the form data change at once. It stands while
  // the value is the one it set; any other change (a click on a child, a controlled owner's) ends it.
  const [cascade, setCascade] = useState<{ value: string[]; order: string[]; at: number[]; passed: number } | null>(null);
  const live = cascade && cascade.passed < cascade.order.length && sameSet(cascade.value, value) ? cascade : null;
  const text = useGroupText(label, description, error);
  const [root] = useShake<HTMLFieldSetElement>(hasContent(error));
  // A form reset puts each box back to how it was at mount (React doesn't keep `checked` in the attribute); the value
  // follows (a controlled group asks for it through onValueChange). The select-all box mounted unchecked (no child had
  // registered yet), so the reset unchecks it even when nothing else changed: a redraw puts it back on the value.
  const [, redraw] = useState(0);
  useFormReset(root, () => {
    setCascade(null);
    redraw((n) => n + 1);
    if (!sameSet(value, initial)) setValue(initial);
  });

  // Each child's turn in the count, at the moment its box starts to follow (the CSS waits the same delays).
  useEffect(() => {
    if (!live) return;
    const next = live.passed;
    const t = setTimeout(() => setCascade((c) => (c === live ? { ...c, passed: next + 1 } : c)), live.at[next]! - (live.at[next - 1] ?? 0));
    return () => clearTimeout(t);
  }, [live]);

  const register = useCallback((v: string, disabled: boolean) => {
    setItems((list) => (list.some((i) => i.value === v) ? list.map((i) => (i.value === v ? { value: v, disabled } : i)) : [...list, { value: v, disabled }]));
  }, []);
  const unregister = useCallback((v: string) => setItems((list) => list.filter((i) => i.value !== v)), []);
  const delays = useMemo(() => (live ? new Map(live.order.map((v, i) => [v, live.at[i]!])) : null), [live?.order, live?.at]);
  const ctx = useMemo<GroupContext>(
    () => ({ name, value, delays, register, unregister, toggle: (v, on) => {
      setCascade(null);
      setValue(on ? [...value.filter((x) => x !== v), v] : value.filter((x) => x !== v));
    } }),
    [name, value, delays, register, unregister, setValue],
  );

  const total = items.filter((i) => value.includes(i.value)).length;
  const all = items.length > 0 && total === items.length;
  const enabled = items.filter((i) => !i.disabled).map((i) => i.value);
  const toggleAll = () => {
    const allEnabledOn = enabled.every((v) => value.includes(v));
    const next = allEnabledOn ? value.filter((v) => !enabled.includes(v)) : [...value.filter((v) => !enabled.includes(v)), ...enabled];
    // The boxes follow one after another, each step a little shorter than the last (a long list speeds up instead of
    // crawling), while the parent already shows where they are going.
    const order = enabled.filter((v) => value.includes(v) !== next.includes(v));
    const step = duration("--stagger");
    setCascade(!reducedMotion() && step > 0 && order.length ? { value: next, order, at: order.map((_, i) => staggerDelay(i + 1, step)), passed: 0 } : null);
    setValue(next);
  };
  // The count follows the boxes: a turning child counts once its box has.
  const lags = (v: string) => !!live && live.order.indexOf(v) >= live.passed;
  const shownCount = items.filter((i) => value.includes(i.value) !== lags(i.value)).length;

  return (
    <fieldset
      ref={root}
      className={cx("choice-group", className)}
      data-orientation={orientation}
      aria-labelledby={text.labelledBy}
      aria-describedby={text.describedBy}
      {...rest}
    >
      {text.legend}
      {selectAll ? (
        <Checkbox
          className="check-all"
          label={selectAll === true ? m.selectAll : selectAll}
          checked={all}
          indeterminate={total > 0 && !all}
          disabled={enabled.length === 0}
          onChange={toggleAll}
          after={showCount ? <span key={shownCount} className="check-count" aria-hidden>{shownCount} / {items.length}</span> : null}
        />
      ) : null}
      <div className="choice-items">
        <Group.Provider value={ctx}>{children}</Group.Provider>
      </div>
      {text.footer}
    </fieldset>
  );
}
