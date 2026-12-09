import { describe, expect, it } from 'vitest';
import { buildUnit } from '../generate';
import { defaultCatalog, defaultSettings } from '../defaults';
import { createRun, syncRun, buildRun, setWallTemplate } from '../runs';
import { tallModule } from '../runs';

const cat = defaultCatalog();
const pr = defaultSettings().pricing;

describe('fridge housing', () => {
  it('stands the fridge on the floor with no bottom or kick board under it', () => {
    const run = createRun('straight');
    const m = tallModule('fridge', run);
    const u = m.base!;
    u.base = 'plinth';
    u.baseHeight = 100;
    const b = buildUnit(u, cat, pr);
    const fridge = b.appliances.find((a) => cat.appliances.find((x) => x.id === a.applianceId)?.category === 'fridge')!;
    expect(fridge.box.y).toBe(0);
    expect(b.parts.some((p) => p.role === 'plinth')).toBe(false);
    expect(b.parts.some((p) => p.name === 'Bottom')).toBe(false);
    const side = b.parts.find((p) => p.name === 'Side panel')!;
    expect(side.boxes[0].y).toBe(0);
  });
});

describe('cabinet over the hood', () => {
  it('is raised 50–85 mm (70 by default) with its top in line', () => {
    const run = createRun('straight');
    syncRun(run, cat);
    const m = run.legs[0].find((x) => x.hoodId && x.wall)!;
    expect(m).toBeTruthy();
    expect(m.wall!.mountHeight - run.wallBottom).toBe(70);
    expect(m.wall!.mountHeight + m.wall!.height).toBe(run.wallBottom + run.wallHeight);
    m.hoodRaise = 200;
    syncRun(run, cat);
    expect(m.wall!.mountHeight - run.wallBottom).toBe(85);
    const rb = buildRun(run, cat, pr);
    expect(rb.extraPlacements.some((e) => e.kind === 'appliance' && e.applianceId === m.hoodId && e.box.h === 85)).toBe(true);
    setWallTemplate(m, 'doors', run);
    expect(m.hoodId).toBeNull();
  });
});
