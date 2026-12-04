import { describe, expect, it } from 'vitest';
import { buildCounterOnly, counterPiece } from '../assembly';
import { defaultCatalog } from '../defaults';

const cat = defaultCatalog();

describe('counter without cabinets', () => {
  it('stone ends to the floor: top plus two waterfall ends in the same stone', () => {
    const c = counterPiece(cat).counter!;
    const b = buildCounterOnly(c, cat);
    expect(b.parts.filter((p) => p.role === 'counter')).toHaveLength(3);
    expect(b.parts.every((p) => p.materialId === c.countertopId)).toBe(true);
  });
  it('wall-hung: only the top, with brackets and anchors', () => {
    const c = { ...counterPiece(cat).counter!, support: 'wall' as const };
    const b = buildCounterOnly(c, cat);
    expect(b.parts).toHaveLength(1);
    expect(b.hardware.find((h) => h.accessoryId === 'fx-counter-bracket')!.qty).toBeGreaterThanOrEqual(3);
  });
  it('cladded in slats: slats and backing boards on the front and both ends', () => {
    const c = { ...counterPiece(cat).counter!, support: 'clad' as const, cladSource: 'slats' as const, cladId: 'b-mdf18-walnut' };
    const b = buildCounterOnly(c, cat);
    expect(b.parts.filter((p) => /^Cladding slats/.test(p.name))).toHaveLength(3);
    expect(b.parts.filter((p) => /Backing/.test(p.name))).toHaveLength(3);
  });
});
