import { Children, createContext, isValidElement, useContext, useLayoutEffect, useMemo, useRef, type ComponentProps, type ReactNode } from "react";
import { Badge } from "../badge/index.js";
import { SegmentedControl } from "../tabs/index.js";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { animateOnce, duration, easing } from "../internal/motion.js";
import { pricingTableMessages } from "./messages.js";

export interface BillingOption {
  value: string;
  /** The switch's label for it ("연간 (2개월 무료)"). */
  label: ReactNode;
  /** The period shown after a price that changes with the billing ("/월"); a plan's own `period` wins. */
  period?: ReactNode;
}

/** A price or period: one value, or one per billing option (`{ monthly: "₩12,000", yearly: "₩120,000" }`). */
export type PlanValue = ReactNode | { [billing: string]: ReactNode };

interface PricingContextValue {
  billing: string;
  options: BillingOption[];
}
const PricingContext = createContext<PricingContextValue | null>(null);

const isMap = (v: PlanValue): v is { [billing: string]: ReactNode } =>
  typeof v === "object" && v !== null && !isValidElement(v) && !Array.isArray(v) && !(Symbol.iterator in v) && !("then" in v);

export interface PricingTableProps extends Omit<ComponentProps<"div">, "children"> {
  /** The plans (PricingTable.Plan). */
  children: ReactNode;
  /** The billing period the prices show (controlled); otherwise it starts at `defaultBilling`, or the first option. */
  billing?: string;
  defaultBilling?: string;
  onBillingChange?: (billing: string) => void;
  /** The billing switch's options. Default monthly ("월간", "/월" / "Monthly", "/mo") and yearly ("연간", "/년" /
   * "Yearly", "/yr"). */
  billingOptions?: BillingOption[];
  /** Show the billing switch (a SegmentedControl). Default: when `billing`, `defaultBilling`, `onBillingChange` or
   * `billingOptions` is given. */
  billingSwitch?: boolean;
  /** Name of the billing switch. */
  billingLabel?: string;
}

/**
 * Plans side by side: a list (`ul.pricing-plans`) of PricingTable.Plan cards, with an optional monthly/yearly
 * SegmentedControl above that switches every plan's price. Columns as many as fit (each at least 260px wide).
 */
function PricingTableRoot(props: PricingTableProps) {
  const m = useMessages(pricingTableMessages);
  const { children, billing: billingProp, defaultBilling, onBillingChange, billingOptions, billingSwitch, billingLabel = m.billing, className, ...rest } = props;
  const defaults = useMemo<BillingOption[]>(
    () => [{ value: "monthly", label: m.monthly, period: m.perMonth }, { value: "yearly", label: m.yearly, period: m.perYear }],
    [m.monthly, m.perMonth, m.yearly, m.perYear],
  );
  const options = billingOptions ?? defaults;
  const [billing, setBilling] = useControllable(billingProp, defaultBilling ?? options[0]?.value ?? "", onBillingChange);
  const showSwitch = billingSwitch ?? (billingProp !== undefined || defaultBilling !== undefined || !!onBillingChange || !!billingOptions);
  return (
    <div className={cx("pricing", className)} {...rest}>
      {showSwitch && (
        <div className="pricing-billing">
          <SegmentedControl aria-label={billingLabel} options={options.map(({ value, label }) => ({ value, label }))} value={billing} onValueChange={setBilling} />
        </div>
      )}
      <ul role="list" className="pricing-plans">
        <PricingContext value={{ billing, options }}>{children}</PricingContext>
      </ul>
    </div>
  );
}

export interface PlanFeature {
  label: ReactNode;
  /** Whether the plan has it. Default true; an excluded one is drawn dimmed with a dash and read as "제외: …" /
   * "Not included: …". */
  included?: boolean;
}

export interface PlanProps extends Omit<ComponentProps<"li">, "title"> {
  name: ReactNode;
  /** The price: one value, or one per billing option. */
  price: PlanValue;
  /** After the price ("/월"): one value, or one per billing option. Default: the billing option's `period` when the price
   * changes with the billing, else none. */
  period?: PlanValue;
  description?: ReactNode;
  /** What the plan has (a string, or `{ label, included }`). */
  features?: (string | PlanFeature)[];
  /** The plan to pick: an accent edge, a lift, and the badge. */
  highlighted?: boolean;
  /** The highlighted plan's badge. Default "추천" / "Recommended"; `false` hides it. Shown on any plan that sets it. */
  badge?: ReactNode;
  /** The call to action under the price, usually a Button (with `href`); it takes the card's full width. */
  cta?: ReactNode;
  /** Heading level of the plan name. Default 3. */
  level?: 2 | 3 | 4 | 5 | 6;
  /** Read before an excluded feature. */
  excludedLabel?: string;
  /** Anything else (a note, a link) at the card's foot, under the features: one box (`.plan-extra`), its parts 8px
   * apart. */
  children?: ReactNode;
}

const Check = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
);
const Dash = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" aria-hidden><path d="M6 12h12" /></svg>
);

/** One plan: name (and badge), description, price and period, the call to action, and its features. */
function Plan(props: PlanProps) {
  const m = useMessages(pricingTableMessages);
  const { name, price, period, description, features, highlighted, badge, cta, level = 3, excludedLabel = m.excluded, className, children, ...rest } = props;
  const ctx = useContext(PricingContext);
  const billing = ctx?.billing ?? (isMap(price) ? Object.keys(price)[0] : undefined) ?? "";
  const pick = (v: PlanValue) => (isMap(v) ? v[billing] : v);
  const shownPrice = pick(price);
  const shownPeriod = period !== undefined ? pick(period) : isMap(price) ? ctx?.options.find((o) => o.value === billing)?.period : undefined;
  const shownBadge = badge === undefined ? (highlighted ? m.recommended : null) : badge;
  const H = `h${level}` as const;

  // A price that changes with the billing rises into place (a quick second switch starts over: the number changed again).
  const amount = useRef<HTMLSpanElement>(null);
  const last = useRef(billing);
  useLayoutEffect(() => {
    if (last.current === billing) return;
    last.current = billing;
    if (!isMap(price) || !amount.current) return;
    const rise = getComputedStyle(amount.current).getPropertyValue("--rise").trim() || "0px";
    animateOnce(amount.current, "price", [{ opacity: 0, translate: `0 ${rise}` }, { opacity: 1, translate: "0 0" }], { duration: duration("--dur-slow"), easing: easing("--ease-out") });
  }, [billing, price]);

  return (
    <li className={cx("plan", className)} data-highlighted={highlighted ? "" : undefined} {...rest}>
      <div className="plan-header">
        <H className="plan-name">{name}</H>
        {shownBadge !== null && shownBadge !== false && <Badge tone="accent" className="plan-badge">{shownBadge}</Badge>}
      </div>
      {description !== undefined && <p className="plan-description">{description}</p>}
      <p className="plan-price">
        <span ref={amount} className="plan-amount">{shownPrice}</span>
        {shownPeriod !== undefined && shownPeriod !== null && <span className="plan-period">{shownPeriod}</span>}
      </p>
      {cta !== undefined && <div className="plan-cta">{cta}</div>}
      {features && features.length > 0 && (
        <ul role="list" className="plan-features">
          {features.map((f, i) => {
            const { label, included = true } = typeof f === "string" ? { label: f } : f;
            return (
              <li key={i} className="plan-feature" data-included={included ? undefined : "false"}>
                {included ? <Check /> : <Dash />}
                <span>{!included && <span className="sr-only">{excludedLabel}: </span>}{label}</span>
              </li>
            );
          })}
        </ul>
      )}
      {/* Anything else goes in one box, the card's last row: as separate items, a second one opened a column of its
          own beside the rest of the card. */}
      {Children.toArray(children).length > 0 && <div className="plan-extra">{children}</div>}
    </li>
  );
}

export const PricingTable = Object.assign(PricingTableRoot, { Plan });
export { Plan as PricingPlan };
