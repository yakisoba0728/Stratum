import { useMemo, type Ref } from "react";

/** Sets one ref (callback or object). Returns what a callback ref returned (a React 19 cleanup, if it gave one). */
export function setRef<T>(ref: Ref<T> | undefined, node: T | null): void | (() => void) {
  if (typeof ref === "function") {
    const cleanup = ref(node);
    return typeof cleanup === "function" ? cleanup : undefined;
  }
  if (ref) (ref as { current: T | null }).current = node;
}

/**
 * One callback ref that sets every ref it is given. It returns a React 19 cleanup: on detach each ref's own cleanup
 * runs, and a ref that gave none is set to null (React does not also call a ref with null once it returned a cleanup).
 * Made inline in render it is a new function each time, so React detaches and reattaches every render: hand
 * `useMergedRefs` to a host element instead.
 */
export function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (node: T | null): (() => void) => {
    const cleanups = refs.map((r) => setRef(r, node) ?? (() => void setRef(r, null)));
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  };
}

/**
 * `mergeRefs`, kept while the refs stay the same, so they aren't detached and reattached on every render. Pass the
 * same number of refs every render (they are the memo's dependencies).
 */
export function useMergedRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return useMemo(() => mergeRefs(...refs), refs);
}
