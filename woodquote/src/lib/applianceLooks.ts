// Appliance colours / finishes: the standard factory finishes plus any custom
// colour in matte, satin or gloss. A look is stored as a short string on the
// item that uses it: a look id ("stainless"), or "#rrggbb|finish" for a custom
// colour. Blank = the appliance's own colour from the library.
import type { Appliance } from './types';

export type LookFinish = 'matte' | 'satin' | 'gloss';

export interface ApplianceLook {
  id: string;
  name: string;
  color: string;
  /** 0 = painted / enamel, 1 = bare metal */
  metal: number;
  roughness: number;
  /** brushed grain (stainless steel and similar) */
  brushed?: boolean;
  /** lacquer layer on top (gloss enamel / glass fronts) */
  clearcoat?: number;
}

export const APPLIANCE_LOOKS: ApplianceLook[] = [
  { id: 'stainless', name: 'Stainless steel (brushed)', color: '#c4c8cd', metal: 1, roughness: 0.34, brushed: true },
  { id: 'stainless-polished', name: 'Stainless steel (polished)', color: '#d3d6da', metal: 1, roughness: 0.12 },
  { id: 'black-stainless', name: 'Black stainless steel', color: '#3b3c3f', metal: 0.9, roughness: 0.36, brushed: true },
  { id: 'graphite', name: 'Graphite / dark inox', color: '#5a5e65', metal: 0.85, roughness: 0.38, brushed: true },
  { id: 'silver', name: 'Silver (painted)', color: '#b9bdc3', metal: 0.55, roughness: 0.3, clearcoat: 0.5 },
  { id: 'gloss-black', name: 'Black glass / gloss black', color: '#0c0c0e', metal: 0.05, roughness: 0.05, clearcoat: 1 },
  { id: 'matte-black', name: 'Matte black', color: '#1e1e20', metal: 0.1, roughness: 0.88 },
  { id: 'gloss-white', name: 'Gloss white', color: '#f5f5f4', metal: 0, roughness: 0.1, clearcoat: 1 },
  { id: 'matte-white', name: 'Matte white', color: '#ecebe8', metal: 0, roughness: 0.85 },
  { id: 'cream', name: 'Cream (retro)', color: '#efe4cc', metal: 0, roughness: 0.18, clearcoat: 0.9 },
  { id: 'champagne', name: 'Champagne gold', color: '#c8b48a', metal: 0.9, roughness: 0.3, brushed: true },
  { id: 'copper', name: 'Copper', color: '#b87350', metal: 1, roughness: 0.28, brushed: true },
];

const HEX = /^#[0-9a-f]{6}$/i;

/** Encode a custom colour as a look value. */
export const customLook = (color: string, finish: LookFinish) => `${color}|${finish}`;

/** Read a custom look value back: null for a standard look id or blank. */
export function parseCustom(v: string | null | undefined): { color: string; finish: LookFinish } | null {
  if (!v) return null;
  const [c, f] = v.split('|');
  if (!HEX.test(c)) return null;
  return { color: c, finish: f === 'matte' || f === 'satin' ? f : 'gloss' };
}

const FINISH_ROUGH: Record<LookFinish, number> = { matte: 0.88, satin: 0.42, gloss: 0.07 };

/** The look an appliance's own library colour stands for (steel greys read as stainless). */
export function defaultLook(a: Pick<Appliance, 'color' | 'category' | 'variant'>): ApplianceLook {
  const c = a.color.toLowerCase();
  const rgb = parseInt(c.slice(1), 16);
  const r = (rgb >> 16) & 255, g = (rgb >> 8) & 255, b = rgb & 255;
  const grey = Math.max(r, g, b) - Math.min(r, g, b) < 18;
  const lum = (r + g + b) / 3;
  if (grey && lum > 150 && lum < 225) return { ...APPLIANCE_LOOKS[0], id: '', color: a.color };
  if (lum < 50) return { id: '', name: 'Black', color: a.color, metal: 0.05, roughness: 0.08, clearcoat: 1 };
  return { id: '', name: 'Painted', color: a.color, metal: 0.02, roughness: 0.14, clearcoat: 0.9 };
}

/** The look to draw: the chosen look or custom colour, else the appliance's own. */
export function resolveLook(v: string | null | undefined, a: Pick<Appliance, 'color' | 'category' | 'variant'>): ApplianceLook {
  if (v) {
    const std = APPLIANCE_LOOKS.find((l) => l.id === v);
    if (std) return std;
    const c = parseCustom(v);
    if (c) return { id: v, name: 'Custom', color: c.color, metal: 0.02, roughness: FINISH_ROUGH[c.finish], clearcoat: c.finish === 'gloss' ? 1 : c.finish === 'satin' ? 0.3 : 0 };
  }
  return defaultLook(a);
}

/** Short label for lists and quotes. */
export function lookLabel(v: string | null | undefined): string {
  if (!v) return '';
  const std = APPLIANCE_LOOKS.find((l) => l.id === v);
  if (std) return std.name;
  const c = parseCustom(v);
  return c ? `Custom ${c.color.toUpperCase()} ${c.finish}` : '';
}

/** The colour to fill an appliance with on 2D plans. */
export const lookSwatch = (v: string | null | undefined, a: Pick<Appliance, 'color' | 'category' | 'variant'>) => resolveLook(v, a).color;
