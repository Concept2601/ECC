import { describe, expect, it } from 'vitest';
import { buildAssembly, rowGroup, syncAssembly } from '../assembly';
import { mergeCatalog } from '../../store';
import { buildUnit } from '../generate';
import { createUnit, sec, bay } from '../presets';
import { defaultCatalog, defaultSettings } from '../defaults';

const cat = defaultCatalog();
const pricing = defaultSettings().pricing;

describe('L- and U-shaped BICs and wardrobes', () => {
  for (const p of ['bic_l', 'bic_u', 'wardrobe_l', 'wardrobe_u'] as const) {
    it(`${p}: the back row runs into the corners as blind cabinets, the side rows stand in front`, () => {
      const g = rowGroup(p, 3000, 2400, cat, 2200);
      syncAssembly(g, cat);
      expect(g.layout).toBe('free');
      const blinds = g.pieces.filter((x) => x.unit?.corner);
      expect(blinds.length).toBe(p.endsWith('_u') ? 2 : 1);
      for (const b of blinds) {
        expect(b.unit!.corner!.style).toBe('blind');
        expect(b.unit!.hingeId).toBe('h-corner');
      }
      const D = g.pieces[0].unit!.depth;
      const back = g.pieces.filter((x) => x.rot === 0);
      expect(back.reduce((t, x) => t + x.unit!.width, 0)).toBe(3000);
      const left = g.pieces.filter((x) => x.rot === 270);
      expect(left.reduce((t, x) => t + x.unit!.width, 0)).toBe(2200 - D);
      expect(Math.min(...left.map((x) => x.z - x.unit!.width))).toBe(D);
      const right = g.pieces.filter((x) => x.rot === 90);
      if (p.endsWith('_u')) expect(Math.min(...right.map((x) => x.z))).toBe(D);
      else expect(right.length).toBe(0);
      const ab = buildAssembly(g, cat, pricing);
      expect(ab.pieces.flatMap((x) => x.build?.warnings ?? []).filter((w) => /Width|narrow/.test(w))).toEqual([]);
    });
  }
});

describe('pull-down shelf on gas struts', () => {
  it('is quoted with its load limit and warns outside a wall cabinet', () => {
    const acc = cat.accessories.find((a) => a.id === 'in-spring')!;
    expect(acc.maxLoadKg).toBeGreaterThan(0);
    expect(acc.name).toMatch(/pull-down/i);
    const wall = createUnit('kitchen_wall');
    wall.width = 600;
    wall.bays = [bay(1, [sec({ front: 'door', opening: 'left', insertId: 'in-spring' })])];
    const b = buildUnit(wall, cat, pricing);
    expect(b.hardware.find((h) => h.accessoryId === 'in-spring')?.reason).toMatch(/kg/);
    expect(b.warnings.join(' ')).not.toMatch(/made for wall cabinets/);
    const base = createUnit('kitchen_base');
    base.width = 600;
    base.bays = [bay(1, [sec({ front: 'door', opening: 'left', insertId: 'in-spring' })])];
    expect(buildUnit(base, cat, pricing).warnings.join(' ')).toMatch(/made for wall cabinets/);
  });
  it('renames the 3.2.8 entry in a saved library', () => {
    const saved = defaultCatalog();
    const old = saved.accessories.find((a) => a.id === 'in-spring')!;
    old.name = 'Weight-spring pull-out (spring-balanced, soft-close, 2 baskets)';
    delete old.maxLoadKg;
    old.price = 99;
    const m = mergeCatalog(saved).accessories.find((a) => a.id === 'in-spring')!;
    expect(m.name).toMatch(/pull-down/i);
    expect(m.price).toBe(99);
  });
});
