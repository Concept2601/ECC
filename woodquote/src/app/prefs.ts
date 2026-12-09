// Per-device preferences: auto-save interval and keyboard shortcuts. Kept out
// of the quote data so they are not undone, exported or restored with backups.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Trade } from '../lib/types';

export interface Prefs {
  /** Minutes between automatic save points; 0 = off. */
  autoSaveMinutes: number;
  /** How many automatic save points to keep. */
  keepAutoSaves: number;
  /** Also write each save to Documents\En-Quote\Backups (Windows app). */
  backupFiles: boolean;
  /** 3D render quality: how much of the graphics card and screen resolution to use. */
  renderQuality: RenderQuality;
  /** light, dark or follow the device */
  theme: 'light' | 'dark' | 'system';
  /** Custom key bindings by action id (missing = default keys). */
  shortcuts: Record<string, string[]>;
  /** workspace in use: joinery, ceilings or tiling */
  trade: Trade;
  /** show the workspace chooser every time the app opens */
  showLauncher: boolean;
  /** 3D view lighting: brightness (exposure), reflections (environment) and sun strength, 1 = standard */
  viewLight?: { exposure: number; reflections: number; sun: number };
  /** 3D decor: clothes, pots, dishes and plates in the view and renders (off by default) */
  viewDecor?: boolean;
}

export const VIEW_LIGHT_DEFAULT = { exposure: 1, reflections: 1, sun: 1 };

export type RenderQuality = 'lite' | 'saver' | 'balanced' | 'high' | 'max';
export const RENDER_QUALITY: Record<RenderQuality, { label: string; note: string; pixelRatio: number; antialias: boolean; shadows: number; gpu: 'low-power' | 'default' | 'high-performance' }> = {
  lite: { label: 'Low-memory tablet / phone (2–3 GB)', note: 'Simplest 3D — no shadows or reflections, lower resolution, one 3D view at a time. For tablets like the Galaxy Tab A', pixelRatio: 1, antialias: false, shadows: 0, gpu: 'low-power' },
  saver: { label: 'Phone / battery saver', note: 'Lighter 3D, no shadows — recommended for Android phones', pixelRatio: 1, antialias: false, shadows: 0, gpu: 'low-power' },
  balanced: { label: 'Balanced', note: 'Good looks, smooth on newer phones and most laptops', pixelRatio: 1.5, antialias: true, shadows: 1024, gpu: 'default' },
  high: { label: 'High', note: 'Full screen resolution, uses the main graphics card', pixelRatio: 2, antialias: true, shadows: 2048, gpu: 'high-performance' },
  max: { label: 'Maximum', note: 'Highest detail and shadows — needs a dedicated graphics card', pixelRatio: 3, antialias: true, shadows: 4096, gpu: 'high-performance' },
};

export const AUTOSAVE_CHOICES = [0, 1, 2, 5, 10, 15, 30];

/** 3 GB or less on a phone / tablet (same rule as render/device.ts, kept here to avoid an import loop). */
function smallMemory() {
  if (typeof navigator === 'undefined') return false;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  if (mem != null) return mem <= (mobile ? 3 : 2);
  return mobile && /Android/i.test(navigator.userAgent) && (navigator.hardwareConcurrency ?? 8) <= 4;
}

/** Phones get the light setting (heavy 3D made some Android phones close the app). */
function defaultQuality(): RenderQuality {
  if (typeof window === 'undefined') return 'balanced';
  // Windows laptops: balanced keeps editing smooth; pick High in Settings for a dedicated graphics card
  if (window.woodquoteDesktop) return 'balanced';
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (smallMemory()) return 'lite';
  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) return mem >= 8 ? 'balanced' : 'saver';
  return window.innerWidth >= 1024 ? 'high' : 'balanced';
}

const safeStorage = createJSONStorage(() => {
  try {
    return window.localStorage;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  }
});

export const usePrefs = create<Prefs & { set: (p: Partial<Prefs>) => void }>()(
  persist(
    (set) => ({
      autoSaveMinutes: 5,
      keepAutoSaves: 20,
      backupFiles: true,
      renderQuality: defaultQuality(),
      theme: 'system',
      shortcuts: {},
      trade: 'joinery',
      showLauncher: true,
      set: (p) => set(p),
    }),
    {
      name: 'woodquote-prefs',
      storage: safeStorage,
      partialize: ({ set: _s, ...rest }) => rest,
      version: 3,
      // 3.1.4: the desktop app used to start on High, which made some Windows laptops stutter
      migrate: (old, v) => {
        const p = old as Prefs;
        if (v < 2 && typeof window !== 'undefined' && window.woodquoteDesktop && p.renderQuality === 'high') p.renderQuality = 'balanced';
        // 3.2.6: 2–3 GB tablets (Galaxy Tab A) could not show renders: move them to the lite 3D once
        if (v < 3 && smallMemory()) p.renderQuality = 'lite';
        return p;
      },
    },
  ),
);

/** Put the chosen light / dark look on the page (and follow the device when set to system). */
export function applyTheme() {
  if (typeof document === 'undefined') return;
  const t = usePrefs.getState().theme ?? 'system';
  const dark = t === 'dark' || (t === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', !!dark);
}
if (typeof window !== 'undefined') {
  usePrefs.subscribe(applyTheme);
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
  applyTheme();
}
