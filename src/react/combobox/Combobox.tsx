import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { IconButton } from "../button/index.js";
import { useFieldContext, useFieldControl } from "../form/Field.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { useMergedRefs } from "../internal/refs.js";
import { useFormReset } from "../internal/reset.js";
import { optionText, useListbox, type ComboboxOption } from "./listbox.js";
import { MultiCombobox } from "./MultiCombobox.js";
import { CHEVRON, defaultFilter } from "./parts.js";
import { comboboxMessages } from "./messages.js";

export type { ComboboxOption } from "./listbox.js";

/** What single and multiple selection share. */
export interface ComboboxBaseProps extends Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "size" | "type" | "children" | "prefix" | "multiple"> {
  /** The options; give them a `group` to list them under its heading. */
  options: ComboboxOption[];
  /** The text in the box. Controlled for async search: load options from onInputChange and pass `filter={false}`. */
  inputValue?: string;
  defaultInputValue?: string;
  onInputChange?: (text: string) => void;
  /** Which options answer the typed text. Defaults to a substring match with Hangul initials; false shows `options` as given. */
  filter?: ((option: ComboboxOption, query: string) => boolean) | false;
  /** Options are being fetched: a spinner row, and the listbox is busy. */
  loading?: boolean;
  loadingLabel?: ReactNode;
  emptyLabel?: ReactNode;
  /** The polite announcement of the result count. */
  statusLabel?: (count: number) => string;
  /** Name of the chevron button that opens the list. */
  openLabel?: string;
  size?: "md" | "sm";
  /** Controlled: the list shows while true (and there is something to show); the parent updates it from
   * onOpenChange. Never shown while disabled or readOnly. */
  open?: boolean;
  /** Uncontrolled: open on first render. */
  defaultOpen?: boolean;
  /** Called when the user opens or closes the list (typing, the arrows, Alt+↓, the chevron, a pick, Escape, Tab,
   * leaving the field), and when nothing is left to show; not for changes made through `open`. */
  onOpenChange?: (open: boolean) => void;
}

/** One value (the default). */
export interface ComboboxSingleProps extends ComboboxBaseProps {
  multiple?: false;
  /** The chosen option's value (or, with `allowCustom`, the typed text); null when empty. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  /** Accept text that matches no option: Enter or leaving the field makes it the value. */
  allowCustom?: boolean;
}

/** Several values, shown as removable chips in the box; the list stays open after each pick. */
export interface ComboboxMultipleProps extends ComboboxBaseProps {
  multiple: true;
  /** The chosen options' values, in the order they were picked. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Free text is TagInput's job: a multiple Combobox only takes its options. */
  allowCustom?: never;
  /** Name of each chip's remove button. */
  removeLabel?: (label: string) => string;
  /** Polite announcements of a pick and a removal. */
  addedMessage?: (label: string) => string;
  removedMessage?: (label: string) => string;
  /** Name of the chip list. */
  listLabel?: string;
  /** Why the field is invalid while `required` and nothing is chosen. */
  requiredMessage?: string;
}

export type ComboboxProps = ComboboxSingleProps | ComboboxMultipleProps;

/**
 * A text box that filters a list as you type and picks one value (WAI-ARIA APG combobox, list autocomplete). Focus
 * stays in the input; ↓/↑ open and move, Home/End jump once in the list, Enter picks, Escape closes (then clears),
 * Alt+↓ opens. Lone Hangul consonants match by initial. Options with a `group` are listed under its heading. `name`
 * submits the value through a hidden input; a native form reset puts back the value it mounted with and its text. `readOnly` shows the value but neither opens the list nor clears it.
 * `open`/`defaultOpen`/`onOpenChange` control the list; an open from the parent focuses the input (as the chevron
 * does), never the list.
 *
 * `multiple` picks several: each pick toggles an option, clears the text and leaves the list open (the listbox is
 * multiselectable, chosen options checked); the values show as chips in the box, removed with their × or Backspace in
 * the empty input. `name` submits one hidden input per value.
 */
export function Combobox(props: ComboboxProps) {
  return props.multiple ? <MultiCombobox {...props} /> : <SingleCombobox {...props} />;
}

function SingleCombobox(props: ComboboxSingleProps) {
  const m = useMessages(comboboxMessages);
  const {
    options, value: valueProp, defaultValue = null, onValueChange, inputValue, defaultInputValue, onInputChange,
    filter = defaultFilter, loading, loadingLabel = m.loading, emptyLabel = m.empty, statusLabel = m.status,
    allowCustom, openLabel = m.open, size = "md", open, defaultOpen, onOpenChange, name, form, className, style, placeholder, onKeyDown, onBlur, onClick, ref,
    multiple: _single, ...rest
  } = props;
  const ctx = useFieldContext();
  const field = useFieldControl(rest);
  const input = useRef<HTMLInputElement>(null);
  const inputRef = useMergedRefs(input, ref);
  const announce = useRef(false);
  const readOnly = !!rest.readOnly;
  const blocked = !!field.disabled || readOnly;
  // What a native form reset goes back to: the value it mounted with (a controlled one's too).
  const [initial] = useState(() => (valueProp !== undefined ? valueProp : defaultValue));
  const [value, setValue] = useControllable(valueProp, initial, onValueChange);
  // Labels of chosen options, so the text survives options that change under it (async search).
  const known = useRef(new Map<string, string>());
  const labelOf = (v: string | null) => {
    if (v == null) return "";
    const o = options.find((x) => x.value === v);
    if (o) known.current.set(v, optionText(o));
    return known.current.get(v) ?? v;
  };
  const [ownText, setOwnText] = useState(() => defaultInputValue ?? labelOf(value));
  const text = inputValue ?? ownText;
  const setText = (t: string) => {
    setOwnText(t);
    onInputChange?.(t);
  };
  // Filtering starts with typing; opening on a chosen value shows every option, not just the one that matches its label.
  const [typed, setTyped] = useState(false);
  // A value changed from outside replaces the text; so does its label arriving after it (options loaded later), unless
  // the text was typed over.
  const label = labelOf(value);
  const [seen, setSeen] = useState({ value, label });
  if (value !== seen.value || label !== seen.label) {
    setSeen({ value, label });
    if (value !== seen.value || (!typed && ownText === seen.label)) setOwnText(label);
  }
  // A change made here (a pick, a clear, the text put back) is an `input` on the form, so form-level listeners (a Field,
  // a SaveBar) see it with the new value in place; typing sends its own.
  useLayoutEffect(() => {
    if (!announce.current) return;
    announce.current = false;
    input.current?.dispatchEvent(new Event("input", { bubbles: true }));
  });

  const shown = filter && typed ? options.filter((o) => filter(o, text)) : options;
  const commit = (v: string | null, label = labelOf(v)) => {
    setTyped(false);
    if (v !== value || label !== text) announce.current = true;
    if (v !== value) setValue(v);
    if (label !== text) setText(label);
  };
  // A native form reset puts back the first value and its text (onValueChange and onInputChange say so when controlled).
  useFormReset(input, () => commit(initial, defaultInputValue ?? labelOf(initial)));
  const lb = useListbox({
    options: shown,
    selected: (v) => v === value,
    onPick: (o) => {
      known.current.set(o.value, optionText(o));
      commit(o.value, optionText(o));
      lb.hide();
    },
    // Only typed text makes the first match the one Enter takes: a list opened by a click, the chevron or the parent (or
    // text cleared away) highlights nothing, so Enter keeps the value (or clears it) instead of swapping in the first.
    autoActivate: !allowCustom && typed && !!text.trim(),
    loading,
    loadingLabel,
    emptyLabel,
    statusLabel,
    labelledBy: rest["aria-labelledby"] ?? ctx?.labelId,
    label: rest["aria-label"],
    // Disabled or readOnly holds it closed as if `open={false}` were passed: a controlled `open` shows again once
    // allowed, an uncontrolled one stays closed.
    open: blocked ? false : open,
    defaultOpen,
    onOpenChange,
  });
  // The user's own opens all start in the input; one from the parent brings focus there too (as the chevron does), so
  // the keys, Escape and leaving the field work on it. Never into the list.
  useLayoutEffect(() => {
    if (lb.want && input.current && document.activeElement !== input.current) input.current.focus({ preventScroll: true });
  }, [lb.want]);
  // Text that is not an option: kept as the value with allowCustom, else put back (or cleared when emptied).
  const settle = () => {
    const t = text.trim();
    if (!t) commit(null, "");
    else if (allowCustom) commit(options.find((o) => optionText(o) === t)?.value ?? t, t);
    else commit(value);
  };

  return (
    <>
      <div
        ref={lb.anchor}
        className={cx("field-control field-box combobox", size === "sm" && "control-sm", className)}
        style={style}
        onMouseDown={(e) => {
          if ((e.target as Element).closest("input, button")) return;
          e.preventDefault();
          input.current?.focus();
        }}
      >
        <input
          type="text"
          className="field-input"
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          {...rest}
          {...lb.inputProps}
          {...field}
          // In the form the value goes to (a `form` attribute too), for its reset; it has no name.
          form={form}
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setTyped(true);
            lb.reset();
            lb.show();
          }}
          onClick={(e) => {
            onClick?.(e);
            if (!e.defaultPrevented && !readOnly && !lb.isOpen()) lb.show();
          }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.defaultPrevented || readOnly) return;
            lb.keyDown(e);
            // A key that ends a Hangul syllable belongs to the IME (Safari reports it as keyCode 229 instead of isComposing).
            if (e.defaultPrevented || e.nativeEvent.isComposing || e.keyCode === 229) return;
            if (e.key === "Enter" && (allowCustom || lb.isOpen())) {
              // Free text (or nothing to pick): take what is typed and keep the form from submitting mid-search.
              e.preventDefault();
              settle();
              lb.hide();
            } else if (e.key === "Escape" && (text || value != null)) {
              e.preventDefault();
              commit(null, "");
            }
          }}
          onBlur={(e) => {
            onBlur?.(e);
            lb.hide();
            if (!readOnly) settle();
          }}
        />
        <IconButton
          size="xs"
          className="combobox-toggle"
          label={openLabel}
          icon={CHEVRON}
          tabIndex={-1}
          disabled={field.disabled || readOnly}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            input.current?.focus();
            if (lb.isOpen()) return lb.hide();
            setTyped(false);
            lb.show();
          }}
        />
      </div>
      {name && <input type="hidden" name={name} form={form} value={value ?? ""} disabled={field.disabled} />}
      {lb.panel}
      <span role="status" className="combobox-status">{lb.status}</span>
    </>
  );
}
