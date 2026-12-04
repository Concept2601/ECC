import { APPLIANCE_LOOKS, customLook, parseCustom, type LookFinish } from '../lib/applianceLooks';

/**
 * Colour / finish for an appliance: the standard factory finishes (stainless,
 * black, white, graphite…) or any custom colour in matte, satin or gloss.
 * Blank = inherited (the kitchen's appliance colour, or the appliance's own).
 */
export default function ApplianceLookPicker({ value, onChange, inherit = "Appliance's own colour", label = 'Colour / finish' }: { value: string | null | undefined; onChange: (v: string | null) => void; inherit?: string; label?: string }) {
  const custom = parseCustom(value);
  const sel = custom ? 'custom' : (value ?? '');
  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        <select className="input min-w-0 flex-1" value={sel} onChange={(e) => onChange(e.target.value === 'custom' ? customLook(custom?.color ?? '#8b1e2d', custom?.finish ?? 'gloss') : e.target.value || null)}>
          <option value="">{inherit}</option>
          {APPLIANCE_LOOKS.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
          <option value="custom">Custom colour…</option>
        </select>
        {custom && (
          <>
            <input type="color" aria-label="Custom appliance colour" className="h-9 w-11 cursor-pointer rounded-lg border border-stone-200 bg-white p-0.5" value={custom.color} onChange={(e) => onChange(customLook(e.target.value, custom.finish))} />
            <select className="input w-24" aria-label="Custom colour finish" value={custom.finish} onChange={(e) => onChange(customLook(custom.color, e.target.value as LookFinish))}>
              <option value="matte">Matte</option>
              <option value="satin">Satin</option>
              <option value="gloss">Gloss</option>
            </select>
          </>
        )}
        <div className="flex gap-1">
          {APPLIANCE_LOOKS.slice(0, 9).map((l) => (
            <button key={l.id} type="button" title={l.name} aria-label={l.name} onClick={() => onChange(l.id)} className={`h-5 w-5 rounded-full border ${value === l.id ? 'ring-2 ring-brand-600 ring-offset-1' : 'border-stone-300'}`} style={{ background: l.brushed ? `linear-gradient(135deg, ${l.color}, #ffffff66, ${l.color})` : l.color }} />
          ))}
        </div>
      </div>
    </div>
  );
}
