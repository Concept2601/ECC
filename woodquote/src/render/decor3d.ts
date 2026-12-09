// Optional dressing for the 3D view and renders: clothes on hangers, folded clothes on
// shelves, pots on stoves, dishes in sinks and place settings on islands / counters.
// Turned (lathe) shapes for crockery and pans, garment outlines with soft edges and
// pillowy folded stacks, so they read as real things rather than blocks.
// Purely visual: nothing here is priced or listed.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sinkSpec, sinkZones } from '../lib/sinks';
import type { Appliance, Box3 } from '../lib/types';

/* ------------------------------------------------------------ shared bits */

const shared = <T extends THREE.Material | THREE.BufferGeometry>(x: T): T => {
  x.userData.shared = true;
  return x;
};
const mats = new Map<string, THREE.Material>();
const mat = (c: string, rough = 0.8, metal = 0) => {
  const k = `${c}|${rough}|${metal}`;
  let m = mats.get(k);
  if (!m) {
    m = shared(new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal }));
    mats.set(k, m);
  }
  return m;
};
const cloth = (c: string) => {
  const k = `cloth|${c}`;
  let m = mats.get(k);
  if (!m) {
    m = shared(new THREE.MeshStandardMaterial({ color: c, roughness: 0.97, metalness: 0, side: THREE.DoubleSide }));
    mats.set(k, m);
  }
  return m;
};
const porcelain = () => mat('#f8f7f3', 0.18);
const steel = () => mat('#d3d6da', 0.22, 0.95);
const darkSteel = () => mat('#2a2b2f', 0.45, 0.6);
const glassMat = () => {
  let m = mats.get('glass');
  if (!m) {
    m = shared(new THREE.MeshPhysicalMaterial({ color: '#eef6f8', transparent: true, opacity: 0.28, roughness: 0.04, metalness: 0, depthWrite: false, side: THREE.DoubleSide }));
    mats.set('glass', m);
  }
  return m;
};

const geos = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geos.get(key);
  if (!g) {
    g = shared(make());
    geos.set(key, g);
  }
  return g;
};

/** small repeatable "random" numbers so the same design always looks the same */
function rnd(seed: number) {
  let s = Math.abs(Math.floor(seed * 9301 + 49297)) % 233280 || 1;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const CLOTHES = ['#1f2a3a', '#f3f1ec', '#8a2d2d', '#2c4a7c', '#b08a4a', '#5a5f66', '#a7adb4', '#2f5e4e', '#d9d2c5', '#9c3b55', '#3b4656', '#e8e2d8', '#6b4f3a', '#c9b79c'];

function mesh(g: THREE.Group, geom: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, shadow = true) {
  const o = new THREE.Mesh(geom, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  g.add(o);
  return o;
}

/** a turned shape from an outline of [radius, height] points (bottom to top) */
const lathe = (key: string, pts: [number, number][], seg = 40) => geo(`lathe|${key}`, () => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg));

/* ---------------------------------------------------------------- crockery */

/** dinner plate (r = outer radius): a shallow well with a raised rim, with thickness */
const plateGeo = (r: number) => lathe(`plate${Math.round(r)}`, [
  [0.001, 0], [r * 0.55, 0], [r * 0.62, 3], [r * 0.66, 6], [r * 0.9, 13], [r, 16], [r * 0.985, 18], [r * 0.88, 15], [r * 0.64, 9], [r * 0.6, 7], [0.001, 7],
]);
/** bowl */
const bowlGeo = (r: number, h: number) => lathe(`bowl${Math.round(r)}|${Math.round(h)}`, [
  [0.001, 0], [r * 0.42, 0], [r * 0.45, 6], [r * 0.7, h * 0.35], [r * 0.9, h * 0.7], [r, h], [r * 0.95, h], [r * 0.86, h * 0.72], [r * 0.64, h * 0.38], [r * 0.38, h * 0.12], [0.001, h * 0.12],
]);
/** tumbler glass with a heavy base */
const tumblerGeo = () => lathe('tumbler', [
  [0.001, 0], [30, 0], [32, 4], [36, 115], [33.5, 115], [29.5, 14], [0.001, 14],
], 32);
/** mug body */
const mugGeo = () => lathe('mug', [[0.001, 0], [38, 0], [40, 4], [41, 92], [37, 92], [36, 8], [0.001, 8]], 32);

function plate(g: THREE.Group, x: number, y: number, z: number, r = 135) {
  return mesh(g, plateGeo(r), porcelain(), x, y, z);
}
function bowl(g: THREE.Group, x: number, y: number, z: number, r = 75, h = 55, m: THREE.Material = porcelain()) {
  return mesh(g, bowlGeo(r, h), m, x, y, z);
}
function mug(g: THREE.Group, x: number, y: number, z: number, c: string, turn = 0) {
  const grp = new THREE.Group();
  mesh(grp, mugGeo(), mat(c, 0.3), 0, 0, 0);
  const handle = mesh(grp, geo('mugHandle', () => new THREE.TorusGeometry(24, 6, 10, 20, Math.PI)), mat(c, 0.3), 41, 46, 0);
  handle.rotation.z = -Math.PI / 2;
  grp.position.set(x, y, z);
  grp.rotation.y = turn;
  g.add(grp);
}
/** flat cutlery: a knife and a fork, lying along z */
function cutlery(g: THREE.Group, x: number, y: number, z: number, kind: 'knife' | 'fork', turn = 0) {
  const key = `cut|${kind}`;
  const gm = geo(key, () => {
    const s = new THREE.Shape();
    if (kind === 'knife') {
      s.moveTo(-6, -95);
      s.lineTo(6, -95);
      s.lineTo(6, 10);
      s.quadraticCurveTo(9, 70, 0, 100);
      s.lineTo(-7, 100);
      s.lineTo(-7, 10);
      s.lineTo(-6, -95);
    } else {
      s.moveTo(-6, -95);
      s.lineTo(6, -95);
      s.lineTo(7, 25);
      s.quadraticCurveTo(13, 40, 13, 60);
      s.lineTo(13, 95);
      s.lineTo(-13, 95);
      s.lineTo(-13, 60);
      s.quadraticCurveTo(-13, 40, -7, 25);
      s.lineTo(-6, -95);
    }
    const e = new THREE.ExtrudeGeometry(s, { depth: 2.5, bevelEnabled: true, bevelSize: 1, bevelThickness: 0.8, bevelSegments: 1 });
    e.rotateX(-Math.PI / 2);
    return e;
  });
  const o = mesh(g, gm, steel(), x, y + 1, z, false);
  o.rotation.y = turn;
}

/* ------------------------------------------------------------------ clothes */

type Garment = 'shirt' | 'tee' | 'coat' | 'dress' | 'trousers';
/** garment outline in its own plane (x across, y down from the hanger bar at 0) */
function garmentShape(kind: Garment, w: number, l: number) {
  const s = new THREE.Shape();
  const h = w / 2;
  if (kind === 'trousers') {
    // folded over the hanger bar: two legs side by side
    s.moveTo(-h * 0.8, 0);
    s.lineTo(h * 0.8, 0);
    s.lineTo(h * 0.84, -l);
    s.lineTo(h * 0.08, -l);
    s.lineTo(0, -l * 0.25);
    s.lineTo(-h * 0.08, -l);
    s.lineTo(-h * 0.84, -l);
    s.closePath();
    return s;
  }
  const flare = kind === 'dress' ? 1.25 : kind === 'coat' ? 1.08 : 1;
  const sleeve = kind === 'tee' ? 0.32 : kind === 'dress' ? 0 : 0.62;
  s.moveTo(-h * 0.2, 0);
  s.quadraticCurveTo(0, -w * 0.07, h * 0.2, 0); // neckline
  s.lineTo(h * 0.86, -w * 0.12); // shoulder slope
  if (sleeve > 0) {
    s.lineTo(h * 0.98, -l * sleeve); // sleeve hanging along the side
    s.lineTo(h * 0.8, -l * sleeve);
    s.lineTo(h * 0.78, -w * 0.45);
  } else s.lineTo(h * 0.74, -w * 0.4);
  s.quadraticCurveTo(h * 0.76 * flare, -l * 0.6, h * 0.84 * flare, -l); // side seam
  s.quadraticCurveTo(0, -l - 6, -h * 0.84 * flare, -l); // hem
  s.quadraticCurveTo(-h * 0.76 * flare, -l * 0.6, sleeve > 0 ? -h * 0.78 : -h * 0.74, sleeve > 0 ? -w * 0.45 : -w * 0.4);
  if (sleeve > 0) {
    s.lineTo(-h * 0.8, -l * sleeve);
    s.lineTo(-h * 0.98, -l * sleeve);
  }
  s.lineTo(-h * 0.86, -w * 0.12);
  s.closePath();
  return s;
}
function garmentGeo(kind: Garment, w: number, l: number, t: number) {
  const key = `g|${kind}|${Math.round(w / 20)}|${Math.round(l / 40)}|${Math.round(t / 4)}`;
  return geo(key, () => {
    const e = new THREE.ExtrudeGeometry(garmentShape(kind, Math.round(w / 20) * 20, Math.round(l / 40) * 40), { depth: Math.max(2, t - 8), bevelEnabled: true, bevelSize: 4, bevelThickness: 4, bevelSegments: 3, curveSegments: 10 });
    e.translate(0, 0, -(t - 8) / 2);
    // face the front of the cupboard edge-on, like clothes hanging on a rail: across = depth (z)
    e.rotateY(Math.PI / 2);
    e.computeVertexNormals();
    return e;
  });
}
/** wooden hanger: a curved bar with a chrome hook (along z, centred) */
function hangerGeos(w: number) {
  const bar = geo(`hanger|${Math.round(w / 20)}`, () => {
    const h = (Math.round(w / 20) * 20) / 2;
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -40, -h), new THREE.Vector3(0, -14, -h * 0.45), new THREE.Vector3(0, -6, 0), new THREE.Vector3(0, -14, h * 0.45), new THREE.Vector3(0, -40, h)]);
    return new THREE.TubeGeometry(c, 24, 6, 8, false);
  });
  const hook = geo('hook', () => {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -6, 0), new THREE.Vector3(0, 18, 0), new THREE.Vector3(0, 34, 8), new THREE.Vector3(0, 30, 20), new THREE.Vector3(0, 20, 18)]);
    return new THREE.TubeGeometry(c, 16, 2, 6, false);
  });
  return { bar, hook };
}

/** One garment on a wooden hanger, hook top at (0, 0, 0), spread across z. */
export function hangingGarment(kind: Garment, wide: number, long: number, color: string): THREE.Group {
  const piece = new THREE.Group();
  const { bar, hook } = hangerGeos(wide - 30);
  mesh(piece, hook, steel(), 0, -18, 0, false);
  mesh(piece, bar, mat('#9a7650', 0.55), 0, -18, 0);
  mesh(piece, garmentGeo(kind, wide, long, kind === 'coat' ? 60 : 22), cloth(color), 0, -46, 0);
  return piece;
}

/** Shirts, jackets, dresses and trousers on hangers along a hanging rail (rail box along x). */
export function clothesOnRail(r: Box3, room = 1000): THREE.Group {
  const g = new THREE.Group();
  const rand = rnd(r.x + r.y * 3 + r.w);
  const cz = r.z + r.d / 2;
  const top = r.y + r.h / 2;
  const space = Math.max(300, Math.min(room, top - 60));
  const wood = mat('#9a7650', 0.55);
  let x = r.x + 50;
  while (x < r.x + r.w - 50) {
    const roll = rand();
    const kind: Garment = space < 750 ? (roll < 0.5 ? 'shirt' : roll < 0.75 ? 'tee' : 'trousers') : roll < 0.4 ? 'shirt' : roll < 0.55 ? 'tee' : roll < 0.72 ? 'coat' : roll < 0.86 ? 'dress' : 'trousers';
    const thick = kind === 'coat' ? 55 + rand() * 20 : kind === 'trousers' ? 26 : 16 + rand() * 12;
    const wide = kind === 'trousers' ? 330 : 400 + rand() * 60;
    const long = Math.min(space - 70, kind === 'coat' ? 950 + rand() * 200 : kind === 'dress' ? 1000 + rand() * 250 : kind === 'trousers' ? 520 + rand() * 80 : kind === 'tee' ? 600 + rand() * 80 : 720 + rand() * 120);
    const c = CLOTHES[Math.floor(rand() * CLOTHES.length)];
    const { bar, hook } = hangerGeos(wide - 30);
    const hx = x + thick / 2;
    const swing = (rand() - 0.5) * 0.06;
    const piece = new THREE.Group();
    mesh(piece, hook, steel(), 0, 0, 0, false);
    mesh(piece, bar, wood, 0, 0, 0);
    mesh(piece, garmentGeo(kind, wide, long, thick), cloth(c), 0, kind === 'trousers' ? -34 : -28, 0);
    piece.position.set(hx, top - 18, cz);
    piece.rotation.y = swing;
    g.add(piece);
    x += thick + 14 + rand() * 26;
  }
  return g;
}

/** soft folded garment / towel: a rounded slab with a fold line */
function foldedGeo(w: number, t: number, d: number) {
  const key = `fold|${Math.round(w / 10)}|${Math.round(t / 4)}|${Math.round(d / 10)}`;
  return geo(key, () => new RoundedBoxGeometry(Math.round(w / 10) * 10, Math.round(t / 4) * 4, Math.round(d / 10) * 10, 3, Math.min(Math.round(t / 4) * 2 - 0.5, 14)));
}

/** Folded clothes and towels stacked on a shelf (shelf box, its top face at y + h). */
export function foldedOnShelf(s: Box3, clear = 300): THREE.Group {
  const g = new THREE.Group();
  const rand = rnd(s.x * 7 + s.y + s.w);
  const y0 = s.y + s.h;
  const maxH = Math.max(40, Math.min(clear - 40, 280));
  const sw = 290;
  const n = Math.max(1, Math.floor((s.w - 40) / (sw + 40)));
  const gap = (s.w - n * sw) / (n + 1);
  for (let i = 0; i < n; i++) {
    const x = s.x + gap + i * (sw + gap) + sw / 2;
    const towels = rand() < 0.3;
    if (towels && maxH > 110) {
      // rolled towels lying side by side
      const tr = Math.min(55, maxH / 4);
      const k = Math.max(2, Math.floor(sw / (tr * 2 + 4)));
      const c = CLOTHES[Math.floor(rand() * CLOTHES.length)];
      for (let j = 0; j < k; j++) {
        const roll = mesh(g, geo(`towel|${Math.round(tr)}|${Math.round(s.d)}`, () => new THREE.CapsuleGeometry(tr, Math.max(20, Math.min(s.d - 60, 280) - tr * 2), 6, 16)), cloth(c), x - sw / 2 + tr + j * (tr * 2 + 4), y0 + tr, s.z + s.d / 2 + 10);
        roll.rotation.x = Math.PI / 2;
      }
      continue;
    }
    const d = Math.min(s.d - 50, 250 + rand() * 50);
    const z = s.z + s.d / 2 + 10;
    let y = y0;
    const layers = Math.floor(3 + rand() * 5);
    for (let k = 0; k < layers; k++) {
      const t = 24 + rand() * 18;
      if (y + t - y0 > maxH) break;
      const w = sw - 20 + rand() * 24;
      const c = CLOTHES[Math.floor(rand() * CLOTHES.length)];
      const o = mesh(g, foldedGeo(w, t, d), cloth(c), x + (rand() - 0.5) * 14, y + t / 2, z + (rand() - 0.5) * 10);
      o.rotation.y = (rand() - 0.5) * 0.06;
      // fold line across the front of the stack
      if (rand() < 0.6) mesh(g, geo(`foldline|${Math.round(w / 10)}`, () => new THREE.BoxGeometry(Math.round(w / 10) * 10 - 20, 1.2, 1.2)), cloth(`#${new THREE.Color(c).multiplyScalar(0.7).getHexString()}`), o.position.x, y + t * 0.5, z + d / 2 + 0.5, false);
      y += t - 2;
    }
  }
  return g;
}

/* ---------------------------------------------------------------- cookware */

/** A stock pot with lid and a frying pan on a hob or stove top (top face at y + h). */
export function potsOnHob(b: Box3): THREE.Group {
  const g = new THREE.Group();
  const y = b.y + b.h + 1;
  const pr = Math.min(105, b.w * 0.17);
  const ph = pr * 1.2;
  // pot: rounded base, straight walls, rolled rim
  const potG = lathe(`pot${Math.round(pr)}`, [
    [0.001, 0], [pr * 0.9, 0], [pr * 0.98, 4], [pr, 12], [pr, ph - 6], [pr * 1.04, ph - 2], [pr * 1.03, ph], [pr * 0.97, ph], [pr * 0.96, 10], [0.001, 10],
  ], 48);
  const px = b.x + b.w * 0.3;
  const pz = b.z + b.d * 0.36;
  mesh(g, potG, steel(), px, y, pz);
  const lidG = lathe(`lid${Math.round(pr)}`, [[0.001, 22], [pr * 0.35, 20], [pr * 0.8, 10], [pr * 1.03, 2], [pr * 1.03, 0], [0.001, 0]], 48);
  mesh(g, lidG, steel(), px, y + ph - 2, pz);
  mesh(g, lathe('knob', [[0.001, 0], [10, 0], [9, 10], [16, 16], [15, 24], [0.001, 25]], 20), mat('#1c1c1e', 0.4), px, y + ph + 19, pz);
  for (const sd of [-1, 1]) {
    const hnd = mesh(g, geo('potHandle', () => new THREE.TorusGeometry(22, 5.5, 8, 16, Math.PI)), steel(), px + sd * (pr + 2), y + ph - 30, pz);
    hnd.rotation.set(0, sd > 0 ? 0 : Math.PI, -Math.PI / 2);
    hnd.rotation.order = 'YXZ';
  }
  // frying pan: flared sides, dark non-stick inside, long handle
  const fr = Math.min(125, b.w * 0.2);
  const panG = lathe(`pan${Math.round(fr)}`, [[0.001, 0], [fr * 0.78, 0], [fr * 0.84, 3], [fr, 42], [fr * 0.97, 44], [fr * 0.8, 6], [0.001, 6]], 48);
  const fx = b.x + b.w * 0.7;
  const fz = b.z + b.d * 0.63;
  mesh(g, panG, darkSteel(), fx, y, fz);
  const handle = new THREE.Group();
  mesh(handle, geo('panHandle', () => new THREE.CylinderGeometry(9, 12, 190, 14).rotateZ(Math.PI / 2)), mat('#141416', 0.55), 95, 0, 0);
  mesh(handle, geo('panRivet', () => new THREE.CylinderGeometry(7, 7, 20, 10).rotateZ(Math.PI / 2)), steel(), 4, 0, 0, false);
  handle.position.set(fx + fr - 4, y + 36, fz);
  handle.rotation.z = 0.12;
  handle.rotation.y = -0.25;
  g.add(handle);
  return g;
}

/** Plates, a bowl and a mug in the sink bowl, plates and glasses in a wire rack on the drainer. */
export function dishesInSink(a: Appliance, b: Box3): THREE.Group {
  const g = new THREE.Group();
  const spec = sinkSpec(a);
  const zones = sinkZones(spec, b.w);
  const basin = zones.find((z) => z.kind !== 'drainer');
  const drainer = zones.find((z) => z.kind === 'drainer');
  const top = b.y;
  if (basin) {
    const cx = b.x + basin.x + basin.w * 0.42;
    const cz = b.z + b.d * 0.5;
    const r = Math.min(120, basin.w * 0.3);
    const floor = top - 186;
    for (let k = 0; k < 3; k++) {
      const p = plate(g, cx, floor + k * 10, cz, r);
      p.rotation.x = 0.05 * k;
    }
    bowl(g, cx - r * 0.15, floor + 32, cz + r * 0.1, r * 0.6, r * 0.42);
    mug(g, cx + r * 1.0, floor, cz - r * 0.45, '#2f6d6a', 0.8);
  }
  // wire dish rack: on the drainer, or on the worktop beside a sink without one
  const rx = drainer ? b.x + drainer.x + drainer.w * 0.15 : b.x + b.w + 40;
  const rw = drainer ? drainer.w * 0.7 : 300;
  const rz = b.z + b.d * 0.2;
  const rd = b.d * 0.6;
  const wire = steel();
  const rail = (len: number, axis: 'x' | 'z', x: number, yy: number, z: number) => {
    const c = mesh(g, geo(`wire|${axis}|${Math.round(len)}`, () => new THREE.CylinderGeometry(2, 2, len, 6).rotateZ(axis === 'x' ? Math.PI / 2 : 0).rotateX(axis === 'z' ? Math.PI / 2 : 0)), wire, x, yy, z, false);
    return c;
  };
  for (const yy of [top + 8, top + 60]) {
    rail(rw, 'x', rx + rw / 2, yy, rz);
    rail(rw, 'x', rx + rw / 2, yy, rz + rd);
    rail(rd, 'z', rx, yy, rz + rd / 2);
    rail(rd, 'z', rx + rw, yy, rz + rd / 2);
  }
  const n = Math.max(3, Math.min(8, Math.floor(rw / 34)));
  for (let k = 0; k < n; k++) {
    const p = new THREE.Mesh(plateGeo(108), porcelain());
    p.rotation.z = Math.PI / 2 - 0.12;
    p.position.set(rx + 24 + k * ((rw - 48) / Math.max(1, n - 1)), top + 116, rz + rd * 0.42);
    p.castShadow = true;
    g.add(p);
  }
  // two glasses upside down at the front of the rack
  for (const t of [0.3, 0.7]) {
    const gl = mesh(g, tumblerGeo(), glassMat(), rx + rw * t, top + 125, rz + rd * 0.86, false);
    gl.rotation.x = Math.PI;
  }
  return g;
}

/**
 * Place settings along a worktop (box along x, top face at y + h): a plate with
 * a bowl, a side plate, cutlery and a glass for each seat, a fruit bowl in the middle.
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
    // u along the top, v across (0 = centre line); facing +1 = the diner sits at the front edge
    const at = (du: number, dv: number): [number, number] => (along ? [t.x + u + du, t.z + D / 2 + v + dv] : [t.x + D / 2 + v + dv, t.z + u + du]);
    const turn = along ? (facing > 0 ? 0 : Math.PI) : facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    const [px, pz] = at(0, 0);
    plate(g, px, y, pz, 135);
    bowl(g, px, y + 7, pz, 78, 52);
    const [sx, sz] = at(-facing * 215, -facing * 70);
    plate(g, sx, y, sz, 85);
    const [kx, kz] = at(facing * 165, 0);
    cutlery(g, kx, y, kz, 'knife', turn);
    const [fx, fz] = at(-facing * 165, 0);
    cutlery(g, fx, y, fz, 'fork', turn);
    const [gx, gz] = at(facing * 185, -facing * 145);
    mesh(g, tumblerGeo(), glassMat(), gx, y, gz, false);
  };
  for (const s of sides) {
    const v = s * Math.max(0, D / 2 - 210);
    for (let i = 0; i < n; i++) place(gap * (i + 0.5), v, s);
  }
  // fruit bowl in the middle
  const [bx, bz] = along ? [t.x + L / 2, t.z + D / 2] : [t.x + D / 2, t.z + L / 2];
  if (D >= 500 || n % 2 === 0) {
    bowl(g, bx, y, bz, 150, 85, mat('#6f6a62', 0.35));
    const rand = rnd(t.x + t.w);
    const fruit: [string, number][] = [['#e8a317', 38], ['#7aa23a', 36], ['#c7321f', 37], ['#f2c84b', 34], ['#e07a1f', 40]];
    for (let k = 0; k < 7; k++) {
      const [c, r] = fruit[Math.floor(rand() * fruit.length)];
      const a = (k / 7) * Math.PI * 2 + rand() * 0.3;
      const ring = k === 6 ? 0 : 62;
      const f = mesh(g, geo(`fruit|${r}`, () => new THREE.SphereGeometry(r, 20, 14)), mat(c, 0.45), bx + Math.cos(a) * ring, y + 40 + r * 0.6 + (k === 6 ? 30 : 0), bz + Math.sin(a) * ring);
      f.scale.y = 0.92;
      // stalk
      mesh(g, geo('stalk', () => new THREE.CylinderGeometry(1.5, 2, 12, 5)), mat('#5b4026', 0.8), f.position.x, f.position.y + r * 0.9, f.position.z, false);
    }
  }
  return g;
}
