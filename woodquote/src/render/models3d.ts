// Imported 3D models (GLB / glTF / OBJ) from manufacturer and model libraries
// such as Poliigon, Innerscene, BIMobject or Zeel Project. Files live in the
// models store on this device; they are parsed in the background and views
// redraw once a model is ready, falling back to the built-in shape meanwhile.
import * as THREE from 'three';
import { create } from 'zustand';
import { modelBin, read } from '../app/db';

export const useModels = create<{ version: number }>(() => ({ version: 0 }));

/** What is kept for each model file in the store. */
export interface ModelFile {
  name: string;
  /** glb, gltf or obj */
  format: 'glb' | 'gltf' | 'obj';
  data: ArrayBuffer | string;
}

const ready = new Map<string, THREE.Object3D>();
const loading = new Set<string>();
const failed = new Set<string>();

/** Parse a model file into a three.js object (lazy-loads the loaders). */
export async function parseModel(file: ModelFile): Promise<THREE.Object3D> {
  if (file.format === 'obj') {
    const { OBJLoader } = await import('three/examples/jsm/loaders/OBJLoader.js');
    const text = typeof file.data === 'string' ? file.data : new TextDecoder().decode(file.data);
    return new OBJLoader().parse(text);
  }
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  return new Promise((resolve, reject) => new GLTFLoader().parse(file.data, '', (g) => resolve(g.scene), reject));
}

/** Read a picked file into a model record. */
export async function readModelFile(f: File): Promise<ModelFile> {
  const ext = f.name.split('.').pop()?.toLowerCase();
  if (ext === 'obj') return { name: f.name, format: 'obj', data: await f.text() };
  if (ext === 'gltf') return { name: f.name, format: 'gltf', data: await f.text() };
  if (ext === 'glb') return { name: f.name, format: 'glb', data: await f.arrayBuffer() };
  throw new Error('Use a .glb, .gltf (embedded) or .obj file.');
}

async function load(id: string) {
  if (ready.has(id) || loading.has(id) || failed.has(id)) return;
  loading.add(id);
  try {
    const file = await read<ModelFile>(modelBin, id);
    if (!file) return;
    const o = await parseModel(file);
    o.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
        c.geometry.userData.shared = true;
        for (const m of Array.isArray(c.material) ? c.material : [c.material]) m.userData.shared = true;
      }
    });
    ready.set(id, o);
    useModels.setState((s) => ({ version: s.version + 1 }));
  } catch (e) {
    failed.add(id);
    console.warn('3D model could not be loaded', id, e);
  } finally {
    loading.delete(id);
  }
}

/**
 * The model for an id, scaled to fill a box (x / y / z in mm, front facing +z),
 * or null while it is still loading. Models are measured and stretched to the
 * appliance's width, height and depth so any library's units and origin work.
 */
export function modelObject(id: string, b: { x: number; y: number; z: number; w: number; h: number; d: number }, turn = 0): THREE.Object3D | null {
  const src = ready.get(id);
  if (!src) {
    void load(id);
    return null;
  }
  return fitModel(src.clone(true), b, turn);
}

/** Scale and move a model so it fills a box exactly. turn = quarter turns to face the front. */
export function fitModel(o: THREE.Object3D, b: { x: number; y: number; z: number; w: number; h: number; d: number }, turn = 0): THREE.Object3D {
  const inner = new THREE.Group();
  inner.add(o);
  o.rotation.y = (turn * Math.PI) / 2;
  o.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(o);
  const size = bb.getSize(new THREE.Vector3());
  const sx = b.w / Math.max(size.x, 1e-6);
  const sy = b.h / Math.max(size.y, 1e-6);
  const sz = b.d / Math.max(size.z, 1e-6);
  const g = new THREE.Group();
  g.add(inner);
  inner.scale.set(sx, sy, sz);
  inner.position.set(b.x - bb.min.x * sx, b.y - bb.min.y * sy, b.z - bb.min.z * sz);
  return g;
}

/** Forget a model (after it is replaced or deleted). */
export function dropModel(id: string) {
  ready.delete(id);
  failed.delete(id);
  useModels.setState((s) => ({ version: s.version + 1 }));
}
