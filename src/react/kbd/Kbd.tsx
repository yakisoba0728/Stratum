import type { ComponentProps } from "react";
import { cx } from "../internal/cx.js";
import { useIsMac } from "../internal/platform.js";

export interface KbdProps extends ComponentProps<"kbd"> {
  /**
   * A shortcut such as "Mod+K" or "Mod+Shift+N", drawn one key cap per key. Mod reads ⌘ on Apple platforms and Ctrl
   * elsewhere; on Apple platforms Shift, Alt, Ctrl, Enter and Backspace read ⇧ ⌥ ⌃ ↵ ⌫ (as in CommandPalette). The
   * server and the hydrating render draw the Ctrl form, then the client corrects it, so server HTML never mismatches.
   * Without it, the children are one key cap.
   */
  keys?: string;
}

const MAC: Record<string, string> = { mod: "⌘", shift: "⇧", alt: "⌥", ctrl: "⌃", enter: "↵", backspace: "⌫" };
const OTHER: Record<string, string> = { mod: "Ctrl", ctrl: "Ctrl" };

/** A key cap (`<kbd>`). With `keys`, a combination: an outer <kbd> holding one cap per key, as HTML nests them. */
export function Kbd({ keys, className, children, ...rest }: KbdProps) {
  const mac = useIsMac();
  if (keys === undefined) return <kbd className={cx("kbd", className)} {...rest}>{children}</kbd>;
  const caps = keys.split("+").map((k) => k.trim()).filter(Boolean).map((k) => (mac ? MAC : OTHER)[k.toLowerCase()] ?? k);
  return (
    <kbd className={cx("kbd-group", className)} {...rest}>
      {caps.map((k, i) => <kbd key={i} className="kbd">{k}</kbd>)}
    </kbd>
  );
}
