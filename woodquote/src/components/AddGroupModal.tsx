import { useState } from 'react';
import { StoneOptions } from './StoneOptions';
import { addStool, applianceGroup, counterGroup, isShapedRow, ISLAND_SIDES, islandGroup, newAssembly, ROW_PRESETS, rowGroup, slatGroup, syncAssembly, type IslandSides, type RowPreset } from '../lib/assembly';
import type { Assembly } from '../lib/types';
import { useStore } from '../store';
import ApplianceSelect from './ApplianceSelect';
import { Field, Modal, NumInput, Select, Toggle } from './ui';

type Mode = 'island' | 'row' | 'slats' | 'counter' | 'custom' | 'appliance';

/** Islands (four, two or one side), empty custom groups and loose free-standing appliances. */
export default function AddGroupModal({ open, onClose, onAdd, initial = 'island' }: { open: boolean; onClose: () => void; onAdd: (g: Assembly) => void; initial?: Mode }) {
  const catalog = useStore((s) => s.catalog);
  const [mode, setMode] = useState<Mode>(initial);
  const [sides, setSides] = useState<IslandSides>(4);
  const [size, setSize] = useState({ width: 2400, depth: 1000, height: 900, seating: 300 });
  const [top, setTop] = useState<string | null>(catalog.countertops[0]?.id ?? null);
  const [slatsOver, setSlatsOver] = useState(false);
  const [stools, setStools] = useState(0);
  const [row, setRow] = useState<RowPreset>('bic');
  const [rowSize, setRowSize] = useState({ width: 2400, height: 2400, side: 1800 });
  const [slatBoard, setSlatBoard] = useState<string | null>(catalog.boards.find((b) => /walnut|oak/i.test(b.name))?.id ?? catalog.boards[0]?.id ?? null);
  const [support, setSupport] = useState<'wall' | 'clad' | 'waterfall'>('waterfall');
  const [appl, setAppl] = useState<string | null>(catalog.appliances.find((a) => a.placement !== 'top')?.id ?? null);
  const add = () => {
    let g: Assembly | null = null;
    if (mode === 'island') g = islandGroup({ width: size.width, depth: size.depth, height: size.height, sides, countertopId: top, seatingOverhang: sides === 1 ? size.seating : 0 });
    else if (mode === 'row') g = rowGroup(row, rowSize.width, rowSize.height, catalog, rowSize.side);
    else if (mode === 'slats') g = slatGroup(rowSize.width, rowSize.height, slatBoard ?? undefined);
    else if (mode === 'counter') {
      g = counterGroup(catalog, size.width, Math.min(size.depth, 900), size.height);
      g.pieces[0].counter!.countertopId = top;
      g.pieces[0].counter!.support = support;
      if (slatsOver && support !== 'wall') g.pieces[0].counter!.slatsOver = { boardId: catalog.boards.find((b) => /walnut|oak/i.test(b.name))?.id ?? catalog.boards[0]?.id ?? null, width: 40, gap: 15 };
    }
    else if (mode === 'custom') g = newAssembly('Custom unit (several cabinets)');
    else {
      const a = catalog.appliances.find((x) => x.id === appl);
      if (a) g = applianceGroup(a);
    }
    if (!g) return;
    syncAssembly(g, catalog);
    if (mode === 'island' || mode === 'counter') for (let i = 0; i < stools; i++) addStool(g, catalog);
    onAdd(g);
    onClose();
  };
  const tab = (m: Mode, label: string) => (
    <button className={`flex-1 rounded-lg px-2 py-1.5 text-sm font-semibold ${mode === m ? 'bg-white shadow' : 'text-stone-600'}`} onClick={() => {
        setMode(m);
        // a counter on its own is usually stone: start it on granite
        if (m === 'counter' && top === catalog.countertops[0]?.id) setTop(catalog.countertops.find((c) => /granite/i.test(c.name))?.id ?? top);
      }}>
      {label}
    </button>
  );
  return (
    <Modal open={open} onClose={onClose} title="Add island or cabinet group">
      <div className="space-y-3">
        <div className="flex gap-1 rounded-xl bg-stone-100 p-1">
          {tab('island', 'Island')}
          {tab('row', 'Cabinet row')}
          {tab('slats', 'Wall slats')}
          {tab('counter', 'Counter only')}
          {tab('custom', 'Free layout')}
          {tab('appliance', 'Loose appliance')}
        </div>
        {mode === 'island' && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {ISLAND_SIDES.map((o) => (
                <button key={o.sides} className={`card p-2 text-left ${sides === o.sides ? 'border-brand-500 ring-2 ring-brand-200' : ''}`} onClick={() => setSides(o.sides)}>
                  <IslandIcon sides={o.sides} />
                  <div className="mt-1 text-sm font-bold">{o.label}</div>
                  <div className="text-[11px] leading-tight text-stone-500">{o.hint}</div>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Length">
                <NumInput value={size.width} min={600} suffix="mm" onChange={(v) => setSize({ ...size, width: v })} />
              </Field>
              <Field label="Depth">
                <NumInput value={size.depth} min={300} suffix="mm" onChange={(v) => setSize({ ...size, depth: v })} />
              </Field>
              <Field label="Worktop height">
                <NumInput value={size.height} min={400} suffix="mm" onChange={(v) => setSize({ ...size, height: v })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Worktop">
                <Select value={top} allowNone="No shared worktop" onChange={setTop} options={catalog.countertops.map((c) => ({ value: c.id, label: c.name }))} />
              </Field>
              {sides === 1 && (
                <Field label="Seating overhang at the back">
                  <NumInput value={size.seating} min={0} suffix="mm" onChange={(v) => setSize({ ...size, seating: v })} />
                </Field>
              )}
              <Field label="Stools (spaced evenly)">
                <NumInput value={stools} min={0} step={1} onChange={(v) => setStools(Math.max(0, Math.min(12, Math.round(v))))} />
              </Field>
            </div>
            <p className="text-xs text-stone-500">Every cabinet can be moved, resized, turned to face any way or swapped afterwards.</p>
          </>
        )}
        {mode === 'row' && (
          <>
            <p className="text-xs text-stone-500">Cabinets side by side along one wall, like a kitchen run: BICs, wardrobes, TV walls, displays — or BICs and wardrobes round two or three walls (L- and U-shape) meeting in blind corners. Add, remove, resize and reorder them afterwards.</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ROW_PRESETS.map((p) => (
                <button key={p.id} className={`card p-2 text-left ${row === p.id ? 'border-brand-500 ring-2 ring-brand-200' : ''}`} onClick={() => setRow(p.id)}>
                  <div className="text-sm font-bold">{p.label}</div>
                  <div className="text-[11px] leading-tight text-stone-500">{p.hint}</div>
                </button>
              ))}
            </div>
            {row !== 'empty' && (
              <div className="grid grid-cols-2 gap-2">
                <Field label={isShapedRow(row) ? 'Back wall length' : 'Wall length to fill'}>
                  <NumInput value={rowSize.width} min={isShapedRow(row) ? 1500 : 300} suffix="mm" onChange={(v) => setRowSize({ ...rowSize, width: v })} />
                </Field>
                {isShapedRow(row) && (
                  <Field label={row.endsWith('_u') ? 'Side walls length (each)' : 'Side wall length'}>
                    <NumInput value={rowSize.side} min={1000} suffix="mm" onChange={(v) => setRowSize({ ...rowSize, side: v })} />
                  </Field>
                )}
                <Field label="Height">
                  <NumInput value={rowSize.height} min={300} suffix="mm" onChange={(v) => setRowSize({ ...rowSize, height: v })} />
                </Field>
              </div>
            )}
          </>
        )}
        {mode === 'slats' && (
          <>
            <p className="text-xs text-stone-500">Slatted panelling fixed straight onto the wall with silicone and wall anchors, e.g. behind a TV, beside a kitchen or on a BIC wall. Slat width, gap and a backing board can be set afterwards.</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Width">
                <NumInput value={rowSize.width} min={50} suffix="mm" onChange={(v) => setRowSize({ ...rowSize, width: v })} />
              </Field>
              <Field label="Height">
                <NumInput value={rowSize.height} min={50} suffix="mm" onChange={(v) => setRowSize({ ...rowSize, height: v })} />
              </Field>
            </div>
            <Field label="Slat board">
              <Select value={slatBoard} onChange={setSlatBoard} options={catalog.boards.map((b) => ({ value: b.id, label: b.name }))} />
            </Field>
          </>
        )}
        {mode === 'counter' && (
          <>
            <p className="text-xs text-stone-500">A worktop with no cabinets under it — a bar, a serving counter or a desk.</p>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Length">
                <NumInput value={size.width} min={200} suffix="mm" onChange={(v) => setSize({ ...size, width: v })} />
              </Field>
              <Field label="Depth">
                <NumInput value={Math.min(size.depth, 900)} min={100} suffix="mm" onChange={(v) => setSize({ ...size, depth: v })} />
              </Field>
              <Field label="Height">
                <NumInput value={size.height} min={100} suffix="mm" onChange={(v) => setSize({ ...size, height: v })} />
              </Field>
            </div>
            <Field label="Stone slab">
              <select className="input" value={top ?? ''} onChange={(e) => setTop(e.target.value || null)}>
                <StoneOptions catalog={catalog} />
              </select>
            </Field>
            <Field label="Held up by">
              <select className="input" value={support} onChange={(e) => setSupport(e.target.value as 'wall' | 'clad' | 'waterfall')}>
                <option value="waterfall">Stone ends to the floor (the slab left as it is)</option>
                <option value="clad">Cladded below in the same stone</option>
                <option value="wall">Fixed to the wall on brackets</option>
              </select>
            </Field>
            {support !== 'wall' && <Toggle label="Slats fixed over the stone" checked={slatsOver} onChange={setSlatsOver} />}
            <Field label="Stools (spaced evenly)">
                <NumInput value={stools} min={0} step={1} onChange={(v) => setStools(Math.max(0, Math.min(12, Math.round(v))))} />
              </Field>
          </>
        )}
        {mode === 'custom' && <p className="text-sm text-stone-600">Starts empty. Add cabinets and appliances, place each one anywhere and turn it to face front, back, left, right or any angle. It is quoted as one item, e.g. a peninsula, a back-to-back display unit, a reception desk or a wall of mixed cabinets.</p>}
        {mode === 'appliance' && (
          <Field label="Appliance (fridge, cooker, washing machine, microwave, bin…)">
            <ApplianceSelect value={appl} none="Choose…" onChange={setAppl} filter={(a) => a.placement !== 'top'} />
          </Field>
        )}
        <button className="btn-primary w-full" onClick={add}>
          Add
        </button>
      </div>
    </Modal>
  );
}

export function IslandIcon({ sides }: { sides: IslandSides }) {
  const on = '#c2410c';
  const off = '#d6d3d1';
  return (
    <svg viewBox="0 0 60 36" className="h-9 w-full">
      <rect x="8" y="6" width="44" height="24" rx="2" fill="#f5f5f4" stroke="#a8a29e" />
      <line x1="10" y1="30" x2="50" y2="30" stroke={on} strokeWidth="4" />
      <line x1="10" y1="6" x2="50" y2="6" stroke={sides >= 2 ? on : off} strokeWidth="4" />
      <line x1="8" y1="8" x2="8" y2="28" stroke={sides === 4 ? on : off} strokeWidth="4" />
      <line x1="52" y1="8" x2="52" y2="28" stroke={sides === 4 ? on : off} strokeWidth="4" />
    </svg>
  );
}
