// macOS draws a window's vibrancy with an NSVisualEffectView whose frosting has a fixed strength, so every material
// looks almost opaque. Fading that view (its alphaValue) mixes the frosted layer with a clear view of what is behind,
// which gives the Blur setting a real range. Electron has no API for it, so this calls the Objective-C runtime
// through koffi (an FFI library): -[NSView subviews] to find the view, -[NSView setAlphaValue:] to fade it.
import type { BrowserWindow } from 'electron';

type Fn = (...args: unknown[]) => unknown;
interface Objc {
  decode: (buf: Buffer, type: string) => unknown;
  sel: (name: string) => unknown;
  effectClass: unknown;
  sendId: Fn;
  sendIdIndex: Fn;
  sendCount: Fn;
  sendIsKind: Fn;
  sendDouble: Fn;
}

let objc: Objc | null | undefined;

function runtime(): Objc | null {
  if (objc !== undefined) return objc;
  objc = null;
  if (process.platform !== 'darwin') return null;
  try {
    // Loaded on first use: koffi's native module ships next to the app (see the release workflow).
    const koffi = require('koffi') as typeof import('koffi');
    const lib = koffi.load('/usr/lib/libobjc.A.dylib');
    const selCache = new Map<string, unknown>();
    const registerName = lib.func('void* sel_registerName(const char*)');
    const getClass = lib.func('void* objc_getClass(const char*)');
    // objc_msgSend has to be declared once per signature (arm64 passes variadic arguments differently).
    objc = {
      decode: (buf, type) => koffi.decode(buf, type),
      sel: (name) => {
        if (!selCache.has(name)) selCache.set(name, registerName(name));
        return selCache.get(name);
      },
      effectClass: getClass('NSVisualEffectView'),
      sendId: lib.func('objc_msgSend', 'void*', ['void*', 'void*']),
      sendIdIndex: lib.func('objc_msgSend', 'void*', ['void*', 'void*', 'uint64']),
      sendCount: lib.func('objc_msgSend', 'uint64', ['void*', 'void*']),
      sendIsKind: lib.func('objc_msgSend', 'bool', ['void*', 'void*', 'void*']),
      sendDouble: lib.func('objc_msgSend', 'void', ['void*', 'void*', 'double']),
    };
  } catch (err) {
    console.warn('[snapqr] could not load koffi; the glass blur keeps full strength:', err);
  }
  return objc;
}

/** The NSVisualEffectViews in a window, searched from its frame view down. */
function effectViews(o: Objc, root: unknown): unknown[] {
  const found: unknown[] = [];
  const walk = (view: unknown, depth: number) => {
    if (!view || depth > 6) return;
    if (o.sendIsKind(view, o.sel('isKindOfClass:'), o.effectClass)) found.push(view);
    const subviews = o.sendId(view, o.sel('subviews'));
    const n = Number(o.sendCount(subviews, o.sel('count')));
    for (let i = 0; i < n; i++) walk(o.sendIdIndex(subviews, o.sel('objectAtIndex:'), i), depth + 1);
  };
  walk(root, 0);
  return found;
}

/** Fades the window's vibrancy layer: 1 is the full macOS material, lower lets more of the background through. */
export function setGlassAlpha(w: BrowserWindow, alpha: number): void {
  const o = runtime();
  if (!o || w.isDestroyed()) return;
  try {
    const contentView = o.decode(w.getNativeWindowHandle(), 'void*');
    const frameView = o.sendId(contentView, o.sel('superview')) || contentView;
    for (const view of effectViews(o, frameView)) o.sendDouble(view, o.sel('setAlphaValue:'), Math.min(1, Math.max(0, alpha)));
  } catch (err) {
    console.warn('[snapqr] could not fade the glass blur:', err);
  }
}
