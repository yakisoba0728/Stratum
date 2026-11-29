import type { ComponentProps, ReactNode } from "react";
import { cx } from "../internal/cx.js";

export interface EmptyStateProps extends Omit<ComponentProps<"div">, "title"> {
  /** An <svg>, shown in a soft round tile. */
  icon?: ReactNode;
  title?: ReactNode;
  /** Makes the title a heading of this level (to fit the page outline); without it the title is a plain paragraph. */
  level?: 2 | 3 | 4 | 5 | 6;
  description?: ReactNode;
  /** Buttons or links under the text. */
  actions?: ReactNode;
}

/** What to show when there is nothing yet: an icon, a title, a line of help and what to do next. Children go between the text and the actions. */
export function EmptyState({ icon, title, level, description, actions, className, children, ...rest }: EmptyStateProps) {
  const Title = level ? (`h${level}` as const) : "p";
  return (
    <div className={cx("empty-state", className)} {...rest}>
      {icon && <span className="empty-state-icon" aria-hidden>{icon}</span>}
      {title && <Title className="empty-state-title">{title}</Title>}
      {description && <p className="empty-state-description">{description}</p>}
      {children}
      {actions && <div className="empty-state-actions">{actions}</div>}
    </div>
  );
}
