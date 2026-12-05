// Draws SnapQR's SF Symbols with macOS's own renderer (Electron's createFromNamedImage), once, for every page.
// Symbols a Mac's macOS doesn't have are left out; the pages draw their own icon for those.
import { nativeImage } from 'electron';
import { SYMBOL_POINTS, SYMBOLS, type SymbolKey, type SymbolSet, type SymbolWeight } from '../shared/symbols';

let cache: SymbolSet | null = null;

export function symbolSet(): SymbolSet {
  if (cache) return cache;
  cache = {};
  if (process.platform !== 'darwin') return cache;
  for (const key of Object.keys(SYMBOLS) as SymbolKey[]) {
    for (const weight of ['regular', 'semibold'] as SymbolWeight[]) {
      try {
        const img = nativeImage.createFromNamedImage(SYMBOLS[key], { pointSize: SYMBOL_POINTS, weight });
        if (img.isEmpty()) continue;
        const { width, height } = img.getSize();
        cache[`${key}:${weight}`] = { url: img.toDataURL(), w: width, h: height };
      } catch {
        // Not on this version of macOS.
      }
    }
  }
  // Sizes relative to the magnifying glass, which then fills its icon box as a toolbar symbol does.
  const ref = cache['search:regular']?.h;
  for (const s of Object.values(cache)) {
    s.w = ref ? s.w / ref : 1;
    s.h = ref ? s.h / ref : 1;
  }
  return cache;
}
