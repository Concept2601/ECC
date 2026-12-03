import { describe, expect, it } from 'vitest';
import { defaultCatalog, defaultSettings } from '../defaults';
import { splitForStock } from '../joinery';
import { calculateQuote } from '../pricing';
import { createRun, syncRun } from '../runs';
import type { Quote } from '../types';

const base = { id: 'q', number: 'Q', title: '', date: '2026-01-01', status: 'draft', client: { name: '', phone: '', email: '', address: '' }, units: [], extras: [], attachments: [], includeAppliances: true, transportId: null, transportCustom: 0, installation: false, markupPercent: 0, discountType: 'percent', discountValue: 0, applyTax: false, notes: '', sourceImage: null, room: null, createdAt: 0, updatedAt: 0 };

describe('impossible measurements never freeze the app', () => {
  it('a worktop height typed as 900901902903 mm is reported, not cut into millions of pieces', () => {
    const run = createRun('U');
    run.counterHeight = 900901902903;
    syncRun(run, defaultCatalog());
    const t = Date.now();
    const calc = calculateQuote({ ...base, runs: [run] } as unknown as Quote, defaultCatalog(), defaultSettings());
    expect(Date.now() - t).toBeLessThan(3000);
    expect(calc.warnings.some((w) => /impossible size/.test(w))).toBe(true);
  });
  it('splitting refuses absurd part sizes', () => {
    const mat = defaultCatalog().boards[0];
    expect(splitForStock({ name: 'Side', role: 'carcass', length: 9e11, width: 560 }, mat, { sheetTrim: 10, kerf: 4 })).toBeNull();
  });
});
