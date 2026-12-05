// SF Symbols for SnapQR's icons. The main process draws them from macOS (main/symbols.ts) and the pages use them in
// place of the line drawings in renderer/ui/Icon.tsx, which stay as the fallback where a symbol is missing.

export const SYMBOLS = {
  region: 'viewfinder',
  pointer: 'cursorarrow',
  screen: 'display',
  history: 'clock.arrow.circlepath',
  more: 'ellipsis',
  minus: 'minus',
  close: 'xmark',
  copy: 'doc.on.doc',
  open: 'arrow.up.forward.app',
  caret: 'chevron.down',
  eye: 'eye',
  eyeOff: 'eye.slash',
  search: 'magnifyingglass',
  warn: 'exclamationmark.triangle.fill',
  check: 'checkmark',
  image: 'photo',
  back: 'chevron.left',
  reload: 'arrow.clockwise',
  rotate: 'rotate.right',
  camera: 'camera',
  link: 'link',
  phone: 'iphone',
  tablet: 'ipad',
  laptop: 'laptopcomputer',
  menu: 'line.3.horizontal',
  devices: 'macbook.and.iphone',
  fold: 'rectangle.split.2x1',
  mail: 'envelope.fill',
  call: 'phone.fill',
  message: 'message.fill',
  download: 'arrow.down.circle',
  pin: 'mappin',
  wifi: 'wifi',
  person: 'person.fill',
  lock: 'lock.fill',
  text: 'text.alignleft',
  calendar: 'calendar',
  up: 'chevron.up',
  forward: 'chevron.right',
  trash: 'trash',
  gear: 'gearshape.fill',
  appearance: 'circle.lefthalf.filled',
  keyboard: 'keyboard.fill',
  qr: 'qrcode',
  info: 'info',
} as const;

export type SymbolKey = keyof typeof SYMBOLS;
export type SymbolWeight = 'regular' | 'semibold';

/** The point size symbols are drawn at; pages scale them down. */
export const SYMBOL_POINTS = 64;

/**
 * A drawn symbol: a PNG (black on transparent, used as a mask) and its size relative to the magnifying glass's
 * height, so the pages can size every symbol alike whatever the display's scale.
 */
export interface SymbolImage {
  url: string;
  w: number;
  h: number;
}

export type SymbolSet = Partial<Record<`${SymbolKey}:${SymbolWeight}`, SymbolImage>>;
