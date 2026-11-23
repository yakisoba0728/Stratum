import type { ComponentProps, ReactNode } from "react";
import { cx } from "../internal/cx.js";

export interface EmptyStateProps extends Omit<ComponentProps<"div">, "title"> {
  /** An <svg>, shown in a soft round tile. */
  icon?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  /** Buttons or links under the text. */
  actions?: ReactNode;
}

/** What to show when there is nothing yet: an icon, a title, a line of help and what to do next. Children go between the text and the actions. */
export function EmptyState({ icon, title, description, actions, className, children, ...rest }: EmptyStateProps) {
  return (
    <div className={cx("empty-state", className)} {...rest}>
      {icon && <span className="empty-state-icon" aria-hidden>{icon}</span>}
      {title && <p className="empty-state-title">{title}</p>}
      {description && <p className="empty-state-description">{description}</p>}
      {children}
      {actions && <div className="empty-state-actions">{actions}</div>}
    </div>
  );
}
