/** A run of options listed under one heading (or none). `index` is the option's place in listed order. */
export interface Section<T> {
  group?: string;
  items: { option: T; index: number }[];
}

/**
 * The options in the order they are listed, and the sections that list them: each group gathered where it first
 * appears, ungrouped options first (as Combobox lists them). Keys, ids and typeahead follow `ordered`.
 */
export function sectionsOf<T extends { group?: string }>(options: readonly T[]) {
  const loose: Section<T> = { items: [] };
  const groups = new Map<string, Section<T>>();
  for (const option of options) {
    const g = option.group;
    if (g == null) loose.items.push({ option, index: 0 });
    else if (!groups.has(g)) groups.set(g, { group: g, items: [{ option, index: 0 }] });
    else groups.get(g)!.items.push({ option, index: 0 });
  }
  const sections = [loose, ...groups.values()].filter((s) => s.items.length);
  const ordered: T[] = [];
  for (const s of sections) for (const it of s.items) it.index = ordered.push(it.option) - 1;
  return { ordered, sections };
}
