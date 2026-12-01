import type { ComponentProps } from "react";
import { cx } from "../internal/cx.js";

export interface CardProps extends ComponentProps<"div"> {
  /** outline: a hairline on the page surface (default). elevated: the raised surface and a soft shadow. */
  variant?: "outline" | "elevated";
  /** Inner spacing: on the card itself when it is a plain container, on each part when it has Header/Body/Footer. */
  padding?: "none" | "sm" | "md" | "lg";
  /**
   * Hover and focus styling for a card that is one big target. Put a link with the `card-link` class in it (usually in
   * `Card.Title`): its hit area stretches over the whole card and the card shows the focus ring, while other buttons and
   * links inside stay clickable. A card that is itself a link or button: use the classes on that element
   * (`<a className="card card-interactive">`).
   */
  interactive?: boolean;
}

/** A surface that groups related content. Works as a plain container, or with Header/Body/Footer parts. */
function CardRoot({ variant = "outline", padding = "md", interactive, className, ...rest }: CardProps) {
  return (
    <div
      className={cx("card", variant === "elevated" && "card-elevated", padding !== "md" && `card-p-${padding}`, interactive && "card-interactive", className)}
      {...rest}
    />
  );
}

/** Title and description; anything else in it (a Badge, a menu button) goes to the right, beside them, side by side in
 * order. */
function CardHeader({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("card-header", className)} {...rest} />;
}

export interface CardTitleProps extends ComponentProps<"h3"> {
  /** Heading level to fit the page outline. Default 3. */
  level?: 2 | 3 | 4 | 5 | 6;
}

function CardTitle({ level = 3, className, ...rest }: CardTitleProps) {
  const H = `h${level}` as const;
  return <H className={cx("card-title", className)} {...rest} />;
}

function CardDescription({ className, ...rest }: ComponentProps<"p">) {
  return <p className={cx("card-description", className)} {...rest} />;
}

function CardBody({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("card-body", className)} {...rest} />;
}

/** A row of actions or meta under a hairline. */
function CardFooter({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("card-footer", className)} {...rest} />;
}

export const Card = Object.assign(CardRoot, { Header: CardHeader, Title: CardTitle, Description: CardDescription, Body: CardBody, Footer: CardFooter });
export { CardHeader, CardTitle, CardDescription, CardBody, CardFooter };
