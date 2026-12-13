import { useContext, type ComponentProps, type MouseEvent, type ReactElement, type ReactNode } from "react";
import { cx } from "../internal/cx.js";
import { ButtonGroupContext } from "../buttongroup/context.js";

interface ButtonLook {
  variant?: "primary" | "secondary" | "transparent" | "danger";
  size?: "md" | "sm";
  block?: boolean;
  /** Keeps the button's colour and size and swaps the icon for a spinner; clicks are ignored meanwhile. The button stays
   * focusable (aria-disabled, not disabled), so focus isn't lost while the work runs. */
  loading?: boolean;
  /** Leading icon (an <svg>, 18px). */
  icon?: ReactNode;
}

export interface ButtonProps extends ButtonLook, ComponentProps<"button"> {
  /** With `href` it renders a link instead (see ButtonLinkProps). */
  href?: undefined;
}

/** A link that looks like a Button: `<a class="btn">`, same variants and sizes. */
export interface ButtonLinkProps extends ButtonLook, Omit<ComponentProps<"a">, "href"> {
  href: string;
  /** Not a link while disabled: the <a> loses its href, is announced as a disabled link (role="link",
   * aria-disabled) and leaves the tab order, as a disabled button does. */
  disabled?: boolean;
}

/**
 * Links that can't be followed right now. Both lose the href (so no navigation, no middle-click, no "open in new tab")
 * and keep the link role with aria-disabled. Loading keeps the tab stop (focus doesn't jump away while the work runs, like
 * a loading Button); disabled leaves the tab order, like a disabled button.
 */
function linkState(href: string, disabled?: boolean, loading?: boolean) {
  if (!disabled && !loading) return { href };
  return { role: "link", "aria-disabled": true as const, tabIndex: disabled ? undefined : 0 };
}

/** Swallows activation while loading or disabled (a link without href can still get clicks from a script or a test). */
const guard = <E extends MouseEvent>(blocked: boolean | undefined, onClick?: (e: E) => void) => (e: E) => {
  // Cancels the activation too: no form submit, no popovertarget toggle, no navigation.
  if (blocked) return e.preventDefault();
  onClick?.(e);
};

/**
 * A button, or with `href` a link styled as one (`<a class="btn">`). A link is for going somewhere, a button for doing
 * something: pick by what it does, not by the look.
 */
export function Button(props: ButtonLinkProps): ReactElement;
export function Button(props: ButtonProps): ReactElement;
export function Button(props: ButtonProps | ButtonLinkProps): ReactElement {
  // Inside a ButtonGroup its size, variant and disabled are the defaults; the button's own props win.
  const group = useContext(ButtonGroupContext);
  const { variant = group?.variant ?? "primary", size = group?.size ?? "md", block, loading, icon, className, children, ...rest } = props;
  if (group?.disabled && rest.disabled === undefined) rest.disabled = true;
  const classes = cx("btn", variant !== "primary" && `btn-${variant}`, size === "sm" && "btn-sm", block && "btn-block", className);
  const inner = <>{loading ? <span className="btn-spinner" aria-hidden /> : icon}{children}</>;
  if (rest.href !== undefined) {
    const { href, disabled, onClick, tabIndex, ...anchor } = rest as Omit<ButtonLinkProps, keyof ButtonLook | "className" | "children">;
    const state = linkState(href, disabled, loading);
    return (
      <a
        className={classes}
        aria-busy={loading || undefined}
        tabIndex={"href" in state ? tabIndex : state.tabIndex}
        {...anchor}
        {...state}
        onClick={guard(disabled || loading, onClick)}
      >
        {inner}
      </a>
    );
  }
  const { disabled, type = "button", onClick, href: _, ...button } = rest as Omit<ButtonProps, keyof ButtonLook | "className" | "children">;
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      aria-disabled={(loading && !disabled) || undefined}
      aria-busy={loading || undefined}
      {...button}
      onClick={guard(loading, onClick)}
    >
      {inner}
    </button>
  );
}

interface IconButtonLook {
  /** Accessible name; also shown as the native title until a Tooltip is attached. */
  label: string;
  icon: ReactNode;
  /** sm (34px, default) for toolbars, xs (28px) inside controls, md (40px) beside a md Button. */
  size?: "md" | "sm" | "xs";
  /** Like Button's: keeps the colour and size and swaps the icon for a spinner; clicks are ignored meanwhile. The
   * button stays focusable (aria-disabled, not disabled), so focus isn't lost while the work runs. */
  loading?: boolean;
}

export interface IconButtonProps extends IconButtonLook, Omit<ComponentProps<"button">, "children"> {
  /** With `href` it renders a link instead (see IconButtonLinkProps). */
  href?: undefined;
}

/** A link that looks like an IconButton: `<a class="icon-btn">` named by `label`. */
export interface IconButtonLinkProps extends IconButtonLook, Omit<ComponentProps<"a">, "href" | "children"> {
  href: string;
  /** Not a link while disabled (no href, role="link" + aria-disabled, out of the tab order). */
  disabled?: boolean;
}

/** A square icon-only button, or with `href` an icon-only link (`<a class="icon-btn">`). */
export function IconButton(props: IconButtonLinkProps): ReactElement;
export function IconButton(props: IconButtonProps): ReactElement;
export function IconButton(props: IconButtonProps | IconButtonLinkProps): ReactElement {
  // Inside a ButtonGroup it takes the group's size (md or sm) and disabled; its own props win.
  const group = useContext(ButtonGroupContext);
  const { label, icon, size = group?.size ?? "sm", loading, className, ...rest } = props;
  if (group?.disabled && rest.disabled === undefined) rest.disabled = true;
  const classes = cx("icon-btn", size !== "sm" && `icon-btn-${size}`, className);
  const inner = loading ? <span className="btn-spinner" aria-hidden /> : icon;
  if (rest.href !== undefined) {
    const { href, disabled, onClick, tabIndex, ...anchor } = rest as Omit<IconButtonLinkProps, keyof IconButtonLook | "className">;
    const state = linkState(href, disabled, loading);
    return (
      <a
        className={classes}
        aria-label={label}
        title={label}
        aria-busy={loading || undefined}
        tabIndex={"href" in state ? tabIndex : state.tabIndex}
        {...anchor}
        {...state}
        onClick={guard(disabled || loading, onClick)}
      >
        {inner}
      </a>
    );
  }
  const { disabled, type = "button", onClick, href: _, ...button } = rest as Omit<IconButtonProps, keyof IconButtonLook | "className">;
  return (
    <button
      type={type}
      className={classes}
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-disabled={(loading && !disabled) || undefined}
      aria-busy={loading || undefined}
      {...button}
      onClick={guard(loading, onClick)}
    >
      {inner}
    </button>
  );
}
