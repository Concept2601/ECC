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
  it('slats go over stone cladding, not instead of it', () => {
    const c = { ...counterPiece(cat).counter!, support: 'clad' as const, cladSource: 'counter' as const, cladId: 'c-marble-carrara', slatsOver: { boardId: 'b-mdf18-walnut', width: 40, gap: 15 } };
    const b = buildCounterOnly(c, cat);
    const stone = b.parts.filter((p) => /^Cladding/.test(p.name));
    expect(stone).toHaveLength(3);
    expect(stone.every((p) => p.materialId === 'c-marble-carrara' && p.kind === 'counter')).toBe(true);
    const slats = b.parts.filter((p) => /^Slats .* over the stone/.test(p.name));
    expect(slats).toHaveLength(3);
    // slats sit in front of the stone: the front slats end at the counter's front edge, the stone just behind them
    const front = slats.find((p) => /front/.test(p.name))!;
    const frontStone = stone.find((p) => /front/.test(p.name))!;
    expect(front.boxes[0].z + front.boxes[0].d).toBeCloseTo(c.depth);
    expect(frontStone.boxes[0].z + frontStone.boxes[0].d).toBeCloseTo(front.boxes[0].z);
  });
  it('older "slats" counters become stone like the top with slats over it', () => {
    const c = { ...counterPiece(cat).counter!, support: 'clad' as const, cladSource: 'slats' as const, cladId: 'b-mdf18-walnut' };
    const b = buildCounterOnly(c, cat);
    expect(b.parts.filter((p) => /^Cladding/.test(p.name) && p.materialId === c.countertopId)).toHaveLength(3);
    expect(b.parts.filter((p) => /over the stone/.test(p.name))).toHaveLength(3);
  });
  it('slats can go over stone waterfall ends', () => {
    const c = { ...counterPiece(cat).counter!, slatsOver: { boardId: 'b-mdf18-walnut', width: 40, gap: 15 } };
    const b = buildCounterOnly(c, cat);
    expect(b.parts.filter((p) => /^Waterfall/.test(p.name))).toHaveLength(2);
    expect(b.parts.filter((p) => /over the stone/.test(p.name))).toHaveLength(2);
  });
});
