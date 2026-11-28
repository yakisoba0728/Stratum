import { useId, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useAnchored } from "../popover/place.js";
import { useControllable } from "../internal/controllable.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { matchesTypeahead } from "../internal/typeahead.js";
import { useFieldContext, useFieldControl } from "./Field.js";

export interface SelectOption {
  value: string;
  label: ReactNode;
  /** What typeahead matches; defaults to the label when it is a string. */
  textValue?: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<ComponentProps<"button">, "value" | "defaultValue" | "onChange" | "children" | "type" | "name" | "form"> {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Submitted with the form under this name (a hidden input carries the value). */
  name?: string;
  form?: string;
  required?: boolean;
  /** The constraint message when `required` and nothing is chosen. */
  requiredMessage?: string;
  placeholder?: ReactNode;
  size?: "md" | "sm";
}

const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
);
const CHEVRON = (
  <svg className="menu-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
);
const textOf = (o: SelectOption) => o.textValue ?? (typeof o.label === "string" ? o.label : o.value);

/**
 * A select-only combobox (WAI-ARIA APG): a button in the field box and a listbox on a native popover. Focus stays on the
 * button (aria-activedescendant). ↑/↓ open and move, Home/End, Enter/Space choose, Escape closes; typing jumps (a lone
 * Hangul initial matches a label's first syllable). Closed, typing changes the value in place like a native select.
 */
export function Select({
  options, value: valueProp, defaultValue = "", onValueChange, name, form, required, requiredMessage = "항목을 선택하세요.", placeholder = "선택하세요",
  size = "md", className, onKeyDown, onKeyUp, onPointerDown, ref, ...rest
}: SelectProps) {
  const ctx = useFieldContext();
  const field = useFieldControl({ ...rest, required });
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [active, setActive] = useState<string | null>(null);
  // The highlight came from the keyboard: it adds the accent ring (as in Menu), since the hover tint alone barely shows.
  const [kbd, setKbd] = useState(false);
  const [initial] = useState(() => (valueProp !== undefined ? valueProp : defaultValue));
  const native = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const swapTo = useRef<string | null>(null);
  const announce = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;
  const uid = useId();
  const { id: listId, panelRef, triggerRef, openRef, triggerProps } = useAnchored("start", (open) => {
    typed.current.text = "";
    if (!open) setActive(null);
  });
  const buttonId = field.id ?? triggerProps.id;
  const valueId = `${uid}v`;
  const optionId = (i: number) => `${listId}-${i}`;
  const enabled = options.filter((o) => !o.disabled);

  // Registered before useAnchored's own listener (that one is added in an effect), so `place` measures the final width.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const before = (e: Event) => {
      typed.current.text = ""; // a new open (or close) starts a new typeahead
      if ((e as Event & { newState?: string }).newState !== "open" || !triggerRef.current) return;
      panel.style.minWidth = `${triggerRef.current.offsetWidth}px`;
      // WebKit doesn't focus a clicked button; the keys work on the trigger, so it must have focus.
      triggerRef.current.focus({ preventScroll: true });
      setActive(valueRef.current || null);
    };
    panel.addEventListener("beforetoggle", before);
    return () => panel.removeEventListener("beforetoggle", before);
  }, [panelRef, triggerRef]);

  useLayoutEffect(() => {
    const i = options.findIndex((o) => o.value === active);
    if (i >= 0) document.getElementById(optionId(i))?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  useLayoutEffect(() => {
    native.current?.setCustomValidity(field.required && !value ? requiredMessage : "");
    // A choice is an `input` on the form, so form-level listeners (a Field, a SaveBar) see it with the new value in place.
    if (announce.current) {
      announce.current = false;
      native.current?.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  // A form reset brings back the first value (a controlled select asks for it through onValueChange). The hidden input
  // alone would keep the current one: React keeps its value attribute equal to it.
  useFormReset(native, () => valueRef.current !== initial && setValue(initial));

  const show = () => {
    const panel = panelRef.current as (HTMLElement & { showPopover(o?: { source?: HTMLElement }): void }) | null;
    if (panel && triggerRef.current) panel.showPopover({ source: triggerRef.current });
  };
  const choose = (v: string | null) => {
    const o = options.find((x) => x.value === v);
    if (openRef.current) panelRef.current?.hidePopover();
    if (!o || o.disabled || o.value === value) return;
    swapTo.current = o.value;
    announce.current = true;
    setValue(o.value);
  };

  const keyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    const open = openRef.current;
    const at = enabled.findIndex((o) => o.value === (open ? active : value));
    const move = (i: number) => setActive(enabled[Math.max(0, Math.min(enabled.length - 1, i))]?.value ?? null);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setKbd(true);
      if (!open) return show();
      return move(at < 0 ? 0 : at + (e.key === "ArrowDown" ? 1 : -1));
    }
    if ((e.key === "Home" || e.key === "End") && open) {
      e.preventDefault();
      setKbd(true);
      return move(e.key === "Home" ? 0 : enabled.length - 1);
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setKbd(true);
      return open ? choose(active) : show();
    }
    if (e.key === "Tab" && open) return panelRef.current?.hidePopover();
    // Typeahead: letters typed within 600ms build a prefix; the search starts after the current option.
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = performance.now();
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const fits = (o: SelectOption) => matchesTypeahead(textOf(o), typed.current.text);
      const hit = enabled.find((o, i) => i > at && fits(o)) ?? enabled.find(fits);
      if (!hit) return;
      e.preventDefault();
      setKbd(true);
      if (open) setActive(hit.value);
      else choose(hit.value);
    }
  };

  const chosen = options.find((o) => o.value === value);
  const activeIndex = options.findIndex((o) => o.value === active);
  const setTrigger = useMergedRefs(triggerProps.ref, ref);
  return (
    <>
      <button
        {...triggerProps}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-labelledby={rest["aria-labelledby"] ?? (ctx?.labelId ? `${ctx.labelId} ${valueId}` : undefined)}
        aria-required={field.required || undefined}
        className={cx("field-control select", size === "sm" && "control-sm", className)}
        onKeyDown={keyDown}
        onPointerDown={(e) => { onPointerDown?.(e); setKbd(false); }}
        // Space activates a button on keyup; the keydown above already handled it.
        onKeyUp={(e) => { onKeyUp?.(e); if (e.key === " ") e.preventDefault(); }}
        {...rest}
        id={buttonId}
        ref={setTrigger}
        aria-describedby={field["aria-describedby"]}
        aria-invalid={field["aria-invalid"]}
        disabled={field.disabled}
      >
        <span key={value} id={valueId} className="select-value" data-placeholder={chosen ? undefined : ""} data-swap={swapTo.current === value && value ? "" : undefined}>
          {chosen ? chosen.label : placeholder}
        </span>
        {CHEVRON}
      </button>
      <input
        ref={native}
        className="select-native"
        tabIndex={-1}
        aria-hidden
        name={name}
        form={form}
        value={value}
        disabled={field.disabled}
        onChange={() => {}}
        onFocus={() => triggerRef.current?.focus()}
      />
      <div
        ref={panelRef}
        id={listId}
        popover="auto"
        role="listbox"
        aria-labelledby={ctx?.labelId ?? buttonId}
        className="menu select-list"
        data-kbd={kbd || undefined}
        onMouseDown={(e) => e.preventDefault()}
        onPointerMove={(e) => {
          const v = (e.target as Element).closest<HTMLElement>("[role=option]:not([aria-disabled=true])")?.dataset.value;
          if (v !== undefined && v !== active) setActive(v);
          setKbd(false);
        }}
        onClick={(e) => {
          const el = (e.target as Element).closest<HTMLElement>("[role=option]");
          if (el && el.getAttribute("aria-disabled") !== "true") choose(el.dataset.value ?? null);
        }}
      >
        {options.map((o, i) => (
          <div
            key={o.value}
            id={optionId(i)}
            role="option"
            aria-selected={o.value === value}
            aria-disabled={o.disabled || undefined}
            data-value={o.value}
            data-active={o.value === active ? "" : undefined}
            className="select-option"
          >
            <span className="select-option-label">{o.label}</span>
            {CHECK}
          </div>
        ))}
      </div>
    </>
  );
}
