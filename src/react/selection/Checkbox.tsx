import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { STAGGER_RATIO, duration, reducedMotion } from "../internal/motion.js";
import { useFormReset } from "../internal/reset.js";
import { ChoiceRow, hasContent, pop, useControllable, useGroupText, useShake, type ChoiceProps } from "./Choice.js";
import { useMergedRefs } from "../internal/refs.js";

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
  shown: string[];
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
  const checked = grouped ? grouped.shown.includes(value!) : props.checked;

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
    if (checked !== undefined && ((checked && !was.current.checked) || (on && !was.current.on))) pop(box.current);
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
   * clears every enabled child (they follow one stagger step apart). `true` uses the label "모두 선택".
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
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [initial] = useState(() => valueProp ?? defaultValue);
  const [items, setItems] = useState<Item[]>([]);
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  const pending = useRef(false);
  const cascading = useRef(false);
  // How many children the running cascade has turned: each next one follows a little sooner (STAGGER_RATIO).
  const step = useRef(0);
  const text = useGroupText(label, description, error);
  const [root] = useShake<HTMLFieldSetElement>(hasContent(error));
  // A form reset puts each box back to how it was at mount (React doesn't keep `checked` in the attribute); the value
  // follows (a controlled group asks for it through onValueChange).
  useFormReset(root, () => {
    if (sameSet(value, initial)) return;
    pending.current = false;
    setShown(initial);
    setValue(initial);
  });

  // The children show `shown`. After select-all they catch up with `value` one at a time, each step a little shorter
  // than the last (a long list speeds up instead of crawling; each step renders before the next is scheduled), while the parent already shows where they are going. The data (`value`,
  // onValueChange) changes at once; any other change of `value` stops the cascade and syncs immediately.
  useEffect(() => {
    if (!sameSet(value, last.current)) {
      last.current = value;
      cascading.current = pending.current && !reducedMotion() && duration("--stagger") > 0;
      step.current = 0;
      pending.current = false;
    }
    const next = cascading.current && items.find((i) => shown.includes(i.value) !== value.includes(i.value));
    if (!next) {
      cascading.current = false;
      if (!sameSet(shown, value)) setShown(value);
      return;
    }
    const wait = duration("--stagger") * STAGGER_RATIO ** step.current++;
    const t = setTimeout(() => setShown((s) => (value.includes(next.value) ? [...s, next.value] : s.filter((x) => x !== next.value))), wait);
    return () => clearTimeout(t);
  }, [value, shown, items]);

  const register = useCallback((v: string, disabled: boolean) => {
    setItems((list) => (list.some((i) => i.value === v) ? list.map((i) => (i.value === v ? { value: v, disabled } : i)) : [...list, { value: v, disabled }]));
  }, []);
  const unregister = useCallback((v: string) => setItems((list) => list.filter((i) => i.value !== v)), []);
  const ctx = useMemo<GroupContext>(
    () => ({ name, shown, register, unregister, toggle: (v, on) => {
      const next = on ? [...value.filter((x) => x !== v), v] : value.filter((x) => x !== v);
      setShown(next); // in the same render as the value, so React never restores the old checked state for a frame
      setValue(next);
    } }),
    [name, shown, register, unregister, value, setValue],
  );

  const total = items.filter((i) => value.includes(i.value)).length;
  const all = items.length > 0 && total === items.length;
  const enabled = items.filter((i) => !i.disabled).map((i) => i.value);
  const toggleAll = () => {
    const allEnabledOn = enabled.every((v) => value.includes(v));
    pending.current = true;
    setValue(allEnabledOn ? value.filter((v) => !enabled.includes(v)) : [...value.filter((v) => !enabled.includes(v)), ...enabled]);
  };
  const shownCount = items.filter((i) => shown.includes(i.value)).length;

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
          label={selectAll === true ? "모두 선택" : selectAll}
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
