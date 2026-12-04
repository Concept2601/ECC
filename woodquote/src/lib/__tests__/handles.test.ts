import { describe, expect, it } from 'vitest';
import { defaultCatalog, defaultSettings } from '../defaults';
import { buildUnit } from '../generate';
import { createUnit } from '../presets';
import { leafSections } from '../sections';
import { APPLIANCE_LOOKS, customLook, lookLabel, resolveLook } from '../applianceLooks';

const cat = defaultCatalog();
const pr = defaultSettings().pricing;
const handles = cat.accessories.filter((a) => a.category === 'handle' && a.unit !== 'm');

describe('handles per door and drawer', () => {
  it('one drawer can have a different handle from the others in the same compartment', () => {
    const u = createUnit('kitchen_base');
    const s = leafSections(u)[0];
    s.front = 'drawer';
    s.drawerCount = 3;
    const other = handles.find((h) => h.id !== u.handleId)!;
    s.frontHandles = [null, null, other.id]; // top drawer
    const b = buildUnit(u, cat, pr);
    const fronts = b.parts.filter((p) => p.name === 'Drawer front').flatMap((p) => p.boxes);
    expect(fronts.filter((f) => f.meta?.handleId === other.id)).toHaveLength(1);
    const lines = b.hardware.filter((h) => h.key.startsWith('handle:'));
    expect(lines.find((h) => h.accessoryId === other.id)?.qty).toBe(1);
    expect(lines.find((h) => h.accessoryId === u.handleId)?.qty).toBeGreaterThanOrEqual(2);
  });
  it('a door can have no handle while its pair keeps the cabinet handle', () => {
    const u = createUnit('kitchen_base');
    const s = leafSections(u)[0];
    s.front = 'door';
    s.opening = 'pair';
    s.frontHandles = ['none', null];
    const b = buildUnit(u, cat, pr);
    const doors = b.parts.filter((p) => p.name === 'Door').flatMap((p) => p.boxes);
    expect(doors.filter((d) => d.meta?.handle)).toHaveLength(1);
  });
});

describe('appliance looks', () => {
  const fridge = cat.appliances.find((a) => a.id === 'ap-fr-single')!;
  it('standard and custom finishes', () => {
    expect(resolveLook('matte-black', fridge).roughness).toBeGreaterThan(0.7);
    expect(resolveLook('gloss-white', fridge).roughness).toBeLessThan(0.2);
    const c = resolveLook(customLook('#8b1e2d', 'matte'), fridge);
    expect(c.color).toBe('#8b1e2d');
    expect(c.roughness).toBeGreaterThan(0.7);
    expect(lookLabel(customLook('#8b1e2d', 'gloss'))).toMatch(/Custom #8B1E2D gloss/);
    expect(resolveLook(null, fridge).brushed).toBe(true); // steel grey library colour reads as stainless
    expect(APPLIANCE_LOOKS.length).toBeGreaterThan(8);
  });
  it('has bar fridges', () => {
    expect(cat.appliances.filter((a) => /bar fridge/i.test(a.name)).length).toBeGreaterThanOrEqual(4);
  });
});
