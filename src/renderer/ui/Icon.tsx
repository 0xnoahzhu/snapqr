// Icons in currentColor: macOS's SF Symbols where the main process could draw them (shared/symbols.ts), else these
// line drawings (24px grid, 2px stroke).
import type { CSSProperties, JSX } from 'react';
import { SYMBOLS, type SymbolSet, type SymbolWeight } from '../../shared/symbols';
import { api } from './api';

const PATHS = {
  region: <><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><path d="M9 12h6" /></>,
  pointer: <><path d="M6 4l13 6.5-5.6 1.7-2.4 5.8L6 4z" /></>,
  spinner: <><path d="M12 3a9 9 0 1 0 9 9" /></>,
  screen: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>,
  more: <><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></>,
  minus: <><path d="M5 12h14" /></>,
  close: <><path d="M6 6l12 12M18 6L6 18" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></>,
  open: <><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
  caret: <><path d="M6 9l6 6 6-6" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18" /><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  warn: <><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v5M12 18h.01" /></>,
  check: <><path d="M5 12l5 5 9-10" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5L5 21" /></>,
  back: <><path d="M15 18l-6-6 6-6" /></>,
  reload: <><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></>,
  rotate: <><rect x="4" y="7" width="16" height="10" rx="2" /><path d="M8 3h4a4 4 0 0 1 4 4" /><path d="M14 5l2 2-2 2" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.5" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  phone: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></>,
  tablet: <><rect x="4" y="2" width="16" height="20" rx="2" /><path d="M11 18h2" /></>,
  laptop: <><rect x="4" y="5" width="16" height="11" rx="1.5" /><path d="M2 19h20" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  devices: <><rect x="2" y="6" width="13" height="12" rx="1.5" /><rect x="17" y="4" width="5" height="12" rx="1.2" /><path d="M6 21h5" /></>,
  fold: <><rect x="3" y="5" width="8" height="14" rx="1.5" /><rect x="13" y="5" width="8" height="14" rx="1.5" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  call: <><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" /></>,
  message: <><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z" /></>,
  download: <><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></>,
  pin: <><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></>,
  wifi: <><path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0" /><path d="M12 19.5h.01" /></>,
  person: <><path d="M20 21a8 8 0 0 0-16 0" /><circle cx="12" cy="9" r="4" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2" /></>,
  text: <><path d="M4 6h16M4 12h16M4 18h10" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  up: <><path d="M6 15l6-6 6 6" /></>,
  forward: <><path d="M9 6l6 6-6 6" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></>,
  appearance: <><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" /></>,
  keyboard: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" /></>,
  qr: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2h-2zM18 18h2v2h-2z" /></>,
  info: <><path d="M12 10.5v7M12 6.5h.01" /></>,
} satisfies Record<string, JSX.Element>;

export type IconName = keyof typeof PATHS;

let symbols: SymbolSet = {};

/** Fetches the SF Symbols once, before a page first draws (ui/mount.tsx). */
export async function loadSymbols(): Promise<void> {
  try {
    symbols = await api.invoke('symbols:get');
  } catch {
    // The line drawings stand in.
  }
}

/** How tall the magnifying glass is drawn in an icon box of `size` px; other symbols keep their size relative to it. */
const SYMBOL_SCALE = 0.82;

export function Icon({ name, size = 16, style, weight = 'regular' }: { name: IconName; size?: number; style?: CSSProperties; weight?: SymbolWeight }) {
  const sym = name in SYMBOLS ? symbols[`${name as keyof typeof SYMBOLS}:${weight}`] : undefined;
  if (sym) {
    const k = size * SYMBOL_SCALE;
    return (
      <span aria-hidden="true" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: size, height: size, flex: 'none', ...style }}>
        <span style={{ flex: 'none', width: sym.w * k, height: sym.h * k, backgroundColor: 'currentColor', WebkitMaskImage: `url(${sym.url})`, WebkitMaskSize: '100% 100%' }} />
      </span>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block', flex: 'none', ...style }}>
      {PATHS[name]}
    </svg>
  );
}

/** The 6-dot grip that moves the device window. */
export function Grip({ color = 'currentColor' }: { color?: string }) {
  return (
    <svg width="14" height="8" viewBox="0 0 14 8" aria-hidden="true" style={{ display: 'block' }}>
      <g fill={color}>
        {[2, 7, 12].flatMap((x) => [2, 6].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.2} />))}
      </g>
    </svg>
  );
}

/** The SnapQR app icon ("Q Finder" on the teal-to-blue tile). */
export function AppIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ display: 'block', flex: 'none', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.25))' }}>
      <defs>
        <linearGradient id="snapqr-tile" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100">
          <stop offset="0" stopColor="#19c9a5" />
          <stop offset="1" stopColor="#0a62e0" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="22.5" fill="url(#snapqr-tile)" />
      <rect x="20.5" y="20.5" width="51" height="51" rx="15" fill="none" stroke="#fff" strokeWidth="9" />
      <rect x="35.5" y="35.5" width="21" height="21" rx="6" fill="#fff" />
      <rect x="60" y="60" width="24" height="24" rx="7.5" fill="#fff" stroke="url(#snapqr-tile)" strokeWidth="5" paintOrder="stroke" />
    </svg>
  );
}
