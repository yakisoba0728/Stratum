// Unit tests only: jsdom has no Popover API. A minimal stand-in for showPopover/hidePopover/togglePopover, the
// beforetoggle/toggle events (synchronous here), popovertarget clicks, auto popovers closing each other, and the
// :popover-open / :focus-visible selectors. Not exported from the package.
const open = new WeakSet<Element>();
const CLICKS = Symbol.for("stratum.test.popoverClicks");

export function installPopoverShim() {
  const proto = HTMLElement.prototype as HTMLElement & { __shim?: boolean };
  if (proto.__shim) return;
  proto.__shim = true;
  const fire = (el: Element, type: string, newState: string) =>
    el.dispatchEvent(Object.assign(new Event(type), { newState, oldState: newState === "open" ? "closed" : "open" }));
  proto.showPopover = function (this: HTMLElement) {
    if (open.has(this)) return;
    fire(this, "beforetoggle", "open");
    if (this.getAttribute("popover") === "auto") document.querySelectorAll<HTMLElement>('[popover="auto"]').forEach((o) => o !== this && o.hidePopover());
    open.add(this);
    this.style.display = "block"; // jsdom's UA sheet hides [popover] and its focus rules respect that
    fire(this, "toggle", "open");
  };
  proto.hidePopover = function (this: HTMLElement) {
    if (!open.has(this)) return;
    fire(this, "beforetoggle", "closed");
    open.delete(this);
    this.style.removeProperty("display");
    fire(this, "toggle", "closed");
  };
  proto.togglePopover = function (this: HTMLElement) {
    if (open.has(this)) this.hidePopover();
    else this.showPopover();
    return open.has(this);
  };
  const matches = Element.prototype.matches;
  Element.prototype.matches = function (this: Element, selector: string): boolean {
    if (selector === ":popover-open") return open.has(this);
    if (selector === ":focus-visible") return document.activeElement === this;
    return matches.call(this, selector);
  } as typeof matches;
  // Test files share one document (tests/setup.ts puts the prototypes back after each file, but can't take a listener
  // off), so the click handling is added once and stands down while the shim isn't installed.
  const g = globalThis as { [CLICKS]?: true };
  if (g[CLICKS]) return;
  g[CLICKS] = true;
  document.addEventListener("click", (e) => {
    if (!(HTMLElement.prototype as HTMLElement & { __shim?: boolean }).__shim) return;
    const button = (e.target as Element).closest?.("[popovertarget]");
    if (!button || e.defaultPrevented) return;
    const target = document.getElementById(button.getAttribute("popovertarget")!);
    const action = button.getAttribute("popovertargetaction") ?? "toggle";
    if (action === "hide") target?.hidePopover();
    else if (action === "show") target?.showPopover();
    else target?.togglePopover();
  });
}
