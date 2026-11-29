import type { ComponentProps, ReactNode } from "react";
import { Avatar } from "../avatar/index.js";
import { cx } from "../internal/cx.js";

export interface TestimonialProps extends Omit<ComponentProps<"figure">, "children" | "role"> {
  /** What they said. A string becomes one paragraph; pass <p> elements for more. */
  quote: ReactNode;
  /** Who said it. */
  author: ReactNode;
  /** Their role and company ("디자인 리드, 어느 회사"). (Not the ARIA role: a figure keeps its own.) */
  role?: ReactNode;
  /** A photo URL (an Avatar that shows the author's initials until it loads or if it fails), `true` for the initials alone, or
   * your own element. */
  avatar?: string | true | ReactNode;
  /** The quote's source URL (blockquote `cite`). */
  cite?: string;
  /** card (default): on a bordered surface. plain: no frame, for a quote set into a section. */
  variant?: "card" | "plain";
  /** lg: the quote in the lead size, for a single featured quote. */
  size?: "md" | "lg";
}

/**
 * A customer quote: a <figure> with the <blockquote> and a <figcaption> naming who said it (photo, name, role). Lay
 * several out with the `.testimonial-grid` class (balanced columns).
 */
export function Testimonial({ quote, author, role, avatar, cite, variant = "card", size = "md", className, ...rest }: TestimonialProps) {
  const photo = typeof avatar === "string" || avatar === true
    ? <Avatar className="testimonial-avatar" src={avatar === true ? undefined : avatar} name={typeof author === "string" ? author : undefined} size={size === "lg" ? "xl" : "lg"} aria-hidden />
    : avatar;
  return (
    <figure className={cx("testimonial", variant === "plain" && "testimonial-plain", size === "lg" && "testimonial-lg", className)} {...rest}>
      <blockquote className="testimonial-quote" cite={cite}>{typeof quote === "string" ? <p>{quote}</p> : quote}</blockquote>
      <figcaption className="testimonial-author">
        {photo}
        <span className="testimonial-meta">
          <span className="testimonial-name">{author}</span>
          {role !== undefined && role !== null && <span className="testimonial-role">{role}</span>}
        </span>
      </figcaption>
    </figure>
  );
}
