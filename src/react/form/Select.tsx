import { useId, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useAnchored } from "../popover/place.js";
import { useControllable, useOpenState } from "../internal/controllable.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { matchesTypeahead } from "../internal/typeahead.js";
import { sectionsOf } from "../listbox/sections.js";
import { useFieldContext, useFieldControl } from "./Field.js";
import { selectMessages } from "./messages.js";

export interface SelectOption {
  value: string;
  label: ReactNode;
  /** What typeahead matches; defaults to the label when it is a string. */
  textValue?: string;
  disabled?: boolean;
  /** The heading it is listed under (as on Combobox): options of one group are listed together, groups in the order
   * they first appear, ungrouped options first. */
  group?: string;
  /** A second, quieter line under the label (in the list only; the trigger shows the label). */
  description?: ReactNode;
  /** A leading icon (an <svg>), in the list and on the trigger while chosen. */
  icon?: ReactNode;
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
  /** Controlled: the list shows while true; the parent updates it from onOpenChange. Never shown while disabled. */
  open?: boolean;
  /** Uncontrolled: open on first render. */
  defaultOpen?: boolean;
  /** Called when the user (or the browser: light dismiss, Escape) opens or closes the list, a choice included; not for
   * changes made through `open`. */
  onOpenChange?: (open: boolean) => void;
  /** The list is at least as wide as the trigger (default). false: it takes its content's width, which may be narrower.
   * Either way the panel gets the trigger's width as `--anchor-width`. */
  matchTriggerWidth?: boolean;
  /** The trigger is as wide as its widest option (like a native select), not the full width of its field. */
  fitContent?: boolean;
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
 * `open`/`defaultOpen`/`onOpenChange` work as on Popover; any open, the parent's included, focuses the button (where the
 * keys work), never the list.
 */
export function Select(props: SelectProps) {
  const m = useMessages(selectMessages);
  const {
    options, value: valueProp, defaultValue = "", onValueChange, name, form, required, requiredMessage = m.required, placeholder = m.placeholder,
    size = "md", open: openProp, defaultOpen = false, onOpenChange, matchTriggerWidth = true, fitContent, className, onKeyDown, onKeyUp, onPointerDown, ref, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl({ ...rest, required });
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  // Disabled holds the list closed as if `open={false}` were passed (a controlled `open` shows again once enabled; an
  // uncontrolled one stays closed). Every open and close reaches setOpen: controlled, it only asks and the panel follows
  // `open`; uncontrolled, the panel toggles as before and its toggle event reports here.
  const controlled = openProp !== undefined || !!field.disabled;
  const [open, setOpen] = useOpenState(field.disabled ? false : openProp, defaultOpen, onOpenChange);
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
  // The browser's own toggles (the button's popovertarget, light dismiss, Escape) come back through onOpenChange; one a
  // controlling parent refuses is undone.
  const { id: listId, panelRef, triggerRef, openRef, triggerProps } = useAnchored("start", (now) => {
    typed.current.text = "";
    if (!now) setActive(null);
  }, { open: controlled ? open : undefined, defaultOpen, onOpenChange: setOpen });
  const buttonId = field.id ?? triggerProps.id;
  const valueId = `${uid}v`;
  const optionId = (i: number) => `${listId}-${i}`;
  // Listed order (groups gathered): the keys, typeahead and ids follow it.
  const { ordered, sections } = sectionsOf(options);
  const enabled = ordered.filter((o) => !o.disabled);
  const chosen = options.find((o) => o.value === value);
  // What the form gets: like a native select, never a value the options don't hold (a dependent list that changed
  // under it shows the placeholder, so it submits nothing and a required one is unfilled).
  const sent = chosen ? value : "";
  const fit = useRef({ match: matchTriggerWidth });
  fit.current.match = matchTriggerWidth;

  // Registered before useAnchored's own listener (that one is added in an effect), so `place` measures the final width.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const before = (e: Event) => {
      typed.current.text = ""; // a new open (or close) starts a new typeahead
      if ((e as Event & { newState?: string }).newState !== "open" || !triggerRef.current) return;
      const w = `${triggerRef.current.offsetWidth}px`;
      panel.style.setProperty("--anchor-width", w);
      panel.style.minWidth = fit.current.match ? w : "";
      // WebKit doesn't focus a clicked button; the keys work on the trigger, so it must have focus.
      triggerRef.current.focus({ preventScroll: true });
      setActive(valueRef.current || null);
    };
    panel.addEventListener("beforetoggle", before);
    return () => panel.removeEventListener("beforetoggle", before);
  }, [panelRef, triggerRef]);

  useLayoutEffect(() => {
    const i = ordered.findIndex((o) => o.value === active);
    if (i >= 0) document.getElementById(optionId(i))?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  useLayoutEffect(() => {
    native.current?.setCustomValidity(field.required && !sent ? requiredMessage : "");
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
    if (controlled) return setOpen(true);
    const panel = panelRef.current as (HTMLElement & { showPopover(o?: { source?: HTMLElement }): void }) | null;
    if (panel && triggerRef.current) panel.showPopover({ source: triggerRef.current });
  };
  const hide = () => (controlled ? setOpen(false) : panelRef.current?.hidePopover());
  const choose = (v: string | null) => {
    const o = options.find((x) => x.value === v);
    if (openRef.current) hide();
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
    // A space that continues a typeahead is part of the text ("서울 특"), as APG has it, not a choice.
    const typing = e.key === " " && typed.current.text !== "" && performance.now() - typed.current.at < 600;
    if (e.key === "Enter" || (e.key === " " && !typing)) {
      e.preventDefault();
      setKbd(true);
      return open ? choose(active) : show();
    }
    if (e.key === "Tab" && open) return hide();
    // Typeahead: letters typed within 600ms build a prefix; the search starts after the current option.
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const now = performance.now();
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const fits = (o: SelectOption) => matchesTypeahead(textOf(o), typed.current.text);
      const hit = enabled.find((o, i) => i > at && fits(o)) ?? enabled.find(fits);
      if (typing) e.preventDefault();
      if (!hit) return;
      e.preventDefault();
      setKbd(true);
      if (open) setActive(hit.value);
      else choose(hit.value);
    }
  };

  const activeIndex = ordered.findIndex((o) => o.value === active);
  const setTrigger = useMergedRefs(triggerProps.ref, ref);
  const valueSpan = (
    <span key={value} id={valueId} className="select-value" data-placeholder={chosen ? undefined : ""} data-swap={swapTo.current === value && value ? "" : undefined}>
      {chosen ? <>{chosen.icon}{chosen.label}</> : placeholder}
    </span>
  );
  const option = (o: SelectOption, i: number) => (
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
      {o.icon != null && <span className="select-option-icon">{o.icon}</span>}
      {o.description != null ? (
        <span className="select-option-label" data-described="">
          <span>{o.label}</span>
          {/* The space keeps the name "서울 기본 지역", not "서울기본 지역" (the grid drops it from the layout). The name
              holds the description too: one narrower than the visible text fails WCAG 2.5.3, as in Combobox. */}
          {" "}
          <span className="select-option-description">{o.description}</span>
        </span>
      ) : (
        <span className="select-option-label">{o.label}</span>
      )}
      {CHECK}
    </div>
  );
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
        className={cx("field-control select", size === "sm" && "control-sm", fitContent && "select-fit", className)}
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
        {fitContent ? (
          // Every label stacked in one grid cell, unseen: the trigger keeps the widest one's width whatever is chosen.
          <span className="select-fit-box">
            {valueSpan}
            {[{ value: "", label: placeholder, icon: undefined }, ...options].map((o) => (
              <span key={`fit:${o.value}`} className="select-fit-size" aria-hidden>{o.icon}{o.label}</span>
            ))}
          </span>
        ) : valueSpan}
        {CHEVRON}
      </button>
      <input
        ref={native}
        className="select-native"
        tabIndex={-1}
        aria-hidden
        name={name}
        form={form}
        value={sent}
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
        {sections.map((sec, k) => {
          const items = sec.items.map(({ option: o, index }) => option(o, index));
          if (sec.group == null) return items;
          // A heading names its group and stays in view while the group's options scroll under it.
          return (
            <div key={`g:${sec.group}`} role="group" aria-labelledby={`${listId}-g${k}`} className="select-group">
              <div id={`${listId}-g${k}`} role="presentation" className="select-group-label">{sec.group}</div>
              {items}
            </div>
          );
        })}
      </div>
    </>
  );
}
