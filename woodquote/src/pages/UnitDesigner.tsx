import CornerElevation from '../components/CornerElevation';
import ApplianceLookPicker from '../components/ApplianceLookPicker';
import { panelMaterialId } from '../lib/panels';
import { Box, Columns2, Minus, PanelTop, Plus, RotateCcw, Rows2, Trash2 } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import ElevationEditor, { type EditorView, type Sel, type SidePick } from '../components/ElevationEditor';
import { choices, FIT_ICONS, FIT_LABELS, FRONT_ICONS, FRONT_LABELS, IconChoice, MATERIAL_ICONS, MATERIAL_LABELS, OPENING_ICONS, OPENING_LABELS, PANEL_ICONS, PANEL_LABELS, SLIDE_ICONS, SLIDE_LABELS } from '../components/OptionIcons';
import { Calculating, Card, Field, NumInput, OptNumInput, PageHeader, Select, Tabs, TextInput, Toggle } from '../components/ui';
import Viewer3D from '../components/Viewer3D';
import ApplianceSelect from '../components/ApplianceSelect';
import { useMoney, useQuoteCalc } from '../hooks';
import { elevation } from '../lib/generate';
import { locateUnit } from '../lib/locate';
import { PRODUCT_LABELS, PRODUCT_ORDER, QUICK_TYPES, retypeUnit, sec } from '../lib/presets';
import { retypeModule, syncRun } from '../lib/runs';
import { replaceUnit } from '../lib/locate';
import FinishPicker from '../components/FinishPicker';
import SinkDesigner from '../components/SinkDesigner';
import { syncAssembly } from '../lib/assembly';
import { cellRects, getSection, makeEqual, mergeSection, resizeShared, sameRef, shareEqually, splitSection } from '../lib/sections';
import { ACCESSORY_LABELS, type Accessory, type Section, type AccessoryCategory, type FrontKind, type LightLocation, type ProductType, type SectionRef, type Unit } from '../lib/types';
import { kelvinToHex, LIGHT_TEMPS, uid } from '../lib/util';
import { accessoryPacksLabel } from '../pdf/pdf';
import { useStore } from '../store';

type Tab = 'layout' | 'size' | 'top' | 'sides' | 'materials' | 'hardware' | 'lights' | 'appliances' | 'parts';
/** tabs shown: related settings are grouped so they sit together (side by side on wide screens) */
type Group = 'layout' | 'size' | 'sides' | 'hardware' | 'appliances' | 'parts';
const GROUPS: Record<Group, Tab[]> = { layout: ['layout'], size: ['size', 'top'], sides: ['sides', 'materials'], hardware: ['hardware', 'lights'], appliances: ['appliances'], parts: ['parts'] };
const groupOf = (t: Tab): Group => (Object.keys(GROUPS) as Group[]).find((g) => GROUPS[g].includes(t)) ?? 'layout';

function Stepper({ value, onChange, min = 0, max = 20 }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="flex w-fit items-center rounded-xl border border-stone-300 bg-white">
      <button className="px-3 py-2" onClick={() => onChange(Math.max(min, value - 1))} aria-label="decrease">
        <Minus size={14} />
      </button>
      <span className="w-8 text-center font-semibold">{value}</span>
      <button className="px-3 py-2" onClick={() => onChange(Math.min(max, value + 1))} aria-label="increase">
        <Plus size={14} />
      </button>
    </div>
  );
}

const Swatch = ({ color }: { color?: string }) => <span className="inline-block h-10 w-10 shrink-0 rounded-lg border border-stone-300" style={{ background: color ?? 'transparent' }} />;

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${active ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 bg-white text-stone-700'}`}>
      {children}
    </button>
  );
}

const defaultCustom = (u: Unit) => ({ x: 50, y: Math.round(u.height * 0.6), z: Math.round(u.depth / 2), length: Math.max(100, u.width - 100), vertical: false, dir: 'down' as const });

const LOCATION_LABELS: Record<LightLocation, string> = {
  underCabinet: 'Under the cabinet (task light)',
  insideTop: 'Inside, top of each bay',
  shelves: 'Under every shelf',
  plinth: 'Plinth / kick board (floor wash)',
  top: 'On top (cornice up-light)',
  backPanel: 'Back panel (accent)',
  custom: 'Custom position (set below)',
};

/** Corner cupboard: the two wall widths, style, side and fittings. */
function CornerCard({ unit, inRun, onA, onB, up }: { unit: Unit; inRun: boolean; onA: (v: number) => void; onB: (v: number) => void; up: (fn: (u: Unit) => void) => void }) {
  const c = unit.corner!;
  const wall = unit.mount === 'wall';
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Card title="Corner sizes">
        <div className="space-y-3">
          <svg viewBox="-60 -60 420 420" className="mx-auto h-40 w-40">
            {(() => {
              const sc = 300 / Math.max(unit.width, c.widthB);
              const A = unit.width * sc;
              const B = c.widthB * sc;
              const D = unit.depth * sc;
              const r = c.hand === 'right';
              const X = (x: number) => (r ? x : A - x);
              const pts = c.style === 'L' || c.style === 'square' ? [[0, 0], [A, 0], [A, B], [A - D, B], [A - D, D], [0, D]] : c.style === 'blind' ? [[0, 0], [A, 0], [A, D], [0, D]] : [[0, 0], [A, 0], [A, B], [A - D, B], [0, D]];
              return (
                <>
                  <polygon points={pts.map(([x, z]) => `${X(x)},${z}`).join(' ')} fill="#e9c99f" stroke="#57534e" strokeWidth={4} />
                  <line x1={0} x2={A} y1={-25} y2={-25} stroke="#7c2d12" strokeWidth={3} />
                  <text x={A / 2} y={-35} fontSize={28} textAnchor="middle" fill="#7c2d12" fontWeight={700}>A {unit.width}</text>
                  <line x1={r ? A + 25 : -25} x2={r ? A + 25 : -25} y1={0} y2={B} stroke="#7c2d12" strokeWidth={3} />
                  <text x={r ? A + 35 : -35} y={B / 2} fontSize={28} textAnchor="middle" fill="#7c2d12" fontWeight={700} transform={`rotate(${r ? 90 : -90} ${r ? A + 35 : -35} ${B / 2})`}>B {c.widthB}</text>
                </>
              );
            })()}
          </svg>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Width A (main wall)">
              <NumInput value={unit.width} min={1} suffix="mm" onChange={onA} />
            </Field>
            <Field label="Width B (side wall)">
              <NumInput value={c.widthB} min={1} suffix="mm" onChange={onB} />
            </Field>
            <Field label="Depth">
              {inRun ? <div className="input bg-stone-50">{unit.depth}</div> : <NumInput value={unit.depth} min={100} suffix="mm" onChange={(v) => up((u) => (u.depth = v))} />}
            </Field>
            <Field label="Height">
              {inRun ? <div className="input bg-stone-50">{unit.height}</div> : <NumInput value={unit.height} min={200} suffix="mm" onChange={(v) => up((u) => (u.height = v))} />}
            </Field>
          </div>
          {inRun && <p className="text-xs text-stone-500">In a kitchen the next wall’s cabinets start after Width B. Depth and height come from the kitchen settings.</p>}
        </div>
      </Card>
      <Card title="Corner design">
        <div className="space-y-3">
          <Field label="Style">
            <select className="input" value={c.style} onChange={(e) => up((u) => (u.corner!.style = e.target.value as 'L' | 'square' | 'diagonal' | 'blind'))}>
              <option value="square">Square – one solid L-shaped top & bottom, two doors meeting in the corner</option>
              <option value="L">L-shaped – two-piece panels, two doors meeting in the corner</option>
              <option value="diagonal">Diagonal – angled front across the corner</option>
              <option value="blind">Blind corner – straight cabinet, blind panel, reach-in door, worktop joined round the corner</option>
            </select>
          </Field>
          {!inRun && (
            <Field label="Width B runs along the">
              <select className="input" value={c.hand} onChange={(e) => up((u) => (u.corner!.hand = e.target.value as 'left' | 'right'))}>
                <option value="right">Right-hand wall</option>
                <option value="left">Left-hand wall</option>
              </select>
            </Field>
          )}
          <Field label="Doors">
            <select className="input" value={c.open ? 'open' : (c.doorMaterial ?? 'wood')} onChange={(e) => up((u) => {
              const v = e.target.value;
              u.corner!.open = v === 'open';
              if (v !== 'open') u.corner!.doorMaterial = v as 'wood' | 'glass' | 'frameless';
            })}>
              <option value="wood">Board doors (fronts material)</option>
              <option value="glass">Glass in aluminium frame</option>
              <option value="frameless">Frameless glass</option>
              <option value="open">No doors (open corner shelves)</option>
            </select>
          </Field>
          {!c.open && (
            <div className="grid grid-cols-2 gap-2">
              <Field label={c.style === 'L' || c.style === 'square' ? 'Doors on the main wall' : c.style === 'blind' ? 'Reach-in doors' : 'Doors across the corner'}>
                <OptNumInput value={c.doorsA ?? null} min={1} max={6} placeholder="Auto" onChange={(v) => up((u) => (u.corner!.doorsA = v == null ? null : Math.max(1, Math.min(6, Math.round(v)))))} />
              </Field>
              {(c.style === 'L' || c.style === 'square') && (
                <Field label="Doors on the side wall">
                  <OptNumInput value={c.doorsB ?? null} min={1} max={6} placeholder="Auto" onChange={(v) => up((u) => (u.corner!.doorsB = v == null ? null : Math.max(1, Math.min(6, Math.round(v)))))} />
                </Field>
              )}
              <p className="col-span-2 -mt-1 text-[11px] text-stone-500">Auto: a new door for every 600mm, hinged in pairs like any cupboard; handles follow the cabinet’s handle choice.</p>
            </div>
          )}
          <Field label="Shelves">
            <NumInput value={c.shelves} min={0} max={8} onChange={(v) => up((u) => (u.corner!.shelves = Math.max(0, Math.min(8, Math.round(v)))))} />
          </Field>
          {!wall && <Toggle label={c.style === 'blind' ? 'Magic corner pull-out' : 'Corner carousel (lazy susan)'} checked={c.carousel} onChange={(v) => up((u) => (u.corner!.carousel = v))} />}
          {!inRun && (
            <Field label="Mounting">
              <select className="input" value={unit.mount} onChange={(e) =>
                  up((u) => {
                    u.mount = e.target.value as Unit['mount'];
                    u.type = u.mount === 'wall' ? 'corner_wall' : 'corner_base';
                    // typical sizes for each kind of corner cupboard
                    if (u.mount === 'wall') Object.assign(u, { base: 'none', baseHeight: 0, countertopId: null, height: 720, depth: 320, mountHeight: 1450 });
                    else Object.assign(u, { base: 'plinth', baseHeight: 100, height: 900, depth: 560 });
                  })
                }>
                <option value="floor">Base (on the floor)</option>
                <option value="wall">Wall hung</option>
              </select>
            </Field>
          )}
          <p className="text-xs text-stone-500">Hinges, handles and materials are set in the Hardware and Materials tabs. Corner (wide-angle) hinges are used by default.</p>
        </div>
      </Card>
    </div>
  );
}

export default function UnitDesigner() {
  const { id = '', uid: unitId = '' } = useParams();
  const quote = useStore((s) => s.quotes.find((q) => q.id === id));
  const { updateQuote, catalog } = useStore();
  const calc = useQuoteCalc(quote);
  const fmt = useMoney();
  const [tab, setTab] = useState<Tab>('layout');
  const group = groupOf(tab);
  const show = (t: Tab) => GROUPS[group].includes(t);
  const [sel, setSel] = useState<Sel | null>({ bay: 0, section: 0 });
  const [mode, setMode] = useState<'3d' | '2d' | 'both'>(typeof window !== 'undefined' && window.innerWidth >= 900 ? 'both' : '3d');
  const [view2d, setView2d] = useState<EditorView>('front');
  const [extraAcc, setExtraAcc] = useState('');
  const [trace, setTrace] = useState(false);
  const [sinkEdit, setSinkEdit] = useState<string | null>(null);

  const loc = quote ? locateUnit(quote, unitId) : null;
  const unit = loc?.unit;
  const item = calc?.items.find((it) => it.id === (loc?.run ? loc.run.id : loc?.assembly ? loc.assembly.id : unitId));
  const build = calc?.entries.find((e) => e.unit?.id === unitId)?.build;
  const elev = useMemo(() => (unit ? elevation(unit, catalog) : null), [unit, catalog]);
  const runRef = loc?.role === 'base' ? loc.run : undefined;
  const extraBoxes = useMemo(() => {
    const c = runRef ? catalog.countertops.find((x) => x.id === runRef.countertopId) : undefined;
    if (!runRef || !c || !unit) return undefined;
    return [{ box: { x: 0, y: runRef.counterHeight - c.thickness, z: 0, w: unit.width, h: c.thickness, d: unit.depth + runRef.counterOverhang }, color: c.color }];
  }, [runRef, unit, catalog]);

  if (!quote || !unit) return <PageHeader title="Unit not found" back />;
  if (!build || !elev || !item) return <Calculating title={unit.name} back={quote ? `/quotes/${quote.id}` : true} />;
  const inRun = !!loc?.run;
  const backTo = inRun ? `/quotes/${quote.id}/runs/${loc!.run!.id}` : loc?.assembly ? `/quotes/${quote.id}/groups/${loc.assembly.id}` : `/quotes/${quote.id}`;

  const up = (fn: (u: Unit) => void) =>
    updateQuote(quote.id, (q) => {
      const l = locateUnit(q, unitId);
      if (!l) return;
      fn(l.unit);
      if (l.run) syncRun(l.run, catalog);
      if (l.assembly) syncAssembly(l.assembly, catalog);
    });

  /** One-step type change: a stand-alone / grouped unit gets the new type's layout; a kitchen slot switches base ↔ tall. */
  const retype = (t: ProductType) =>
    updateQuote(quote.id, (q) => {
      const l = locateUnit(q, unitId);
      if (!l) return;
      if (l.run && l.module) {
        if (t === 'kitchen_tall' || t === 'kitchen_base') retypeModule(l.module, t === 'kitchen_tall' ? 'tall' : 'base', l.run);
        syncRun(l.run, catalog);
        // the slot keeps its id; its new cabinet gets a new one
        const nu = l.module.base;
        if (nu && nu.id !== unitId) nu.id = unitId;
        return;
      }
      replaceUnit(q, retypeUnit(l.unit, t));
      if (l.assembly) syncAssembly(l.assembly, catalog);
    });

  const cells = cellRects(unit, catalog);
  const cell = sel ? cells.find((c) => sameRef(c.ref, sel) && c.leaf) : undefined;
  const s = cell ? cell.ref : null;
  const curBay = s ? unit.bays[s.bay] : null;
  const curSec = cell ? cell.sec : null;
  const bayMm = s ? Math.round(elev.bays[s.bay].w) : 0;
  const secMm = s ? Math.round(elev.bays[s.bay].sections[s.section].h) : 0;
  const upSec = (fn: (x: NonNullable<typeof curSec>) => void) =>
    up((u) => {
      const x = s && getSection(u, s);
      if (x) fn(x);
    });
  /** resize the selected compartment inside its own split (siblings share the space) */
  const setNestedMm = (dim: 'w' | 'h', v: number) =>
    up((u) => {
      if (!s?.path?.length) return;
      const pref = { ...s, path: s.path.slice(0, -1) };
      const parent = getSection(u, pref);
      if (!parent?.split) return;
      const sib = cells.filter((c) => c.ref.bay === s.bay && c.ref.section === s.section && (c.ref.path ?? []).length === s.path!.length && (c.ref.path ?? []).slice(0, -1).join('.') === pref.path.join('.'));
      resizeShared(parent.split.parts, sib.map((c) => (dim === 'w' ? c.w : c.h)), s.path[s.path.length - 1], v);
    });

  const setBayMm = (v: number) =>
    up((u) => {
      if (!s) return;
      resizeShared(u.bays, elev.bays.map((b) => b.w), s.bay, v);
    });
  const setSecMm = (v: number) =>
    up((u) => {
      if (!s) return;
      resizeShared(u.bays[s.bay].sections, elev.bays[s.bay].sections.map((x) => x.h), s.section, v);
    });
  /** the parts next to the selected one go back to equal sizes */
  const equalise = (what: 'bays' | 'sections' | 'nested') =>
    up((u) => {
      if (!s) return;
      if (what === 'bays') makeEqual(u.bays);
      else if (what === 'sections') makeEqual(u.bays[s.bay].sections);
      else if (s.path?.length) {
        const parent = getSection(u, { ...s, path: s.path.slice(0, -1) });
        if (parent?.split) makeEqual(parent.split.parts);
      }
    });
  const setWidth = (v: number) =>
    updateQuote(quote.id, (q) => {
      const l = locateUnit(q, unitId);
      if (!l) return;
      if (l.module && l.run) {
        l.module.width = v;
        syncRun(l.run, catalog);
      } else l.unit.width = v;
    });

  const accOptions = (cat: AccessoryCategory) => catalog.accessories.filter((a) => a.category === cat).map((a) => ({ value: a.id, label: `${a.family && cat !== 'runner' ? `${a.family}: ` : ''}${a.name} ${a.size} – ${fmt(a.price)}` }));
  const boardOptions = catalog.boards.map((b) => ({ value: b.id, label: `${b.name} (${b.finish}) – ${fmt(b.pricePerSheet)}` }));
  const onSidePick = (p: SidePick) => setTab(p === 'top' || p === 'base' ? 'top' : 'sides');

  const viewer = <Viewer3D unit={unit} build={build} catalog={catalog} extraBoxes={extraBoxes} highlight={s} onPick={(p) => p.ref && (setSel(p.ref), setTab('layout'))} className="h-full w-full" />;
  const editor = unit.corner ? (
    <CornerElevation unit={unit} catalog={catalog} />
  ) : (
    <div className="relative h-full w-full bg-[#f7f5f2]">
      <ElevationEditor unit={unit} catalog={catalog} build={build} view={view2d} sel={s} onSelect={(x) => (setSel(x), x && setTab('layout'))} onChange={up} onSidePick={onSidePick} background={trace ? quote.sourceImage : null} />
      <div className="no-scrollbar absolute left-1.5 right-1.5 top-1.5 flex gap-1 overflow-x-auto">
        {(['front', 'left', 'right', 'back', 'top'] as EditorView[]).map((v) => (
          <button key={v} className={`rounded-lg px-2 py-1 text-[11px] font-semibold capitalize ${view2d === v ? 'bg-brand-600 text-white' : 'bg-white/90 text-stone-700'}`} onClick={() => setView2d(v)}>
            {v}
          </button>
        ))}
        {quote.sourceImage && view2d === 'front' && (
          <button className="rounded-lg bg-white/90 px-2 py-1 text-[11px] font-semibold text-stone-700" onClick={() => setTrace(!trace)}>
            {trace ? 'Hide diagram' : 'Trace diagram'}
          </button>
        )}
      </div>
    </div>
  );

  const frontKinds: FrontKind[] = ['open', 'door', 'drawer', 'sliding', 'appliance'];

  return (
    <div className="flex h-[100dvh] flex-col">
      <PageHeader
        title={unit.name}
        subtitle={inRun ? `Part of ${loc!.run!.name}` : `${PRODUCT_LABELS[unit.type]} · ${unit.width}×${unit.height}×${unit.depth}mm`}
        back={backTo}
        actions={
          <div className="text-right">
            <div className="text-sm font-bold tabular-nums">{fmt(item.sell)}</div>
            <div className="text-[11px] text-stone-500">{inRun ? 'whole kitchen' : `cost ${fmt(item.cost)}`}</div>
          </div>
        }
      />

      {/* fixed render area – settings scroll underneath without hiding it (beside it on landscape tablets) */}
      <div className="flex min-h-0 flex-1 flex-col split:flex-row">
      <div className="flex shrink-0 flex-col split:w-1/2 split:border-r split:border-stone-200">
      <div className="relative shrink-0 overflow-hidden border-b border-stone-200 bg-stone-200 split:min-h-0 split:flex-1">
        <div className={`grid h-[38vh] min-h-[240px] grid-rows-[100%] md:h-[46vh] split:h-full ${mode === 'both' ? 'md:grid-cols-2 split:grid-cols-1 split:grid-rows-2' : ''}`}>
          {(mode === '3d' || mode === 'both') && <div className={`${mode === 'both' ? 'hidden md:block' : ''} h-full min-h-0 min-w-0 overflow-hidden`}>{viewer}</div>}
          {(mode === '2d' || mode === 'both') && <div className="h-full min-h-0 min-w-0 overflow-hidden">{editor}</div>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1 border-b border-stone-200 bg-white px-3 py-1.5">
        <Chip active={mode === '3d'} onClick={() => setMode('3d')}>
          <Box size={13} className="inline" /> 3D
        </Chip>
        <Chip active={mode === '2d'} onClick={() => setMode('2d')}>
          <PanelTop size={13} className="inline" /> 2D edit
        </Chip>
        <Chip active={mode === 'both'} onClick={() => setMode('both')}>
          <Columns2 size={13} className="inline" /> Both
        </Chip>
        {(!inRun || loc?.role !== 'wall') && (
          <label className="ml-2 flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">
            Type
            <select
              className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-stone-800"
              value={(inRun ? QUICK_TYPES.filter((q) => q.type === 'kitchen_base' || q.type === 'kitchen_tall') : QUICK_TYPES).find((q) => unit.type === q.type || (inRun && (q.type === 'kitchen_tall') === (loc?.role === 'tall')))?.type ?? ''}
              onChange={(e) => e.target.value && retype(e.target.value as ProductType)}
            >
              {!QUICK_TYPES.some((q) => q.type === unit.type) && !inRun && <option value="">{PRODUCT_LABELS[unit.type]}</option>}
              {(inRun ? QUICK_TYPES.filter((q) => q.type === 'kitchen_base' || q.type === 'kitchen_tall') : QUICK_TYPES).map((q) => (
                <option key={q.type} value={q.type}>
                  {q.short}
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="ml-auto hidden truncate text-[11px] text-stone-500 sm:inline">{mode === '3d' ? 'Tap a part to edit · drag to rotate' : 'Tap to select · drag handles to resize'}</span>
      </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {build.warnings.length > 0 && <div className="bg-amber-50 px-4 py-2 text-xs text-amber-900">{build.warnings.join(' ')}</div>}
        <div className="sticky top-0 z-10 border-b border-stone-200 bg-stone-100/95 px-3 backdrop-blur">
          <div className="mx-auto max-w-[1800px]">
            <Tabs<Group>
              value={group}
              onChange={(g) => setTab(GROUPS[g][0])}
              tabs={[
                { value: 'layout', label: 'Layout & fronts' },
                { value: 'size', label: 'Size, top & base' },
                { value: 'sides', label: 'Sides & materials' },
                { value: 'hardware', label: `Hardware & lighting${unit.lights.length ? ` (${unit.lights.length})` : ''}` },
                { value: 'appliances', label: 'Appliances' },
                { value: 'parts', label: `Cut list (${build.parts.reduce((a, p) => a + p.qty, 0)})` },
              ]}
            />
          </div>
        </div>

        <div className={`mx-auto grid w-full max-w-[1800px] content-start items-start gap-3 p-3 ${GROUPS[group].length > 1 ? '2xl:grid-cols-2' : ''}`}>
          {show('layout') && unit.corner && (
            <CornerCard
              unit={unit}
              inRun={inRun}
              onA={setWidth}
              onB={(v) =>
                updateQuote(quote.id, (q) => {
                  const l = locateUnit(q, unitId);
                  if (!l?.unit.corner) return;
                  if (l.module && l.run) {
                    l.module.cornerB = v;
                    syncRun(l.run, catalog);
                  } else l.unit.corner.widthB = v;
                })
              }
              up={up}
            />
          )}
          {show('layout') && !unit.corner && (
            <div className="space-y-3">
              <Card
                title={s ? `Bay ${s.bay + 1} · compartment ${s.section + 1}${s.path?.length ? `.${s.path.map((x) => x + 1).join('.')}` : ''}` : 'Select a compartment'}
                actions={
                  <button
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                    title="Add a full-height bay next to the selected one"
                    onClick={() =>
                      up((u) => {
                        const i = s ? s.bay : u.bays.length - 1;
                        elev.bays.forEach((b, k) => (u.bays[k].size = b.w));
                        const half = u.bays[i].size / 2;
                        const wasCustom = !!u.bays[i].custom;
                        u.bays[i].size = half;
                        u.bays.splice(i + 1, 0, { id: uid('b'), size: half, custom: wasCustom, sections: [sec({ front: 'door', opening: 'right' })] });
                        // bays not sized by hand share the width equally
                        if (!wasCustom) shareEqually(u.bays);
                      })
                    }
                  >
                    <Columns2 size={14} /> Add bay
                  </button>
                }
              >
                {s && curSec && curBay ? (
                  <div className="space-y-4 lg:columns-2 lg:gap-8 2xl:columns-3 [&>*]:break-inside-avoid">
                    <div className="grid grid-cols-2 gap-2">
                      <button className="btn-secondary px-2 py-2 text-xs" onClick={() => { let r: SectionRef | null = null; up((u) => (r = splitSection(u, s, 'cols'))); if (r) setSel(r); }}>
                        <Columns2 size={14} /> Split side by side
                      </button>
                      <button className="btn-secondary px-2 py-2 text-xs" onClick={() => { let r: SectionRef | null = null; up((u) => (r = splitSection(u, s, 'rows'))); if (r) setSel(r); }}>
                        <Rows2 size={14} /> Split top / bottom
                      </button>
                    </div>
                    <p className="-mt-2 text-[11px] text-stone-500">Splitting only divides this compartment — the rest of the cupboard is not changed.</p>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label={cell?.parentDir === 'cols' ? 'Compartment width' : 'Bay width (clear)'}>
                        {cell?.parentDir === 'rows' ? <div className="input bg-stone-50">{Math.round(cell.w)}</div> : <NumInput value={cell?.parentDir === 'cols' ? Math.round(cell.w) : bayMm} suffix="mm" onChange={(v) => (cell?.parentDir === 'cols' ? setNestedMm('w', v) : setBayMm(v))} />}
                      </Field>
                      <Field label="Compartment height">
                        {cell?.parentDir === 'cols' ? <div className="input bg-stone-50">{Math.round(cell.h)}</div> : <NumInput value={cell?.parentDir === 'rows' ? Math.round(cell.h) : secMm} suffix="mm" onChange={(v) => (cell?.parentDir === 'rows' ? setNestedMm('h', v) : setSecMm(v))} />}
                      </Field>
                    </div>
                    <div className="-mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                      <span className="text-stone-500">Type a size to set it by hand — the rest keep sharing equally.</span>
                      <button className="font-semibold text-brand-700" onClick={() => equalise(cell?.parentDir === 'cols' ? 'nested' : 'bays')}>
                        Equal widths
                      </button>
                      <button className="font-semibold text-brand-700" onClick={() => equalise(cell?.parentDir === 'rows' ? 'nested' : 'sections')}>
                        Equal heights
                      </button>
                    </div>
                    <div>
                      <span className="label">Front type</span>
                      <IconChoice<FrontKind> value={curSec.front} onChange={(v) => upSec((x) => (x.front = v))} options={choices(FRONT_ICONS, FRONT_LABELS, frontKinds)} />
                      {unit.sliding.enabled && curSec.front !== 'drawer' && curSec.front !== 'open' && <p className="mt-1 text-xs text-amber-700">Sliding wardrobe doors are on — compartment fronts are ignored.</p>}
                    </div>
                    {(curSec.front === 'door' || curSec.front === 'sliding') && (
                      <div>
                        <span className="label">Door material</span>
                        <IconChoice value={curSec.doorMaterial} onChange={(v) => upSec((x) => (x.doorMaterial = v))} options={choices(MATERIAL_ICONS, MATERIAL_LABELS)} />
                      </div>
                    )}
                    {curSec.front === 'door' && (
                      <div>
                        <span className="label">Opening direction</span>
                        <IconChoice value={curSec.opening} onChange={(v) => upSec((x) => (x.opening = v))} options={choices(OPENING_ICONS, OPENING_LABELS)} />
                      </div>
                    )}
                    {curSec.front === 'sliding' && (
                      <div>
                        <span className="label">Sliding direction</span>
                        <IconChoice value={curSec.slide} onChange={(v) => upSec((x) => (x.slide = v))} options={choices(SLIDE_ICONS, SLIDE_LABELS)} />
                      </div>
                    )}
                    {(curSec.front === 'door' || curSec.front === 'drawer') && (
                      <div>
                        <span className="label">Fitting</span>
                        <IconChoice value={curSec.fit} onChange={(v) => upSec((x) => (x.fit = v))} options={choices(FIT_ICONS, FIT_LABELS)} />
                      </div>
                    )}
                    {curSec.front === 'appliance' && (
                      <>
                      <Field label="Appliance in this compartment">
                        <ApplianceSelect value={curSec.applianceId} none="Choose appliance…" onChange={(v) => upSec((x) => (x.applianceId = v))} filter={(a) => a.placement !== 'top' && a.category !== 'hood'} />
                      </Field>
                        {(() => {
                          const ap = catalog.appliances.find((a) => a.id === curSec.applianceId);
                          if (!ap) return null;
                          const def = /integrated/i.test(ap.variant) && ap.category !== 'fridge';
                          return (
                            <>
                              <Toggle label={ap.category === 'fridge' ? 'Cover with a matching door (panel-ready fridge)' : 'Matching door panel in front'} checked={curSec.applianceDoor ?? def} onChange={(v) => upSec((x) => (x.applianceDoor = v))} />
                              <ApplianceLookPicker value={curSec.applianceColor} inherit="Kitchen / appliance's own colour" onChange={(v) => upSec((x) => (x.applianceColor = v))} />
                            </>
                          );
                        })()}
                      </>
                    )}
                    {(curSec.front === 'door' || curSec.front === 'sliding' || curSec.front === 'drawer') && (
                      <SectionHandles
                        sec={curSec}
                        handles={catalog.accessories.filter((a) => a.category === 'handle')}
                        cabinetHandle={catalog.accessories.find((a) => a.id === unit.handleId)?.name ?? 'none'}
                        upSec={upSec}
                      />
                    )}
                    <div className="flex flex-wrap items-end gap-6">
                      {curSec.front === 'drawer' && (
                        <Field label="Drawers">
                          <Stepper value={curSec.drawerCount} min={1} max={8} onChange={(v) => upSec((x) => (x.drawerCount = v))} />
                        </Field>
                      )}
                      {curSec.front !== 'drawer' && curSec.front !== 'appliance' && (
                        <Field label="Adjustable shelves">
                          <Stepper value={curSec.shelves} max={12} onChange={(v) => upSec((x) => (x.shelves = v))} />
                        </Field>
                      )}
                      {curSec.front !== 'drawer' && curSec.front !== 'appliance' && (
                        <div className="min-w-[160px]">
                          <Toggle label="Hanging rail" checked={curSec.hangingRail} onChange={(v) => upSec((x) => (x.hangingRail = v))} />
                        </div>
                      )}
                      {curSec.front !== 'drawer' && curSec.front !== 'appliance' && curSec.hangingRail && (
                        <Field label="Rails (share the height)">
                          <Stepper value={curSec.railCount ?? 1} min={1} max={4} onChange={(v) => upSec((x) => (x.railCount = v))} />
                        </Field>
                      )}
                      {(curSec.front === 'door' || curSec.front === 'sliding' || unit.sliding.enabled) && curSec.front !== 'drawer' && (
                        <Field label="Inner drawers (no fronts)">
                          <Stepper value={curSec.innerDrawers ?? 0} min={0} max={6} onChange={(v) => upSec((x) => (x.innerDrawers = v))} />
                        </Field>
                      )}
                      {(curSec.innerDrawers ?? 0) > 0 && (
                        <Field label="Inner drawers open with">
                          <select className="input" value={curSec.innerPull ?? 'notch'} onChange={(e) => upSec((x) => (x.innerPull = e.target.value as 'push' | 'notch'))}>
                            <option value="notch">Notch cut in the front edge (pull)</option>
                            <option value="push">Push-to-open runners</option>
                          </select>
                        </Field>
                      )}
                    </div>
                    {curSec.hangingRail && (curSec.railCount ?? 1) > 1 && curSec.front !== 'drawer' && curSec.front !== 'appliance' && (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {Array.from({ length: curSec.railCount ?? 1 }, (_, k) => (
                          <Field key={k} label={`Rail ${k + 1}${k === 0 ? ' (top)' : ''} up / down`}>
                            <NumInput value={curSec.railOffsets?.[k] ?? 0} min={-600} max={600} suffix="mm" onChange={(v) => upSec((x) => {
                              const o = [...(x.railOffsets ?? [])];
                              while (o.length <= k) o.push(0);
                              o[k] = v;
                              x.railOffsets = o;
                            })} />
                          </Field>
                        ))}
                      </div>
                    )}
                    {curSec.front !== 'appliance' && (
                      <Field label="Pull-out / organiser">
                        <Select value={curSec.insertId} allowNone="None" onChange={(v) => upSec((x) => (x.insertId = v))} options={accOptions('insert')} />
                      </Field>
                    )}
                    <div className="flex flex-wrap gap-2 border-t pt-3">
                      <button
                        className="btn-danger px-3 py-1.5 text-xs"
                        disabled={!s.path?.length && curBay.sections.length < 2}
                        onClick={() => {
                          let r: SectionRef | null = null;
                          up((u) => (r = mergeSection(u, s)));
                          setSel(r ?? { bay: s.bay, section: 0 });
                        }}
                      >
                        <Trash2 size={14} /> Merge compartment
                      </button>
                      <button
                        className="btn-danger px-3 py-1.5 text-xs"
                        disabled={unit.bays.length < 2}
                        onClick={() => {
                          up((u) => {
                            elev.bays.forEach((b, k) => (u.bays[k].size = b.w));
                            const removed = u.bays.splice(s.bay, 1)[0];
                            u.bays[Math.min(s.bay, u.bays.length - 1)].size += removed.size;
                          });
                          setSel({ bay: Math.max(0, s.bay - 1), section: 0 });
                        }}
                      >
                        <Trash2 size={14} /> Remove bay
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-stone-500">Tap a compartment on the 3D render or in the 2D editor to change its front, opening direction, shelves and size.</p>
                )}
              </Card>
            </div>
          )}

          {show('size') && (
            <div className="grid gap-3 md:grid-cols-2">
              <Card title="Unit">
                <div className="space-y-3">
                  <Field label="Name on quotation">
                    <TextInput value={unit.name} onChange={(v) => up((u) => (u.name = v))} />
                  </Field>
                  {!inRun && (
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Type">
                        <Select<ProductType> value={unit.type} onChange={(v) => v && retype(v)} options={PRODUCT_ORDER.map((t) => ({ value: t, label: PRODUCT_LABELS[t] }))} />
                      </Field>
                      <Field label="Quantity">
                        <NumInput value={unit.qty} min={1} onChange={(v) => up((u) => (u.qty = Math.max(1, Math.round(v))))} />
                      </Field>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-3">
                    <Field label="Width">
                      <NumInput value={unit.width} min={150} suffix="mm" onChange={setWidth} />
                    </Field>
                    <Field label="Height">
                      {inRun ? <div className="input bg-stone-50">{unit.height}</div> : <NumInput value={unit.height} min={200} suffix="mm" onChange={(v) => up((u) => (u.height = v))} />}
                    </Field>
                    <Field label="Depth">
                      {inRun ? <div className="input bg-stone-50">{unit.depth}</div> : <NumInput value={unit.depth} min={100} suffix="mm" onChange={(v) => up((u) => (u.depth = v))} />}
                    </Field>
                  </div>
                  {inRun && <p className="text-xs text-stone-500">Height, depth and mounting come from the kitchen settings so every cabinet lines up. Width changes this slot in the run.</p>}
                  <Field label="Notes (shown on quotation)">
                    <TextInput multiline value={unit.notes} onChange={(v) => up((u) => (u.notes = v))} />
                  </Field>
                  <Field label="Fixed labour price per unit (blank = use settings)">
                    <OptNumInput value={unit.labourOverride} min={0} placeholder="Auto" onChange={(v) => up((u) => (u.labourOverride = v))} />
                  </Field>
                </div>
              </Card>
              {!inRun && (
                <Card title="Installation & mounting">
                  <div className="space-y-3">
                    <span className="label">Unit type</span>
                    <div className="flex flex-wrap gap-2">
                      <Chip active={unit.installType === 'builtIn'} onClick={() => up((u) => (u.installType = 'builtIn'))}>
                        Built-in (fitted to walls)
                      </Chip>
                      <Chip active={unit.installType === 'standalone'} onClick={() => up((u) => (u.installType = 'standalone'))}>
                        Standalone (free-standing)
                      </Chip>
                    </div>
                    <span className="label">Mounting</span>
                    <div className="flex flex-wrap gap-2">
                      <Chip active={unit.mount === 'floor'} onClick={() => up((u) => (u.mount = 'floor'))}>
                        Floor standing
                      </Chip>
                      <Chip active={unit.mount === 'wall'} onClick={() => up((u) => (u.mount = 'wall'))}>
                        Wall hung
                      </Chip>
                    </div>
                    {unit.mount === 'wall' && (
                      <Field label="Height above floor (underside)">
                        <NumInput value={unit.mountHeight} min={0} suffix="mm" onChange={(v) => up((u) => (u.mountHeight = v))} />
                      </Field>
                    )}
                    <Toggle label="Sliding wardrobe doors across the whole unit" checked={unit.sliding.enabled} onChange={(v) => up((u) => (u.sliding.enabled = v))} />
                    {unit.sliding.enabled && (
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Door panels">
                          <Stepper value={unit.sliding.panels} min={2} max={6} onChange={(v) => up((u) => (u.sliding.panels = v))} />
                        </Field>
                        <Field label="Door style">
                          <Select value={unit.sliding.style} onChange={(v) => v && up((u) => (u.sliding.style = v))} options={[{ value: 'board', label: 'Board (front material)' }, { value: 'glass', label: 'Aluminium + glass' }, { value: 'mirror', label: 'Aluminium + mirror' }]} />
                        </Field>
                      </div>
                    )}
                  </div>
                </Card>
              )}
            </div>
          )}

          {show('top') && (
            <div className="grid gap-3 md:grid-cols-2">
              {!inRun && (
                <Card title="Carcass parts">
                  <div className="space-y-1">
                    <Toggle label="No sides (open ends, e.g. between tall cabinets)" checked={!!unit.noSides} onChange={(v) => up((u) => (u.noSides = v))} />
                    <Toggle label="No carcass top (open top)" checked={!!unit.noTop} onChange={(v) => up((u) => (u.noTop = v))} />
                    <Toggle label="No back panel (wall or slats behind)" checked={!!unit.noBack} onChange={(v) => up((u) => (u.noBack = v))} />
                    <p className="text-xs text-stone-500">For a TV wall: a low base with no sides or top between two tall cabinets, with slats or a backsplash panel on the wall behind the TV.</p>
                  </div>
                </Card>
              )}
              <Card title="Top">
                {inRun ? (
                  <p className="text-sm text-stone-500">The worktop is continuous across the kitchen — set it in the kitchen settings.</p>
                ) : (
                  <div className="space-y-3">
                    <Field label="Countertop (stone / laminate / timber)">
                      <Select value={unit.countertopId} allowNone="No countertop" onChange={(v) => up((u) => (u.countertopId = v))} options={catalog.countertops.map((c) => ({ value: c.id, label: `${c.name} – ${fmt(c.pricePerSqm)}/m²` }))} />
                    </Field>
                    {!unit.countertopId && (
                      <Field label="…or an overhanging board top">
                        <Select value={unit.topBoardId} allowNone="Carcass top only (no overhang)" onChange={(v) => up((u) => (u.topBoardId = v))} options={boardOptions} />
                      </Field>
                    )}
                    {(unit.countertopId || unit.topBoardId) && (
                      <>
                        <span className="label">Overhang per side</span>
                        <div className="grid grid-cols-2 gap-3">
                          {(['front', 'back', 'left', 'right'] as const).map((side) => (
                            <Field key={side} label={side === 'back' && unit.type === 'island' ? 'Back (seating)' : side}>
                              <NumInput value={unit.overhang[side]} min={0} suffix="mm" onChange={(v) => up((u) => (u.overhang[side] = v))} />
                            </Field>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </Card>
              <Card title="Base">
                {inRun || unit.mount === 'wall' ? (
                  <p className="text-sm text-stone-500">{inRun ? 'Kick board height comes from the kitchen settings.' : 'Wall-hung units have no base.'}</p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Chip active={unit.base === 'plinth'} onClick={() => up((u) => ((u.base = 'plinth'), !u.baseHeight && (u.baseHeight = 100)))}>
                        Kick board / plinth
                      </Chip>
                      <Chip active={unit.base === 'legs'} onClick={() => up((u) => ((u.base = 'legs'), !u.baseHeight && (u.baseHeight = 120)))}>
                        Legs
                      </Chip>
                      <Chip active={unit.base === 'none'} onClick={() => up((u) => (u.base = 'none'))}>
                        No legs – sits on floor
                      </Chip>
                    </div>
                    {unit.base !== 'none' && (
                      <Field label="Base height">
                        <NumInput value={unit.baseHeight} min={0} suffix="mm" onChange={(v) => up((u) => (u.baseHeight = v))} />
                      </Field>
                    )}
                    {unit.base === 'legs' && (
                      <Field label="Leg type">
                        <Select value={unit.legId} onChange={(v) => up((u) => (u.legId = v))} options={accOptions('leg')} />
                      </Field>
                    )}
                    {unit.base === 'plinth' && (
                      <>
                        <span className="label">Kick board on</span>
                        <div className="grid grid-cols-2 gap-x-6">
                          {(['front', 'back', 'left', 'right'] as const).map((side) => (
                            <Toggle key={side} label={side[0].toUpperCase() + side.slice(1)} checked={unit.plinthSides[side]} onChange={(v) => up((u) => (u.plinthSides[side] = v))} />
                          ))}
                        </div>
                        <Field label="Set back (recess)">
                          <NumInput value={unit.plinthRecess} min={0} suffix="mm" onChange={(v) => up((u) => (u.plinthRecess = v))} />
                        </Field>
                      </>
                    )}
                  </div>
                )}
              </Card>
            </div>
          )}

          {show('sides') && (
            <div className="grid gap-3 md:grid-cols-3">
              {(['left', 'right', 'back'] as const).map((side) => {
                const p = unit.finishPanels[side];
                const matId = panelMaterialId(unit, p);
                const color = catalog.boards.find((b) => b.id === matId)?.color;
                return (
                  <Card key={side} title={`${side} ${side === 'back' ? 'face' : 'side'}`}>
                    <div className="space-y-3">
                      <Toggle label="Exposed finish panel" checked={p.enabled} onChange={(v) => up((u) => (u.finishPanels[side].enabled = v))} />
                      {p.enabled && (
                        <>
                          <Field label="Finish board">
                            <div className="flex gap-2">
                              <Swatch color={color} />
                              <Select
                                value={p.ownMaterial ? p.materialId : '__fronts'}
                                onChange={(v) =>
                                  v &&
                                  up((u) => {
                                    if (v === '__fronts') u.finishPanels[side].ownMaterial = false;
                                    else Object.assign(u.finishPanels[side], { materialId: v, ownMaterial: true });
                                  })
                                }
                                options={[{ value: '__fronts', label: `Same as the fronts (${catalog.boards.find((b) => b.id === unit.frontMaterialId)?.name ?? '—'})` }, ...boardOptions]}
                              />
                            </div>
                          </Field>
                          <div>
                            <span className="label">Design</span>
                            <IconChoice value={p.style} onChange={(v) => up((u) => (u.finishPanels[side].style = v))} options={choices(PANEL_ICONS, PANEL_LABELS)} />
                          </div>
                          {p.style === 'slatted' && (
                            <div className="grid grid-cols-2 gap-2">
                              <Field label="Slat width">
                                <NumInput value={p.slatWidth || 40} min={5} suffix="mm" onChange={(v) => up((u) => (u.finishPanels[side].slatWidth = Math.max(5, v)))} />
                              </Field>
                              <Field label="Gap between slats">
                                <NumInput value={p.slatGap ?? 15} min={0} suffix="mm" onChange={(v) => up((u) => (u.finishPanels[side].slatGap = Math.max(0, v)))} />
                              </Field>
                            </div>
                          )}
                          {unit.mount === 'floor' && <Toggle label="Shorter: stop at the plinth / legs (otherwise runs to the floor)" checked={!!p.short} onChange={(v) => up((u) => (u.finishPanels[side].short = v))} />}
                        </>
                      )}
                      {!p.enabled && <p className="text-xs text-stone-500">{side === 'back' ? 'Add a finished back for islands and room dividers.' : 'Add a decorative end panel on an exposed side.'}</p>}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {show('materials') && (
            <div className="grid gap-3 md:grid-cols-2">
              <Card title="Board colour & texture">
                <div className="space-y-4">
                  <div>
                    <span className="label">Fronts (doors, drawer fronts, panels)</span>
                    <FinishPicker boardId={unit.frontMaterialId} value={unit.frontFinishId} onChange={(id) => up((u) => (u.frontFinishId = id))} />
                  </div>
                  <div>
                    <span className="label">Carcass (sides, shelves, backs)</span>
                    <FinishPicker boardId={unit.carcassMaterialId} value={unit.carcassFinishId} onChange={(id) => up((u) => (u.carcassFinishId = id))} />
                  </div>
                  <p className="text-xs text-stone-500">Colours come from Price lists › Board colours & textures (PG Bison and your own swatch photos). The board type below still sets thickness and price.</p>
                </div>
              </Card>
              <Card title="Boards">
                <div className="space-y-3">
                  {(
                    [
                      ['Carcass (sides, shelves, drawer boxes)', 'carcassMaterialId'],
                      ['Fronts (doors & drawer fronts)', 'frontMaterialId'],
                    ] as const
                  ).map(([label, key]) => (
                    <Field key={key} label={label}>
                      <div className="flex gap-2">
                        <Swatch color={catalog.boards.find((b) => b.id === unit[key])?.color} />
                        <Select value={unit[key]} onChange={(v) => v && up((u) => (u[key] = v))} options={boardOptions} />
                      </div>
                    </Field>
                  ))}
                  <Field label="Back panel & drawer bottoms">
                    <Select value={unit.backMaterialId} allowNone="No back panel" onChange={(v) => up((u) => (u.backMaterialId = v))} options={boardOptions} />
                  </Field>
                  <p className="text-xs text-stone-500">Turn the lights on in the 3D view to compare matte, satin and gloss finishes.</p>
                </div>
              </Card>
              <Card title="Edging, glass & aluminium">
                <div className="space-y-3">
                  <Field label="Carcass edge banding">
                    <Select value={unit.edgingId} allowNone="No edging" onChange={(v) => up((u) => (u.edgingId = v))} options={catalog.edging.map((e) => ({ value: e.id, label: `${e.name} – ${fmt(e.pricePerMeter)}/m` }))} />
                  </Field>
                  <Field label="Front edge banding">
                    <Select value={unit.frontEdgingId} allowNone="No edging (painted / wrapped)" onChange={(v) => up((u) => (u.frontEdgingId = v))} options={catalog.edging.map((e) => ({ value: e.id, label: `${e.name} – ${fmt(e.pricePerMeter)}/m` }))} />
                  </Field>
                  <Field label="Glass (glass doors / frameless / sliding)">
                    <Select value={unit.glassId} onChange={(v) => up((u) => (u.glassId = v))} options={catalog.glass.map((g) => ({ value: g.id, label: `${g.name} – ${fmt(g.pricePerSqm)}/m²` }))} />
                  </Field>
                  <Field label="Aluminium frame profile">
                    <Select value={unit.aluminiumId} onChange={(v) => up((u) => (u.aluminiumId = v))} options={catalog.aluminium.map((a) => ({ value: a.id, label: `${a.name} – ${fmt(a.pricePerLength)}/${a.stockLength / 1000}m` }))} />
                  </Field>
                </div>
              </Card>
            </div>
          )}

          {show('hardware') && (
            <div className="grid gap-3 md:grid-cols-2">
              <Card title="Choose fittings">
                <div className="space-y-3">
                  {(
                    [
                      ['hinge', 'hingeId', 'Hinges for wood doors (auto-matched to overlay / inset)'],
                      ['hinge', 'glassHingeId', 'Hinges for glass doors'],
                      ['runner', 'runnerId', 'Drawer runners (auto-sized to depth)'],
                      ['handle', 'handleId', 'Handles / push-to-open'],
                      ['roller', 'rollerId', 'Sliding rollers'],
                      ['track', 'trackId', 'Sliding tracks'],
                      ['rail', 'railId', 'Hanging rails'],
                      ['stay', 'stayId', 'Lift-up flap stays'],
                      ['screw', 'screwId', 'Screws'],
                      ['connector', 'connectorId', 'Connectors'],
                      ['shelfPin', 'shelfPinId', 'Shelf pins'],
                    ] as const
                  ).map(([cat, key, label]) => (
                    <Field key={key} label={label}>
                      <Select value={unit[key]} allowNone="None" onChange={(v) => up((u) => (u[key] = v))} options={accOptions(cat)} />
                    </Field>
                  ))}
                </div>
              </Card>
              <Card title="Hardware list (per unit)">
                <div className="divide-y divide-stone-100">
                  {build.hardware.map((h) => {
                    const a = catalog.accessories.find((x) => x.id === h.accessoryId);
                    const overridden = unit.hardwareOverrides[h.key] !== undefined;
                    const isExtra = h.key.startsWith('x:');
                    return (
                      <div key={h.key} className="flex items-center gap-2 py-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{a ? `${a.name} ${a.size}` : h.accessoryId}</div>
                          <div className="text-xs text-stone-500">
                            {h.reason} · {accessoryPacksLabel(catalog, h.accessoryId, h.qty * unit.qty)}
                          </div>
                        </div>
                        <div className="w-20">
                          <NumInput
                            value={h.qty}
                            min={0}
                            onChange={(v) =>
                              up((u) => {
                                if (isExtra) {
                                  const e = u.extraHardware.find((x) => `x:${x.id}` === h.key);
                                  if (e) e.qty = v;
                                } else u.hardwareOverrides[h.key] = v;
                              })
                            }
                          />
                        </div>
                        {overridden && (
                          <button className="btn-ghost px-1.5" title="Reset to automatic" onClick={() => up((u) => delete u.hardwareOverrides[h.key])}>
                            <RotateCcw size={14} />
                          </button>
                        )}
                        {isExtra && (
                          <button className="btn-ghost px-1.5 text-red-600" onClick={() => up((u) => (u.extraHardware = u.extraHardware.filter((x) => `x:${x.id}` !== h.key)))}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex gap-2 border-t pt-3">
                  <select className="input" value={extraAcc} onChange={(e) => setExtraAcc(e.target.value)}>
                    <option value="">Add accessory…</option>
                    {catalog.accessories.map((a) => (
                      <option key={a.id} value={a.id}>
                        {ACCESSORY_LABELS[a.category]}: {a.name} {a.size}
                      </option>
                    ))}
                  </select>
                  <button className="btn-primary px-3" disabled={!extraAcc} onClick={() => { up((u) => u.extraHardware.push({ id: uid('h'), accessoryId: extraAcc, qty: 1 })); setExtraAcc(''); }}>
                    <Plus size={16} />
                  </button>
                </div>
              </Card>
            </div>
          )}

          {show('lights') && (
            <div className="space-y-3">
              {unit.lights.map((l, i) => (
                <Card
                  key={l.id}
                  title={`Light ${i + 1}`}
                  actions={
                    <button className="btn-ghost px-2 text-red-600" onClick={() => up((u) => u.lights.splice(i, 1))} aria-label="Remove light">
                      <Trash2 size={16} />
                    </button>
                  }
                >
                  <div className="grid gap-3 md:grid-cols-2">
                    <Field label="Light type">
                      <Select value={l.accessoryId} onChange={(v) => v && up((u) => (u.lights[i].accessoryId = v))} options={catalog.accessories.filter((a) => a.category === 'lighting' && ['strip', 'profile', 'spot', 'bar'].includes(a.lightKind ?? '')).map((a) => ({ value: a.id, label: `${a.name} – ${fmt(a.price)}${a.unit === 'm' ? '/m' : ''}` }))} />
                    </Field>
                    <Field label="Position">
                      <Select value={l.location} onChange={(v) => v && up((u) => ((u.lights[i].location = v), v === 'custom' && !u.lights[i].custom && (u.lights[i].custom = defaultCustom(u))))} options={(Object.keys(LOCATION_LABELS) as LightLocation[]).map((k) => ({ value: k, label: LOCATION_LABELS[k] }))} />
                    </Field>
                    {l.location === 'custom' && (
                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-2 md:col-span-2">
                        {(
                          [
                            ['x', 'From left (mm)'],
                            ['y', 'Height (mm)'],
                            ['z', 'From back (mm)'],
                            ['length', 'Length (mm)'],
                          ] as const
                        ).map(([k, label]) => (
                          <Field key={k} label={label}>
                            <NumInput value={l.custom?.[k] ?? 0} onChange={(v) => up((u) => (u.lights[i].custom = { ...defaultCustom(u), ...u.lights[i].custom, [k]: v }))} />
                          </Field>
                        ))}
                        <Field label="Runs">
                          <Select value={l.custom?.vertical ? 'v' : 'h'} onChange={(v) => up((u) => (u.lights[i].custom = { ...defaultCustom(u), ...u.lights[i].custom, vertical: v === 'v' }))} options={[{ value: 'h', label: 'Horizontal' }, { value: 'v', label: 'Vertical' }]} />
                        </Field>
                        <Field label="Shines">
                          <Select value={l.custom?.dir ?? 'down'} onChange={(v) => v && up((u) => (u.lights[i].custom = { ...defaultCustom(u), ...u.lights[i].custom, dir: v }))} options={[{ value: 'down', label: 'Down' }, { value: 'up', label: 'Up' }, { value: 'front', label: 'Forward' }]} />
                        </Field>
                        <p className="col-span-3 text-[11px] text-stone-500">Measured from the unit's left side, bottom and back. Check the position in the 2D front view or the 3D view with the lights on.</p>
                      </div>
                    )}
                    <div className="md:col-span-2">
                      <span className="label">Colour temperature / colour</span>
                      <div className="flex flex-wrap gap-2">
                        {LIGHT_TEMPS.map((t) => (
                          <button key={t.k} onClick={() => up((u) => (u.lights[i].temperature = t.k))} className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${l.temperature === t.k ? 'border-brand-600 ring-2 ring-brand-200' : 'border-stone-300'}`}>
                            <span className="h-4 w-4 rounded-full border border-stone-300" style={{ background: t.k ? kelvinToHex(t.k) : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }} />
                            {t.label}
                          </button>
                        ))}
                      </div>
                      {l.temperature === 0 && (
                        <div className="mt-2 flex items-center gap-2">
                          <input type="color" className="h-10 w-16 rounded-lg border border-stone-300" value={l.color} onChange={(e) => up((u) => (u.lights[i].color = e.target.value))} />
                          <span className="text-xs text-stone-500">Pick the RGB colour shown in the render (use an RGB strip).</span>
                        </div>
                      )}
                    </div>
                    <Field label="Switch / sensor">
                      <Select value={l.sensorId} allowNone="None (wired to wall switch)" onChange={(v) => up((u) => (u.lights[i].sensorId = v))} options={catalog.accessories.filter((a) => a.lightKind === 'sensor').map((a) => ({ value: a.id, label: `${a.name} – ${fmt(a.price)}` }))} />
                    </Field>
                    <div>
                      <span className="label">Bays</span>
                      <div className="flex flex-wrap gap-1">
                        <Chip active={!l.bays.length} onClick={() => up((u) => (u.lights[i].bays = []))}>
                          All
                        </Chip>
                        {unit.bays.map((_, b) => (
                          <Chip key={b} active={l.bays.includes(b)} onClick={() => up((u) => (u.lights[i].bays = l.bays.includes(b) ? l.bays.filter((x) => x !== b) : [...l.bays, b]))}>
                            {b + 1}
                          </Chip>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
              <button
                className="card flex w-full items-center justify-center gap-2 border-dashed p-4 font-semibold text-brand-700"
                onClick={() => up((u) => u.lights.push({ id: uid('lt'), accessoryId: 'lt-strip', location: u.mount === 'wall' ? 'underCabinet' : 'insideTop', temperature: 3000, color: '#ff7ad9', bays: [], sensorId: null }))}
              >
                <Plus size={18} /> Add lighting
              </button>
              <p className="px-1 text-xs text-stone-500">Tip: tap the bulb on the 3D view to switch to night mode and see the lights glow. A driver is added automatically.</p>
            </div>
          )}

          {sinkEdit && (
            <SinkDesigner
              open
              onClose={() => setSinkEdit(null)}
              base={sinkEdit === 'new' ? null : (catalog.appliances.find((a) => a.id === sinkEdit) ?? null)}
              onSaved={(id) => sinkEdit === 'new' && up((u) => u.topAppliances.push({ id: uid('ta'), applianceId: id, bay: Math.floor(u.bays.length / 2), frontGap: null, xOffset: null, downdraftId: null }))}
            />
          )}
          {show('appliances') && (
            <div className="grid gap-3 md:grid-cols-2">
              <Card title="On the top (hob / sink)">
                <div className="space-y-2">
                  {unit.topAppliances.map((t, i) => {
                    const ap = catalog.appliances.find((x) => x.id === t.applianceId);
                    const isHob = ap?.category === 'hob';
                    return (
                      <div key={t.id} className="space-y-2 rounded-xl border border-stone-200 p-2">
                        <div className="grid grid-cols-[1fr_90px_auto_auto] items-center gap-2">
                          <ApplianceSelect value={t.applianceId} onChange={(v) => v && up((u) => (u.topAppliances[i].applianceId = v))} filter={(a) => a.placement === 'top' && a.category !== 'downdraft'} />
                          <select className="input" value={t.bay} onChange={(e) => up((u) => (u.topAppliances[i].bay = Number(e.target.value)))}>
                            {unit.bays.map((_, b) => (
                              <option key={b} value={b}>
                                Bay {b + 1}
                              </option>
                            ))}
                          </select>
                          {ap?.category === 'sink' && (
                            <button className="btn-ghost px-2 text-xs" title="Edit this sink's layout" onClick={() => setSinkEdit(ap.id)}>
                              Layout
                            </button>
                          )}
                          <button className="btn-ghost px-2 text-red-600" onClick={() => up((u) => u.topAppliances.splice(i, 1))}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Field label="Front edge → front of hob/sink">
                            <OptNumInput placeholder="Centred" suffix="mm" value={t.frontGap} onChange={(v) => up((u) => (u.topAppliances[i].frontGap = v))} />
                          </Field>
                          <Field label="Unit left edge → left of hob/sink">
                            <OptNumInput placeholder="Centred on bay" suffix="mm" value={t.xOffset} onChange={(v) => up((u) => (u.topAppliances[i].xOffset = v))} />
                          </Field>
                        </div>
                        {isHob && (
                          <Field label="Downdraft extractor behind the hob">
                            <ApplianceSelect
                              value={t.downdraftId}
                              none="None"
                              onChange={(v) => up((u) => (u.topAppliances[i].downdraftId = v))}
                              filter={(a) => a.category === 'downdraft'}
                            />
                          </Field>
                        )}
                        {isHob && !t.downdraftId && (
                          <button
                            className="text-xs font-semibold text-brand-700"
                            onClick={() =>
                              up((u) => {
                                const dds = catalog.appliances.filter((a) => a.category === 'downdraft').sort((x, y) => Math.abs(x.width - (ap?.width ?? 600)) - Math.abs(y.width - (ap?.width ?? 600)));
                                u.topAppliances[i].downdraftId = dds[0]?.id ?? null;
                              })
                            }
                          >
                            + Add matching downdraft ({catalog.appliances.filter((a) => a.category === 'downdraft').sort((x, y) => Math.abs(x.width - (ap?.width ?? 600)) - Math.abs(y.width - (ap?.width ?? 600)))[0]?.name ?? '—'})
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => up((u) => u.topAppliances.push({ id: uid('ta'), applianceId: 'ap-hob-gas4', bay: 0, frontGap: 60, xOffset: null, downdraftId: null }))}>
                      <Plus size={14} /> Stove hob
                    </button>
                    <button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => up((u) => u.topAppliances.push({ id: uid('ta'), applianceId: 'ap-sink-single', bay: 0 }))}>
                      <Plus size={14} /> Sink
                    </button>
                    <button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setSinkEdit('new')}>
                      <Plus size={14} /> Custom sink…
                    </button>
                  </div>
                  {!unit.countertopId && !inRun && !(loc?.piece?.underTop && loc.assembly?.top.countertopId) && unit.topAppliances.length > 0 && <p className="text-xs text-amber-700">Add a countertop in “Top & base” for hobs and sinks.</p>}
                </div>
              </Card>
              <Card title="In compartments">
                <p className="mb-2 text-sm text-stone-600">Ovens, microwaves, integrated fridges, dishwashers, washers and wine coolers go into a compartment: select it, then choose the <b>Appliance</b> front.</p>
                <ul className="space-y-1 text-sm">
                  {cells
                    .filter((c) => c.leaf && c.sec.front === 'appliance')
                    .map((c) => (
                      <li key={c.sec.id + (c.ref.path ?? []).join('.')}>
                        <button className="text-left font-medium text-brand-700" onClick={() => (setSel(c.ref), setTab('layout'))}>
                          Bay {c.ref.bay + 1}, compartment {c.ref.section + 1}
                          {c.ref.path?.length ? `.${c.ref.path.map((x) => x + 1).join('.')}` : ''}: {catalog.appliances.find((a) => a.id === c.sec.applianceId)?.name ?? 'not chosen'}
                        </button>
                      </li>
                    ))}
                </ul>
                <p className="mt-3 text-xs text-stone-500">Choose in the quotation's Pricing tab whether appliance prices are included (supplied by you) or supplied by the client.</p>
              </Card>
            </div>
          )}

          {show('parts') && (
            <div className="space-y-3">
              <div className="card overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-50 text-xs uppercase text-stone-500">
                    <tr>
                      <th className="px-3 py-2">Part</th>
                      <th className="px-2 py-2 text-right">L</th>
                      <th className="px-2 py-2 text-right">W</th>
                      <th className="px-2 py-2 text-right">T</th>
                      <th className="px-2 py-2 text-right">Qty</th>
                      <th className="px-3 py-2">Material</th>
                      <th className="px-2 py-2 text-right">Edge m</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {build.parts.map((p) => (
                      <tr key={p.key}>
                        <td className="px-3 py-1.5 font-medium">{p.name}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{p.length}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{p.width}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{p.thickness}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{p.qty}</td>
                        <td className="max-w-[180px] truncate px-3 py-1.5 text-xs text-stone-600">
                          {p.kind === 'board' ? catalog.boards.find((b) => b.id === p.materialId)?.name : p.kind === 'glass' ? catalog.glass.find((g) => g.id === p.materialId)?.name : catalog.countertops.find((c) => c.id === p.materialId)?.name}
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{p.edgeLength ? (p.edgeLength * p.qty).toFixed(2) : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {build.aluminium.map((a) => (
                <p key={a.profileId} className="px-1 text-xs text-stone-600">
                  Aluminium ({catalog.aluminium.find((x) => x.id === a.profileId)?.name}): {a.pieces.join(', ')} mm
                </p>
              ))}
              <Card
                title="Extra parts"
                actions={
                  <button className="btn-secondary px-3 py-1.5" onClick={() => up((u) => u.extraParts.push({ id: uid('p'), name: 'Extra panel', materialId: u.carcassMaterialId, length: 600, width: 300, qty: 1, edgeLength: 0.6 }))}>
                    <Plus size={14} /> Add part
                  </button>
                }
              >
                {!unit.extraParts.length && <p className="text-sm text-stone-500">Add filler panels, scribes, cornices or anything else to include in the cut plan.</p>}
                <div className="space-y-3">
                  {unit.extraParts.map((p, i) => (
                    <div key={p.id} className="grid grid-cols-2 gap-2 rounded-xl border border-stone-200 p-2 sm:grid-cols-6">
                      <input className="input col-span-2" value={p.name} onChange={(e) => up((u) => (u.extraParts[i].name = e.target.value))} />
                      <select className="input col-span-2" value={p.materialId} onChange={(e) => up((u) => (u.extraParts[i].materialId = e.target.value))}>
                        {catalog.boards.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      <NumInput value={p.length} suffix="L" onChange={(v) => up((u) => (u.extraParts[i].length = v))} />
                      <NumInput value={p.width} suffix="W" onChange={(v) => up((u) => (u.extraParts[i].width = v))} />
                      <NumInput value={p.qty} suffix="qty" min={1} onChange={(v) => up((u) => (u.extraParts[i].qty = v))} />
                      <NumInput value={p.edgeLength} suffix="edge m" min={0} onChange={(v) => up((u) => (u.extraParts[i].edgeLength = v))} />
                      <button className="btn-ghost text-red-600" onClick={() => up((u) => u.extraParts.splice(i, 1))}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
          <div className="h-6" />
        </div>
      </div>
      </div>
    </div>
  );
}

/** Handles for one compartment, and for any single door or drawer in it, different from the rest of the cabinet. */
function SectionHandles({ sec, handles, cabinetHandle, upSec }: { sec: Section; handles: Accessory[]; cabinetHandle: string; upSec: (fn: (x: Section) => void) => void }) {
  const n = sec.front === 'drawer' ? Math.max(1, sec.drawerCount) : sec.front === 'sliding' ? (sec.slide === 'bypass' ? 2 : 1) : sec.opening === 'pair' ? 2 : 1;
  const [open, setOpen] = useState(!!sec.frontHandles?.some(Boolean));
  const opts = (blank: string) => (
    <>
      <option value="">{blank}</option>
      <option value="none">No handle</option>
      {handles.map((h) => (
        <option key={h.id} value={h.id}>
          {h.name} {h.size}
        </option>
      ))}
    </>
  );
  // drawers are listed top first; stored bottom = 0 upwards
  const label = (i: number) => (sec.front === 'drawer' ? (n === 1 ? 'Drawer' : `Drawer ${n - i} ${n - i === 1 ? '(top)' : i === 0 ? '(bottom)' : ''}`) : n === 2 ? (i === 0 ? 'Left door' : 'Right door') : 'Door');
  return (
    <div className="space-y-2 rounded-xl border border-stone-200 p-2">
      <label className="block">
        <span className="label">Handles in this compartment</span>
        <select className="input" value={sec.handleId ?? ''} onChange={(e) => upSec((x) => (x.handleId = e.target.value || null))}>
          {opts(`Same as the cabinet (${cabinetHandle})`)}
        </select>
      </label>
      {n > 1 || sec.front !== 'drawer' ? (
        <button type="button" className="text-xs font-semibold text-brand-700" onClick={() => setOpen(!open)}>
          {open ? 'Hide' : 'Choose a different handle for one door or drawer…'}
        </button>
      ) : null}
      {open && (
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: n }, (_, k) => (sec.front === 'drawer' ? n - 1 - k : k)).map((i) => (
            <label key={i} className="block">
              <span className="label">{label(i)}</span>
              <select
                className="input"
                value={sec.frontHandles?.[i] ?? ''}
                onChange={(e) =>
                  upSec((x) => {
                    const list = [...(x.frontHandles ?? [])];
                    while (list.length < n) list.push(null);
                    list[i] = e.target.value || null;
                    x.frontHandles = list.some(Boolean) ? list.slice(0, Math.max(n, 1)) : undefined;
                  })
                }
              >
                {opts('Same as the compartment')}
              </select>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
