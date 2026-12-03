import data from './devices.json';

export type DeviceGroup = 'iphone' | 'android' | 'fold' | 'tablet' | 'display';

export interface Cutout {
  shape: 'notch' | 'pill' | 'circle';
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  cx?: number;
  cy?: number;
  radius?: number;
  'border-radius'?: number;
  'lower-radius'?: number;
}

/** How the device shell is drawn: the family picks the shape, the rest tunes it. */
export interface ShellStyle {
  fam: 'iphone' | 'iphone-home' | 'android' | 'android-bezel' | 'feature' | 'duo' | 'tablet' | 'ipad-home' | 'hub' | 'laptop' | 'monitor';
  metal: string;
  bz?: number;
  bzT?: number;
  bzB?: number;
  r?: number;
  sr?: number;
  cam?: boolean;
  camLeft?: boolean;
  brand?: string;
  punchLeft?: boolean;
  ios?: boolean;
  fold?: boolean;
  landDefault?: boolean;
}

export interface UserAgentMetadata {
  platform: string;
  platformVersion: string;
  architecture: string;
  model: string;
  mobile: boolean;
}

export interface Device {
  id: string;
  name: string;
  group: DeviceGroup;
  /** CSS pixels in the device's natural orientation. */
  w: number;
  h: number;
  dpr: number;
  /** Shown first in the open-with menu. */
  featured: boolean;
  /** "chrome": from Chrome DevTools' list; "snapqr": added by SnapQR. */
  src: 'chrome' | 'snapqr';
  shell: ShellStyle;
  /** Human label of the browser, e.g. "iOS Safari". */
  uaLabel: string;
  /** Undefined: keep the desktop Chrome user agent. "%s" stands for the Chrome version. */
  userAgent?: string;
  uaMeta?: UserAgentMetadata;
  mobile: boolean;
  touch: boolean;
  cut?: Cutout;
  /** Safe-area insets [top, right, bottom, left] in portrait and landscape. */
  insV?: number[];
  insH?: number[];
  /** Foldables: the unfolded screen and its hinge. */
  span?: { w: number; h: number; hx: number; hw: number };
  /** In-app browser to imitate (adds its title bar), e.g. "WeChat". */
  inApp?: string;
}

export const DEVICE_SOURCE: string = data.source;
export const DEVICE_GROUPS = data.groups as DeviceGroup[];
export const DEVICES = data.devices as Device[];
export const CHROME_DEVICE_COUNT = DEVICES.filter((d) => d.src === 'chrome').length;

export function getDevice(id: string): Device {
  return DEVICES.find((d) => d.id === id) ?? DEVICES.find((d) => d.id === 'iphone-16-pro') ?? DEVICES[0];
}

export function isDevice(id: unknown): id is string {
  return typeof id === 'string' && DEVICES.some((d) => d.id === id);
}
