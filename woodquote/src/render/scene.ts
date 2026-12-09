import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { unitExtents } from '../lib/generate';
import { cellRects, sameRef } from '../lib/sections';
import { finishOf, partFinish } from '../lib/finishes';
import { finishTexture } from './finishTextures';
import type { ItemPrice } from '../lib/pricing';
import { itemBounds, orientation, partitionPoint, roomExtents, slidingPanels, vertices, wallMitres, wallPieces, windowPanes } from '../lib/room';
import { activeLegs, legLength, legStart, legTransform, runLayout, type RunBuild } from '../lib/runs';
import { pieceAppliance, seatingSide, stoolPieces, type AssemblyBuild } from '../lib/assembly';
import { insertObject, railObject, sinkHoles, slabWithHoles } from './fixtures3d';
import { liteGraphics } from './device';
import { clothesOnRail, dishesInSink, foldedOnShelf, platesOnTop, potsOnHob } from './decor3d';
import { applianceObject } from './appliance3d';
export { applianceObject };
import type { Assembly, Box3 as PartBox, Finish, BoardMaterial, Catalog, HandleStyle, Room, Run, SectionRef, SurfaceFinish, Unit, UnitBuild } from '../lib/types';

/* ---------------------------------------------------- procedural textures */

const texCache = new Map<string, THREE.CanvasTexture>();

function shade(hex: string, amt: number): string {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return `#${c.getHexString()}`;
}

function woodTexture(color: string, vertical: boolean): THREE.CanvasTexture {
  const lite = liteGraphics();
  const key = `${color}|${vertical}|${lite}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  // lite 3D: a quarter of the memory per wood texture
  c.width = lite ? 128 : 256;
  c.height = lite ? 256 : 512;
  if (lite) c.getContext('2d')!.scale(0.5, 0.5);
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 512);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const x = rnd() * 256;
    g.strokeStyle = shade(color, (rnd() - 0.5) * 0.12);
    g.globalAlpha = 0.35 + rnd() * 0.4;
    g.lineWidth = 0.6 + rnd() * 2.2;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 16) g.lineTo(x + Math.sin(y / (40 + rnd() * 30) + i) * (2 + rnd() * 3), y);
    g.stroke();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!vertical) {
    t.rotation = Math.PI / 2;
    t.center.set(0.5, 0.5);
  }
  texCache.set(key, t);
  return t;
}

/* ------------------------------------------------------------ materials */

const FINISH: Record<SurfaceFinish, { roughness: number; clearcoat: number; env: number; spec: number }> = {
  // matte scatters light: no sheen, hardly any reflection; gloss is a sharp mirror-like lacquer
  matte: { roughness: 0.95, clearcoat: 0, env: 0.12, spec: 0.25 },
  textured: { roughness: 0.8, clearcoat: 0, env: 0.25, spec: 0.4 },
  satin: { roughness: 0.4, clearcoat: 0.3, env: 0.75, spec: 0.8 },
  gloss: { roughness: 0.03, clearcoat: 1, env: 1.6, spec: 1 },
  metallic: { roughness: 0.3, clearcoat: 0.4, env: 1.5, spec: 1 },
};

/*
 * Big kitchens have hundreds of panels. Materials and panel shapes of the same
 * kind and size are made once and shared (marked "shared" so clearing a view
 * keeps them), instead of being rebuilt for every panel on every change.
 */
const keep = <T extends THREE.Material | THREE.BufferGeometry>(x: T): T => {
  x.userData.shared = true;
  return x;
};
const matShared = new Map<string, THREE.MeshStandardMaterial>();
/** Lite 3D: plain standard materials (no clearcoat / specular layers, cheaper shaders and less memory). */
function liteMaterial(color: string, map: THREE.Texture | null, finish: SurfaceFinish) {
  const f = FINISH[finish] ?? FINISH.matte;
  return keep(new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : color, map, roughness: Math.max(0.35, f.roughness), metalness: finish === 'metallic' ? 0.5 : 0 }));
}
function surfaceMaterial(color: string, finish: SurfaceFinish, map: THREE.Texture | null = null): THREE.MeshStandardMaterial {
  const lite = liteGraphics();
  const key = `${color}|${finish}|${map?.uuid ?? ''}|${lite}`;
  let m = matShared.get(key);
  if (!m && lite) {
    m = liteMaterial(color, map, finish);
    matShared.set(key, m);
  }
  if (!m) {
    const f = FINISH[finish] ?? FINISH.matte;
    m = keep(new THREE.MeshPhysicalMaterial({ color: map ? '#ffffff' : color, map, roughness: f.roughness, metalness: finish === 'metallic' ? 0.75 : 0.02, clearcoat: f.clearcoat, clearcoatRoughness: 0.02, envMapIntensity: f.env, specularIntensity: f.spec }));
    matShared.set(key, m);
  }
  return m;
}

const metal = new THREE.MeshStandardMaterial({ color: '#c8ccd0', metalness: 0.9, roughness: 0.25 });
const darkMetal = new THREE.MeshStandardMaterial({ color: '#222326', metalness: 0.6, roughness: 0.35 });
const brass = new THREE.MeshStandardMaterial({ color: '#b08d57', metalness: 0.85, roughness: 0.3 });
const notchMat = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.9 });

/** Material for a finish from the library: its colour, or its photo texture at real size once loaded. */
function finishMaterial(f: Finish): THREE.MeshStandardMaterial {
  // no photo yet: woodgrain colours get a drawn grain so they still read as wood
  if (!f.textureId && f.kind === 'woodgrain') return surfaceMaterial(f.color, f.finish, woodTexture(f.color, true));
  const map = f.textureId ? finishTexture(f.textureId) : null;
  const lite = liteGraphics();
  const key = `fin|${f.id}|${f.color}|${f.finish}|${map?.uuid ?? ''}|${f.textureSize}|${f.grain}|${lite}`;
  let m = matShared.get(key);
  if (!m) {
    const base = FINISH[f.finish] ?? FINISH.matte;
    m = lite ? liteMaterial(f.color, map, f.finish) : keep(new THREE.MeshPhysicalMaterial({ color: map ? '#ffffff' : f.color, map, roughness: base.roughness, metalness: f.finish === 'metallic' ? 0.75 : 0.02, clearcoat: base.clearcoat, clearcoatRoughness: 0.02, envMapIntensity: base.env, specularIntensity: base.spec }));
    if (map) {
      m.userData.uvSize = Math.max(50, f.textureSize || 600);
      m.userData.grain = f.grain;
    }
    matShared.set(key, m);
  }
  return m;
}

function counterMaterial(cat: Catalog, c: { color: string; finish: SurfaceFinish; finishId?: string | null } | undefined) {
  const f = finishOf(cat, c?.finishId);
  return f ? finishMaterial(f) : surfaceMaterial(c?.color ?? '#999', c?.finish ?? 'satin');
}
function panelMaterial(_cat: Catalog, b: BoardMaterial | undefined) {
  return surfaceMaterial(b?.color ?? '#ddd', b?.finish ?? 'matte', b?.texture === 'wood' ? woodTexture(b.color, true) : null);
}

const geoShared = new Map<string, THREE.BoxGeometry>();
const edgeShared = new Map<string, THREE.EdgesGeometry>();
const edgeMat = keep(new THREE.LineBasicMaterial({ color: '#000000', transparent: true, opacity: 0.16 }));
const sizeKey = (b: PartBox) => `${Math.round(Math.max(b.w, 0.5) * 2)}|${Math.round(Math.max(b.h, 0.5) * 2)}|${Math.round(Math.max(b.d, 0.5) * 2)}`;
function boxGeo(b: PartBox) {
  const k = sizeKey(b);
  let g = geoShared.get(k);
  if (!g) {
    // far more distinct sizes than any job needs: start again rather than grow forever
    if (geoShared.size > 6000) {
      geoShared.clear();
      edgeShared.clear();
    }
    g = keep(new THREE.BoxGeometry(Math.max(b.w, 0.5), Math.max(b.h, 0.5), Math.max(b.d, 0.5)));
    geoShared.set(k, g);
  }
  return g;
}
/**
 * Box with texture coordinates in real millimetres, so a photo texture keeps its
 * true size on every panel (one image = `size` mm) and the grain runs along
 * each face's length (or always upright).
 */
const uvShared = new Map<string, THREE.BoxGeometry>();
function boxGeoUV(b: PartBox, size: number, grain: 'length' | 'vertical') {
  const k = `${sizeKey(b)}|${size}|${grain}`;
  let g = uvShared.get(k);
  if (g) return g;
  if (uvShared.size > 4000) uvShared.clear();
  g = keep(new THREE.BoxGeometry(Math.max(b.w, 0.5), Math.max(b.h, 0.5), Math.max(b.d, 0.5)));
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  // faces: +x, -x, +y, -y, +z, -z (4 corners each) with their width × height on the face
  const faces: [number, number][] = [
    [b.d, b.h],
    [b.d, b.h],
    [b.w, b.d],
    [b.w, b.d],
    [b.w, b.h],
    [b.w, b.h],
  ];
  faces.forEach(([fw, fh], f) => {
    const swap = grain === 'length' && fw > fh;
    for (let i = f * 4; i < f * 4 + 4; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      if (swap) uv.setXY(i, (v * fh) / size, (u * fw) / size);
      else uv.setXY(i, (u * fw) / size, (v * fh) / size);
    }
  });
  uv.needsUpdate = true;
  uvShared.set(k, g);
  return g;
}

function boxEdges(b: PartBox) {
  const k = sizeKey(b);
  let g = edgeShared.get(k);
  if (!g) {
    g = keep(new THREE.EdgesGeometry(boxGeo(b)));
    edgeShared.set(k, g);
  }
  return g;
}

function boxMesh(b: PartBox, mat: THREE.Material, edges = true): THREE.Object3D {
  const tex = mat.userData.uvSize as number | undefined;
  // shaped panels (diagonal corner cupboards): extrude the outline upwards
  if (b.meta?.shape && b.meta.shape.length >= 3) {
    const shape = new THREE.Shape(b.meta.shape.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(b.h, 0.5), bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = b.y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (!edges) return mesh;
    const group = new THREE.Group();
    group.add(mesh);
    const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: '#000000', transparent: true, opacity: 0.16 }));
    line.position.copy(mesh.position);
    group.add(line);
    return group;
  }
  const geo = tex ? boxGeoUV(b, tex, mat.userData.grain ?? 'length') : boxGeo(b);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (b.meta?.ref) mesh.userData.ref = b.meta.ref;
  // lite 3D: no outline per panel (halves the objects to draw)
  if (!edges || liteGraphics()) return mesh;
  const group = new THREE.Group();
  group.add(mesh);
  const line = new THREE.LineSegments(boxEdges(b), edgeMat);
  line.position.copy(mesh.position);
  group.add(line);
  if (b.meta?.ref) group.userData.ref = b.meta.ref;
  return group;
}

/* ----------------------------------------------------------------- sinks */

/** Top of a sink as a picture: deck, bowls with depth shading and drain, drainer grooves. */

/* --------------------------------------------------------------- handles */

function handleObject(style: HandleStyle, size: string, door: PartBox, placement: 'left' | 'right' | 'top' | 'bottom' | 'topCenter', unitIsTall: boolean): THREE.Object3D | null {
  const g = new THREE.Group();
  const z = door.z + door.d;
  const len = Math.min(450, Number.parseInt(size) || 128);
  const vertical = placement === 'left' || placement === 'right';
  const cx = placement === 'left' ? door.x + 40 : placement === 'right' ? door.x + door.w - 40 : door.x + door.w / 2;
  let cy = placement === 'top' || placement === 'topCenter' ? door.y + door.h - 45 : placement === 'bottom' ? door.y + 45 : door.y + door.h / 2;
  if (vertical && unitIsTall && door.h > 1200 && door.y < 1000 && door.y + door.h > 1300) cy = 1000;
  else if (vertical && door.y > 1400) cy = door.y + Math.min(door.h / 2, 90);
  const mat = style === 'roman' ? brass : /black/.test(size) ? darkMetal : metal;
  const bar = (l: number, thick: number, standoff: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(vertical ? thick : l, vertical ? l : thick, thick), mat);
    b.position.set(cx, cy, z + standoff + thick / 2);
    g.add(b);
    for (const k of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(thick * 0.35, thick * 0.35, standoff, 10), mat);
      post.rotation.x = Math.PI / 2;
      post.position.set(cx + (vertical ? 0 : (k * l) / 2.6), cy + (vertical ? (k * l) / 2.6 : 0), z + standoff / 2);
      g.add(post);
    }
  };
  switch (style) {
    case 'push':
      return null;
    case 'knob': {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(15, 13, 26, 20), mat);
      k.rotation.x = Math.PI / 2;
      k.position.set(cx, cy, z + 13);
      g.add(k);
      break;
    }
    case 'bar':
      bar(Math.min(len, (vertical ? door.h : door.w) * 0.6), 12, 28);
      break;
    case 'tbar':
      bar(Math.min(len, (vertical ? door.h : door.w) * 0.6), 10, 22);
      break;
    case 'roman':
      bar(Math.min(len, (vertical ? door.h : door.w) * 0.5), 9, 22);
      break;
    case 'appliance':
      bar(Math.min(450, (vertical ? door.h : door.w) * 0.75), 22, 45);
      break;
    case 'finger':
    case 'profile': {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(door.w, style === 'profile' ? 22 : 14, 8), style === 'profile' ? darkMetal : notchMat);
      strip.position.set(door.x + door.w / 2, door.y + door.h - (style === 'profile' ? 11 : 7), z + 2);
      g.add(strip);
      break;
    }
    case 'notchRound':
    case 'notchOval':
    case 'notchTrapezium': {
      const shape = new THREE.Shape();
      if (style === 'notchTrapezium') {
        shape.moveTo(-45, 0);
        shape.lineTo(45, 0);
        shape.lineTo(28, -30);
        shape.lineTo(-28, -30);
        shape.closePath();
      } else {
        shape.absellipse(0, 0, style === 'notchOval' ? 55 : 32, style === 'notchOval' ? 22 : 32, Math.PI, 2 * Math.PI, false, 0);
        shape.closePath();
      }
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), notchMat);
      // cut into the edge furthest from the hinge (top edge for drawers & flaps)
      if (vertical) {
        m.rotation.z = placement === 'right' ? Math.PI / 2 : -Math.PI / 2;
        m.position.set(placement === 'right' ? door.x + door.w : door.x, cy, z + 0.6);
      } else if (placement === 'bottom') {
        m.rotation.z = Math.PI;
        m.position.set(cx, door.y, z + 0.6);
      } else m.position.set(cx, door.y + door.h, z + 0.6);
      g.add(m);
      break;
    }
  }
  return g;
}

/* ------------------------------------------------------------ appliances */

/* ----------------------------------------------------------- scene graph */

export interface SceneOptions {
  showFronts: boolean;
  /** draw the room ceiling (renders) */
  ceiling?: boolean;
  /** cabinet doors and drawers open (pull-outs come out with them) */
  openDoors?: boolean;
  /** appliance doors, lids and drawers open, inside showing */
  openAppliances?: boolean;
  lightsOn?: boolean;
  highlight?: SectionRef | null;
  room?: boolean;
  /** colour / finish for appliances that have none of their own (a kitchen's appliance colour) */
  applianceColor?: string | null;
  /** dress the scene: clothes on rails and shelves, pots on stoves, dishes in sinks, plates on islands */
  decor?: boolean;
}

/** Pots on hobs and stoves, dishes in sinks (decor only). */
function applianceDecor(a: { category: string; variant: string } & Parameters<typeof dishesInSink>[0], b: PartBox): THREE.Object3D | null {
  if (a.category === 'hob' || a.category === 'cooker') return potsOnHob(b);
  if (a.category === 'sink') return dishesInSink(a, b);
  return null;
}

const CLOTHES_UNITS = new Set(['wardrobe', 'sliding_wardrobe', 'built_in']);

/** Folded clothes on the shelves and garments on the rails of wardrobes and BICs. */
function unitDecor(unit: Unit, build: UnitBuild): THREE.Group {
  const g = new THREE.Group();
  for (const r of build.rails) {
    // room below the rail: down to the next shelf / bottom under it
    const below = build.parts.filter((p) => p.role === 'shelf' || p.role === 'carcass').flatMap((p) => p.boxes).filter((b) => b.h < 40 && b.w > 100 && b.x < r.box.x + r.box.w && b.x + b.w > r.box.x && b.y + b.h <= r.box.y);
    const floor = below.length ? Math.max(...below.map((b) => b.y + b.h)) : 0;
    g.add(clothesOnRail(r.box, r.box.y - floor - 30));
  }
  if (CLOTHES_UNITS.has(unit.type)) {
    const flat = build.parts.filter((p) => p.role === 'shelf' || p.role === 'carcass').flatMap((p) => p.boxes).filter((b) => b.h < 40 && b.w > 100 && !b.meta?.shape);
    for (const p of build.parts.filter((q) => q.role === 'shelf'))
      for (const sb of p.boxes) {
        if (sb.h >= 40 || sb.w < 250 || sb.meta?.shape) continue;
        const top = sb.y + sb.h;
        const above = flat.filter((b) => b !== sb && b.y >= top && b.x < sb.x + sb.w - 5 && b.x + b.w > sb.x + 5).map((b) => b.y);
        const railAbove = build.rails.some((r) => r.box.y > top && r.box.x < sb.x + sb.w && r.box.x + r.box.w > sb.x && r.box.y - top < 1100);
        if (railAbove) continue;
        g.add(foldedOnShelf(sb, above.length ? Math.min(...above) - top : 300));
      }
  }
  return g;
}

export function buildUnitObject(unit: Unit, build: UnitBuild, cat: Catalog, opt: SceneOptions): THREE.Group {
  const root = new THREE.Group();
  root.userData.unitId = unit.id;
  const matCache = new Map<string, THREE.Material>();
  const boardMat = (board: BoardMaterial | undefined, b: PartBox): THREE.Material => {
    const vertical = b.h >= b.w;
    const key = `${board?.id}|${vertical}`;
    let m = matCache.get(key);
    if (!m) {
      m = surfaceMaterial(board?.color ?? '#cccccc', board?.finish ?? 'matte', board?.texture === 'wood' ? woodTexture(board.color, vertical) : null);
      matCache.set(key, m);
    }
    return m;
  };
  const isTall = unit.height > 1300;
  const handle = cat.accessories.find((a) => a.id === unit.handleId);
  const doorGroups = new Map<string, { group: THREE.Group; boxes: PartBox[]; drawer: boolean; parent: THREE.Object3D }>();
  // parts drawn in their own frame (corner cupboard side arm, diagonal door)
  const frames = new Map<string, THREE.Group>();
  const frameOf = (b: PartBox): THREE.Object3D => {
    const f = b.meta?.frame;
    if (!f) return root;
    const key = `${f.x}|${f.z}|${f.rot}`;
    let g = frames.get(key);
    if (!g) {
      g = new THREE.Group();
      g.position.set(f.x, 0, f.z);
      g.rotation.y = (f.rot * Math.PI) / 180;
      root.add(g);
      frames.set(key, g);
    }
    return g;
  };
  const target = (b: PartBox): THREE.Object3D => {
    const id = b.meta?.door;
    const parent = frameOf(b);
    if (!id) return parent;
    let dg = doorGroups.get(id);
    if (!dg) {
      dg = { group: new THREE.Group(), boxes: [], drawer: !!b.meta?.drawer, parent };
      doorGroups.set(id, dg);
      parent.add(dg.group);
    }
    dg.boxes.push(b);
    return dg.group;
  };

  for (const p of build.parts) {
    const isFront = p.role === 'door' || p.role === 'drawerFront' || (p.kind === 'glass' && !!p.boxes[0]?.meta?.door);
    if (!opt.showFronts && isFront) continue;
    for (const b of p.boxes) {
      let mat: THREE.Material;
      if (p.kind === 'glass') {
        const g = cat.glass.find((x) => x.id === p.materialId);
        const mirror = /mirror/i.test(g?.name ?? '');
        mat = new THREE.MeshPhysicalMaterial({ color: g?.color ?? '#cfe8ef', transparent: true, opacity: g?.opacity ?? 0.3, roughness: mirror ? 0.02 : /frost/i.test(g?.name ?? '') ? 0.6 : 0.05, metalness: mirror ? 0.95 : 0, envMapIntensity: 1.4 });
      } else if (p.kind === 'counter') {
        const c = cat.countertops.find((x) => x.id === p.materialId);
        const cf = finishOf(cat, c?.finishId);
        mat = cf ? finishMaterial(cf) : surfaceMaterial(c?.color ?? '#999', c?.finish ?? 'satin');
      } else {
        const board = cat.boards.find((x) => x.id === p.materialId);
        const fin = partFinish(cat, unit, p.role, board);
        mat = fin ? finishMaterial(fin) : boardMat(board, b);
      }
      // a worktop with a sink in it gets the sink's bowl openings cut out
      const cut = p.kind === 'counter' && !b.meta?.shape ? holesIn(b, unitSinkHoles(build, cat)) : [];
      const obj = cut.length ? slabWithHoles(b.x, b.z, b.w, b.d, b.y, b.h, cut, mat) : boxMesh(b, mat, p.kind !== 'glass');
      target(b).add(obj);
      if (b.meta?.style && b.meta.style !== 'flat' && p.role === 'finish') root.add(panelDecoration(b, mat, unit));
    }
  }

  if (opt.showFronts) {
    for (const a of build.aluminium) {
      const prof = cat.aluminium.find((x) => x.id === a.profileId);
      const m = new THREE.MeshStandardMaterial({ color: prof?.color ?? '#c0c4c8', metalness: 0.8, roughness: 0.35 });
      for (const b of a.boxes) target(b).add(boxMesh(b, m, false));
    }
  }

  // handles + opening motion per door
  for (const [, dg] of doorGroups) {
    const bb = dg.boxes.reduce(
      (acc, b) => ({ x0: Math.min(acc.x0, b.x), y0: Math.min(acc.y0, b.y), z0: Math.min(acc.z0, b.z), x1: Math.max(acc.x1, b.x + b.w), y1: Math.max(acc.y1, b.y + b.h), z1: Math.max(acc.z1, b.z + b.d) }),
      { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity },
    );
    const front = dg.boxes.find((b) => b.meta?.handle) ?? null;
    const meta = dg.boxes.find((b) => b.meta?.hinge || b.meta?.slide || b.meta?.drawer)?.meta ?? {};
    const fh = front?.meta?.handleId ? cat.accessories.find((a) => a.id === front.meta!.handleId) : handle;
    if (opt.showFronts && front && fh) {
      const handle = fh;
      const placement = meta.drawer ? 'topCenter' : meta.hinge === 'left' ? 'right' : meta.hinge === 'right' ? 'left' : meta.hinge === 'top' ? 'bottom' : meta.hinge === 'bottom' ? 'top' : meta.slide === 'left' ? 'left' : 'right';
      const fb = { x: bb.x0, y: bb.y0, z: front.z, w: bb.x1 - bb.x0, h: bb.y1 - bb.y0, d: front.d };
      const h = handleObject(handle.style ?? 'bar', `${handle.size} ${handle.name.toLowerCase()}`, fb, placement, isTall);
      if (h) dg.group.add(h);
    }
    if (!opt.openDoors) continue;
    const pivot = new THREE.Group();
    const inner = dg.group;
    dg.parent.remove(inner);
    pivot.add(inner);
    dg.parent.add(pivot);
    if (meta.drawer) pivot.position.z = (bb.z1 - bb.z0) * 0.55;
    else if (meta.slide) pivot.position.x = (meta.slide === 'left' ? -1 : 1) * (bb.x1 - bb.x0) * 0.6;
    else if (meta.hinge === 'left' || meta.hinge === 'right') {
      const px = meta.hinge === 'left' ? bb.x0 : bb.x1;
      inner.position.set(-px, 0, -bb.z0);
      pivot.position.set(px, 0, bb.z0);
      pivot.rotation.y = (meta.hinge === 'left' ? -1 : 1) * 1.3;
    } else if (meta.hinge === 'top' || meta.hinge === 'bottom') {
      const py = meta.hinge === 'top' ? bb.y1 : bb.y0;
      inner.position.set(0, -py, -bb.z0);
      pivot.position.set(0, py, bb.z0);
      pivot.rotation.x = (meta.hinge === 'top' ? -1 : 1) * 1.25;
    }
  }

  for (const r of build.rails) root.add(railObject(r.box));
  if (opt.decor) root.add(unitDecor(unit, build));
  for (const ins of build.inserts) {
    const acc = cat.accessories.find((x) => x.id === ins.accessoryId);
    const o = insertObject(ins.accessoryId, acc?.name ?? '', ins.box, !!opt.openDoors);
    if (ins.ref) o.traverse((c) => (c.userData.ref = ins.ref));
    root.add(o);
  }
  for (const ap of build.appliances) {
    const a = cat.appliances.find((x) => x.id === ap.applianceId);
    if (!a) continue;
    const o = applianceObject(a, ap.box, ap.color || opt.applianceColor, !!opt.openAppliances);
    if (ap.ref) o.traverse((c) => (c.userData.ref = ap.ref));
    root.add(o);
    const dec = opt.decor ? applianceDecor(a, ap.box) : null;
    if (dec) root.add(dec);
  }

  // LED lights: glowing strips, plus real light sources when lights are on
  let lightBudget = 10;
  for (const l of build.lights) {
    const strip = new THREE.Mesh(boxGeo(l.box), new THREE.MeshBasicMaterial({ color: opt.lightsOn ? l.color : shade(l.color, -0.25) }));
    strip.position.set(l.box.x + l.box.w / 2, l.box.y + l.box.h / 2, l.box.z + l.box.d / 2);
    root.add(strip);
    if (opt.lightsOn && lightBudget > 0) {
      const vertical = l.box.h > l.box.w;
      const len = vertical ? l.box.h : l.box.w;
      const n = Math.min(lightBudget, Math.max(1, Math.round(len / 700)));
      for (let k = 0; k < n; k++) {
        const pl = new THREE.PointLight(l.color, 1.6, 900, 0);
        const off = l.dir === 'down' ? -120 : l.dir === 'up' ? 160 : 0;
        const along = (len * (k + 0.5)) / n;
        pl.position.set(vertical ? l.box.x : l.box.x + along, (vertical ? l.box.y + along : l.box.y) + off, l.box.z + (l.dir === 'front' ? 120 : 0));
        root.add(pl);
        lightBudget--;
      }
      // soft glow halo
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(vertical ? 160 : l.box.w, vertical ? l.box.h : 160), new THREE.MeshBasicMaterial({ color: l.color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
      if (vertical) halo.position.set(l.box.x + 6, l.box.y + l.box.h / 2, l.box.z + 14);
      else if (l.dir === 'front') halo.position.set(l.box.x + l.box.w / 2, l.box.y - 60, l.box.z + 2);
      else {
        halo.rotation.x = Math.PI / 2;
        halo.position.set(l.box.x + l.box.w / 2, l.box.y + (l.dir === 'up' ? 20 : -2), l.box.z);
      }
      root.add(halo);
    }
  }

  // legs
  if (unit.mount === 'floor' && unit.base === 'legs' && unit.baseHeight > 0) {
    const leg = cat.accessories.find((a) => a.id === unit.legId);
    const lm = /chrome/i.test(leg?.name ?? '') ? metal : darkMetal;
    const xs = [40, unit.width - 40];
    const extra = Math.floor(Math.max(0, unit.width - 1) / 1000);
    for (let i = 1; i <= extra; i++) xs.push((unit.width * i) / (extra + 1));
    for (const x of xs)
      for (const z of [60, unit.depth - 60]) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(14, 10, unit.baseHeight, 16), lm);
        m.position.set(x, unit.baseHeight / 2, z);
        m.castShadow = true;
        root.add(m);
      }
  }

  if (opt.highlight && !unit.corner) {
    const c = cellRects(unit, cat).find((x) => sameRef(x.ref, opt.highlight));
    if (c) {
      const yo = unit.mount === 'wall' ? unit.mountHeight : 0;
      const hb: PartBox = { x: c.x, y: c.y + yo, z: 0, w: c.w, h: c.h, d: unit.depth + 4 };
      const hm = new THREE.Mesh(boxGeo(hb), new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.16, depthWrite: false }));
      hm.position.set(hb.x + hb.w / 2, hb.y + hb.h / 2, hb.z + hb.d / 2);
      root.add(hm);
      const ln = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo(hb)), new THREE.LineBasicMaterial({ color: '#ea580c' }));
      ln.position.copy(hm.position);
      root.add(ln);
    }
  }
  return root;
}

/** Shaker frames, flutes and slats on exposed finish panels. */
function panelDecoration(b: PartBox, mat: THREE.Material, unit: Unit): THREE.Object3D {
  const g = new THREE.Group();
  const side = b.x < 0 ? 'left' : b.x >= unit.width ? 'right' : 'back';
  const style = b.meta?.style;
  // work in panel space: u along the face, v up
  const faceLen = side === 'back' ? b.w : b.d;
  const place = (u0: number, v0: number, ul: number, vl: number, proud: number, m: THREE.Material) => {
    let box: PartBox;
    if (side === 'back') box = { x: b.x + u0, y: b.y + v0, z: b.z - proud, w: ul, h: vl, d: proud };
    else if (side === 'left') box = { x: b.x - proud, y: b.y + v0, z: b.z + faceLen - u0 - ul, w: proud, h: vl, d: ul };
    else box = { x: b.x + b.w, y: b.y + v0, z: b.z + u0, w: proud, h: vl, d: ul };
    g.add(boxMesh(box, m, false));
  };
  const dark = new THREE.MeshStandardMaterial({ color: '#000000', transparent: true, opacity: 0.35 });
  if (style === 'shaker') {
    const f = 70;
    place(0, 0, f, b.h, 6, mat);
    place(faceLen - f, 0, f, b.h, 6, mat);
    place(f, 0, faceLen - 2 * f, f, 6, mat);
    place(f, b.h - f, faceLen - 2 * f, f, 6, mat);
  } else if (style === 'fluted') {
    for (let u = 25; u < faceLen - 10; u += 30) place(u, 20, 4, b.h - 40, 0.8, dark);
  } else if (style === 'slatted') {
    const sw = b.meta?.slatWidth ?? 40;
    const sg = b.meta?.slatGap ?? 15;
    const n = Math.max(1, Math.floor((faceLen + sg) / (sw + sg)));
    const start = (faceLen - (n * sw + (n - 1) * sg)) / 2;
    place(0, 0, faceLen, b.h, 1, dark);
    for (let k = 0; k < n; k++) place(start + k * (sw + sg), 0, sw, b.h, 16, mat);
  }
  return g;
}

/* ------------------------------------------------------------ kitchens */

export function buildRunObject(run: Run, rb: RunBuild, cat: Catalog, opt: SceneOptions & { selectedUnitId?: string | null }): THREE.Group {
  const root = new THREE.Group();
  for (const p of rb.pieces) {
    const o = buildUnitObject(p.unit, p.build, cat, { ...opt, applianceColor: run.applianceColor, highlight: opt.selectedUnitId === p.unit.id ? opt.highlight : null });
    o.userData.unitId = p.unit.id;
    o.traverse((c) => (c.userData.unitId = p.unit.id));
    const tr = legTransform(run, p.place);
    o.position.set(tr.x, 0, tr.z);
    o.rotation.y = tr.rotY;
    root.add(o);
    if (opt.selectedUnitId === p.unit.id && !opt.highlight) {
      const yo = p.unit.mount === 'wall' ? p.unit.mountHeight : 0;
      const hb: PartBox = { x: 0, y: yo, z: 0, w: p.unit.width, h: p.unit.height, d: p.unit.depth + 4 };
      const ln = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo(hb)), new THREE.LineBasicMaterial({ color: '#ea580c' }));
      ln.position.set(hb.x + hb.w / 2, hb.y + hb.h / 2, hb.z + hb.d / 2);
      o.add(ln);
    }
  }
  const counter = cat.countertops.find((c) => c.id === run.countertopId);
  for (const ep of rb.extraPlacements) {
    const g = new THREE.Group();
    if (ep.kind === 'counter') {
      const mat = counterMaterial(cat, ep.materialId ? (cat.countertops.find((c) => c.id === ep.materialId) ?? counter) : counter);
      // sinks in the cabinets under this worktop, moved into the worktop's frame
      const hs = ep.materialId
        ? []
        : rb.pieces
            .filter((pc) => pc.place.leg === ep.place.leg)
            .flatMap((pc) => unitSinkHoles(pc.build, cat).map((h) => ({ ...h, x: h.x + pc.place.s - ep.place.s })));
      const cut = holesIn(ep.box, hs);
      g.add(cut.length ? slabWithHoles(ep.box.x, ep.box.z, ep.box.w, ep.box.d, ep.box.y, ep.box.h, cut, mat) : boxMesh(ep.box, mat));
    }
    else if (ep.kind === 'panel') {
      const b = cat.boards.find((x) => x.id === ep.materialId);
      if (ep.slats) {
        const { width: sw, gap } = ep.slats;
        for (let x = 0; x + sw <= ep.box.w + 0.5; x += sw + Math.max(gap, 0.1)) g.add(boxMesh({ ...ep.box, x: ep.box.x + x, w: sw }, panelMaterial(cat, b)));
      } else g.add(boxMesh(ep.box, panelMaterial(cat, b)));
    } else {
      const a = cat.appliances.find((x) => x.id === ep.applianceId);
      if (a) g.add(applianceObject(a, ep.box, ep.color, !!opt.openAppliances));
      const dec = a && opt.decor ? applianceDecor(a, ep.box) : null;
      if (dec) g.add(dec);
    }
    const tr = legTransform(run, ep.place);
    g.position.set(tr.x, 0, tr.z);
    g.rotation.y = tr.rotY;
    root.add(g);
  }
  if (opt.room !== false) addRoom(root, run);
  return root;
}

/* ------------------------------------------------------ cabinet groups */

/** Islands and other groups: every cabinet at its own spot, facing its own way, under one shared worktop. */
export function buildAssemblyObject(a: Assembly, ab: AssemblyBuild, cat: Catalog, opt: SceneOptions & { selectedUnitId?: string | null }): THREE.Group {
  const root = new THREE.Group();
  for (const { piece, build } of ab.pieces) {
    let o: THREE.Object3D | null = null;
    if (piece.unit && build) {
      o = buildUnitObject(piece.unit, build, cat, { ...opt, highlight: opt.selectedUnitId === piece.unit.id ? opt.highlight : null });
    } else if ((piece.slats || piece.counter) && build) {
      const sg = new THREE.Group();
      for (const part of build.parts) {
        if (part.kind === 'counter') {
          const ct = cat.countertops.find((x) => x.id === part.materialId);
          for (const bx of part.boxes) sg.add(boxMesh(bx, counterMaterial(cat, ct), false));
          continue;
        }
        const bd = cat.boards.find((x) => x.id === part.materialId);
        const mat = surfaceMaterial(bd?.color ?? '#b08d57', bd?.finish ?? 'matte', bd?.texture === 'wood' ? woodTexture(bd.color, true) : null);
        for (const bx of part.boxes) sg.add(boxMesh(bx, mat, false));
      }
      // place settings on a counter without cabinets
      if (opt.decor && piece.counter) {
        const tops = build.parts.filter((pt) => pt.kind === 'counter').flatMap((pt) => pt.boxes);
        const t = tops.sort((p, q) => q.y + q.h - (p.y + p.h) || q.w * q.d - p.w * p.d)[0];
        if (t) sg.add(platesOnTop(t, 'front', stoolPieces(a, cat).length || undefined));
      }
      o = sg;
    } else {
      const ap = pieceAppliance(piece, cat);
      if (ap) {
        const bx = { x: 0, y: 0, z: 0, w: ap.width, h: ap.height, d: ap.depth };
        o = applianceObject(ap, bx, piece.color, !!opt.openAppliances);
        const dec = opt.decor ? applianceDecor(ap, bx) : null;
        if (dec) o.add(dec);
      }
    }
    if (!o) continue;
    const g = new THREE.Group();
    g.add(o);
    g.position.set(piece.x, 0, piece.z);
    g.rotation.y = (-piece.rot * Math.PI) / 180;
    g.userData.unitId = piece.unit?.id ?? piece.id;
    g.traverse((c) => (c.userData.unitId = piece.unit?.id ?? piece.id));
    if (opt.selectedUnitId && opt.selectedUnitId === (piece.unit?.id ?? piece.id) && !opt.highlight) {
      const u = piece.unit;
      const ap = pieceAppliance(piece, cat);
      const sl = piece.slats;
      const co = piece.counter;
      const hb: PartBox = co ? { x: 0, y: 0, z: 0, w: co.width, h: co.height, d: co.depth } : sl ? { x: 0, y: sl.bottom, z: 0, w: sl.width, h: sl.height, d: 30 } : u ? { x: 0, y: u.mount === 'wall' ? u.mountHeight : 0, z: 0, w: u.width, h: u.height, d: u.depth + 4 } : { x: 0, y: 0, z: 0, w: ap?.width ?? 600, h: ap?.height ?? 850, d: ap?.depth ?? 600 };
      const ln = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo(hb)), new THREE.LineBasicMaterial({ color: '#ea580c' }));
      ln.position.set(hb.x + hb.w / 2, hb.y + hb.h / 2, hb.z + hb.d / 2);
      g.add(ln);
    }
    root.add(g);
  }
  for (const pn of ab.panels) {
    const b = cat.boards.find((x) => x.id === pn.materialId);
    root.add(boxMesh(pn.box, panelMaterial(cat, b)));
  }
  if (ab.top) {
    const counter = cat.countertops.find((c) => c.id === a.top.countertopId);
    // sinks in the group's cabinets, turned and moved into the group frame
    const hs = ab.pieces.flatMap(({ piece, build }) => {
      if (!build) return [];
      const th = (-piece.rot * Math.PI) / 180;
      const c = Math.round(Math.cos(th) * 1e6) / 1e6;
      const sn = Math.round(Math.sin(th) * 1e6) / 1e6;
      const tf = (x: number, z: number): [number, number] => [piece.x + x * c + z * sn, piece.z - x * sn + z * c];
      return unitSinkHoles(build, cat).map((h) => {
        const p0 = tf(h.x, h.z);
        const p1 = tf(h.x + h.w, h.z + h.d);
        return { x: Math.min(p0[0], p1[0]), z: Math.min(p0[1], p1[1]), w: Math.abs(p1[0] - p0[0]), d: Math.abs(p1[1] - p0[1]), r: h.r, y: h.y };
      });
    });
    const cut = holesIn(ab.top, hs);
    const mat = counterMaterial(cat, counter);
    root.add(cut.length ? slabWithHoles(ab.top.x, ab.top.z, ab.top.w, ab.top.d, ab.top.y, ab.top.h, cut, mat) : boxMesh(ab.top, mat));
    // plates on the island worktop (not where there is a sink or hob in it)
    const busy = ab.pieces.some(({ build }) => build?.appliances.some((x) => /sink|hob/.test(cat.appliances.find((q) => q.id === x.applianceId)?.category ?? '')));
    if (opt.decor && !busy) {
      const n = stoolPieces(a, cat).length;
      const side = seatingSide(a, cat);
      const seats = n && (side === 'front' || side === 'back') ? side : 'both';
      root.add(platesOnTop(ab.top, seats, n || undefined));
    }
  }
  return root;
}

export function assemblyBounds3(ab: AssemblyBuild): Bounds {
  return { x0: ab.size.x0, x1: ab.size.x1, y0: 0, y1: Math.max(300, ab.size.h), z0: ab.size.z0, z1: ab.size.z1 };
}

export function renderAssemblyImage(a: Assembly, ab: AssemblyBuild, cat: Catalog, width = 1200, height = 800, mime: 'image/png' | 'image/jpeg' = 'image/png', view: ViewName = '3d', night = false): string | null {
  return still(buildAssemblyObject(a, ab, cat, { showFronts: true, lightsOn: night }), assemblyBounds3(ab), width, height, mime, view, night, view === '3d' ? [0.7, 0.75, 1] : undefined);
}

function addRoom(root: THREE.Group, run: Run) {
  const wallMat = new THREE.MeshStandardMaterial({ color: '#e7e3dc', roughness: 0.95 }); // one-sided: invisible from outside the room
  const H = 2700;
  const LA = runLayout(run).x1;
  const n = activeLegs(run);
  const depth = Math.max(n > 1 ? legStart(run, 1) + legLength(run.legs[1]) : 0, n > 2 ? legStart(run, 2) + legLength(run.legs[2]) : 0, run.baseDepth + 600) + 400;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(LA + 400, H), wallMat);
  back.position.set(LA / 2, H / 2, -2);
  back.receiveShadow = true;
  root.add(back);
  if (n > 1) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(depth, H), wallMat);
    r.rotation.y = -Math.PI / 2;
    r.position.set(LA + 2, H / 2, depth / 2);
    root.add(r);
  }
  if (n > 2) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(depth, H), wallMat);
    l.rotation.y = Math.PI / 2;
    l.position.set(-2, H / 2, depth / 2);
    root.add(l);
  }
}

function addUnitRoom(root: THREE.Group, ext: ReturnType<typeof unitExtents>) {
  const wallMat = new THREE.MeshStandardMaterial({ color: '#e7e3dc', roughness: 0.95 }); // one-sided: invisible from outside the room
  const w = ext.x1 - ext.x0 + 800;
  const h = Math.max(2600, ext.y1 + 300);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
  back.position.set((ext.x0 + ext.x1) / 2, h / 2, ext.z0 - 2);
  back.receiveShadow = true;
  root.add(back);
}

/* ------------------------------------------------------------ stage setup */

export interface Bounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export type ViewName = '3d' | 'front' | 'left' | 'right' | 'back' | 'top';

const VIEW_DIRS: Record<ViewName, [number, number, number]> = {
  '3d': [0.55, 0.38, 1],
  front: [0, 0.08, 1],
  left: [-1, 0.1, 0.02],
  right: [1, 0.1, 0.02],
  back: [0, 0.12, -1],
  top: [0, 1, 0.02],
};

const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();

export function createStage(renderer: THREE.WebGLRenderer, shadowSize = 2048) {
  renderer.shadowMap.enabled = shadowSize > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#eef0f3');
  const lite = liteGraphics();
  let env = envCache.get(renderer);
  if (!env) {
    const pm = new THREE.PMREMGenerator(renderer);
    env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    envCache.set(renderer, env);
  }
  scene.environment = env ?? null;
  scene.environmentIntensity = 0.55;
  // lite 3D has no shadows: a slightly brighter sky light balances the picture
  const hemiBase = lite ? 1.3 : 1.1;
  const hemi = new THREE.HemisphereLight('#ffffff', '#b9b3a8', hemiBase);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.castShadow = shadowSize > 0;
  sun.shadow.mapSize.set(shadowSize || 512, shadowSize || 512);
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight('#fff4e6', 0.6);
  scene.add(fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.ShadowMaterial({ opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  if (shadowSize > 0) scene.add(floor);
  const camera = new THREE.PerspectiveCamera(35, 1, 10, 100000);

  let content: THREE.Object3D | null = null;
  let center = new THREE.Vector3();
  let radius = 1000;
  /** Free the GPU memory of the current model (shared wood textures stay cached). */
  const clear = () => {
    if (!content) return;
    scene.remove(content);
    content.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments || o instanceof THREE.Points) {
        if (!o.geometry.userData.shared) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) if (!m.userData.shared) m.dispose();
      }
    });
    content = null;
  };
  /** Release everything (lights' shadow maps included) when a view closes. */
  const dispose = () => {
    clear();
    scene.traverse((o) => {
      const sh = (o as THREE.Light & { shadow?: THREE.LightShadow }).shadow;
      if (sh?.map) sh.map.dispose();
    });
  };
  const setContent = (obj: THREE.Object3D, b: Bounds) => {
    clear();
    const cx = (b.x0 + b.x1) / 2;
    const cz = (b.z0 + b.z1) / 2;
    obj.position.set(-cx, 0, -cz);
    obj.userData.content = true;
    scene.add(obj);
    content = obj;
    center = new THREE.Vector3(0, (b.y0 + b.y1) / 2, 0);
    radius = Math.sqrt((b.x1 - b.x0) ** 2 + (b.y1 - b.y0) ** 2 + (b.z1 - b.z0) ** 2) / 2;
    const r = Math.max(b.x1 - b.x0, b.y1, b.z1 - b.z0);
    sun.position.set(r * 1.2, r * 2.2, r * 1.6);
    sun.target.position.set(0, b.y1 / 2, 0);
    fill.position.set(-r * 1.5, r, r);
    const cam = sun.shadow.camera as THREE.OrthographicCamera;
    cam.left = cam.bottom = -r * 1.5;
    cam.right = cam.top = r * 1.5;
    cam.near = 10;
    cam.far = r * 8;
    cam.updateProjectionMatrix();
  };

  const frame = (aspect: number, view: ViewName = '3d', dirOverride?: [number, number, number]) => {
    const fov = (camera.fov * Math.PI) / 180;
    const dist = (radius / Math.sin(fov / 2)) * (aspect < 1 ? 1.1 / Math.max(aspect, 0.45) : 1.02);
    const dir = new THREE.Vector3(...(view === '3d' && dirOverride ? dirOverride : VIEW_DIRS[view])).normalize();
    camera.position.copy(dir.multiplyScalar(dist)).add(center);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    return center.clone();
  };

  /** Dim daylight so LEDs glow ("night" view). */
  let isNight = false;
  let light = { exposure: 1, reflections: 1, sun: 1 };
  const applyLight = () => {
    const night = isNight;
    hemi.intensity = (night ? 0.12 : hemiBase) * (0.6 + 0.4 * light.sun);
    sun.intensity = (night ? 0.05 : 2.2) * light.sun;
    fill.intensity = (night ? 0.03 : 0.6) * (0.5 + 0.5 * light.sun);
    scene.environmentIntensity = (night ? 0.08 : 0.55) * light.reflections;
    renderer.toneMappingExposure = light.exposure;
  };
  const setNight = (night: boolean) => {
    isNight = night;
    applyLight();
    scene.background = new THREE.Color(night ? '#1d2027' : '#eef0f3');
  };
  /** brightness, reflections and sun strength (1 = standard) */
  const setLight = (l: { exposure: number; reflections: number; sun: number }) => {
    light = l;
    applyLight();
  };

  return { scene, camera, setContent, frame, setNight, setLight, clear, dispose };
}

export function unitBounds(u: Unit, cat: Catalog): Bounds {
  const e = unitExtents(u, cat);
  return { x0: e.x0, x1: e.x1, y0: 0, y1: Math.max(e.y1, 300), z0: e.z0, z1: e.z1 };
}

export function runBounds(rb: RunBuild): Bounds {
  return { x0: 0, x1: rb.size.w, y0: 0, y1: rb.size.h, z0: 0, z1: rb.size.d };
}

/* --------------------------------------------------------- still renders */

let stillRenderer: THREE.WebGLRenderer | null = null;

/** Look into the corner of L / U kitchens so the side walls' fronts are visible. */
export const runViewDir = (run: Run): [number, number, number] | undefined => (run.shape === 'L' ? [-0.75, 0.6, 1] : run.shape === 'U' ? [0, 0.85, 1] : undefined);

// One renderer and one stage are reused for every still picture (thumbnails,
// PDF images); the model is freed straight after each picture so phones do not
// run out of graphics memory.
let stillStage: ReturnType<typeof createStage> | null = null;
const lowMemory = () => {
  const n = navigator as Navigator & { deviceMemory?: number };
  return /Android|iPhone|iPad/i.test(navigator.userAgent) || (n.deviceMemory ?? 8) <= 4;
};
let stillIdle: ReturnType<typeof setTimeout> | null = null;
/** Lite 3D: give the picture renderer's graphics memory back soon after the last picture. */
function releaseStillSoon() {
  if (stillIdle) clearTimeout(stillIdle);
  stillIdle = setTimeout(() => {
    stillStage?.dispose();
    stillRenderer?.dispose();
    stillRenderer?.forceContextLoss();
    stillRenderer = null;
    stillStage = null;
  }, 4000);
}

function still(obj: THREE.Object3D, bounds: Bounds, width: number, height: number, mime: string, view: ViewName, night = false, dir?: [number, number, number]): string | null {
  try {
    if (!stillRenderer) {
      stillRenderer = new THREE.WebGLRenderer({ antialias: !lowMemory() && !liteGraphics(), preserveDrawingBuffer: true, powerPreference: 'low-power' });
      stillRenderer.debug.checkShaderErrors = false;
      stillRenderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        stillRenderer = null;
        stillStage = null;
      });
    }
    if (!stillStage) stillStage = createStage(stillRenderer, liteGraphics() ? 0 : lowMemory() ? 1024 : 2048);
    const stage = stillStage;
    stillRenderer.setPixelRatio(1);
    stillRenderer.setSize(width, height, false);
    stage.scene.background = new THREE.Color('#ffffff');
    stage.setNight(night);
    stage.setContent(obj, bounds);
    stage.camera.aspect = width / height;
    stage.frame(width / height, view, dir);
    stillRenderer.render(stage.scene, stage.camera);
    const url = stillRenderer.domElement.toDataURL(mime, 0.88);
    stage.clear();
    if (liteGraphics()) releaseStillSoon();
    return url;
  } catch {
    return null;
  }
}

/** Render a unit to an image data URL (quotation PDFs, thumbnails, attachments). */
export function renderUnitImage(unit: Unit, build: UnitBuild, cat: Catalog, width = 900, height = 700, mime: 'image/png' | 'image/jpeg' = 'image/png', view: ViewName = '3d', night = false): string | null {
  const obj = buildUnitObject(unit, build, cat, { showFronts: true, lightsOn: night });
  const bounds = unitBounds(unit, cat);
  if (unit.installType === 'builtIn' && view !== 'back') addUnitRoom(obj as THREE.Group, unitExtents(unit, cat));
  return still(obj, bounds, width, height, mime, view, night);
}

export function renderRunImage(run: Run, rb: RunBuild, cat: Catalog, width = 1200, height = 700, mime: 'image/png' | 'image/jpeg' = 'image/png', view: ViewName = '3d', night = false): string | null {
  return still(buildRunObject(run, rb, cat, { showFronts: true, lightsOn: night, room: view === '3d' || view === 'front' }), runBounds(rb), width, height, mime, view, night, runViewDir(run));
}

export { addUnitRoom };

/* ---------------------------------------------------------------- rooms */

export function roomBounds(room: Room): Bounds {
  const T = room.wallThickness;
  const e = roomExtents(room);
  return { x0: e.x0 - T, x1: e.x1 + T, y0: 0, y1: e.h, z0: e.z0 - T, z1: e.z1 + T };
}

export const ROOM_VIEW_DIR: [number, number, number] = [0.45, 1.05, 1];

/** Bowl openings of every sink in a cabinet build (cabinet coordinates), with the sink's top height. */
function unitSinkHoles(build: UnitBuild, cat: Catalog): { x: number; z: number; w: number; d: number; r: number; y: number }[] {
  const out: { x: number; z: number; w: number; d: number; r: number; y: number }[] = [];
  for (const ap of build.appliances) {
    const a = cat.appliances.find((x) => x.id === ap.applianceId);
    if (a?.category === 'sink') for (const h of sinkHoles(a, ap.box)) out.push({ ...h, y: ap.box.y });
  }
  return out;
}

/** A worktop slab for a cabinet shown on its own (kitchen worktop context), with its sink cut-outs. */
export function worktopForUnit(b: PartBox, color: string, build: UnitBuild, cat: Catalog): THREE.Object3D {
  const mat = surfaceMaterial(color, 'satin');
  const cut = holesIn(b, unitSinkHoles(build, cat));
  return cut.length ? slabWithHoles(b.x, b.z, b.w, b.d, b.y, b.h, cut, mat) : boxMesh(b, mat);
}

/** The holes that fall inside a worktop box (at its top), clipped to it. */
function holesIn(b: PartBox, hs: { x: number; z: number; w: number; d: number; r: number; y: number }[]) {
  return hs
    .filter((h) => Math.abs(h.y - (b.y + b.h)) < 40 && h.x >= b.x + 5 && h.x + h.w <= b.x + b.w - 5 && h.z >= b.z + 5 && h.z + h.d <= b.z + b.d - 5)
    .map(({ x, z, w, d, r }) => ({ x, z, w, d, r }));
}

const tileTexCache = new Map<string, THREE.CanvasTexture>();
/** One tile with a thin grout line and a soft marble-like variation; repeated once per tile size. */
function tileTexture(color: string, grout: string): THREE.CanvasTexture {
  const key = `${color}|${grout}`;
  const hit = tileTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, 512, 512);
  // gentle veining so large tiles do not look flat
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.globalAlpha = 0.06;
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = i % 2 ? '#ffffff' : '#000000';
    g.lineWidth = 1 + rnd() * 3;
    g.beginPath();
    let x = rnd() * 512;
    let y = rnd() * 512;
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) g.quadraticCurveTo((x += (rnd() - 0.5) * 160), (y += (rnd() - 0.5) * 160), (x += (rnd() - 0.5) * 120), (y += (rnd() - 0.5) * 120));
    g.stroke();
  }
  g.globalAlpha = 1;
  g.strokeStyle = grout;
  g.lineWidth = 4;
  g.strokeRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  tileTexCache.set(key, t);
  return t;
}

/** A floor tile colour that goes with the kitchen: a light neutral drawn a little towards the fronts' colour. */
function matchedTileColour(items: ItemPrice[], cat: Catalog): string {
  const unit = items.find((i) => i.unit)?.unit ?? items.find((i) => i.run)?.run?.legs.flat().find((m) => m.base)?.base ?? items.find((i) => i.assembly)?.assembly?.pieces.find((p) => p.unit)?.unit;
  const front = unit ? (finishOf(cat, unit.frontFinishId)?.color ?? cat.boards.find((b) => b.id === unit.frontMaterialId)?.color) : undefined;
  const base = new THREE.Color('#d8d3ca');
  if (!front) return `#${base.getHexString()}`;
  const fc = new THREE.Color(front);
  const hsl = { h: 0, s: 0, l: 0 };
  fc.getHSL(hsl);
  // dark kitchens get a lighter floor, light kitchens a slightly deeper warm grey
  const target = new THREE.Color().setHSL(hsl.h, Math.min(0.12, hsl.s * 0.3), hsl.l < 0.45 ? 0.8 : 0.66);
  return `#${base.lerp(target, 0.6).getHexString()}`;
}

/**
 * A wall piece with angled ends, in the wall's own frame: x along the wall, z = −depth
 * (0 = room face, −T = outside face). e0 / e1 shift the outside corners along the wall.
 */
function wallPrism(u0: number, u1: number, e0: number, e1: number, y0: number, y1: number, T: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(u0, 0);
  shape.lineTo(u1, 0);
  shape.lineTo(u1 + e1, T);
  shape.lineTo(u0 + e0, T);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  // (x, v, h) → (x, h, −v)
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y0, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildRoomObject(room: Room, items: ItemPrice[], cat: Catalog, opt: SceneOptions & { selectedItemId?: string | null }): THREE.Group {
  const root = new THREE.Group();
  const T = room.wallThickness;
  const verts = vertices(room);
  const sgn = orientation(room);
  // floor follows the outline of the walls
  const shape = new THREE.Shape();
  verts.slice(0, room.walls.length).forEach(([x, z], i) => (i === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
  shape.closePath();
  const fl = room.floor ?? { kind: 'tiles', tileSize: 1200, color: null, grout: '#bdb7ae' };
  let floorMat: THREE.Material;
  if (fl.kind === 'tiles') {
    const tileColor = fl.color ?? matchedTileColour(items, cat);
    const tex = tileTexture(tileColor, fl.grout).clone();
    tex.repeat.set(1 / Math.max(100, fl.tileSize), 1 / Math.max(100, fl.tileSize));
    tex.needsUpdate = true;
    floorMat = surfaceMaterial(tileColor, 'satin', tex);
  } else if (fl.kind === 'wood') {
    const floorTex = woodTexture(fl.color ?? room.floorColor, false).clone();
    floorTex.repeat.set(0.0008, 0.0008);
    floorTex.needsUpdate = true;
    floorMat = surfaceMaterial(fl.color ?? room.floorColor, 'satin', floorTex);
  } else floorMat = surfaceMaterial(fl.color ?? room.floorColor, 'matte');
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.5;
  floor.receiveShadow = true;
  root.add(floor);
  // ceiling for renders: only its underside is drawn, so looking down from above you still see in
  if (opt.ceiling && room.ceiling !== false) {
    const H = Math.max(...room.walls.map((w) => w.height));
    const ceil = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: room.ceilingColor ?? '#f7f6f3', roughness: 0.95, side: THREE.BackSide }));
    ceil.rotation.x = -Math.PI / 2;
    ceil.position.y = H;
    ceil.receiveShadow = true;
    root.add(ceil);
  }
  const wallMat = new THREE.MeshStandardMaterial({ color: room.wallColor, roughness: 0.95 });
  const beamMat = new THREE.MeshStandardMaterial({ color: '#a7a39c', roughness: 0.85 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#f5f5f4', roughness: 0.5 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#cfe8ef', transparent: true, opacity: 0.28, roughness: 0.05, envMapIntensity: 1.4 });
  const doorMat = surfaceMaterial('#8b6b4a', 'satin', woodTexture('#8b6b4a', true));
  const aluMat = new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 0.8, roughness: 0.3 });

  const mitres = wallMitres(room);
  room.walls.forEach((wall, wi) => {
    // wall frame: local x along the wall, local z into the room (−z = outside)
    const g = new THREE.Group();
    g.position.set(verts[wi][0], 0, verts[wi][1]);
    g.rotation.y = (-wall.angle * Math.PI) / 180;
    if (sgn < 0) g.scale.z = -1;
    root.add(g);
    // v = depth into the wall from the room side (0 = room face, T = outside face)
    const box = (u0: number, u1: number, y0: number, y1: number, v0 = 0, v1 = T): PartBox => ({ x: u0, y: y0, z: -v1, w: u1 - u0, h: y1 - y0, d: v1 - v0 });
    const { pieces, openings, H, L } = wallPieces(room, wi);
    const mit = mitres[wi];
    for (const p of pieces) {
      const y1 = wall.visible ? p.y1 : Math.min(p.y1, 120);
      if (y1 <= p.y0) continue;
      // pieces at either end of the wall get mitred (or flat) ends instead of plain boxes
      const e0 = p.u0 <= 0.5 && p.kind === 'wall' ? mit.start : 0;
      const e1 = p.u1 >= L - 0.5 && p.kind === 'wall' ? mit.end : 0;
      if (!e0 && !e1) g.add(boxMesh(box(p.u0, p.u1, p.y0, y1), p.kind === 'beam' ? beamMat : wallMat, false));
      else g.add(wallPrism(p.u0, p.u1, e0, e1, p.y0, y1, T, wallMat));
    }
    if (!wall.visible) return;
    for (const o of openings) {
      const a = o.offset;
      const b = o.offset + o.width;
      if (o.kind === 'window') {
        // outer frame plus a mullion between panes (600mm panes, none under 500mm)
        g.add(boxMesh(box(a, b, o.sill, o.height, T / 2 - 4, T / 2 + 4), glassMat, false));
        const fr = (u0: number, u1: number, y0: number, y1: number) => g.add(boxMesh(box(u0, u1, y0, y1, T / 2 - 30, T / 2 + 30), frameMat, false));
        fr(a, a + 50, o.sill, o.height);
        fr(b - 50, b, o.sill, o.height);
        fr(a, b, o.sill, o.sill + 50);
        fr(a, b, o.height - 50, o.height);
        let u = a;
        for (const pw of windowPanes(b - a, o.panes).slice(0, -1)) {
          u += pw;
          fr(u - 20, u + 20, o.sill, o.height);
        }
      } else if (o.kind === 'door') {
        for (const [u0, u1, y0, y1] of [
          [a - 40, a, 0, o.height + 40],
          [b, b + 40, 0, o.height + 40],
          [a, b, o.height, o.height + 40],
        ])
          g.add(boxMesh(box(u0, u1, y0, y1, -20, T + 20), frameMat, false));
        const style = o.doorStyle ?? 'swing';
        if (style === 'sliding') {
          // aluminium-framed glass panels on two tracks, slightly overlapping
          const n = slidingPanels(b - a, o.panels);
          const pw = (b - a) / n + 30;
          for (let k = 0; k < n; k++) {
            const x0 = a + k * ((b - a - pw) / Math.max(1, n - 1));
            const v0 = k % 2 ? T / 2 - 45 : T / 2 + 5;
            const al = (u0: number, u1: number, y0: number, y1: number) => g.add(boxMesh(box(u0, u1, y0, y1, v0, v0 + 40), aluMat, false));
            al(x0, x0 + 40, 0, o.height);
            al(x0 + pw - 40, x0 + pw, 0, o.height);
            al(x0, x0 + pw, 0, 60);
            al(x0, x0 + pw, o.height - 50, o.height);
            g.add(boxMesh(box(x0 + 40, x0 + pw - 40, 60, o.height - 50, v0 + 16, v0 + 24), glassMat, false));
          }
        } else {
          // wooden leaf (or two), hinged on the chosen side, ajar into or out of the room
          const into = (o.swing ?? 'in') === 'in';
          const leaves: { pivot: number; w: number; side: 'left' | 'right' }[] =
            style === 'double' ? [{ pivot: a, w: (b - a) / 2, side: 'left' }, { pivot: b, w: (b - a) / 2, side: 'right' }] : [{ pivot: (o.hinge ?? 'left') === 'left' ? a : b, w: b - a, side: o.hinge ?? 'left' }];
          for (const lf of leaves) {
            const leaf = new THREE.Group();
            const lw = lf.w - 10;
            leaf.add(boxMesh({ x: lf.side === 'left' ? 5 : -lw - 5, y: 0, z: 0, w: lw, h: o.height - 10, d: 40 }, doorMat));
            // handle on the far edge
            leaf.add(boxMesh({ x: lf.side === 'left' ? lw - 60 : -lw + 40, y: 1000, z: 40, w: 20, h: 20, d: 60 }, aluMat, false));
            leaf.position.set(lf.pivot, 0, into ? 0 : -T);
            const ang = 0.6 * (lf.side === 'left' ? -1 : 1) * (into ? 1 : -1);
            leaf.rotation.y = ang;
            g.add(leaf);
          }
        }
      } else if (o.kind === 'opening' && o.beam) {
        g.add(boxMesh(box(a, b, H - o.beamDepth, H, -40, T + 40), beamMat));
      }
    }
  });
  // (walls meet in mitres, so no corner posts are needed)
  // partition walls (with an optional door gap) and pillars
  for (const pt of room.partitions ?? []) {
    const g = new THREE.Group();
    const [ox, oz] = partitionPoint(pt, 0, 0);
    g.position.set(ox, 0, oz);
    g.rotation.y = (-pt.angle * Math.PI) / 180;
    const seg = (u0: number, u1: number, y0: number, y1: number) => u1 > u0 && y1 > y0 && g.add(boxMesh({ x: u0, y: y0, z: 0, w: u1 - u0, h: y1 - y0, d: pt.thickness }, wallMat, false));
    if (pt.kind === 'wall' && pt.door) {
      const a = Math.max(0, Math.min(pt.length, pt.door.offset));
      const b = Math.max(a, Math.min(pt.length, pt.door.offset + pt.door.width));
      seg(0, a, 0, pt.height);
      seg(a, b, Math.min(pt.height, pt.door.height), pt.height);
      seg(b, pt.length, 0, pt.height);
      for (const [u0, u1, y0, y1] of [
        [a - 40, a, 0, pt.door.height + 40],
        [b, b + 40, 0, pt.door.height + 40],
        [a, b, pt.door.height, pt.door.height + 40],
      ])
        g.add(boxMesh({ x: u0, y: y0, z: -20, w: u1 - u0, h: y1 - y0, d: pt.thickness + 40 }, frameMat, false));
    } else seg(0, pt.length, 0, pt.height);
    root.add(g);
  }
  // outlines read from a plan: thin coloured footprints on the floor
  for (const f of room.fixtures ?? []) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(f.w, 12, f.d), new THREE.MeshStandardMaterial({ color: '#8b5cf6', transparent: true, opacity: 0.35 }));
    const g = new THREE.Group();
    m.position.set(f.w / 2, 7, f.d / 2);
    g.add(m);
    g.position.set(f.x, 0, f.z);
    g.rotation.y = (-f.rot * Math.PI) / 180;
    root.add(g);
  }
  // the quoted items
  for (const p of room.placements) {
    const it = items.find((i) => i.id === p.itemId);
    if (!it) continue;
    let obj: THREE.Object3D | null = null;
    if (it.kind === 'run' && it.run && it.runBuild) obj = buildRunObject(it.run, it.runBuild, cat, { ...opt, room: false, highlight: null });
    else if (it.kind === 'assembly' && it.assembly && it.assemblyBuild) obj = buildAssemblyObject(it.assembly, it.assemblyBuild, cat, { ...opt, highlight: null });
    else if (it.unit && it.build) obj = buildUnitObject(it.unit, it.build, cat, { ...opt, highlight: null });
    if (!obj) continue;
    const g = new THREE.Group();
    g.add(obj);
    g.position.set(p.x, 0, p.z);
    g.rotation.y = (-p.rot * Math.PI) / 180;
    g.userData.itemId = it.id;
    g.traverse((c) => (c.userData.itemId = it.id));
    if (opt.selectedItemId === it.id) {
      const bb = itemBounds(it, cat);
      const hb: PartBox = { x: bb.x0, y: 0, z: bb.z0, w: bb.x1 - bb.x0, h: bb.h, d: bb.z1 - bb.z0 };
      const ln = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo(hb)), new THREE.LineBasicMaterial({ color: '#ea580c' }));
      ln.position.set(hb.x + hb.w / 2, hb.h / 2, hb.z + hb.d / 2);
      g.add(ln);
    }
    root.add(g);
  }
  return root;
}

export function renderRoomImage(room: Room, items: ItemPrice[], cat: Catalog, width = 1400, height = 900, mime: 'image/png' | 'image/jpeg' = 'image/jpeg', view: ViewName = '3d', night = false): string | null {
  return still(buildRoomObject(room, items, cat, { showFronts: true, lightsOn: night }), roomBounds(room), width, height, mime, view, night, ROOM_VIEW_DIR);
}
