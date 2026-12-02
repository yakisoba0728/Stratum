// Writing text to the clipboard. No React here: an app can call `copyText` from any handler.

/**
 * The old way: select the text in a hidden textarea and run the copy command. Works over plain http and in browsers
 * that refuse the Clipboard API. The textarea goes next to `near` (the button pressed), so inside a modal dialog it is
 * not in the inert page behind it, where it could not be selected. Focus and the page's selection come back after.
 */
function legacyCopy(text: string, near?: Element | null): boolean {
  if (typeof document === "undefined" || typeof document.execCommand !== "function") return false;
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.setAttribute("aria-hidden", "true");
  ta.tabIndex = -1;
  // Fixed and transparent: never scrolls the page or shows; font-size 16px keeps iOS from zooming in on it.
  ta.style.cssText = "position:fixed;inset-block-start:0;inset-inline-start:0;width:1px;height:1px;padding:0;border:0;opacity:0;pointer-events:none;font-size:16px";
  const active = document.activeElement as HTMLElement | null;
  const selection = document.getSelection();
  const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i)) : [];
  (near?.parentElement ?? document.body).append(ta);
  let ok = false;
  try {
    ta.select();
    ta.setSelectionRange(0, text.length);
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  ta.remove();
  if (selection) {
    selection.removeAllRanges();
    for (const r of ranges) selection.addRange(r);
  }
  active?.focus?.({ preventScroll: true });
  return ok;
}

type Policy = { allowsFeature?: (feature: string) => boolean };

/** The page's permissions policy refuses the Clipboard API (a frame embedded without `allow="clipboard-write"`).
 *  Only Chromium can tell (`document.featurePolicy`); elsewhere nothing gates it, so it isn't known to be refused. */
function writeBlocked(): boolean {
  if (typeof document === "undefined") return false;
  const d = document as Document & { permissionsPolicy?: Policy; featurePolicy?: Policy };
  const policy = d.permissionsPolicy ?? d.featurePolicy;
  try {
    return policy?.allowsFeature?.("clipboard-write") === false;
  } catch {
    return false;
  }
}

/**
 * Copies `text`: the Clipboard API when the page may use it, else the copy command on a hidden textarea. Resolves true
 * when the text was written, false when both ways were refused (then ask the user to select and copy it by hand).
 *
 * Call it straight from the click (or key) handler: the copy command needs that user gesture. When the Clipboard API is
 * missing, not allowed here (no secure context) or refused by the permissions policy, the command runs at once, before
 * this returns. Only a write the API refuses later falls back after the await, outside the handler: Chromium lets it
 * through for a few seconds after the click; it is the last try either way.
 */
export async function copyText(text: string, near?: Element | null): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText && (typeof isSecureContext === "undefined" || isSecureContext) && !writeBlocked()) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Refused (no permission, the document lost focus): try the old way.
    }
  }
  return legacyCopy(text, near);
}
