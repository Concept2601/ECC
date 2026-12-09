// 3D library of fittings that should look like the real thing: hollow sinks with
// bowls that drop into the worktop, swan-neck taps, wire pull-out baskets, bins,
// carousels, bottle racks and chrome hanging rails. All sizes come from the
// item's box, so custom sizes keep the look.
import * as THREE from 'three';
import { hangingGarment } from './decor3d';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sinkSpec, sinkZones, tapX } from '../lib/sinks';
import type { Appliance, Box3, SinkSpec } from '../lib/types';

const chrome = new THREE.MeshPhysicalMaterial({ color: '#d7dbe0', metalness: 1, roughness: 0.18, envMapIntensity: 1.4 });
const steel = new THREE.MeshPhysicalMaterial({ color: '#c9cdd2', metalness: 0.9, roughness: 0.32, envMapIntensity: 1.2 });
const steelDark = new THREE.MeshPhysicalMaterial({ color: '#9aa0a6', metalness: 0.85, roughness: 0.4 });
const plastic = new THREE.MeshStandardMaterial({ color: '#5b6066', roughness: 0.55 });
const strutBody = new THREE.MeshStandardMaterial({ color: '#1d1f22', metalness: 0.4, roughness: 0.35 });
const drainMat = new THREE.MeshStandardMaterial({ color: '#1f2226', roughness: 0.4, metalness: 0.5 });
const glassGreen = new THREE.MeshPhysicalMaterial({ color: '#2f5a3a', roughness: 0.05, transmission: 0.3, transparent: true, opacity: 0.85 });
const glassAmber = new THREE.MeshPhysicalMaterial({ color: '#6b3a1a', roughness: 0.05, transmission: 0.3, transparent: true, opacity: 0.85 });

for (const m of [chrome, steel, steelDark, plastic, strutBody, drainMat, glassGreen, glassAmber]) m.userData.shared = true;

const box = (g: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
  if (w <= 0 || h <= 0 || d <= 0) return;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x + w / 2, y + h / 2, z + d / 2);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
};
/** a thin round bar between two points */
const rod = (g: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
  const len = a.distanceTo(b);
  if (len < 0.5) return;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = true;
  g.add(m);
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A rounded rectangle path in the plan (x, z). */
function roundRect(path: THREE.Path | THREE.Shape, x: number, z: number, w: number, d: number, r: number) {
  const rr = Math.max(0.5, Math.min(r, w / 2 - 0.1, d / 2 - 0.1));
  path.moveTo(x + rr, z);
  path.lineTo(x + w - rr, z);
  path.quadraticCurveTo(x + w, z, x + w, z + rr);
  path.lineTo(x + w, z + d - rr);
  path.quadraticCurveTo(x + w, z + d, x + w - rr, z + d);
  path.lineTo(x + rr, z + d);
  path.quadraticCurveTo(x, z + d, x, z + d - rr);
  path.lineTo(x, z + rr);
  path.quadraticCurveTo(x, z, x + rr, z);
}

/**
 * A flat slab in the plan (x, z) from y0 to y0 + h, with rounded-rectangle holes cut through.
 * Used for sink decks and for worktops with the sink cut-out.
 */
export function slabWithHoles(x: number, z: number, w: number, d: number, y0: number, h: number, holes: { x: number; z: number; w: number; d: number; r: number }[], mat: THREE.Material, corner = 0): THREE.Mesh {
  const shape = new THREE.Shape();
  if (corner > 0) roundRect(shape, x, z, w, d, corner);
  else {
    shape.moveTo(x, z);
    shape.lineTo(x + w, z);
    shape.lineTo(x + w, z + d);
    shape.lineTo(x, z + d);
    shape.closePath();
  }
  for (const hl of holes) {
    const p = new THREE.Path();
    roundRect(p, hl.x, hl.z, hl.w, hl.d, hl.r);
    shape.holes.push(p);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 6 });
  // shape (x, z) extruded along +Z → plan (x, z) with height along y
  geo.rotateX(Math.PI / 2);
  geo.translate(0, y0 + h, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** The bowl openings of a sink, in the sink's own box coordinates (plan x, z). */
export function sinkHoles(a: Appliance, b: Box3): { x: number; z: number; w: number; d: number; r: number }[] {
  const spec = sinkSpec(a);
  const back = spec.mount === 'undermount' ? 10 : 35;
  const hh = b.d - back - (spec.mount === 'undermount' ? 10 : 30);
  return sinkZones(spec, b.w)
    .filter((z) => z.kind !== 'drainer')
    .map((z) => ({ x: b.x + z.x, z: b.z + back, w: z.w, d: hh, r: spec.material === 'ceramic' ? 45 : 30 }));
}

function sinkMaterial(spec: SinkSpec): THREE.Material {
  if (spec.material === 'stainless') return steel;
  if (spec.material === 'ceramic') return new THREE.MeshPhysicalMaterial({ color: spec.color, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  return new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.62 });
}

/**
 * Hollow sink: deck with real openings (inset) or just bowls (undermount), bowls that
 * drop below the worktop with a drain and overflow, a ribbed drainer and a swan-neck tap.
 * b.y is the top of the worktop.
 */
export function sinkObject(a: Appliance, b: Box3): THREE.Group {
  const g = new THREE.Group();
  const spec = sinkSpec(a);
  const mat = sinkMaterial(spec);
  const t = spec.material === 'stainless' ? 1.2 : 10;
  const holes = sinkHoles(a, b);
  const inset = spec.mount === 'inset';
  if (inset) g.add(slabWithHoles(b.x, b.z, b.w, b.d, b.y, Math.max(1.5, t), holes, mat, 18));
  // bowls: walls, floor, drain and overflow
  const zones = sinkZones(spec, b.w).filter((z) => z.kind !== 'drainer');
  holes.forEach((hl, i) => {
    const depth = zones[i]?.kind === 'half' ? 150 : 190;
    const top = b.y + (inset ? 0 : 0);
    const y0 = top - depth;
    box(g, hl.x, y0, hl.z, t, depth, hl.d, mat);
    box(g, hl.x + hl.w - t, y0, hl.z, t, depth, hl.d, mat);
    box(g, hl.x, y0, hl.z, hl.w, depth, t, mat);
    box(g, hl.x, y0, hl.z + hl.d - t, hl.w, depth, t, mat);
    box(g, hl.x, y0 - t, hl.z, hl.w, t, hl.d, mat);
    const drain = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 2, 24), steelDark);
    drain.position.set(hl.x + hl.w / 2, y0 + 1, hl.z + hl.d * 0.6);
    g.add(drain);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 2.2, 16), drainMat);
    hole.position.set(hl.x + hl.w / 2, y0 + 1.2, hl.z + hl.d * 0.6);
    g.add(hole);
    // overflow slot on the back wall
    box(g, hl.x + hl.w / 2 - 25, top - 45, hl.z + t + 0.5, 50, 10, 1, drainMat);
  });
  // drainer: ribs across the deck, falling towards the bowl
  if (inset)
    for (const z of sinkZones(spec, b.w).filter((q) => q.kind === 'drainer')) {
      const n = Math.max(3, Math.floor((b.d - 70) / 32));
      for (let k = 0; k < n; k++) box(g, b.x + z.x + 15, b.y + t, b.z + 40 + k * 32, z.w - 30, 2, 9, spec.material === 'stainless' ? steelDark : mat);
    }
  // swan-neck mixer tap behind the bowl
  const tx = tapX(spec, b.w);
  if (tx != null) {
    const x = b.x + tx;
    const z = b.z + (inset ? 18 : -20);
    const baseY = b.y + (inset ? t : 0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(26, 28, 20, 24), chrome);
    base.position.set(x, baseY + 10, z);
    g.add(base);
    rod(g, V(x, baseY + 20, z), V(x, baseY + 280, z), 14, chrome);
    const neck = new THREE.Mesh(new THREE.TorusGeometry(85, 13, 12, 24, Math.PI), chrome);
    neck.position.set(x, baseY + 280, z + 85);
    neck.rotation.y = Math.PI / 2;
    g.add(neck);
    rod(g, V(x, baseY + 280, z + 170), V(x, baseY + 225, z + 170), 13, chrome);
    rod(g, V(x, baseY + 150, z), V(x + 70, baseY + 175, z), 6, chrome); // lever
  }
  return g;
}

/** Hanging rail: chrome tube on two end brackets. */
export function railObject(b: Box3): THREE.Group {
  const g = new THREE.Group();
  const y = b.y + b.h / 2;
  const z = b.z + b.d / 2;
  rod(g, V(b.x + 4, y, z), V(b.x + b.w - 4, y, z), 12.5, chrome);
  for (const x of [b.x + 6, b.x + b.w - 6]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 6, 18), chrome);
    disc.rotation.z = Math.PI / 2;
    disc.position.set(x, y, z);
    g.add(disc);
  }
  return g;
}

/** An open wire basket: rim, corner posts and a slatted floor. */
function basket(g: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, r = 3) {
  const c = [V(x, 0, z), V(x + w, 0, z), V(x + w, 0, z + d), V(x, 0, z + d)];
  for (const yy of [y + 6, y + h]) for (let i = 0; i < 4; i++) rod(g, c[i].clone().setY(yy), c[(i + 1) % 4].clone().setY(yy), r, chrome);
  for (const p of c) rod(g, p.clone().setY(y + 6), p.clone().setY(y + h), r, chrome);
  const n = Math.max(3, Math.floor(w / 25));
  for (let k = 1; k < n; k++) {
    const xx = x + (w * k) / n;
    rod(g, V(xx, y + 6, z), V(xx, y + 6, z + d), r * 0.7, chrome);
    rod(g, V(xx, y + 6, z), V(xx, y + h * 0.75, z), r * 0.6, chrome);
    rod(g, V(xx, y + 6, z + d), V(xx, y + h * 0.75, z + d), r * 0.6, chrome);
  }
}

const binMats = new Map<string, THREE.Material>();
const binMat = (c: string) => {
  let m = binMats.get(c);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 });
    m.userData.shared = true;
    binMats.set(c, m);
  }
  return m;
};

/** A moulded bin: rounded, a little narrower at the bottom, with a rolled rim, a grip in the front and an optional lid. */
function moulded(g: THREE.Group, x: number, y: number, z: number, w: number, h: number, d: number, c: string, lid: string | null) {
  const geo = new RoundedBoxGeometry(w, h, d, 4, Math.min(28, w * 0.12, d * 0.12));
  // taper: pull the bottom in by 6 %
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = 1 - 0.06 * (0.5 - pos.getY(i) / h);
    pos.setX(i, pos.getX(i) * t);
    pos.setZ(i, pos.getZ(i) * t);
  }
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, binMat(c));
  body.position.set(x + w / 2, y + h / 2, z + d / 2);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // rolled rim
  const rim = new THREE.Mesh(new RoundedBoxGeometry(w + 8, 12, d + 8, 2, 6), binMat(c));
  rim.position.set(x + w / 2, y + h - 4, z + d / 2);
  g.add(rim);
  // hand grip moulded into the front
  const grip = new THREE.Mesh(new RoundedBoxGeometry(Math.min(110, w * 0.45), 22, 14, 2, 6), binMat('#1f2328'));
  grip.position.set(x + w / 2, y + h - 40, z + d + 1);
  g.add(grip);
  if (lid) {
    const l = new THREE.Mesh(new RoundedBoxGeometry(w + 12, 18, d + 12, 3, 8), binMat(lid));
    l.position.set(x + w / 2, y + h + 9, z + d / 2);
    l.castShadow = true;
    g.add(l);
    const knob = new THREE.Mesh(new RoundedBoxGeometry(70, 10, 24, 2, 4), binMat('#1f2328'));
    knob.position.set(x + w / 2, y + h + 22, z + d * 0.75);
    g.add(knob);
  }
}

/** Pull-outs and organisers, by catalogue id (falls back to wire baskets). */
/** An insert in its compartment; open (doors open) slides pull-outs forward and lowers pull-down shelves. */
export function insertObject(id: string, name: string, b: Box3, open = false): THREE.Group {
  const g = new THREE.Group();
  const key = `${id} ${name}`.toLowerCase();
  if (/in-bin-single|single bin/.test(key)) {
    // one tall bin on a pull-out frame, its lid on a stay
    basket(g, b.x, b.y, b.z, b.w, 50, b.d, 4);
    const bw = Math.min(b.w - 20, 300);
    const bh = Math.min(b.h - 60, 460);
    const bx = b.x + (b.w - bw) / 2;
    moulded(g, bx, b.y + 10, b.z + b.d * 0.12, bw, bh, b.d * 0.76, '#e7e7e4', '#9a9da2');
  } else if (/in-bin-triple|recycling|3 sorting/.test(key)) {
    // three sorting bins in different colours with handles
    basket(g, b.x, b.y, b.z, b.w, 50, b.d, 4);
    const cols = ['#4b5563', '#2563eb', '#16a34a'];
    const bw = (b.w - 40) / 3;
    const bh = Math.min(b.h - 50, 380);
    cols.forEach((c, i) => {
      const x = b.x + 10 + i * (bw + 10);
      moulded(g, x, b.y + 10, b.z + b.d * 0.1, bw, bh, b.d * 0.8, c, null);
    });
  } else if (/in-spring|weight-spring|pull-down|pulldown/.test(key)) {
    // pull-down shelf for a wall cabinet: a two-tier frame on parallel swing arms with a
    // gas strut on each side wall. Closed it is stowed inside; open it hangs pulled down
    // in front of the cabinet, where the struts lift it back up when it is let go.
    const side = 34; // room for the arms and struts on each side
    const fw = Math.max(120, b.w - side * 2);
    const fx = b.x + side;
    const fd = Math.min(b.d - 40, 260);
    const tierH = Math.min(220, (b.h - 120) / 2);
    const fz = open ? b.z + b.d + 60 : b.z + b.d - fd - 10;
    const y0 = open ? b.y - tierH - 40 : b.y + 40;
    const y1 = y0 + tierH;
    // two trays: a solid floor with a low chrome gallery
    for (const yy of [y0, y1]) {
      box(g, fx, yy, fz, fw, 4, fd, steel);
      basket(g, fx, yy, fz, fw, 55, fd, 2.5);
    }
    // frame uprights and the pull-down handle along the top front
    for (const xx of [fx, fx + fw]) for (const zz of [fz, fz + fd]) rod(g, V(xx, y0, zz), V(xx, y1 + 55, zz), 4, chrome);
    rod(g, V(fx - 6, y1 + 110, fz + fd + 12), V(fx + fw + 6, y1 + 110, fz + fd + 12), 7, chrome);
    for (const xx of [fx, fx + fw]) rod(g, V(xx, y1 + 55, fz + fd), V(xx, y1 + 110, fz + fd + 12), 5, chrome);
    for (const sx of [b.x + 3, b.x + b.w - 3]) {
      const inward = sx < b.x + b.w / 2 ? 1 : -1;
      const ax = sx + inward * 10; // arm plane
      const tx = sx + inward * 22; // strut plane
      // mounting plate screwed to the side wall
      box(g, sx - 2, b.y + b.h * 0.15, b.z + 10, 4, b.h * 0.6, b.d - 30, steelDark);
      // two parallel swing arms from the plate to the frame side (it stays level as it swings)
      const p1 = V(ax, b.y + b.h * 0.62, b.z + b.d - 50);
      const p2 = V(ax, b.y + b.h * 0.62 - 110, b.z + b.d - 50);
      const q1 = V(ax, y1 + 40, fz + 30);
      const q2 = V(ax, y1 - 70, fz + 30);
      // side links on the frame carry the arm ends
      rod(g, V(ax, y0 + 20, fz + 30), V(ax, y1 + 60, fz + 30), 5, steelDark);
      rod(g, V(ax, y0 + 20, fz + 30), V(inward > 0 ? fx : fx + fw, y0 + 20, fz + 30), 4, steelDark);
      rod(g, p1, q1, 7, steelDark);
      rod(g, p2, q2, 7, steelDark);
      for (const p of [p1, p2, q1, q2]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 10, 12), chrome);
        pin.rotation.z = Math.PI / 2;
        pin.position.copy(p);
        g.add(pin);
      }
      // gas strut: black cylinder from the plate low at the back, chrome piston rod to the
      // lower arm; pulled down the rod runs out and the strut pushes it home again
      const s0 = V(tx, b.y + b.h * 0.25, b.z + 40);
      const s1 = p2.clone().lerp(q2, 0.4).setX(tx);
      const split = s0.clone().lerp(s1, open ? 0.45 : 0.7);
      rod(g, s0, split, 10, strutBody);
      rod(g, split, s1, 4, chrome);
      for (const p of [s0, s1]) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), steelDark);
        ball.position.copy(p);
        g.add(ball);
      }
    }
  } else if (/in-hanger|hanger pull/.test(key)) {
    // telescopic rail under the top, running front to back, pulled half out with three hangers
    const y = b.y + b.h - 30;
    const cx = b.x + b.w / 2;
    box(g, cx - 15, y + 10, b.z, 30, 18, b.d, steelDark);
    box(g, cx - 10, y - 2, b.z + b.d * 0.3, 20, 12, b.d, steel);
    const kinds = ['shirt', 'coat', 'shirt'] as const;
    const cols = ['#2c4a7c', '#3b4656', '#f3f1ec'];
    for (let k = 0; k < 3; k++) {
      const z = b.z + b.d * 0.6 + k * 75;
      const wide = Math.min(440, b.w - 40);
      const gm = hangingGarment(kinds[k], wide, Math.min(k === 1 ? 950 : 720, b.h - 80), cols[k]);
      gm.position.set(cx, y - 2, z);
      gm.rotation.y = Math.PI / 2;
      g.add(gm);
    }
  } else if (/bin|trash/.test(key)) {
    // pull-out frame with two bins
    basket(g, b.x, b.y, b.z, b.w, 60, b.d, 4);
    const bw = (b.w - 30) / 2;
    const bh = Math.min(b.h - 40, 420);
    for (let i = 0; i < 2; i++) {
      const bin = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, b.d * 0.8), plastic);
      bin.position.set(b.x + 10 + bw / 2 + i * (bw + 10), b.y + 10 + bh / 2, b.z + b.d / 2);
      bin.castShadow = true;
      g.add(bin);
      box(g, b.x + 10 + i * (bw + 10), b.y + 10 + bh, b.z + b.d * 0.1, bw, 6, b.d * 0.8, steelDark);
    }
  } else if (/carousel|lazy/.test(key)) {
    // two round trays turning on a centre pole (three-quarter circle)
    const r = Math.min(b.w, b.d) / 2;
    const cx = b.x + b.w / 2;
    const cz = b.z + b.d / 2;
    rod(g, V(cx, b.y, cz), V(cx, b.y + b.h, cz), 10, chrome);
    for (const yy of [b.y + 20, b.y + b.h * 0.55]) {
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 6, 32, 1, false, 0, Math.PI * 1.5), steel);
      tray.position.set(cx, yy, cz);
      g.add(tray);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 4, 6, 32, Math.PI * 1.5), chrome);
      lip.rotation.x = Math.PI / 2;
      lip.position.set(cx, yy + 25, cz);
      g.add(lip);
    }
  } else if (/magic/.test(key)) {
    const bw = b.w * 0.45;
    for (const yy of [b.y + 30, b.y + b.h * 0.5]) {
      basket(g, b.x + 10, yy, b.z + b.d * 0.5, bw, 90, b.d * 0.45);
      basket(g, b.x + bw + 30, yy, b.z + 10, bw, 90, b.d * 0.45);
    }
  } else if (/spice/.test(key)) {
    const n = Math.max(3, Math.floor(b.h / 140));
    for (let k = 0; k < n; k++) basket(g, b.x + 5, b.y + 20 + (k * (b.h - 60)) / n, b.z + 10, b.w - 10, 70, b.d - 20, 2.5);
    rod(g, V(b.x + 5, b.y, b.z + b.d - 10), V(b.x + 5, b.y + b.h, b.z + b.d - 10), 5, chrome);
    rod(g, V(b.x + b.w - 5, b.y, b.z + b.d - 10), V(b.x + b.w - 5, b.y + b.h, b.z + b.d - 10), 5, chrome);
  } else if (/cutlery/.test(key)) {
    box(g, b.x, b.y, b.z, b.w, 4, b.d, plastic);
    for (let k = 0; k <= 5; k++) box(g, b.x + (k * (b.w - 4)) / 5, b.y, b.z, 4, 50, b.d * 0.7, plastic);
    box(g, b.x, b.y, b.z + b.d * 0.7, b.w, 50, 4, plastic);
  } else if (/bottle|wine/.test(key)) {
    const n = Math.max(2, Math.floor(b.h / 260));
    for (let k = 0; k < n; k++) {
      const yy = b.y + 20 + (k * (b.h - 40)) / n;
      basket(g, b.x + 5, yy, b.z + 10, b.w - 10, 120, b.d - 20, 2.5);
      const bottles = Math.max(1, Math.floor((b.w - 20) / 80));
      for (let i = 0; i < bottles; i++) {
        const bt = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 230, 16), i % 2 ? glassAmber : glassGreen);
        bt.position.set(b.x + 45 + i * 80, yy + 125, b.z + b.d / 2);
        g.add(bt);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(12, 30, 70, 12), i % 2 ? glassAmber : glassGreen);
        neck.position.set(b.x + 45 + i * 80, yy + 275, b.z + b.d / 2);
        g.add(neck);
      }
    }
  } else {
    // pantry / vegetable racks and anything else: tiers of wire baskets on a frame
    const tiers = /pantry|larder/.test(key) ? Math.max(4, Math.floor(b.h / 330)) : Math.max(2, Math.floor(b.h / 260));
    for (let k = 0; k < tiers; k++) basket(g, b.x + 8, b.y + 15 + (k * (b.h - 30)) / tiers, b.z + 10, b.w - 16, Math.min(140, (b.h / tiers) * 0.5), b.d - 20);
    rod(g, V(b.x + 4, b.y, b.z + b.d - 6), V(b.x + 4, b.y + b.h, b.z + b.d - 6), 6, chrome);
    rod(g, V(b.x + b.w - 4, b.y, b.z + b.d - 6), V(b.x + b.w - 4, b.y + b.h, b.z + b.d - 6), 6, chrome);
  }
  // with the doors open, pull-outs on runners come out with them
  if (open && !/in-spring|weight-spring|pull-down|pulldown|in-hanger|hanger pull|carousel|lazy/.test(key)) g.position.z += b.d * 0.6;
  return g;
}
