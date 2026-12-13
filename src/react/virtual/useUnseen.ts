import { useRef } from "react";
import type { Virtualizer, VirtualKey } from "./useVirtualizer.js";

/**
 * How many items came in at a list's live edge (the end of a chat, the start of a feed) while the view was away from it.
 * The item at the edge is remembered (by key) whenever the view is there; the count is how far the edge has moved past
 * it since. Older items loaded at the other end don't count. Shared by MessageList and ActivityFeed; with the
 * virtualizer's anchoring (the item in view stays put as items come in above it) it makes up their scroll behaviour.
 */
export function useUnseen(v: Pick<Virtualizer, "indexOf" | "keyAt">, count: number, edge: "start" | "end", atEdge: boolean): number {
  const seen = useRef<VirtualKey | null>(null);
  const edgeKey = count ? v.keyAt(edge === "end" ? count - 1 : 0) : null;
  if (atEdge || seen.current === null) seen.current = edgeKey;
  if (seen.current === null || edgeKey === null) return 0;
  const i = v.indexOf(seen.current);
  // The remembered item is gone (removed, or trimmed): start counting again from the edge as it is now.
  if (i < 0) {
    seen.current = edgeKey;
    return 0;
  }
  return edge === "end" ? count - 1 - i : i;
}
