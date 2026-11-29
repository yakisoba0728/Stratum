// Unit tests only. The popover shim (popover/test-popover.ts) closes every other auto popover when one opens; real
// browsers keep an auto popover's ancestors open (the popover stack) and close its descendants with it. Submenus are
// popovers nested in their menu, so their tests add that on top of the shim. Not exported from the package.
import { installPopoverShim } from "../popover/test-popover.js";

export function installNestedPopoverShim() {
  installPopoverShim();
  const proto = HTMLElement.prototype as HTMLElement & { __nested?: boolean };
  if (proto.__nested) return;
  proto.__nested = true;
  const show = proto.showPopover, hide = proto.hidePopover;
  proto.showPopover = function (this: HTMLElement) {
    // The shim's sweep skips the ancestors (marked manual for the moment), as the stack would.
    const ancestors: HTMLElement[] = [];
    for (let p = this.parentElement?.closest<HTMLElement>('[popover="auto"]'); p; p = p.parentElement?.closest<HTMLElement>('[popover="auto"]')) ancestors.push(p);
    ancestors.forEach((a) => a.setAttribute("popover", "manual"));
    try {
      show.call(this);
    } finally {
      ancestors.forEach((a) => a.setAttribute("popover", "auto"));
    }
  };
  proto.hidePopover = function (this: HTMLElement) {
    if (!this.matches(":popover-open")) return;
    // Descendants first, deepest first, as hiding down the stack does.
    [...this.querySelectorAll<HTMLElement>("[popover]")].reverse().forEach((d) => d.matches(":popover-open") && hide.call(d));
    hide.call(this);
  };
}
