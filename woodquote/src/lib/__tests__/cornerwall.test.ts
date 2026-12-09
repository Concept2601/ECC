import { describe, expect, it } from 'vitest';
import { defaultCatalog, defaultSettings } from '../defaults';
import { addCornerBase, buildRun, cornerModule, createRun, customModule, dropCornerBase, legStart, syncRun } from '../runs';

const cat = defaultCatalog();
const pr = defaultSettings().pricing;

describe('floating corner wall cupboards', () => {
  it('drops the base cabinet but keeps a corner wall cupboard and the side wall layout', () => {
    const run = createRun('L');
    const before = legStart(run, 1);
    const m = cornerModule(run, 'right')!;
    dropCornerBase(m, run);
    syncRun(run, cat);
    expect(m.base).toBeNull();
    expect(m.wall?.corner).toBeTruthy();
    expect(legStart(run, 1)).toBe(before);
    const rb = buildRun(run, cat, pr);
    const corner = rb.pieces.find((p) => p.module === m);
    expect(corner?.role).toBe('wall');
    expect(rb.pieces.some((p) => p.unit.type === 'corner_base')).toBe(false);
    addCornerBase(m, run);
    syncRun(run, cat);
    expect(m.base?.corner).toBeTruthy();
  });
  it('can be inserted as a custom position', () => {
    const run = createRun('L');
    const m = customModule({ kind: 'cornerWall', width: 700, height: null, depth: null }, run);
    expect(m.base).toBeNull();
    expect(m.wall?.corner?.widthB).toBe(700);
  });
  it('keeps glass doors on a corner wall cupboard through recalculation', () => {
    const run = createRun('L');
    syncRun(run, cat);
    const m = cornerModule(run, 'right')!;
    m.wall!.corner!.doorMaterial = 'glass';
    syncRun(run, cat);
    syncRun(run, cat);
    expect(m.wall!.corner!.doorMaterial).toBe('glass');
    const rb = buildRun(run, cat, pr);
    const wall = rb.pieces.find((p) => p.module === m && p.role === 'wall')!;
    expect(wall.build.parts.some((p) => p.kind === 'glass')).toBe(true);
    // floating corner (no base below) keeps it too
    dropCornerBase(m, run);
    syncRun(run, cat);
    expect(m.wall!.corner!.doorMaterial).toBe('glass');
  });
});
