import { useId, type ComponentProps, type ReactNode } from "react";
import { Button } from "../button/index.js";
import { Menu, MenuChevron } from "../menu/index.js";
import { cx } from "../internal/cx.js";
import { useMessages } from "../locale/LocaleProvider.js";
import type { OpenProps, PlacementProps } from "../popover/place.js";
import { splitButtonMessages } from "./messages.js";

export interface SplitButtonProps extends Omit<ComponentProps<"button">, "children">, OpenProps {
  /** The main action's text. */
  children: ReactNode;
  /** The menu's rows: Menu.Item, Menu.RadioGroup, Menu.Separator… (the other ways to do it). */
  menu: ReactNode;
  variant?: "primary" | "secondary" | "transparent" | "danger";
  size?: "md" | "sm";
  /** Leading icon of the main button (an <svg>, 18px). */
  icon?: ReactNode;
  /**
   * The main button shows a spinner and ignores presses (it stays focusable, like a loading Button); the menu button
   * looks disabled and won't open meanwhile, but keeps focus if it has it (a pick from the menu may have started the work).
   */
  loading?: boolean;
  /** Disables only the menu button. `disabled` disables both. */
  menuDisabled?: boolean;
  /**
   * The menu button's whole name. By default it is the main button's text followed by "옵션 더 보기" / "More options"
   * ("Save More options"), so two split buttons on a page are told apart.
   */
  menuLabel?: string;
  /** Which side of the menu button the menu opens on (default "bottom"); it flips when that side lacks room. */
  side?: PlacementProps["side"];
  /** Which edge the menu lines up with (default "end": under the button's end edge, as the menu belongs to the pair). */
  align?: PlacementProps["align"];
}

/**
 * A main action with a joined chevron button that opens a Menu of related ones ("Save" ▾ "Save as draft", "Save and
 * close"). Two real buttons in one `role="group"`, each its own Tab stop: Enter or a click on the main one runs it;
 * the chevron opens the menu (Enter, Space, ↓ or ↑ move straight in) and focus returns to it after a pick.
 *
 * Native button props (onClick, type, form, name, value, aria-*) and `ref` go to the main button; `className` and
 * `style` go to the group around both.
 */
export function SplitButton({
  children, menu, variant = "primary", size = "md", icon, loading, disabled, menuDisabled, menuLabel, side = "bottom", align = "end",
  open, defaultOpen, onOpenChange, className, style, id: idProp, ...rest
}: SplitButtonProps) {
  const m = useMessages(splitButtonMessages);
  const uid = useId();
  const mainId = idProp ?? `${uid}m`;
  const menuId = `${uid}c`;
  // Self-reference: the chevron's own aria-label comes after the main button's text in its name.
  const labelledBy = menuLabel === undefined ? `${mainId} ${menuId}` : undefined;
  const busy = !!loading && !disabled;
  return (
    <div
      role="group"
      className={cx("btn-group split-btn", className)}
      data-variant={variant}
      data-size={size}
      style={style}
      // While loading the menu won't open: Menu opens on ↓/↑ from a listener on the button itself, so the keys are
      // stopped on their way down (the click is cancelled below).
      onKeyDownCapture={(e) => {
        if (busy && (e.target as Element).id === menuId && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <Button {...rest} id={mainId} variant={variant} size={size} icon={icon} loading={loading} disabled={disabled} className="split-btn-main">
        {children}
      </Button>
      <Menu
        side={side}
        align={align}
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        aria-labelledby={labelledBy}
        trigger={
          <button
            type="button"
            id={menuId}
            className={cx("btn split-btn-menu", variant !== "primary" && `btn-${variant}`, size === "sm" && "btn-sm")}
            aria-label={menuLabel ?? m.more}
            aria-labelledby={labelledBy}
            disabled={disabled || menuDisabled}
            aria-disabled={busy || undefined}
            // Cancels the popovertarget toggle while loading.
            onClick={(e) => void (busy && e.preventDefault())}
          >
            <MenuChevron />
          </button>
        }
      >
        {menu}
      </Menu>
    </div>
  );
}
