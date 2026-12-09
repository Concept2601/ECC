// Optional dressing for the 3D view and renders: clothes on rails, folded clothes on
// shelves, pots on stoves, dishes in sinks and place settings on islands / counters.
// Purely visual: nothing here is priced or listed.
import * as THREE from 'three';
import { sinkSpec, sinkZones } from '../lib/sinks';
import type { Appliance, Box3 } from '../lib/types';

const mats = new Map<string, THREE.Material>();
const mat = (c: string, rough = 0.8, metal = 0) => {
  const k = `${c}|${rough}|${metal}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
    mats.set(k, m);
  }
  return m;
};
const porcelain = () => mat('#f7f6f2', 0.25);
const steel = () => mat('#c9ccd1', 0.25, 0.9);

/** small repeatable "random" numbers so the same design always looks the same */
function rnd(seed: number) {
  let s = Math.abs(Math.floor(seed * 9301 + 49297)) % 233280 || 1;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const CLOTHES = ['#1f2937', '#f5f5f4', '#7f1d1d', '#1e3a8a', '#a16207', '#4b5563', '#9ca3af', '#065f46', '#d6d3d1', '#be123c', '#334155', '#e7e5e4'];

function box(g: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x + w / 2, y + h / 2, z + d / 2);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
function cyl(g: THREE.Group, x: number, y: number, z: number, r0: number, r1: number, h: number, m: THREE.Material, seg = 28) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** Shirts, jackets and dresses on hangers along a hanging rail (rail box along x). */
export function clothesOnRail(r: Box3, room = 1000): THREE.Group {
  const g = new THREE.Group();
  const rand = rnd(r.x + r.y * 3 + r.w);
  const cz = r.z + r.d / 2;
  const top = r.y + r.h / 2;
  const space = Math.max(300, Math.min(room, top - 60));
  let x = r.x + 40;
  while (x < r.x + r.w - 40) {
    const thick = 22 + rand() * 25;
    const long = rand() < 0.3;
    const h = Math.min(space - 60, long ? 950 + rand() * 250 : 650 + rand() * 250);
    const wide = 380 + rand() * 80;
    const c = CLOTHES[Math.floor(rand() * CLOTHES.length)];
    // hanger hook and bar
    cyl(g, x + thick / 2, top - 30, cz, 2, 2, 50, steel(), 6);
    box(g, x + thick / 2 - 3, top - 60, cz - wide / 2 + 20, 6, 10, wide - 40, mat('#8b6b4a', 0.6));
    // garment: shoulders slightly narrower than the body
    box(g, x, top - 60 - h, cz - wide / 2, thick, h - 40, wide, mat(c, 0.95));
    box(g, x + 2, top - 100, cz - wide / 2 + 30, thick - 4, 40, wide - 60, mat(c, 0.95));
    x += thick + 18 + rand() * 30;
  }
  return g;
}

/** Folded clothes and towels stacked on a shelf (shelf box, its top face at y + h). */
export function foldedOnShelf(s: Box3, clear = 300): THREE.Group {
  const g = new THREE.Group();
  const rand = rnd(s.x * 7 + s.y + s.w);
  const y0 = s.y + s.h;
  const maxH = Math.max(40, Math.min(clear - 40, 260));
  const sw = 300;
  const n = Math.max(1, Math.floor((s.w - 40) / (sw + 40)));
  const gap = (s.w - n * sw) / (n + 1);
  for (let i = 0; i < n; i++) {
    if (rand() < 0.15) continue;
    const x = s.x + gap + i * (sw + gap);
    const d = Math.min(s.d - 40, 260 + rand() * 60);
    const z = s.z + (s.d - d) / 2 + 10;
    let y = y0;
    const layers = Math.floor(2 + rand() * 5);
    for (let k = 0; k < layers; k++) {
      const t = 30 + rand() * 25;
      if (y + t - y0 > maxH) break;
      const jig = (rand() - 0.5) * 16;
      const m = mat(CLOTHES[Math.floor(rand() * CLOTHES.length)], 0.95);
      const layer = box(g, x + jig, y, z + jig / 2, sw - 10 + rand() * 20, t, d, m);
      // soft folded edge at the front
      layer.scale.y = 0.96;
      y += t;
    }
  }
  return g;
}

/** A pot and a pan on a hob or stove top (top face at y + h). */
export function potsOnHob(b: Box3): THREE.Group {
  const g = new THREE.Group();
  const y = b.y + b.h + 2;
  const potM = mat('#d4d6da', 0.25, 0.9);
  const dark = mat('#1d1e21', 0.5, 0.3);
  // pot with lid and two handles, back left
  const px = b.x + b.w * 0.3;
  const pz = b.z + b.d * 0.35;
  const pr = Math.min(110, b.w * 0.18);
  cyl(g, px, y, pz, pr, pr, pr * 1.3, potM, 40);
  cyl(g, px, y + pr * 1.3, pz, pr * 1.02, pr * 0.95, 10, potM, 40);
  cyl(g, px, y + pr * 1.3 + 10, pz, 14, 14, 18, dark, 16);
  for (const s of [-1, 1]) box(g, px + s * (pr + 14) - 14, y + pr * 1.05, pz - 12, 28, 12, 24, dark);
  // frying pan, front right, handle to the right
  const fx = b.x + b.w * 0.7;
  const fz = b.z + b.d * 0.62;
  const fr = Math.min(130, b.w * 0.2);
  cyl(g, fx, y, fz, fr * 0.9, fr, 45, dark, 40);
  const handle = box(g, fx + fr - 10, y + 32, fz - 14, 190, 16, 28, dark);
  handle.rotation.y = -0.15;
  return g;
}

/** Plates, a bowl and a cup in the sink bowl, plates standing on the drainer. */
export function dishesInSink(a: Appliance, b: Box3): THREE.Group {
  const g = new THREE.Group();
  const spec = sinkSpec(a);
  const zones = sinkZones(spec, b.w);
  const bowl = zones.find((z) => z.kind !== 'drainer');
  const drainer = zones.find((z) => z.kind === 'drainer');
  const top = b.y;
  const m = porcelain();
  if (bowl) {
    const cx = b.x + bowl.x + bowl.w * 0.42;
    const cz = b.z + b.d * 0.5;
    const r = Math.min(120, bowl.w * 0.32);
    const floor = top - 185;
    for (let k = 0; k < 4; k++) cyl(g, cx, floor + k * 14, cz, r * 0.75, r, 12, m, 36);
    cyl(g, cx + r * 0.9, floor, cz - r * 0.4, 35, 40, 85, mat('#0f766e', 0.35), 24);
    cyl(g, cx - r * 0.3, floor + 56, cz + r * 0.2, 45, 75, 50, m, 30);
  }
  // standing plates in a little rack on the drainer, or beside the sink when there is none
  const rx = drainer ? b.x + drainer.x + drainer.w * 0.2 : b.x + b.w + 40;
  const rw = drainer ? drainer.w * 0.6 : 260;
  const rz = b.z + b.d * 0.25;
  const rd = b.d * 0.5;
  box(g, rx, top + 2, rz, rw, 20, rd, mat('#9ca3af', 0.3, 0.8));
  const n = Math.max(3, Math.floor(rw / 32));
  for (let k = 0; k < n; k++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(110, 110, 12, 36), m);
    p.rotation.z = Math.PI / 2;
    p.rotation.y = 0.05;
    p.position.set(rx + 16 + k * ((rw - 32) / Math.max(1, n - 1)), top + 120, rz + rd / 2);
    p.castShadow = true;
    g.add(p);
  }
  return g;
}

/**
 * Place settings along a worktop (box along x, top face at y + h): a plate,
 * a side plate and a glass for each seat, a fruit bowl in the middle.
 * `seats` = the side the places face ('front' / 'back' / 'both').
 */
export function platesOnTop(t: Box3, seats: 'front' | 'back' | 'both' = 'both', count?: number): THREE.Group {
  const g = new THREE.Group();
  const y = t.y + t.h;
  const along = t.w >= t.d;
  const L = along ? t.w : t.d;
  const D = along ? t.d : t.w;
  const n = count ?? Math.max(1, Math.floor((L - 200) / 600));
  const gap = L / n;
  const sides: number[] = seats === 'both' && D >= 700 ? [1, -1] : seats === 'back' ? [-1] : [1];
  const place = (u: number, v: number, facing: number) => {
    // u along the top, v across (0 = centre line); facing +1 = front edge
    const at = (du: number, dv: number): [number, number] => (along ? [t.x + u + du, t.z + D / 2 + (v + dv) * 1] : [t.x + D / 2 + (v + dv), t.z + u + du]);
    const [px, pz] = at(0, 0);
    cyl(g, px, y, pz, 95, 135, 16, porcelain(), 40);
    cyl(g, px, y + 16, pz, 60, 90, 6, mat('#e7e5e4', 0.3), 32);
    const [sx, sz] = at(-200, -facing * 60);
    cyl(g, sx, y, sz, 55, 80, 10, porcelain(), 32);
    const [gx, gz] = at(170, -facing * 110);
    const glass = new THREE.MeshPhysicalMaterial({ color: '#e6f2f5', transparent: true, opacity: 0.35, roughness: 0.05, transmission: 0.6 });
    cyl(g, gx, y, gz, 32, 38, 120, glass, 24);
    // knife and fork
    const [kx, kz] = at(155, 0);
    box(g, kx - 7, y, kz - 90, 14, 3, 180, steel(), false);
    const [fx, fz] = at(-155, 0);
    box(g, fx - 7, y, fz - 85, 14, 3, 170, steel(), false);
  };
  for (const s of sides) {
    const v = s * Math.max(0, D / 2 - 200);
    for (let i = 0; i < n; i++) place(gap * (i + 0.5), v, s);
  }
  // fruit bowl in the middle
  const [bx, bz] = along ? [t.x + L / 2, t.z + D / 2] : [t.x + D / 2, t.z + L / 2];
  if (D >= 500 || n % 2 === 0) {
    cyl(g, bx, y, bz, 70, 150, 70, mat('#57534e', 0.4), 40);
    const rand = rnd(t.x + t.w);
    const fruit = ['#f59e0b', '#65a30d', '#dc2626', '#facc15'];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const f = new THREE.Mesh(new THREE.SphereGeometry(38, 16, 12), mat(fruit[Math.floor(rand() * fruit.length)], 0.5));
      f.position.set(bx + Math.cos(a) * 65, y + 85 + rand() * 15, bz + Math.sin(a) * 65);
      f.castShadow = true;
      g.add(f);
    }
  }
  return g;
}
