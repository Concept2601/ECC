// How much 3D this device can take. Tablets and phones with about 2–3 GB of memory
// (e.g. Samsung Galaxy Tab A) get the "lite" 3D: no shadows or reflections, simple
// materials, smaller textures, lower resolution and one 3D picture at a time.
import { usePrefs } from '../app/prefs';

/** Memory the browser reports (GB), when it does. */
export const deviceMemory = (): number | undefined => (typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { deviceMemory?: number }).deviceMemory);

/** A small-memory phone or tablet: 3 GB or less (Android tablets often report 2). */
export function smallMemoryDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const mem = deviceMemory();
  const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  if (mem != null) return mem <= (mobile ? 3 : 2);
  // no memory figure (older WebView): an Android device with few cores is treated as small
  return mobile && /Android/i.test(navigator.userAgent) && (navigator.hardwareConcurrency ?? 8) <= 4;
}

/** Lite 3D is on (chosen in Settings, or picked automatically for small-memory devices). */
export const liteGraphics = (): boolean => usePrefs.getState().renderQuality === 'lite';
