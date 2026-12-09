import { describe, expect, it } from 'vitest';
import { addStool, buildAssembly, counterGroup, islandGroup, pieceFootprint, removeStool, rowGroup, stoolPieces, syncAssembly, tvMarbleGroup } from '../assembly';
import { defaultCatalog, defaultSettings } from '../defaults';

const cat = defaultCatalog();

const centres = (g: ReturnType<typeof islandGroup>) =>
  stoolPieces(g, cat).map((p) => {
    const f = pieceFootprint(p, cat);
    return { x: (Math.min(...f.map((q) => q[0])) + Math.max(...f.map((q) => q[0]))) / 2, z: (Math.min(...f.map((q) => q[1])) + Math.max(...f.map((q) => q[1]))) / 2 };
  });

describe('stools', () => {
  it('adds stools one by one with equal spaces along the seating side', () => {
    const g = islandGroup({ width: 2400, depth: 900, height: 900, sides: 1, countertopId: 'c-granite', seatingOverhang: 300 });
    syncAssembly(g, cat);
    addStool(g, cat);
    let c = centres(g);
    expect(c).toHaveLength(1);
    addStool(g, cat);
    addStool(g, cat);
    c = centres(g).sort((p, q) => p.x - q.x);
    expect(c).toHaveLength(3);
    // one-sided island: stools at the back (seating overhang), all on one line
    expect(new Set(c.map((p) => Math.round(p.z))).size).toBe(1);
    expect(c[0].z).toBeLessThan(0);
    // equal spaces: between stools and at both ends
    const d1 = c[1].x - c[0].x;
    const d2 = c[2].x - c[1].x;
    expect(Math.abs(d1 - d2)).toBeLessThan(2);
    const b = buildAssembly(g, cat, defaultSettings().pricing);
    expect(b.extra.applianceList.find((a) => /stool/.test(a.applianceId))?.qty).toBe(3);
    removeStool(g, cat);
    expect(stoolPieces(g, cat)).toHaveLength(2);
  });
  it('spaces stools along a counter without cabinets, on the chosen side', () => {
    const g = counterGroup(cat, 2000, 600, 1050);
    syncAssembly(g, cat);
    for (let i = 0; i < 4; i++) addStool(g, cat);
    const c = centres(g).sort((p, q) => p.x - q.x);
    // bar height: bar stools
    expect(stoolPieces(g, cat)[0].applianceId).toBe('ap-stool-bar');
    const gap = c[0].x - 210; // stool 420 wide
    expect(Math.abs(c[1].x - c[0].x - (420 + gap))).toBeLessThan(2);
    expect(Math.abs(2000 - c[3].x - 210 - gap)).toBeLessThan(2);
    g.seating = { side: 'left' };
    syncAssembly(g, cat);
    expect(centres(g).every((p) => p.x < 0)).toBe(true);
  });
  it('leaves stools out of cabinet rows', () => {
    const g = rowGroup('kitchen', 2400);
    syncAssembly(g, cat);
    addStool(g, cat);
    syncAssembly(g, cat);
    expect(centres(g)[0].z).toBeGreaterThan(500);
  });
});

describe('marble TV wall', () => {
  it('puts a marble panel behind the TV in the marble TV wall row', () => {
    const g = rowGroup('tv_marble', 3000, 2400, cat);
    syncAssembly(g, cat);
    const panel = g.pieces.find((p) => p.slats?.style === 'panel');
    expect(panel?.slats?.panelId).toMatch(/marble/);
    const stand = g.pieces.find((p) => p.unit?.type === 'tv_stand')!;
    expect(stand.z).toBeGreaterThan(0);
  });
  it('makes a TV stand with a marble wall', () => {
    const g = tvMarbleGroup(cat, 1800, 2400);
    syncAssembly(g, cat);
    const b = buildAssembly(g, cat, defaultSettings().pricing);
    expect(b.pieces.some((p) => p.build?.parts.some((x) => /marble/i.test(x.materialId ?? '')))).toBe(true);
  });
});
