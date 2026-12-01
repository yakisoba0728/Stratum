/**
 * Whether a keydown is the Latin `letter` (a shortcut like Ctrl+K, J/K): by the letter it types; by the physical key only
 * when the key types something else than a Latin letter — a Hangul layout reports "ㅏ" for K and "ㅓ" for J — so a
 * Korean user's shortcuts work without switching layout, and Colemak's Ctrl+E (on the K key) stays Ctrl+E.
 */
export function isKey(e: { key: string; code: string }, letter: string): boolean {
  return /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() === letter.toLowerCase() : e.code === `Key${letter.toUpperCase()}`;
}
