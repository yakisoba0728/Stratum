// Open modal layers, newest last. A modal <dialog> makes everything outside it inert and covers the top layer, so
// overlays that must stay visible and clickable (toasts) render inside the newest modal while one is open.
type Listener = () => void;
const stack: HTMLElement[] = [];
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());

/** Called by Dialog when a modal opens; the returned function is called when it closes. */
export function registerModal(el: HTMLElement): () => void {
  const at = stack.indexOf(el);
  if (at >= 0) stack.splice(at, 1);
  stack.push(el);
  emit();
  return () => {
    const i = stack.indexOf(el);
    if (i >= 0) stack.splice(i, 1);
    emit();
  };
}

/** The newest open modal, or null. */
export const topModal = (): HTMLElement | null => stack.at(-1) ?? null;

export function subscribeModals(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
