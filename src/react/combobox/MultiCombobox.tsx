import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { IconButton } from "../button/index.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { inlineStep } from "../internal/direction.js";
import { animateOnce, duration, easing, reducedMotion } from "../internal/motion.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import type { ComboboxMultipleProps } from "./Combobox.js";
import { optionText, useListbox, type ComboboxOption } from "./listbox.js";
import { CHEVRON, X, defaultFilter } from "./parts.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { comboboxMessages } from "./messages.js";

const NONE: string[] = [];
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * Combobox with `multiple`: the APG combobox over a multiselectable listbox. A pick (Enter or a click) toggles the
 * option, clears the typed text and keeps the list open on the picked option. The values sit in the box as chips with
 * TagInput's look and keys: Backspace in the empty input removes the last one, ← from the start of the input walks into
 * them (→ in a right-to-left page); on a chip ←/→, Home/End move, Backspace/Delete remove, Escape goes back. Chips pop
 * in and fade out while the others slide into place; past a few rows the box scrolls. A native form reset puts back
 * the values it mounted with (reported through onValueChange when controlled).
 */
export function MultiCombobox(props: ComboboxMultipleProps) {
  const m = useMessages(comboboxMessages);
  const {
    options, value: valueProp, defaultValue, onValueChange, inputValue, defaultInputValue = "", onInputChange,
    filter = defaultFilter, loading, loadingLabel = m.loading, emptyLabel = m.empty, statusLabel = m.status,
    openLabel = m.open, size = "md", open, defaultOpen, onOpenChange,
    removeLabel = m.remove, addedMessage = m.added, removedMessage = m.removed,
    listLabel = m.list, requiredMessage = m.required,
    multiple: _multiple, allowCustom: _custom, required, name, form, className, style, placeholder, onKeyDown, onBlur, onClick, ref, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl({ ...rest, required });
  const readOnly = !!rest.readOnly;
  const blocked = !!field.disabled || readOnly;
  // What a native form reset goes back to: the values it mounted with (a controlled one's too).
  const [initial] = useState(() => valueProp ?? defaultValue ?? NONE);
  const [values, setValues] = useControllable(valueProp, initial, onValueChange);
  // Labels of chosen options, so a chip keeps its text when the options change under it (async search).
  const known = useRef(new Map<string, string>());
  const labelOf = (v: string) => {
    const o = options.find((x) => x.value === v);
    if (o) known.current.set(v, optionText(o));
    return known.current.get(v) ?? v;
  };
  const [ownText, setOwnText] = useState(defaultInputValue);
  const text = inputValue ?? ownText;
  const setText = (t: string) => {
    setOwnText(t);
    onInputChange?.(t);
  };
  // Each announcement is a new node (keyed), so the same message twice is read twice.
  const [said, setSaid] = useState({ text: "", n: 0 });
  const say = (t: string) => setSaid((s) => ({ text: t, n: s.n + 1 }));
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const ghosts = useRef<HTMLUListElement>(null);
  const focusAfter = useRef<number | "input" | null>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const changed = useRef(false);
  const grew = useRef(false);
  // The chips the last commit showed: only a chip that wasn't there pops in (data-enter), so a page load or a
  // Suspense retry doesn't pop every chip (an effect-set "ready" flag can land before the first style pass).
  const lastChips = useRef<Set<string> | null>(null);
  useEffect(() => void (lastChips.current = new Set(values)));

  const chip = (v: string) => box.current?.querySelector<HTMLElement>(`.combobox-chips > [data-value="${CSS.escape(v)}"]`);
  const chips = () => [...(box.current?.querySelectorAll<HTMLElement>(".combobox-chips .tag-remove") ?? [])];
  // Where every chip stands now, so the layout effect can slide them from there after the change (FLIP).
  const snapshot = () => {
    if (reducedMotion() || !box.current) return;
    before.current = new Map([...box.current.querySelectorAll<HTMLElement>(".combobox-chips > .tag")].map((el) => [el.dataset.value!, el.getBoundingClientRect()]));
  };
  const update = (next: string[]) => {
    snapshot();
    changed.current = true;
    setValues(next);
  };

  const remove = (i: number, then: number | "input" | null) => {
    const v = values[i];
    const el = chip(v);
    // The removed chip fades out from where it stood, on a copy outside React's list.
    if (el && ghosts.current && !reducedMotion()) {
      const g = el.cloneNode(true) as HTMLElement;
      g.style.left = `${el.offsetLeft}px`;
      g.style.top = `${el.offsetTop}px`;
      ghosts.current.append(g);
      const a = g.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], { duration: duration("--dur-fast"), easing: easing("--ease-in"), fill: "forwards" });
      a.finished.then(() => g.remove(), () => g.remove());
    }
    focusAfter.current = then;
    update(values.filter((_, j) => j !== i));
    say(removedMessage(labelOf(v)));
  };

  // A pick toggles: a new value is added at the end, a chosen one removed. The typed text has done its job.
  const pick = (o: ComboboxOption) => {
    if (blocked) return;
    known.current.set(o.value, optionText(o));
    const i = values.indexOf(o.value);
    if (i >= 0) remove(i, null);
    else {
      grew.current = true;
      update([...values, o.value]);
      say(addedMessage(optionText(o)));
    }
    if (text) setText("");
  };

  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    if (was && box.current)
      for (const el of box.current.querySelectorAll<HTMLElement>(".combobox-chips > .tag")) {
        const r = was.get(el.dataset.value!);
        if (!r) continue;
        const now = el.getBoundingClientRect();
        const dx = r.left - now.left, dy = r.top - now.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)
          animateOnce(el, "flip", [{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: duration("--dur"), easing: easing("--ease-out") });
      }
    const f = focusAfter.current;
    focusAfter.current = null;
    if (f === "input") input.current?.focus();
    else if (f !== null) (chips()[f] ?? input.current)?.focus();
    // A box scrolled past its rows of chips shows the input (the last row) again after an add.
    if (grew.current) {
      grew.current = false;
      if (box.current && document.activeElement === input.current) box.current.scrollTop = box.current.scrollHeight;
    }
    // `required` is checked on the values, not on the (usually empty) text.
    input.current?.setCustomValidity(field.required && !values.length ? requiredMessage : "");
    // A change of values is an `input` on the form, so form-level listeners (a Field, a SaveBar) see it.
    if (changed.current) {
      changed.current = false;
      input.current?.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  useFormReset(input, () => {
    if (!sameList(values, initial)) update(initial);
    if (text) setText("");
  });

  const shown = filter && text ? options.filter((o) => filter(o, text)) : options;
  const lb = useListbox({
    options: shown,
    selected: (v) => values.includes(v),
    onPick: pick,
    autoActivate: true,
    multiple: true,
    loading,
    loadingLabel,
    emptyLabel,
    statusLabel,
    labelledBy: rest["aria-labelledby"] ?? ctx?.labelId,
    label: rest["aria-label"],
    open: blocked ? false : open,
    defaultOpen,
    onOpenChange,
  });
  useLayoutEffect(() => {
    if (lb.want && input.current && document.activeElement !== input.current) input.current.focus({ preventScroll: true });
  }, [lb.want]);

  const inputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || readOnly) return;
    lb.keyDown(e);
    // A key that ends a Hangul syllable belongs to the IME (Safari reports it as keyCode 229 instead of isComposing).
    if (e.defaultPrevented || e.nativeEvent.isComposing || e.keyCode === 229) return;
    const el = e.currentTarget;
    const atStart = el.selectionStart === 0 && el.selectionEnd === 0;
    if (e.key === "Enter" && lb.isOpen()) {
      e.preventDefault(); // nothing to pick: keep the form from submitting mid-search
    } else if (e.key === "Escape" && text) {
      e.preventDefault();
      setText("");
    } else if (e.key === "Backspace" && !text && values.length) {
      e.preventDefault();
      remove(values.length - 1, "input");
    } else if (inlineStep(e.key, el) < 0 && atStart && values.length) {
      // ← (→ in RTL, where the chips run right to left) walks back into the chips.
      e.preventDefault();
      chips().at(-1)?.focus();
    }
  };

  const chipKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = values.length - 1;
    const to = (j: number | "input") => {
      e.preventDefault();
      if (j === "input" || j > last) input.current?.focus();
      else chips()[Math.max(0, j)]?.focus();
    };
    const step = inlineStep(e.key, e.currentTarget); // ←/→ mirrored in RTL
    if (step) to(i + step);
    else if (e.key === "Home") to(0);
    else if (e.key === "End" || e.key === "Escape") to("input");
    else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      // Backspace lands on the chip before, Delete on the one after (the input past either end).
      remove(i, e.key === "Backspace" ? (i > 0 ? i - 1 : last > 0 ? 0 : "input") : i < last ? i : "input");
    }
  };

  const inputRef = useMergedRefs(input, ref);
  const boxRef = useMergedRefs(box, lb.anchor);
  return (
    <>
      <div
        ref={boxRef}
        className={cx("field-control field-box combobox combobox-multi", size === "sm" && "control-sm", className)}
        style={style}
        onMouseDown={(e) => {
          if ((e.target as Element).closest("input, button")) return;
          e.preventDefault();
          input.current?.focus();
        }}
      >
        {values.length > 0 && (
          <ul className="combobox-chips" aria-label={listLabel}>
            {values.map((v, i) => {
              const l = labelOf(v);
              return (
                <li key={v} className="tag" data-value={v} data-enter={(lastChips.current && !lastChips.current.has(v)) || undefined}>
                  <span className="tag-label">{l}</span>
                  <button
                    type="button"
                    className="tag-remove"
                    tabIndex={-1}
                    aria-label={removeLabel(l)}
                    title={removeLabel(l)}
                    disabled={blocked}
                    // A press keeps focus where it is, so a click doesn't pull focus off the input first.
                    onMouseDown={(e) => e.preventDefault()}
                    onKeyDown={(e) => chipKey(e, i)}
                    // A keyboard or assistive-technology click (no pointer) lands on the next chip; a pointer click on the input.
                    onClick={(e) => remove(i, e.detail === 0 && i < values.length - 1 ? i : "input")}
                  >
                    {X}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <input
          type="text"
          className="field-input"
          autoComplete="off"
          spellCheck={false}
          placeholder={values.length ? undefined : placeholder}
          {...rest}
          {...lb.inputProps}
          {...field}
          // In the form the values go to (a `form` attribute too), for its reset and the `required` check; it has no name.
          form={form}
          required={undefined}
          aria-required={field.required || undefined}
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            lb.reset();
            lb.show();
          }}
          onClick={(e) => {
            onClick?.(e);
            if (!e.defaultPrevented && !readOnly && !lb.isOpen()) lb.show();
          }}
          onKeyDown={inputKey}
          onBlur={(e) => {
            onBlur?.(e);
            lb.hide();
            // Text left behind is no value: cleared once focus leaves the box (not when it steps onto a chip).
            if (!readOnly && text && !box.current?.contains(e.relatedTarget as Node | null)) setText("");
          }}
        />
        <ul ref={ghosts} className="tag-ghosts" aria-hidden />
        <IconButton
          size="xs"
          className="combobox-toggle"
          label={openLabel}
          icon={CHEVRON}
          tabIndex={-1}
          disabled={blocked}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            input.current?.focus();
            if (lb.isOpen()) return lb.hide();
            lb.show();
          }}
        />
      </div>
      {name && values.map((v) => <input key={v} type="hidden" name={name} form={form} value={v} disabled={field.disabled} />)}
      {lb.panel}
      <span role="status" className="combobox-status"><span key={said.n}>{said.text}</span> {lb.status}</span>
    </>
  );
}
