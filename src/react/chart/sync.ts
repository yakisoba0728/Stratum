// Crosshair sync: charts with the same `syncId` show the crosshair at the same x (the same time, number or category)
// while the pointer or the keyboard is in any one of them. A tiny module-level channel; nothing runs on the server.

export type SyncValue = number | string | null;
type Listener = (value: SyncValue, source: symbol) => void;

const channels = new Map<string, Set<Listener>>();

/** Listens on a channel; returns the unsubscribe. */
export function subscribeSync(id: string, listener: Listener): () => void {
  let set = channels.get(id);
  if (!set) channels.set(id, (set = new Set()));
  set.add(listener);
  return () => {
    set.delete(listener);
    if (!set.size) channels.delete(id);
  };
}

/** Tells every other chart on the channel where the crosshair is (null: nowhere). */
export function publishSync(id: string, value: SyncValue, source: symbol) {
  for (const l of channels.get(id) ?? []) l(value, source);
}
