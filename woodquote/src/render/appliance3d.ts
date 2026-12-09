// Appliances in 3D: rounded bodies, separate doors with shadow gaps, bar
// handles on stand-offs, knobs, glass windows, displays and brushed-steel grain,
// in the finish chosen for each one (stainless, black, white, custom colour...).
// An appliance linked to an imported 3D model draws that model instead.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { resolveLook, type ApplianceLook } from '../lib/applianceLooks';
import type { Appliance, Box3 } from '../lib/types';
import { sinkObject } from './fixtures3d';
import { modelObject } from './models3d';

const keep = <T extends THREE.Material | THREE.BufferGeometry | THREE.Texture>(x: T): T => {
  x.userData.shared = true;
  return x;
};

/* ------------------------------------------------------------- textures */

let brushedNormal: THREE.CanvasTexture | null = null;
let brushedRough: THREE.CanvasTexture | null = null;
/** Fine horizontal grain of brushed steel, as a normal map and a roughness map. */
function brushedMaps() {
  if (brushedNormal && brushedRough) return { normal: brushedNormal, rough: brushedRough };
  const W = 512;
  const H = 512;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  };
  const nc = mk();
  const rc = mk();
  const n = nc.getContext('2d')!;
  const r = rc.getContext('2d')!;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ni = n.createImageData(W, H);
  const ri = r.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    // each row gets its own tilt; long streaks drift a little along the row
    const row = (rnd() - 0.5) * 16;
    let drift = 0;
    for (let x = 0; x < W; x++) {
      drift += (rnd() - 0.5) * 3;
      drift *= 0.97;
      const v = row + drift * 0.6 + (rnd() - 0.5) * 6;
      const i = (y * W + x) * 4;
      ni.data[i] = 128;
      ni.data[i + 1] = Math.max(0, Math.min(255, 128 + v));
      ni.data[i + 2] = 250;
      ni.data[i + 3] = 255;
      const g = Math.max(0, Math.min(255, 165 + v * 1.2));
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = g;
      ri.data[i + 3] = 255;
    }
  }
  n.putImageData(ni, 0, 0);
  r.putImageData(ri, 0, 0);
  const tex = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return keep(t);
  };
  brushedNormal = tex(nc);
  brushedRough = tex(rc);
  return { normal: brushedNormal, rough: brushedRough };
}

/* ------------------------------------------------------------ materials */

const mats = new Map<string, THREE.Material>();
const shared = <T extends THREE.Material>(key: string, make: () => T): T => {
  let m = mats.get(key) as T | undefined;
  if (!m) {
    m = keep(make());
    mats.set(key, m);
  }
  return m;
};

/** The body material for a look: metal, painted enamel or glass-like gloss. */
export function lookMaterial(l: ApplianceLook): THREE.MeshPhysicalMaterial {
  return shared(`look|${l.color}|${l.metal}|${l.roughness}|${l.brushed ? 1 : 0}|${l.clearcoat ?? 0}`, () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: l.color,
      metalness: l.metal,
      roughness: l.roughness,
      clearcoat: l.clearcoat ?? 0,
      clearcoatRoughness: 0.03,
      // bare metal and gloss mirror the room; matte paint hardly at all
      envMapIntensity: l.metal > 0.5 ? 1.6 : l.roughness < 0.2 ? 1.25 : 0.35,
      specularIntensity: l.roughness > 0.7 ? 0.25 : 1,
    });
    if (l.brushed) {
      const { normal, rough } = brushedMaps();
      m.normalMap = normal;
      m.normalScale = new THREE.Vector2(0.12, 0.12);
      m.roughnessMap = rough;
      m.anisotropy = 0.7;
    }
    return m;
  });
}

const glassBlack = () => shared('glassBlack', () => new THREE.MeshPhysicalMaterial({ color: '#08080a', metalness: 0.1, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }));
const glassSmoke = () => shared('glassSmoke', () => new THREE.MeshPhysicalMaterial({ color: '#1b1e22', metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.55, envMapIntensity: 1.8, depthWrite: false }));
const chrome = () => shared('chrome', () => new THREE.MeshPhysicalMaterial({ color: '#e2e5e9', metalness: 1, roughness: 0.08, envMapIntensity: 1.8 }));
const castIron = () => shared('castIron', () => new THREE.MeshStandardMaterial({ color: '#1c1d20', metalness: 0.35, roughness: 0.72 }));
const rubber = () => shared('rubber', () => new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: 0.75 }));
const cavity = () => shared('cavity', () => new THREE.MeshStandardMaterial({ color: '#25272b', roughness: 0.5, metalness: 0.2 }));
const interior = () => shared('interior', () => new THREE.MeshStandardMaterial({ color: '#b7bfc8', roughness: 0.45, emissive: '#eaf4ff', emissiveIntensity: 0.06 }));
const grille = () => shared('grille', () => new THREE.MeshStandardMaterial({ color: '#2f3135', metalness: 0.5, roughness: 0.45 }));
const glow = (c: string) => shared(`glow|${c}`, () => new THREE.MeshBasicMaterial({ color: c }));
const flat = (c: string, rough = 0.5, metal = 0) => shared(`flat|${c}|${rough}|${metal}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal }));

/** Handles: matte looks keep matching matte bars, everything else gets polished steel. */
const handleFor = (l: ApplianceLook) => (l.roughness > 0.7 ? lookMaterial(l) : l.metal > 0.5 && /^#[0-5]/.test(l.color) ? lookMaterial({ ...l, brushed: false, roughness: 0.15 }) : chrome());

/* ------------------------------------------------------------- geometry */

const geos = new Map<string, THREE.BufferGeometry>();
function rounded(w: number, h: number, d: number, r: number) {
  const W = Math.max(w, 0.5);
  const H = Math.max(h, 0.5);
  const D = Math.max(d, 0.5);
  const R = Math.max(0, Math.min(r, W / 2 - 0.01, H / 2 - 0.01, D / 2 - 0.01));
  const key = `${Math.round(W)}|${Math.round(H)}|${Math.round(D)}|${Math.round(R)}`;
  let g = geos.get(key);
  if (!g) {
    if (geos.size > 3000) geos.clear();
    g = keep(R > 0.5 ? new RoundedBoxGeometry(W, H, D, 3, R) : new THREE.BoxGeometry(W, H, D));
    geos.set(key, g);
  }
  return g;
}

type Swing = 'y' | 'x' | 'slide';

class Builder {
  g = new THREE.Group();
  /** draw doors open, drawers pulled out and the inside showing */
  open: boolean;
  constructor(open = false) {
    this.open = open;
  }
  /**
   * Whatever fn draws is one moving part (a door with its handle, a drawer...).
   * When the appliance is open it turns about the pivot: 'y' swings on a side
   * edge, 'x' drops down or lifts up, 'slide' pulls it forward by amount (mm).
   */
  hinged(kind: Swing, px: number, py: number, pz: number, amount: number, fn: () => void) {
    const n = this.g.children.length;
    fn();
    if (!this.open) return;
    const pivot = new THREE.Group();
    if (kind !== 'slide') pivot.position.set(px, py, pz);
    for (const c of this.g.children.slice(n)) {
      c.position.sub(pivot.position);
      pivot.add(c);
    }
    if (kind === 'y') pivot.rotation.y = amount;
    else if (kind === 'x') pivot.rotation.x = amount;
    else pivot.position.z += amount;
    this.g.add(pivot);
  }
  /** a body: solid when closed; open, a hollow case (back, sides, top, bottom) lined inside */
  body(x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, liner: THREE.Material, r = 0, t = 22) {
    if (!this.open) return this.box(x, y, z, w, h, d, mat, r);
    this.box(x, y, z, w, h, t, mat, r);
    this.box(x, y, z, t, h, d, mat, r);
    this.box(x + w - t, y, z, t, h, d, mat, r);
    this.box(x, y + h - t, z, w, t, d, mat, r);
    this.box(x, y, z, w, t, d, mat, r);
    const L = 2;
    this.box(x + t, y + t, z + t, w - 2 * t, h - 2 * t, L, liner, 0, false);
    this.box(x + t, y + t, z + t, L, h - 2 * t, d - t, liner, 0, false);
    this.box(x + w - t - L, y + t, z + t, L, h - 2 * t, d - t, liner, 0, false);
    this.box(x + t, y + h - t - L, z + t, w - 2 * t, L, d - t, liner, 0, false);
    this.box(x + t, y + t, z + t, w - 2 * t, L, d - t, liner, 0, false);
  }
  /** wire rack: a frame and cross wires, from its corner */
  rack(x: number, y: number, z: number, w: number, d: number, wires = 0) {
    const m = chrome();
    this.cyl(x + w / 2, y, z + 4, 3, w, m, 'x', 8);
    this.cyl(x + w / 2, y, z + d - 4, 3, w, m, 'x', 8);
    this.cyl(x + 4, y, z + d / 2, 3, d, m, 'z', 8);
    this.cyl(x + w - 4, y, z + d / 2, 3, d, m, 'z', 8);
    const n = wires || Math.max(4, Math.floor(w / 45));
    for (let i = 1; i < n; i++) this.cyl(x + (w * i) / n, y, z + d / 2, 1.8, d, m, 'z', 6);
  }
  /** rounded box from its corner (x, y, z) and size, like the rest of the app's boxes */
  box(x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, r = 0, shadow = true) {
    const m = new THREE.Mesh(rounded(w, h, d, r), mat);
    m.position.set(x + w / 2, y + h / 2, z + d / 2);
    m.castShadow = shadow;
    m.receiveShadow = true;
    this.g.add(m);
    return m;
  }
  /** cylinder along an axis */
  cyl(x: number, y: number, z: number, rad: number, len: number, mat: THREE.Material, axis: 'x' | 'y' | 'z' = 'y', seg = 28) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, seg), mat);
    if (axis === 'z') m.rotation.x = Math.PI / 2;
    if (axis === 'x') m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z);
    m.castShadow = true;
    this.g.add(m);
    return m;
  }
  /** bar handle on two stand-offs, sticking out from a front at z */
  bar(x: number, y: number, z: number, len: number, vertical: boolean, mat: THREE.Material, out = 32, rad = 7) {
    const cx = vertical ? x : x + len / 2;
    const cy = vertical ? y + len / 2 : y;
    this.cyl(cx, cy, z + out, rad, len, mat, vertical ? 'y' : 'x', 20);
    const inset = Math.min(30, len * 0.12);
    for (const t of [inset, len - inset]) this.cyl(vertical ? x : x + t, vertical ? y + t : y, z + out / 2, rad * 0.75, out, mat, 'z', 14);
  }
  /** round knob with a pointer line on a front at z */
  knob(x: number, y: number, z: number, rad: number, mat: THREE.Material) {
    this.cyl(x, y, z + 4, rad * 1.08, 4, chrome(), 'z');
    this.cyl(x, y, z + 15, rad, 20, mat, 'z');
    this.box(x - 1.5, y + rad * 0.2, z + 25, 3, rad * 0.7, 1, glow('#f5f5f4'), 0, false);
  }
  /** small lit display */
  display(x: number, y: number, z: number, w: number, h: number, color = '#7dd3fc') {
    this.box(x, y, z, w, h, 1.5, glassBlack(), 0, false);
    const digits = Math.max(2, Math.round(w / (h * 0.7)));
    const cw = (w * 0.7) / digits;
    for (let i = 0; i < digits; i++) this.box(x + w * 0.15 + i * cw + cw * 0.15, y + h * 0.25, z + 1.6, cw * 0.7, h * 0.5, 0.5, glow(color), 0, false);
  }
}

/* ----------------------------------------------------------- appliances */

/** Glass-fronted warming drawer (e.g. Hobbs): full black glass face, handle-less, a touch strip and the brand on the glass. */
function warmingDrawer(k: Builder, a: Appliance, l: ApplianceLook, b: Box3) {
  const front = b.z + b.d;
  const inner = lookMaterial({ ...l, color: '#3a3b3e', metal: 0.6, roughness: 0.35 });
  k.body(b.x + 6, b.y, b.z, b.w - 12, b.h - 4, b.d - 22, inner, cavity(), 2, 14);
  k.hinged('slide', 0, 0, 0, (b.d - 40) * 0.75, () => {
  if (k.open) {
    // the drawer itself: steel tray with a glass dish warming in it
    const dz = front - b.d + 30;
    const steelT = lookMaterial({ ...l, color: '#c9cdd2', metal: 0.9, roughness: 0.3 });
    k.box(b.x + 26, b.y + 16, dz, b.w - 52, 4, b.d - 52, steelT);
    for (const x of [b.x + 26, b.x + b.w - 30]) k.box(x, b.y + 16, dz, 4, b.h - 50, b.d - 52, steelT);
    k.box(b.x + 26, b.y + 16, dz, b.w - 52, b.h - 50, 4, steelT);
    k.box(b.x + b.w * 0.22, b.y + 20, dz + 40, b.w * 0.56, 50, b.d * 0.45, glassSmoke(), 12);
  }
  // the glass front, a little proud with a bevelled edge
  k.box(b.x, b.y, front - 22, b.w, b.h, 20, glassBlack(), 3);
  // recessed finger grip along the top edge
  k.box(b.x + 8, b.y + b.h - 14, front - 30, b.w - 16, 10, 12, lookMaterial({ ...l, color: '#b8bcc2', metal: 0.9, roughness: 0.25 }), 2, false);
  // touch strip: temperature dots and a display
  k.display(b.x + b.w / 2 - 34, b.y + b.h * 0.42, front + 0.5, 68, 18, '#fca5a5');
  for (let i = 0; i < 4; i++) k.box(b.x + b.w / 2 + 50 + i * 18, b.y + b.h * 0.48, front + 0.5, 8, 4, 0.5, glow(i < 2 ? '#f97316' : '#3f3f46'), 0, false);
  if (/hobbs/i.test(a.name)) k.box(b.x + 26, b.y + b.h * 0.46, front + 0.5, 60, 6, 0.5, glow('#d4d4d8'), 0, false);
  });
}

/** A countertop / built-in oven, microwave or warming drawer face. */
function ovenFront(k: Builder, l: ApplianceLook, b: Box3, kind: 'oven' | 'microwave' | 'compact') {
  const front = b.z + b.d;
  k.body(b.x, b.y, b.z, b.w, b.h, b.d - 22, lookMaterial(l), cavity(), 3, 18);
  if (kind === 'microwave') {
    const pw = Math.min(140, b.w * 0.24);
    if (k.open) {
      // glass turntable and the lamp inside
      const cw = b.w - pw - 40;
      k.cyl(b.x + 20 + cw / 2, b.y + 26, b.z + (b.d - 22) / 2, Math.min(cw, b.d - 60) * 0.42, 5, glassSmoke(), 'y', 40);
      k.box(b.x + b.w - pw - 60, b.y + b.h - 40, b.z + 30, 30, 4, 30, glow('#fde68a'), 0, false);
    }
    // glass door on the left (hinged on the left), control column on the right
    k.hinged('y', b.x + 6, 0, front - 22, -1.6, () => {
      k.box(b.x + 6, b.y + 6, front - 22, b.w - pw - 12, b.h - 12, 20, glassBlack(), 3);
      k.box(b.x + 30, b.y + 40, front - 1.5, b.w - pw - 60, b.h - 80, 1.5, glassSmoke(), 0, false);
      if (!k.open) k.box(b.x + 32, b.y + 42, front - 18, b.w - pw - 64, b.h - 84, 1, glow('#3b3f46'), 0, false);
    });
    k.box(b.x + b.w - pw, b.y + 6, front - 20, pw - 6, b.h - 12, 18, lookMaterial(l), 3);
    k.display(b.x + b.w - pw + 20, b.y + b.h - 70, front - 1, pw - 46, 26);
    k.knob(b.x + b.w - pw / 2 - 3, b.y + b.h * 0.42, front - 2, Math.min(24, pw * 0.18), lookMaterial(l));
    for (let i = 0; i < 3; i++) k.box(b.x + b.w - pw + 22 + i * ((pw - 50) / 3), b.y + 40, front - 1, (pw - 60) / 3, 14, 2, flat('#3f4247'), 2, false);
    return;
  }
  // control strip with knobs and a clock across the top, door with window and bar handle below
  const panelH = Math.min(95, b.h * 0.16);
  k.box(b.x + 4, b.y + b.h - panelH, front - 20, b.w - 8, panelH - 4, 18, lookMaterial(l), 3);
  k.box(b.x + b.w * 0.3, b.y + b.h - panelH + 14, front - 2, b.w * 0.4, panelH - 32, 2, glassBlack(), 2, false);
  k.display(b.x + b.w / 2 - 40, b.y + b.h - panelH + 24, front, 80, panelH - 52, '#fdba74');
  const kr = Math.min(22, panelH * 0.26);
  k.knob(b.x + b.w * 0.14, b.y + b.h - panelH / 2 - 2, front - 2, kr, lookMaterial(l));
  k.knob(b.x + b.w * 0.86, b.y + b.h - panelH / 2 - 2, front - 2, kr, lookMaterial(l));
  const dh = b.h - panelH - 10;
  if (k.open) ovenInside(k, b.x + 18, b.y + 18, b.z + 18, b.w - 36, dh - 30, b.d - 40);
  k.hinged('x', 0, b.y + 4, front, 1.45, () => {
  k.box(b.x + 4, b.y + 4, front - 22, b.w - 8, dh, 22, glassBlack(), 4);
  k.box(b.x + 4, b.y + 4 + dh - 70, front - 21, b.w - 8, 70, 22, lookMaterial(l), 4);
  const wi = { x: b.x + b.w * 0.12, y: b.y + dh * 0.14, w: b.w * 0.76, h: dh * 0.6 };
  k.box(wi.x, wi.y, front - 1, wi.w, wi.h, 1.5, glassSmoke(), 6, false);
  k.box(wi.x + 10, wi.y + 10, front - 17, wi.w - 20, wi.h - 20, 1, cavity(), 0, false);
  k.box(wi.x + 20, wi.y + wi.h * 0.35, front - 16, wi.w - 40, 3, 1, chrome(), 0, false);
  k.bar(b.x + b.w * 0.1, b.y + dh - 35, front, b.w * 0.8, false, handleFor(l));
  });
}

/** Inside an open oven: two shelf racks, a baking tray and the lamp. */
function ovenInside(k: Builder, x: number, y: number, z: number, w: number, h: number, d: number) {
  k.rack(x + 4, y + h * 0.3, z + 10, w - 8, d - 20);
  k.rack(x + 4, y + h * 0.62, z + 10, w - 8, d - 20);
  k.box(x + 10, y + h * 0.3 + 4, z + 20, w - 20, 18, d - 40, flat('#1f2125', 0.35, 0.3), 3);
  for (let i = 1; i <= 4; i++) for (const sx of [x, x + w - 6]) k.box(sx, y + (h * i) / 5, z + 10, 6, 4, d - 20, chrome(), 0, false);
  k.box(x + w - 50, y + h - 8, z + 20, 34, 6, 34, glow('#fde68a'), 0, false);
}

function fridge(k: Builder, a: Appliance, l: ApplianceLook, b: Box3) {
  const body = lookMaterial(l);
  const hm = handleFor(l);
  const v = `${a.variant} ${a.name}`;
  const bar = /bar fridge|beverage|bar /i.test(v);
  const glassDoor = /glass/i.test(v);
  const chest = /chest/i.test(v);
  const integrated = /integrated/i.test(a.variant);
  const front = b.z + b.d;
  const doorD = 30;
  const gap = 4;
  if (chest) {
    if (k.open) {
      // open top: a lined well with a hanging basket
      k.box(b.x, b.y + 50, b.z, b.w, 30, b.d, body, 8);
      for (const [x, z, w, d] of [[b.x, b.z, b.w, 40], [b.x, front - 40, b.w, 40], [b.x, b.z, 40, b.d], [b.x + b.w - 40, b.z, 40, b.d]] as const) k.box(x, b.y + 50, z, w, b.h - 110, d, body, 8);
      k.box(b.x + 40, b.y + 80, b.z + 40, b.w - 80, 2, b.d - 80, interior(), 0, false);
      k.rack(b.x + 50, b.y + b.h - 150, b.z + 50, b.w * 0.4, b.d - 100);
      for (let i = 0; i < 4; i++) k.box(b.x + 70 + i * 110, b.y + 82, b.z + 70, 90, 70 + (i % 2) * 40, b.d * 0.4, flat(['#93c5fd', '#e5e7eb', '#fca5a5', '#bbf7d0'][i], 0.6), 6);
    } else k.box(b.x, b.y + 50, b.z, b.w, b.h - 110, b.d, body, 14);
    k.box(b.x, b.y, b.z + 20, b.w, 50, b.d - 40, rubber(), 6);
    // the lid lifts on hinges along the back
    k.hinged('x', 0, b.y + b.h, b.z - 2, -1.35, () => {
      k.box(b.x - 2, b.y + b.h - 60, b.z - 2, b.w + 4, 60, b.d + 4, body, 14);
      k.box(b.x + b.w * 0.35, b.y + b.h - 50, front + 2, b.w * 0.3, 24, 18, rubber(), 6);
    });
    k.display(b.x + 30, b.y + b.h - 120, front, 60, 18, '#86efac');
    return;
  }
  // cabinet (sides and top), slightly set back from the doors
  k.body(b.x, b.y, b.z, b.w, b.h, b.d - doorD, integrated ? flat('#e9eaec', 0.6) : body, interior(), 8, 34);
  const kick = integrated ? 0 : Math.min(70, b.h * 0.05);
  if (kick) {
    k.box(b.x + 12, b.y, front - doorD - 4, b.w - 24, kick, 6, grille(), 2);
    for (let i = 0; i < 10; i++) k.box(b.x + 30 + i * ((b.w - 60) / 10), b.y + 14, front - doorD + 2, (b.w - 60) / 10 - 8, kick - 28, 1, castIron(), 0, false);
  }
  const y0 = b.y + kick + gap;
  const H = b.h - kick - gap * 2;
  /** inside a compartment of an open fridge: glass shelves, food and a crisper drawer */
  const inside = (x: number, y: number, w: number, h: number) => {
    const z0 = b.z + 40;
    const d = b.d - doorD - 60;
    const n = Math.max(1, Math.round(h / 360));
    const foods = ['#f97316', '#16a34a', '#facc15', '#ef4444', '#f1f5f9', '#60a5fa'];
    for (let i = 0; i < n; i++) {
      const sy = y + 40 + (i * (h - 60)) / n;
      if (i > 0) k.box(x + 34, sy, z0, w - 68, 5, d, glassSmoke(), 0, false);
      if (i === 0 && h > 500) {
        k.box(x + 40, sy - 30, z0 + 10, w - 80, 170, d - 20, flat('#dbe4ea', 0.15), 6);
        continue;
      }
      const m = Math.max(1, Math.floor((w - 80) / 120));
      for (let j = 0; j < m; j++) {
        const cx = x + 50 + j * ((w - 100) / m) + 40;
        const c = foods[(i * 3 + j) % foods.length];
        if ((i + j) % 2) k.cyl(cx, sy + 60, z0 + d * 0.4, 32, 110, flat(c, 0.4), 'y', 16);
        else k.box(cx - 40, sy + 6, z0 + d * 0.25, 80, 90, 110, flat(c, 0.6), 8);
      }
    }
    k.box(x + w / 2 - 30, y + h - 30, z0 + 20, 60, 6, 40, glow('#f0f9ff'), 0, false);
  };
  /** a door with whatever sits on it (handle, dispenser); hinge 'l' / 'r' swings it, 'slide' pulls a drawer */
  const door = (x: number, y: number, w: number, h: number, hinge: 'l' | 'r' | 'slide', glass = false, extra?: () => void) => {
    const f = 34;
    if (glass) {
      // lit interior with shelves and drinks behind the glass
      const dz = k.open ? -60 : 0;
      if (!k.open) k.box(x + f, y + f, front - doorD - 8, w - 2 * f, h - 2 * f, doorD + 10, interior(), 0, false);
      const shelves = Math.max(2, Math.round((h - 2 * f) / 210));
      const sh = (h - 2 * f) / shelves;
      for (let i = 0; i < shelves; i++) {
        const sy = y + f + i * sh;
        k.box(x + f, sy, front - doorD - 6 + dz, w - 2 * f, 6, doorD, chrome(), 0, false);
        const n = Math.max(2, Math.floor((w - 2 * f) / 72));
        for (let j = 0; j < n; j++) {
          const cx = x + f + ((j + 0.5) * (w - 2 * f)) / n;
          if (/wine/i.test(v)) {
            k.cyl(cx, sy + 40, front - doorD + 8 + dz, 32, 60, flat(j % 2 ? '#3f1d16' : '#2f3f2a', 0.15, 0.2), 'z', 16);
          } else {
            const ch = Math.min(sh * 0.62, 125);
            k.cyl(cx, sy + 6 + ch / 2, front - doorD + 6 + dz, 32, ch, flat(['#b91c1c', '#d4d4d8', '#15803d', '#1d4ed8'][(i + j) % 4], 0.3, 0.6), 'y', 18);
          }
        }
      }
      k.box(x + f + 4, y + h - f - 6, front - doorD - 7 + dz, w - 2 * f - 8, 4, 4, glow('#e0f2fe'), 0, false);
    } else if (k.open && hinge !== 'slide') inside(x, y, w, h);
    const kind: Swing = hinge === 'slide' ? 'slide' : 'y';
    const amount = hinge === 'slide' ? (b.d - doorD) * 0.6 : hinge === 'l' ? -1.75 : 1.75;
    k.hinged(kind, hinge === 'l' ? x : x + w, 0, front - doorD, amount, () => {
      if (glass && k.open) {
        // the frame alone, so the glass shows the room behind it
        k.box(x, y, front - doorD, f, h, doorD, body, 4);
        k.box(x + w - f, y, front - doorD, f, h, doorD, body, 4);
        k.box(x, y, front - doorD, w, f, doorD, body, 4);
        k.box(x, y + h - f, front - doorD, w, f, doorD, body, 4);
      } else k.box(x, y, front - doorD, w, h, doorD, body, glass ? 6 : 8);
      if (glass) k.box(x + f, y + f, front - 2, w - 2 * f, h - 2 * f, 2, glassSmoke(), 0, false);
      if (k.open && !glass && hinge !== 'slide') {
        // door shelves on the inside of the door, with bottles in the lowest
        for (const t of [0.12, 0.42, 0.7]) if (h * t + 100 < h) k.box(x + 50, y + h * t, front - doorD - 80, w - 100, 90, 80, glassSmoke(), 4, false);
        for (let j = 0; j < Math.floor((w - 120) / 80); j++) k.cyl(x + 90 + j * 80, y + h * 0.12 + 120, front - doorD - 40, 30, 230, flat(['#166534', '#e5e7eb', '#b45309'][j % 3], 0.2, 0.2), 'y', 14);
      }
      if (hinge === 'slide' && k.open) {
        // the drawer basket that comes out with the front
        k.box(x + 30, y + 20, front - doorD - (b.d - doorD - 60), w - 60, h - 60, 4, flat('#dbe4ea', 0.15), 0, false);
        k.box(x + 30, y + 20, front - doorD - (b.d - doorD - 60), w - 60, 4, b.d - doorD - 60, flat('#dbe4ea', 0.15), 0, false);
        for (const xx of [x + 30, x + w - 34]) k.box(xx, y + 20, front - doorD - (b.d - doorD - 60), 4, h - 60, b.d - doorD - 60, flat('#dbe4ea', 0.15), 0, false);
      }
      extra?.();
    });
  };
  if (/side by side/i.test(v)) {
    const fw = b.w * 0.42;
    door(b.x, y0, fw - gap / 2, H, 'l', false, () => {
      // water and ice dispenser
      k.box(b.x + fw * 0.2, y0 + H * 0.55, front - 6, fw * 0.6, H * 0.18, 8, glassBlack(), 6);
      k.box(b.x + fw * 0.3, y0 + H * 0.57, front - 1, fw * 0.4, H * 0.08, 2, cavity(), 2, false);
      k.bar(b.x + fw - 40, y0 + H * 0.25, front, H * 0.5, true, hm);
    });
    door(b.x + fw + gap / 2, y0, b.w - fw - gap / 2, H, 'r', false, () => k.bar(b.x + fw + 30, y0 + H * 0.25, front, H * 0.5, true, hm));
  } else if (/french/i.test(v)) {
    const lowH = H * 0.3;
    door(b.x, y0, b.w, lowH, 'slide', false, () => k.bar(b.x + b.w * 0.15, y0 + lowH - 40, front, b.w * 0.7, false, hm));
    door(b.x, y0 + lowH + gap, b.w / 2 - gap / 2, H - lowH - gap, 'l', false, () => k.bar(b.x + b.w / 2 - 36, y0 + lowH + 80, front, (H - lowH) * 0.55, true, hm));
    door(b.x + b.w / 2 + gap / 2, y0 + lowH + gap, b.w / 2 - gap / 2, H - lowH - gap, 'r', false, () => {
      k.bar(b.x + b.w / 2 + 28, y0 + lowH + 80, front, (H - lowH) * 0.55, true, hm);
      k.display(b.x + b.w / 2 + 70, y0 + H - 160, front, 90, 24);
    });
  } else if (/top freezer|double/i.test(v)) {
    const topH = H * 0.28;
    door(b.x, y0 + H - topH, b.w, topH, 'r', false, () => k.bar(b.x + 40, y0 + H - topH + 30, front, topH * 0.55, true, hm));
    door(b.x, y0, b.w, H - topH - gap, 'r', false, () => k.bar(b.x + 40, y0 + (H - topH) * 0.55, front, (H - topH) * 0.38, true, hm));
  } else if (integrated) {
    // hidden behind a cabinet door: the white liner and the fixing slides (the cabinet door carries them when open)
    if (k.open) inside(b.x, y0, b.w, H);
    else {
      k.box(b.x + 4, y0, front - doorD, b.w - 8, H, 8, flat('#f4f4f5', 0.5), 4);
      for (const t of [0.25, 0.7]) k.box(b.x + 20, y0 + H * t, front - doorD + 8, b.w - 40, 12, 6, flat('#d4d4d8', 0.4, 0.4), 0, false);
    }
  } else if (/twin|dual/i.test(v)) {
    door(b.x, y0, b.w / 2 - gap / 2, H, 'l', glassDoor, () => k.bar(b.x + b.w / 2 - 40, y0 + H * 0.3, front, H * 0.45, true, hm, 24, 6));
    door(b.x + b.w / 2 + gap / 2, y0, b.w / 2 - gap / 2, H, 'r', glassDoor, () => k.bar(b.x + b.w / 2 + 34, y0 + H * 0.3, front, H * 0.45, true, hm, 24, 6));
  } else if (bar || H < 1000) {
    // under-counter: recessed top handle or short bar
    door(b.x, y0, b.w, H, glassDoor ? 'l' : 'r', glassDoor, () => {
      if (glassDoor) k.bar(b.x + b.w - 50, y0 + H * 0.3, front, H * 0.45, true, hm, 24, 6);
      else k.box(b.x + b.w * 0.15, y0 + H - 34, front - 2, b.w * 0.7, 24, 6, rubber(), 6, false);
    });
  } else door(b.x, y0, b.w, H, 'r', glassDoor, () => k.bar(b.x + 40, y0 + H * 0.45, front, H * 0.35, true, hm));
}

function hob(k: Builder, a: Appliance, l: ApplianceLook, b: Box3) {
  const gas = /gas/i.test(a.variant) && !/electric/i.test(a.variant);
  const induction = /induction/i.test(a.variant);
  // gas: enamel / steel top; electric and induction: bevelled black glass with a steel trim
  if (gas && l.metal > 0.5) k.box(b.x, b.y, b.z, b.w, 6, b.d, lookMaterial(l), 3);
  else {
    k.box(b.x, b.y, b.z, b.w, 6, b.d, gas ? glassBlack() : chrome(), 3);
    k.box(b.x + 3, b.y + 1, b.z + 3, b.w - 6, 6, b.d - 6, glassBlack(), 3);
  }
  const plates = a.plates ?? (b.w > 700 ? 6 : 4);
  const spots: [number, number, number][] = [];
  if (plates <= 2) spots.push([0.5, 0.28, 1], [0.5, 0.72, 1]);
  else if (plates === 5) spots.push([0.18, 0.28, 0.9], [0.18, 0.72, 0.9], [0.5, 0.5, 1.25], [0.82, 0.28, 0.9], [0.82, 0.72, 0.9]);
  else {
    const cols = Math.ceil(plates / 2);
    for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) spots.push([(i + 0.5) / cols, j === 0 ? 0.3 : 0.7, (i + j) % 2 ? 1.15 : 0.9]);
  }
  const r0 = Math.min(b.w / Math.max(2, Math.ceil(plates / 2)) / 2.6, b.d / 5.2);
  spots.forEach(([u, v, sz], i) => {
    const x = b.x + b.w * u;
    const z = b.z + b.d * v;
    const r = r0 * sz;
    const isGas = gas || (/combo|gas \//i.test(a.variant + a.name) && i < 2);
    if (isGas) {
      k.cyl(x, b.y + 12, z, r * 0.45, 12, castIron());
      k.cyl(x, b.y + 19, z, r * 0.3, 3, flat('#8a8f96', 0.35, 0.8));
      k.cyl(x, b.y + 21, z, r * 0.18, 2, flat('#111', 0.6));
      // cast-iron pan support: ring plus four fingers
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, 4, 6, 28), castIron());
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, b.y + 26, z);
      k.g.add(ring);
      for (let q = 0; q < 4; q++) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(r * 0.7, 10, 7), castIron());
        const ang = (q * Math.PI) / 2 + Math.PI / 4;
        f.position.set(x + Math.cos(ang) * r * 0.62, b.y + 28, z + Math.sin(ang) * r * 0.62);
        f.rotation.y = -ang;
        k.g.add(f);
      }
    } else {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.92, r, 48), glow(induction ? '#9ca3af' : '#7f1d1d'));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, b.y + 7.2, z);
      k.g.add(ring);
      if (!induction) {
        const inner = new THREE.Mesh(new THREE.CircleGeometry(r * 0.85, 40), flat('#1f1012', 0.3));
        inner.rotation.x = -Math.PI / 2;
        inner.position.set(x, b.y + 7.1, z);
        k.g.add(inner);
      }
    }
  });
  if (gas) for (let i = 0; i < plates; i++) {
    const x = b.x + (b.w * (i + 0.5)) / plates;
    k.cyl(x, b.y + 8, b.z + b.d - 30, 17, 4, chrome());
    k.cyl(x, b.y + 20, b.z + b.d - 30, 14, 22, l.metal > 0.5 ? lookMaterial(l) : castIron());
  }
  else {
    // touch slider and zone markers
    k.box(b.x + b.w * 0.3, b.y + 7, b.z + b.d - 45, b.w * 0.4, 0.5, 12, glow('#e5e7eb'), 0, false);
    for (let i = 0; i < plates; i++) k.cyl(b.x + b.w * 0.2 + ((b.w * 0.6) * i) / Math.max(1, plates - 1), b.y + 7.2, b.z + b.d - 22, 5, 0.5, glow('#f87171'), 'y', 12);
  }
}

function hood(k: Builder, a: Appliance, l: ApplianceLook, b: Box3) {
  const m = lookMaterial(l);
  // a hood in a low space (under a raised wall cabinet) is drawn as a slim visor
  if (/chimney/i.test(a.variant) && b.h >= 150) {
    // tapered canopy in profile, extruded across the width, with a flue cover above
    const ch = Math.min(220, b.h * 0.35);
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(b.d, 0);
    s.lineTo(b.d, 45);
    s.lineTo(b.d * 0.5, ch);
    s.lineTo(0, ch);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: b.w, bevelEnabled: true, bevelSize: 2, bevelThickness: 2, bevelSegments: 2 });
    geo.rotateY(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(b.x + b.w, b.y, b.z);
    mesh.castShadow = true;
    k.g.add(mesh);
    k.box(b.x + b.w * 0.3, b.y + ch, b.z, b.w * 0.4, b.h - ch, b.d * 0.5, m, 2);
    // baffle filters and two lights underneath
    k.box(b.x + 20, b.y - 1, b.z + 20, b.w - 40, 2, b.d - 50, grille(), 0, false);
    for (let i = 1; i < 6; i++) k.box(b.x + 20 + ((b.w - 40) * i) / 6, b.y - 2, b.z + 20, 2, 1, b.d - 50, castIron(), 0, false);
    for (const t of [0.2, 0.8]) k.cyl(b.x + b.w * t, b.y - 2, b.z + b.d - 40, 18, 1.5, glow('#fefce8'), 'y', 20);
    k.box(b.x + b.w / 2 - 60, b.y + 15, b.z + b.d + 1, 120, 16, 1, glassBlack(), 2, false);
  } else {
    const vh = b.h < 120 ? b.h : 40;
    k.box(b.x, b.y, b.z, b.w, vh, b.d, m, 3);
    k.box(b.x + 15, b.y - 1, b.z + 15, b.w - 30, 2, b.d - 60, grille(), 0, false);
    k.box(b.x, b.y, b.z + b.d - 40, b.w, Math.min(40, vh), 40, glassBlack(), 3);
    for (const t of [0.25, 0.75]) k.cyl(b.x + b.w * t, b.y - 2, b.z + b.d / 2, 14, 1.5, glow('#fefce8'), 'y', 20);
  }
}

function washer(k: Builder, a: Appliance, l: ApplianceLook, b: Box3) {
  const m = lookMaterial(l);
  const front = b.z + b.d;
  const top = /top load/i.test(a.variant);
  k.box(b.x, b.y, b.z, b.w, b.h, b.d, m, 10);
  if (top) {
    if (k.open) {
      k.cyl(b.x + b.w / 2, b.y + b.h + 0.5, b.z + 120 + (b.d - 160) / 2, Math.min(b.w - 90, b.d - 190) / 2, 2, cavity(), 'y', 40);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.min(b.w - 90, b.d - 190) / 2, 8, 10, 40), chrome());
      ring.rotation.x = Math.PI / 2;
      ring.position.set(b.x + b.w / 2, b.y + b.h + 2, b.z + 120 + (b.d - 160) / 2);
      k.g.add(ring);
    }
    k.hinged('x', 0, b.y + b.h, b.z + 120, -1.3, () => k.box(b.x + 30, b.y + b.h, b.z + 120, b.w - 60, 3, b.d - 160, glassSmoke(), 6));
    k.box(b.x, b.y + b.h - 2, b.z, b.w, 110, 70, m, 8);
    k.display(b.x + b.w / 2 - 50, b.y + b.h + 50, b.z + 70, 100, 26);
    k.knob(b.x + 90, b.y + b.h + 55, b.z + 68, 28, m);
    return;
  }
  // detergent drawer, control strip, porthole door with chrome ring and glass
  const panel = 110;
  k.box(b.x + 20, b.y + b.h - panel + 14, front - 1, b.w * 0.32, panel - 30, 4, m, 4);
  k.box(b.x + b.w * 0.4, b.y + b.h - panel + 20, front, b.w * 0.42, panel - 40, 2, glassBlack(), 3, false);
  k.display(b.x + b.w * 0.55, b.y + b.h - panel + 32, front + 1, b.w * 0.18, 22);
  k.knob(b.x + b.w * 0.47, b.y + b.h - panel / 2, front, 26, m);
  const r = Math.min(b.w * 0.33, (b.h - panel) * 0.38);
  const cx = b.x + b.w / 2;
  const cy = b.y + (b.h - panel) * 0.5 + 20;
  if (k.open) {
    // the drum: a dark opening with a steel rim and a rubber seal
    k.cyl(cx, cy, front + 0.5, r - 10, 2, cavity(), 'z', 40);
    const seal = new THREE.Mesh(new THREE.TorusGeometry(r - 10, 10, 10, 40), rubber());
    seal.position.set(cx, cy, front + 2);
    k.g.add(seal);
    k.cyl(cx, cy, front + 1.5, r * 0.55, 1, flat('#8d939a', 0.3, 0.9), 'z', 32);
  }
  k.hinged('y', cx - r - 22, 0, front + 12, -1.7, () => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 22, 18, 48), /dryer/i.test(a.variant) ? m : chrome());
    ring.position.set(cx, cy, front + 12);
    ring.castShadow = true;
    k.g.add(ring);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(r * 1.6, 32, 16, 0, Math.PI * 2, 0, 0.66), glassSmoke());
    lens.rotation.x = Math.PI / 2;
    lens.position.set(cx, cy, front - r * 1.6 * Math.cos(0.66) + 22);
    k.g.add(lens);
    if (!k.open) k.cyl(cx, cy, front - 2, r - 6, 4, flat('#9aa0a6', 0.25, 0.9), 'z', 40);
    k.box(cx + r + 6, cy - 30, front + 4, 18, 60, 16, rubber(), 6);
  });
  k.box(b.x + 20, b.y + 10, front - 2, b.w - 40, 60, 3, flat(l.color, 0.6), 4, false);
}

function cooker(k: Builder, a: Appliance, l: ApplianceLook, b: Box3) {
  const m = lookMaterial(l);
  const front = b.z + b.d;
  k.body(b.x, b.y, b.z, b.w, b.h, b.d - 20, m, cavity(), 6, 18);
  // storage drawer, oven door with window, control panel with knobs, then the hob on top
  const drawer = 130;
  const panelH = 100;
  const dh = b.h - drawer - panelH - 12;
  if (k.open) {
    k.box(b.x + 18, b.y + drawer - 4, b.z + 18, b.w - 36, 8, b.d - 40, m); // oven floor over the drawer
    ovenInside(k, b.x + 18, b.y + drawer + 4, b.z + 18, b.w - 36, dh - 10, b.d - 40);
  }
  k.hinged('slide', 0, 0, 0, (b.d - 20) * 0.5, () => {
    k.box(b.x + 6, b.y + 20, front - 20, b.w - 12, drawer - 26, 20, m, 4);
    k.box(b.x + b.w * 0.25, b.y + drawer - 40, front + 2, b.w * 0.5, 16, 10, handleFor(l), 4);
    if (k.open) k.box(b.x + 30, b.y + 24, front - 20 - (b.d - 80), b.w - 60, 6, b.d - 80, cavity());
  });
  k.hinged('x', 0, b.y + drawer + 4, front, 1.45, () => {
  k.box(b.x + 6, b.y + drawer + 4, front - 22, b.w - 12, dh, 22, m, 4);
  const wi = { x: b.x + b.w * 0.14, y: b.y + drawer + dh * 0.15, w: b.w * 0.72, h: dh * 0.58 };
  k.box(wi.x, wi.y, front - 1, wi.w, wi.h, 1.5, glassSmoke(), 6, false);
  k.box(wi.x + 10, wi.y + 10, front - 17, wi.w - 20, wi.h - 20, 1, cavity(), 0, false);
  k.bar(b.x + b.w * 0.1, b.y + drawer + dh - 40, front, b.w * 0.8, false, handleFor(l));
  });
  const py = b.y + b.h - panelH;
  k.box(b.x + 4, py, front - 22, b.w - 8, panelH - 6, 22, /gas/i.test(a.variant) ? m : glassBlack(), 4);
  const n = /electric/i.test(a.variant) ? 5 : 5;
  for (let i = 0; i < n; i++) k.knob(b.x + b.w * (0.12 + (0.76 * i) / (n - 1)), py + panelH / 2 - 3, front, 18, castIron());
  hob(k, { ...a, plates: 4, variant: /electric/i.test(a.variant) ? 'Electric' : 'Gas' }, l, { x: b.x, y: b.y + b.h, z: b.z, w: b.w, h: 6, d: b.d - 20 });
}

function dishwasher(k: Builder, a: Appliance, l: ApplianceLook, b: Box3) {
  const front = b.z + b.d;
  if (/integrated/i.test(a.variant)) {
    // hidden behind a cabinet door: steel tub and a control edge along the top
    const tub = lookMaterial({ ...l, ...(l.metal < 0.5 ? { color: '#c4c8cd', metal: 1, roughness: 0.34, brushed: true } : {}) });
    k.body(b.x, b.y, b.z, b.w, b.h - 50, b.d - 10, tub, tub, 4, 20);
    if (k.open) {
      k.box(b.x, b.y + b.h - 50, b.z, b.w, 50, b.d - 10, tub, 4);
      dishRacks(k, b.x + 20, b.y + 20, b.z + 20, b.w - 40, b.h - 100, b.d - 50, 0);
    }
    k.box(b.x + 2, b.y + b.h - 50, front - 10, b.w - 4, 46, 10, flat('#2a2b2e', 0.4), 2);
    k.display(b.x + b.w / 2 - 40, b.y + b.h - 40, front, 80, 20);
    return;
  }
  const m = lookMaterial(l);
  const tub = lookMaterial({ color: '#c4c8cd', metal: 1, roughness: 0.34, brushed: true } as ApplianceLook);
  k.body(b.x, b.y, b.z, b.w, b.h, b.d - 24, m, tub, 8, 20);
  if (k.open) dishRacks(k, b.x + 20, b.y + 80, b.z + 20, b.w - 40, b.h - 110, b.d - 50, b.d * 0.45);
  // the door drops down on hinges along its bottom edge
  k.hinged('x', 0, b.y + 70, front, 1.5, () => {
    k.box(b.x + 4, b.y + 70, front - 24, b.w - 8, b.h - 74, 24, m, 6);
    k.box(b.x + 4, b.y + b.h - 80, front - 23, b.w - 8, 76, 24, glassBlack(), 6);
    k.display(b.x + b.w / 2 - 45, b.y + b.h - 55, front + 1, 90, 24);
    k.box(b.x + b.w * 0.25, b.y + b.h - 120, front + 1, b.w * 0.5, 18, 12, handleFor(l), 6);
  });
  k.box(b.x + 12, b.y, front - 50, b.w - 24, 66, 10, grille(), 2);
}

/** Dishwasher racks: plates standing in the lower one (pulled out by out mm), cups and glasses in the upper one. */
function dishRacks(k: Builder, x: number, y: number, z: number, w: number, h: number, d: number, out: number) {
  const plate = flat('#f8fafc', 0.25);
  k.hinged('slide', 0, 0, 0, out, () => {
    k.rack(x, y + 30, z, w, d);
    const n = Math.max(4, Math.floor((w - 40) / 32));
    for (let i = 0; i < n; i++) k.cyl(x + 30 + i * ((w - 60) / (n - 1)), y + 30 + 110, z + d * 0.55, 110, 8, plate, 'x', 32);
  });
  k.rack(x, y + h * 0.58, z, w, d);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(34, 26, 90, 18, 1, true), j ? glassSmoke() : plate);
    c.rotation.x = Math.PI;
    c.position.set(x + 50 + i * ((w - 100) / 4), y + h * 0.58 + 50, z + 70 + j * (d - 140));
    k.g.add(c);
  }
}

function bin(k: Builder, l: ApplianceLook, b: Box3) {
  const m = lookMaterial(l);
  k.box(b.x, b.y + 10, b.z, b.w, b.h - 50, b.d, m, Math.min(b.w, b.d) * 0.2);
  k.box(b.x - 3, b.y + b.h - 50, b.z - 3, b.w + 6, 50, b.d + 6, lookMaterial({ ...l, roughness: 0.15, metal: Math.max(l.metal, 0.6) }), Math.min(b.w, b.d) * 0.2);
  k.box(b.x + b.w * 0.3, b.y, b.z + b.d - 10, b.w * 0.4, 20, 60, rubber(), 6);
}

/** A stool: padded round seat, four slim legs, a footrest ring and an optional backrest (on the front, away from the counter). */
function stool(k: Builder, a: Appliance, l: ApplianceLook, b: Box3) {
  const back = /back/i.test(a.variant);
  const seatH = back ? Math.min(b.h, 650) : b.h;
  const cx = b.x + b.w / 2;
  const cz = b.z + b.d / 2;
  const r = Math.min(b.w, b.d) / 2 - 10;
  const seat = lookMaterial(l);
  const metal = flat('#1c1d20', 0.35, 0.7);
  k.cyl(cx, b.y + seatH - 25, cz, r, 50, seat, 'y', 40);
  k.cyl(cx, b.y + seatH - 55, cz, r * 0.82, 12, metal, 'y', 32);
  const leg = r * 0.62;
  const legH = seatH - 55;
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.cyl(cx + dx * leg * 0.72, b.y + legH / 2, cz + dz * leg * 0.72, 11, legH, metal, 'y', 14);
  // footrest: four rails at about a third of the height
  const fy = b.y + Math.min(300, seatH * 0.42);
  const fl = leg * 0.72;
  k.cyl(cx, fy, cz - fl, 8, fl * 2, metal, 'x', 12);
  k.cyl(cx, fy, cz + fl, 8, fl * 2, metal, 'x', 12);
  k.cyl(cx - fl, fy, cz, 8, fl * 2, metal, 'z', 12);
  k.cyl(cx + fl, fy, cz, 8, fl * 2, metal, 'z', 12);
  if (back) {
    const bh = b.h - seatH;
    for (const dx of [-1, 1]) k.cyl(cx + dx * leg * 0.72, b.y + seatH + bh / 2 - 20, cz + leg * 0.72, 9, bh + 40, metal, 'y', 12);
    k.box(cx - r * 0.85, b.y + b.h - 160, cz + leg * 0.72 - 15, r * 1.7, 150, 30, seat, 12);
  }
}

/**
 * The 3D object for an appliance inside a box (x / y / z corner in mm, front
 * facing +z), in the finish chosen for it (look id or "#rrggbb|finish").
 */
export function applianceObject(a: Appliance, b: Box3, look?: string | null, open = false): THREE.Object3D {
  if (a.modelId) {
    const m = modelObject(a.modelId, b, a.modelTurn ?? 0);
    if (m) return m;
  }
  const l = resolveLook(look, a);
  const k = new Builder(open);
  switch (a.category) {
    case 'hob':
      hob(k, a, l, b);
      break;
    case 'downdraft':
      k.box(b.x, b.y, b.z, b.w, b.h, b.d, glassBlack(), 4);
      k.box(b.x + 15, b.y + b.h - 70, b.z + b.d, b.w - 30, 50, 1, grille(), 0, false);
      k.box(b.x, b.y + b.h - 4, b.z, b.w, 4, b.d, lookMaterial(l.metal > 0.5 ? l : resolveLook('stainless', a)), 2);
      break;
    case 'sink':
      k.g.add(sinkObject(a, b));
      break;
    case 'oven':
      if (/warming/i.test(a.variant)) warmingDrawer(k, a, l, b);
      else ovenFront(k, l, b, b.h < 500 ? 'compact' : 'oven');
      break;
    case 'microwave':
      if (a.placement === 'freestanding') {
        k.box(b.x, b.y + 8, b.z, b.w, b.h - 8, b.d, lookMaterial(l), 14);
        for (const x of [b.x + 30, b.x + b.w - 50]) for (const z of [b.z + 30, b.z + b.d - 50]) k.box(x, b.y, z, 20, 8, 20, rubber(), 3);
        ovenFront(k, l, { ...b, y: b.y + 8, h: b.h - 8, d: 24, z: b.z + b.d - 24 }, 'microwave');
      } else ovenFront(k, l, b, 'microwave');
      break;
    case 'wineCooler':
      fridge(k, { ...a, name: `${a.name} glass wine` }, l, b);
      break;
    case 'fridge':
      fridge(k, a, l, b);
      break;
    case 'dishwasher':
      dishwasher(k, a, l, b);
      break;
    case 'washer':
      washer(k, a, l, b);
      break;
    case 'cooker':
      cooker(k, a, l, b);
      break;
    case 'hood':
      hood(k, a, l, b);
      break;
    default:
      if (/tv/i.test(a.variant)) {
        const panelD = Math.min(b.d, 45);
        k.box(b.x, b.y + 40, b.z, b.w, b.h - 40, panelD, flat('#1a1b1e', 0.4, 0.5), 4);
        k.box(b.x + 10, b.y + 50, b.z + panelD, b.w - 20, b.h - 60, 1.5, glassBlack(), 0, false);
        for (const fx of [b.x + b.w * 0.18, b.x + b.w * 0.82 - 60]) k.box(fx, b.y, b.z - 40, 60, 40, panelD + 80, flat('#1a1b1e', 0.4, 0.5), 6);
      } else if (/stool/i.test(a.variant)) stool(k, a, l, b);
      else if (/bin/i.test(a.variant)) bin(k, l, b);
      else k.box(b.x, b.y, b.z, b.w, b.h, b.d, lookMaterial(l), 6);
  }
  return k.g;
}
