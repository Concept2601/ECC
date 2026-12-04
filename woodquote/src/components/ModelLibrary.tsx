import { useRef, useState } from 'react';
import { Box, ExternalLink, RotateCw, Trash2, Upload } from 'lucide-react';
import { modelBin, remove, write } from '../app/db';
import { uid } from '../lib/util';
import { APPLIANCE_LABELS } from '../lib/types';
import { dropModel, parseModel, readModelFile } from '../render/models3d';
import { useStore } from '../store';

/** Free and manufacturer 3D model libraries for kitchen appliances. */
export const MODEL_SOURCES = [
  { name: 'Poliigon', url: 'https://www.poliigon.com/models/kitchen', note: 'Photo-real kitchen models (account; free and paid). Download as glTF / GLB.' },
  { name: 'Innerscene', url: 'https://www.innerscene.com/blog/free-parts-library', note: 'Free parts library: appliances, fittings and fixtures.' },
  { name: 'BIMobject', url: 'https://www.bimobject.com/en/categories/kitchen/appliances', note: 'Manufacturer appliances at real sizes (free account). Pick the OBJ / FBX→GLB or glTF download.' },
  { name: 'Zeel Project', url: 'https://zeelproject.com/3d-models/kitchen/kitchen-appliance/', note: 'Free kitchen appliance models. Download OBJ or GLB.' },
];

/**
 * Import downloaded 3D models (GLB, glTF with embedded data, or OBJ) and link
 * them to appliances in the library: they are drawn in every 3D view and
 * render, stretched to the appliance's width, height and depth.
 */
export default function ModelLibrary() {
  const catalog = useStore((s) => s.catalog);
  const updateCatalog = useStore((s) => s.updateCatalog);
  const fileRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<string>('new');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const withModels = catalog.appliances.filter((a) => a.modelId);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setMsg('');
    try {
      const file = await readModelFile(f);
      // check it opens before keeping it
      await parseModel(file);
      const id = uid('mdl-');
      await write(modelBin, id, file);
      const label = f.name.replace(/\.(glb|gltf|obj)$/i, '').replace(/[_-]+/g, ' ');
      updateCatalog((c) => {
        if (target === 'new') c.appliances.push({ id: uid('ap-'), category: 'other', name: label, variant: '3D model', width: 600, height: 850, depth: 600, price: 0, color: '#c4c8cd', placement: 'freestanding', modelId: id, modelName: f.name, modelTurn: 0 });
        else {
          const a = c.appliances.find((x) => x.id === target);
          if (a) Object.assign(a, { modelId: id, modelName: f.name, modelTurn: 0 });
        }
      });
      setMsg(target === 'new' ? `Added "${label}" to Appliances (type Other). Set its type, size and price below.` : `Linked ${f.name}.`);
    } catch (e) {
      setMsg(`Could not open this file: ${(e as Error).message}. Use .glb, a .gltf with embedded data, or .obj.`);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const unlink = (apId: string, modelId: string) => {
    updateCatalog((c) => {
      const a = c.appliances.find((x) => x.id === apId);
      if (a) Object.assign(a, { modelId: null, modelName: undefined, modelTurn: undefined });
    });
    // delete the file once no appliance uses it
    if (!catalog.appliances.some((a) => a.id !== apId && a.modelId === modelId)) {
      void remove(modelBin, [modelId]);
      dropModel(modelId);
    }
  };

  return (
    <div className="card space-y-3 p-3">
      <div className="flex items-center gap-2">
        <Box size={18} className="text-brand-600" />
        <h3 className="font-semibold">3D model library</h3>
      </div>
      <p className="text-sm text-stone-600">
        Use real appliance models from these libraries: download a model there (most need a free account and have their own licence terms), then import the file here and link it to an appliance. It is drawn in every 3D view, render and video, sized to the appliance.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {MODEL_SOURCES.map((s) => (
          <a key={s.name} href={s.url} target="_blank" rel="noreferrer" className="flex items-start gap-2 rounded-xl border border-stone-200 bg-white p-2 hover:border-brand-500">
            <ExternalLink size={14} className="mt-0.5 shrink-0 text-brand-600" />
            <span>
              <span className="block text-sm font-semibold">{s.name}</span>
              <span className="block text-xs text-stone-500">{s.note}</span>
            </span>
          </a>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[220px] flex-1">
          <span className="label">Link the model to</span>
          <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="new">A new appliance</option>
            {catalog.appliances.map((a) => (
              <option key={a.id} value={a.id}>
                {APPLIANCE_LABELS[a.category]}: {a.name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Upload size={16} /> {busy ? 'Opening…' : 'Import .glb / .gltf / .obj'}
        </button>
        <input ref={fileRef} type="file" accept=".glb,.gltf,.obj,model/gltf-binary,model/gltf+json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      </div>
      {msg && <p className="text-xs text-stone-600">{msg}</p>}
      {withModels.length > 0 && (
        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
          {withModels.map((a) => (
            <li key={a.id} className="flex items-center gap-2 p-2 text-sm">
              <span className="min-w-0 flex-1 truncate">
                <b>{a.name}</b> <span className="text-xs text-stone-500">· {a.modelName ?? 'model'} · {a.width}×{a.height}×{a.depth}mm</span>
              </span>
              <button className="btn-ghost px-2 py-1 text-xs" title="Turn the model a quarter turn (if it faces the wrong way)" onClick={() => updateCatalog((c) => { const x = c.appliances.find((y) => y.id === a.id); if (x) x.modelTurn = ((x.modelTurn ?? 0) + 1) % 4; })}>
                <RotateCw size={14} /> {(a.modelTurn ?? 0) * 90}°
              </button>
              <button className="btn-ghost px-2 py-1 text-xs text-red-600" title="Remove the model (back to the built-in shape)" onClick={() => unlink(a.id, a.modelId!)}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
