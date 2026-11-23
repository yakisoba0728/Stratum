import { createContext, useContext, useId, type ComponentProps, type KeyboardEvent } from "react";
import { cx } from "../internal/cx.js";
import { useControllable } from "../internal/controllable.js";

interface AccordionContextValue {
  open: string[];
  toggle: (value: string) => void;
}
const AccordionContext = createContext<AccordionContextValue | null>(null);

interface ItemContextValue {
  open: boolean;
  disabled?: boolean;
  toggle: () => void;
  triggerId: string;
  panelId: string;
}
const ItemContext = createContext<ItemContextValue | null>(null);
const useItem = (part: string) => {
  const ctx = useContext(ItemContext);
  if (!ctx) throw new Error(`<${part}> must be inside <Accordion.Item> or <Disclosure>`);
  return ctx;
};

/** ↑/↓/Home/End between this accordion's enabled headers (not those of an accordion or disclosure inside a panel). */
function moveFocus(root: HTMLElement, e: KeyboardEvent) {
  const live = [...root.querySelectorAll<HTMLButtonElement>(".accordion-trigger:not(:disabled)")].filter((t) => t.parentElement!.closest(".accordion, .accordion-panel") === root);
  const at = live.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) return;
  const to = ({ ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: live.length - 1 } as Record<string, number>)[e.key];
  if (to === undefined) return;
  e.preventDefault();
  live[(to + live.length) % live.length].focus();
}

export interface AccordionProps extends Omit<ComponentProps<"div">, "defaultValue" | "onChange"> {
  /** Several items open at once. Otherwise opening one closes the others. */
  multiple?: boolean;
  /** Open item values (one at most unless `multiple`). */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
}

function AccordionRoot({ multiple, value, defaultValue = [], onValueChange, className, onKeyDown, ...rest }: AccordionProps) {
  const [open, setOpen] = useControllable(value, defaultValue, onValueChange);
  const toggle = (v: string) => setOpen(open.includes(v) ? open.filter((o) => o !== v) : multiple ? [...open, v] : [v]);
  return (
    <AccordionContext value={{ open, toggle }}>
      <div
        className={cx("accordion", className)}
        onKeyDown={(e) => { onKeyDown?.(e); if (!e.defaultPrevented) moveFocus(e.currentTarget, e); }}
        {...rest}
      />
    </AccordionContext>
  );
}

export interface AccordionItemProps extends ComponentProps<"div"> {
  /** Identifies the item inside an Accordion. Not needed for a standalone Disclosure. */
  value?: string;
  disabled?: boolean;
  /** Standalone (Disclosure) only; inside an Accordion the root holds the state. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** One header + panel. Inside <Accordion> the root decides what is open; on its own it is a disclosure with its own state. */
function AccordionItem({ value, disabled, open: openProp, defaultOpen = false, onOpenChange, className, ...rest }: AccordionItemProps) {
  const root = useContext(AccordionContext);
  const [own, setOwn] = useControllable(openProp, defaultOpen, onOpenChange);
  const id = useId();
  const key = value ?? id;
  const open = root ? root.open.includes(key) : own;
  const toggle = () => (root ? root.toggle(key) : setOwn(!own));
  return (
    <ItemContext value={{ open, disabled, toggle, triggerId: `${id}trigger`, panelId: `${id}panel` }}>
      <div className={cx("accordion-item", className)} data-state={open ? "open" : "closed"} data-disabled={disabled || undefined} {...rest} />
    </ItemContext>
  );
}

export interface AccordionTriggerProps extends ComponentProps<"button"> {
  /** The heading level that wraps the button (APG accordion pattern). */
  level?: 1 | 2 | 3 | 4 | 5 | 6;
}

const Chevron = () => (
  <svg className="accordion-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

function AccordionTrigger({ level = 3, className, children, onClick, ...rest }: AccordionTriggerProps) {
  const item = useItem("Accordion.Trigger");
  const H = `h${level}` as const;
  return (
    <H className="accordion-header">
      <button
        type="button"
        id={item.triggerId}
        aria-expanded={item.open}
        aria-controls={item.panelId}
        disabled={item.disabled}
        className={cx("accordion-trigger", className)}
        onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) item.toggle(); }}
        {...rest}
      >
        <span className="accordion-title">{children}</span>
        <Chevron />
      </button>
    </H>
  );
}

/**
 * The panel. Stays mounted; CSS eases its row from 0fr to 1fr, so a toggle mid-flight turns around from where it is.
 * Closed, it is visibility:hidden (out of the tab order and the accessibility tree).
 */
function AccordionContent({ className, children, ...rest }: ComponentProps<"div">) {
  const item = useItem("Accordion.Content");
  return (
    <div id={item.panelId} role="region" aria-labelledby={item.triggerId} className="accordion-panel">
      <div className="accordion-inner">
        {/* A Disclosure or Accordion inside a panel holds its own state, not this one's. */}
        <div className={cx("accordion-body", className)} {...rest}><AccordionContext value={null}>{children}</AccordionContext></div>
      </div>
    </div>
  );
}

export const Accordion = Object.assign(AccordionRoot, { Item: AccordionItem, Trigger: AccordionTrigger, Content: AccordionContent });
/** A single show/hide section: the same parts as an accordion item, holding its own open state. */
export const Disclosure = Object.assign(AccordionItem, { Trigger: AccordionTrigger, Content: AccordionContent });
// Disclosure's parts are AccordionTrigger and AccordionContent.
export { AccordionItem, AccordionTrigger, AccordionContent };
