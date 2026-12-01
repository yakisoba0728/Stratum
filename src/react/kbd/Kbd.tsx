import type { ComponentProps } from "react";
import { cx } from "../internal/cx.js";
import { useIsMac } from "../internal/platform.js";

export interface KbdProps extends ComponentProps<"kbd"> {
  /**
   * A shortcut such as "Mod+K" or "Mod+Shift+N", drawn one key cap per key. Mod reads ⌘ on Apple platforms and Ctrl
   * elsewhere; on Apple platforms Shift, Alt, Ctrl, Enter and Backspace read ⇧ ⌥ ⌃ ↵ ⌫ (as in CommandPalette). The
   * server and the hydrating render draw the Ctrl form, then the client corrects it, so server HTML never mismatches.
   * A "+" where a key is expected is the plus key: "Mod++" is Ctrl and +, "Mod+Shift++" three caps.
   * Without it, the children are one key cap.
   */
  keys?: string;
}

/** "Mod+K" → ["Mod", "K"]. A "+" right after a key separates; any other "+" is the key itself ("Mod++" → Mod, +). */
function split(keys: string): string[] {
  const caps: string[] = [];
  let key = "";
  for (const ch of keys) {
    if (ch === "+" && key.trim()) { caps.push(key.trim()); key = ""; }
    else key += ch;
  }
  if (key.trim()) caps.push(key.trim());
  return caps;
}

const MAC: Record<string, string> = { mod: "⌘", shift: "⇧", alt: "⌥", ctrl: "⌃", enter: "↵", backspace: "⌫" };
const OTHER: Record<string, string> = { mod: "Ctrl", ctrl: "Ctrl" };

/** A key cap (`<kbd>`). With `keys`, a combination: an outer <kbd> holding one cap per key, as HTML nests them. */
export function Kbd({ keys, className, children, ...rest }: KbdProps) {
  const mac = useIsMac();
  if (keys === undefined) return <kbd className={cx("kbd", className)} {...rest}>{children}</kbd>;
  // Own names only: "constructor" or "__proto__" is a key's text, not something from Object.prototype.
  const caps = split(keys).map((k) => { const names = mac ? MAC : OTHER; return Object.hasOwn(names, k.toLowerCase()) ? names[k.toLowerCase()]! : k; });
  return (
    <kbd className={cx("kbd-group", className)} {...rest}>
      {caps.map((k, i) => <kbd key={i} className="kbd">{k}</kbd>)}
    </kbd>
  );
}
