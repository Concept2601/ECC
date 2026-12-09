import type { Catalog } from '../lib/types';

/** Stone slab types: granite, quartz, marble, quartzite, sintered stone, slate, terrazzo. */
export const STONE_TYPES: [string, RegExp][] = [
  ['Granite', /granite/i],
  ['Quartz', /quartz(?!ite)|caesarstone/i],
  ['Marble', /marble/i],
  ['Quartzite', /quartzite/i],
  ['Sintered stone / porcelain', /sintered|porcelain slab/i],
  ['Slate', /slate/i],
  ['Terrazzo', /terrazzo/i],
];
/** Worktops grouped by stone type, other worktops last. */
export function StoneOptions({ catalog, prefix = '' }: { catalog: Catalog; prefix?: string }) {
  const used = new Set<string>();
  const groups = STONE_TYPES.map(([label, re]) => {
    const list = catalog.countertops.filter((t) => !used.has(t.id) && re.test(t.name));
    list.forEach((t) => used.add(t.id));
    return [label, list] as const;
  }).filter(([, l]) => l.length);
  const other = catalog.countertops.filter((t) => !used.has(t.id));
  return (
    <>
      {groups.map(([label, list]) => (
        <optgroup key={label} label={label}>
          {list.map((t) => (
            <option key={t.id} value={prefix + t.id}>
              {t.name}
            </option>
          ))}
        </optgroup>
      ))}
      {other.length > 0 && (
        <optgroup label="Other worktops">
          {other.map((t) => (
            <option key={t.id} value={prefix + t.id}>
              {t.name}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );
}

