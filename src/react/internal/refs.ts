import type { Ref } from "react";

/** Sets one ref (callback or object). */
export function setRef<T>(ref: Ref<T> | undefined, node: T | null) {
  if (typeof ref === "function") ref(node);
  else if (ref) (ref as { current: T | null }).current = node;
}

/** One callback ref that sets every ref it is given. */
export function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (node: T | null) => {
    for (const r of refs) setRef(r, node);
  };
}
