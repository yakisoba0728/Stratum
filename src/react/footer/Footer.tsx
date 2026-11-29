import { useId, type ComponentProps, type ReactNode } from "react";
import { cx } from "../internal/cx.js";

export interface FooterProps extends ComponentProps<"footer"> {
  /** Content width: the `.container` sizes. Default 1200px. */
  size?: "sm" | "md" | "default" | "lg" | "full";
}

/**
 * The site footer: a <footer> (the page's contentinfo landmark when it is not inside <main>, <article> or <section>)
 * holding Footer.Columns (a brand blurb in `.footer-brand` and link columns) and a Footer.Bottom row (copyright, legal
 * links) in a centred container.
 */
function FooterRoot({ size = "default", className, children, ...rest }: FooterProps) {
  return (
    <footer className={cx("footer", className)} {...rest}>
      <div className={cx("footer-inner container", size !== "default" && `container-${size}`)}>{children}</div>
    </footer>
  );
}

/** The row of columns. Put a `<div className="footer-brand">` first for a logo and a line about the site. */
function FooterColumns({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("footer-columns", className)} {...rest} />;
}

export interface FooterLinkItem {
  label: ReactNode;
  href: string;
  /** Extra anchor props (target, rel…). */
  props?: Omit<ComponentProps<"a">, "href" | "children">;
}

export interface FooterColumnProps extends Omit<ComponentProps<"nav">, "title"> {
  /** The column's heading; it names the column's navigation landmark. */
  title: ReactNode;
  /** The column's links. Footer.Link children go after them. */
  links?: FooterLinkItem[];
  /** Heading level to fit the page outline. Default 2. */
  level?: 2 | 3 | 4 | 5 | 6;
}

/** A titled column of links: a <nav> named by its heading, with a list of links. */
function FooterColumn({ title, links, level = 2, className, children, ...rest }: FooterColumnProps) {
  const id = useId();
  const H = `h${level}` as const;
  return (
    <nav aria-labelledby={id} className={cx("footer-column", className)} {...rest}>
      <H id={id} className="footer-column-title">{title}</H>
      <ul role="list" className="footer-links">
        {links?.map((l, i) => <FooterLink key={i} href={l.href} {...l.props}>{l.label}</FooterLink>)}
        {children}
      </ul>
    </nav>
  );
}

/** One link in a Footer.Column (a list item). */
function FooterLink({ className, ...rest }: ComponentProps<"a">) {
  return <li><a className={cx("footer-link", className)} {...rest} /></li>;
}

/** The bottom row under a hairline: copyright on one side, legal links (`ul.footer-legal`) or a theme switch on the other. */
function FooterBottom({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("footer-bottom", className)} {...rest} />;
}

export const Footer = Object.assign(FooterRoot, { Columns: FooterColumns, Column: FooterColumn, Link: FooterLink, Bottom: FooterBottom });
export { FooterColumns, FooterColumn, FooterLink, FooterBottom };
