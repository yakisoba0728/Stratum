import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { useControllable } from "../internal/controllable.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import { stepperMessages } from "./messages.js";

export type StepperStatus = "complete" | "current" | "upcoming" | "error";

export interface StepperStep {
  title: ReactNode;
  description?: ReactNode;
  /**
   * Overrides the status that follows from the stepper's value (before it: complete, at it: current, after it:
   * upcoming). "error" marks a step that needs attention; the current step stays current (`aria-current`) either way.
   */
  status?: "complete" | "upcoming" | "error";
  /** Never clickable. */
  disabled?: boolean;
  /** A stable key for the step (defaults to its index). */
  id?: string;
}

export interface StepperProps extends Omit<ComponentProps<"div">, "children" | "defaultValue"> {
  steps: StepperStep[];
  /** Index of the current step. `steps.length` means every step is complete. */
  value?: number;
  defaultValue?: number;
  /**
   * Makes steps clickable (as buttons) and is called with the index of the one pressed. Without it the stepper only
   * shows where the user is.
   */
  onValueChange?: (index: number) => void;
  orientation?: "horizontal" | "vertical";
  /**
   * Linear (default): only steps already reached can be pressed (going back, or forward again to where the user had
   * got to). Non-linear: any step that isn't disabled.
   */
  linear?: boolean;
  /** Accessible name of the list of steps. */
  label?: string;
  /** Words read after each step's title: its status. "" reads nothing for that status. */
  statusLabels?: Partial<Record<StepperStatus, string>>;
  /** The compact summary's position text (a horizontal stepper narrower than 520px shows only that and a bar). */
  summaryLabel?: (step: number, total: number) => string;
}

const check = (enter: boolean) => <svg className="stepper-check" data-enter={enter || undefined} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12.5 4.5 4.5L19 7.5" pathLength="1" /></svg>;
const ALERT = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden><path d="M12 7v6M12 17h.01" /></svg>;

/**
 * Where the user is in a sequence of steps: an ordered list, the current step marked `aria-current="step"`, each step's
 * status read out as a word after its title. The line between two steps fills as the first one completes (the lines
 * fill one after another when several complete at once, and empty faster going back); a completed step's tick draws
 * itself. With `onValueChange`, steps the user may go to are buttons. A horizontal stepper narrower than 520px (its own
 * width: a container query) collapses to a line of text ("단계 2/4 · 결제 정보") over a bar.
 */
export function Stepper(props: StepperProps) {
  const m = useMessages(stepperMessages);
  const {
    steps, value: valueProp, defaultValue = 0, onValueChange, orientation = "horizontal", linear = true, label = m.label,
    statusLabels, summaryLabel = m.summary, className, ...rest
  } = props;
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const total = steps.length;
  // The current step is already announced by aria-current="step"; a word there too would be read twice (statusLabels.current adds one).
  const labels: Record<StepperStatus, string> = { complete: m.complete, current: "", upcoming: "", error: m.error, ...statusLabels };
  // The furthest step reached: in linear mode the user may go back and then forward again up to it.
  const [reached, setReached] = useState(value);
  if (value > reached) setReached(value);
  // The value the lines last showed: lines that change together fill (or empty) in order, starting from it.
  const shown = useRef(value);
  const from = shown.current;
  useEffect(() => void (shown.current = value), [value]);
  const statusOf = (i: number): StepperStatus => (i === value ? (steps[i]?.status === "error" ? "error" : "current") : steps[i]?.status ?? (i < value ? "complete" : "upcoming"));
  // A tick that appears in a later render draws itself (@starting-style on [data-enter]); the first render's don't.
  // Marked from what the last commit showed, not a "ready" flag from a mount effect: React may run that effect before
  // the browser first styles the ticks, and then every tick would draw on page load.
  const ticked = useRef<boolean[] | null>(null);
  const hadTick = ticked.current;
  const ticks = steps.map((_, i) => statusOf(i) === "complete");
  useLayoutEffect(() => void (ticked.current = ticks));
  const at = Math.min(value, total - 1);
  const current = steps[at];

  return (
    <div className={cx("stepper", className)} data-orientation={orientation} {...rest}>
      <ol className="stepper-list" aria-label={label}>
        {steps.map((step, i) => {
          const status = statusOf(i);
          const isCurrent = i === value;
          const pressable = !!onValueChange && !step.disabled && !isCurrent && (!linear || i <= reached || step.status === "complete");
          const words = [isCurrent && labels.current, status !== "current" && labels[status]].filter(Boolean).join(", ");
          const inner = (
            <>
              <span className="stepper-indicator" aria-hidden="true">
                {status === "complete" ? check(!!hadTick && !hadTick[i]) : status === "error" ? ALERT : i + 1}
              </span>
              <span className="stepper-text">
                <span className="stepper-title">
                  {step.title}
                  {words && <span className="stepper-status">, {words}</span>}
                </span>
                {/* The space keeps title and description apart in the button name (a grid ignores it in layout). */}
                {step.description != null && <>{" "}<span className="stepper-description">{step.description}</span></>}
              </span>
            </>
          );
          // The line after step i fills when step i is behind the current one.
          const filled = i < value;
          const changing = filled !== i < from;
          // Forward: from the old value on. Back: from the last line that changes (a value past the end has no line).
          const order = changing ? (value > from ? i - from : Math.min(from, total - 1) - 1 - i) : 0;
          return (
            <li key={step.id ?? i} className="stepper-item" data-status={status} aria-current={isCurrent ? "step" : undefined}>
              {pressable ? (
                // Named by its content (title, status word, description): an aria-labelledby that left out visible text
                // would fail WCAG 2.5.3 (label in name).
                <button type="button" className="stepper-step" onClick={() => setValue(i)}>{inner}</button>
              ) : (
                <div className="stepper-step" data-disabled={step.disabled || undefined}>{inner}</div>
              )}
              {i < total - 1 && <span className="stepper-connector" data-filled={filled || undefined} style={{ "--stepper-order": order } as CSSProperties} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
      {total > 0 && (
        <div className="stepper-summary" data-status={statusOf(at)}>
          <p className="stepper-summary-text">
            <span className="stepper-summary-count">{summaryLabel(at + 1, total)}</span>
            {" · "}
            <span className="stepper-summary-title">{current?.title}</span>
            {statusOf(at) === "error" && labels.error && <span className="stepper-status">, {labels.error}</span>}
          </p>
          <div className="progress stepper-summary-bar" aria-hidden="true" style={{ "--progress": value >= total ? 1 : (at + 1) / total } as CSSProperties}>
            <div className="progress-bar" />
          </div>
        </div>
      )}
    </div>
  );
}
