import type { Lang, LangSetting, StringKey } from './i18n';
import type { DeviceView } from './shell';
import type { ShortcutKind, Shortcuts } from './shortcuts';

export type ContentKind = 'url' | 'link' | 'wifi' | 'email' | 'phone' | 'sms' | 'geo' | 'contact' | 'otp' | 'text';

export type FieldKey =
  | 'network' | 'password' | 'security' | 'hidden' | 'name' | 'phone' | 'email' | 'company' | 'jobTitle'
  | 'website' | 'address' | 'service' | 'account' | 'secret' | 'type' | 'to' | 'subject' | 'number' | 'message' | 'latitude' | 'longitude';

export type WarningKey = 'http' | 'userinfo' | 'ip' | 'punycode' | 'shortener' | 'otp';

export interface Field {
  key: FieldKey;
  value: string;
  /** The value itself is a translation key (e.g. "value.yes") rather than literal text. */
  translate?: boolean;
  /** Placeholders for a translated value ("value.totp" takes digits and period). */
  params?: Record<string, number>;
  /** Hidden by default in the UI (passwords, OTP secrets). */
  secret?: boolean;
}

export interface ParsedContent {
  kind: ContentKind;
  /** For url/link/email/phone/sms/geo: the URI the "open" action uses. */
  uri?: string;
  /** For url: the hostname, shown highlighted so users can check where a code really leads. */
  host?: string;
  fields: Field[];
  /** Things the user should know before opening (phishing hints, plain http...). */
  warnings: WarningKey[];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ScanSource = 'region' | 'screen' | 'image' | 'clipboard';

export interface ScanResult {
  id: string;
  text: string;
  /** Barcode format reported by zxing, e.g. "QRCode". */
  format: string;
  parsed: ParsedContent;
  /** Small PNG data URL of the code as it appeared, to tell several results apart. */
  thumb?: string;
  source: ScanSource;
  time: number;
}

/** A message for the panel: a translation key plus its parameters. */
export interface Message {
  key: StringKey;
  params?: Record<string, string | number>;
}

/** A scanned code and where it is: on a display (overlay, DIPs) or in an image (viewer, image pixels). */
export interface PlacedResult {
  result: ScanResult;
  displayIndex: number;
  /** Corners of the code. */
  points: { x: number; y: number }[];
}

/** What a scan found, shown next to the codes themselves (Snap Area / Full Screen overlay, image viewer). */
export interface ResultsView {
  items: PlacedResult[];
  /** The code whose card is showing. */
  selected: number;
  /** Set when nothing was found. */
  note?: Message;
  /** Set when the single result was copied automatically. */
  autoCopied?: boolean;
}

export interface StatusPayload {
  level: 'info' | 'error';
  message: Message;
  /** Optional action button: the Screen Recording permission guide, or restarting SnapQR after a new permission. */
  action?: 'grant-screen-access' | 'restart';
}

/** What the Screen Recording permission guide shows. */
export interface PermissionState {
  /** macOS reports the permission as on; SnapQR still has to restart to use it. */
  granted: boolean;
}

export interface Detection {
  index: number;
  /** Polygon corners in window (DIP) coordinates. */
  points: { x: number; y: number }[];
  box: Box;
  preview: string;
  kind: ContentKind;
}

export interface OverlayInit {
  displayIndex: number;
  imageUrl: string;
  width: number;
  height: number;
  /** How far the menu bar and the Dock reach in from each edge of the display. */
  inset: { top: number; right: number; bottom: number; left: number };
  detections: Detection[] | null;
  /** Set once the codes are shown (right away for Full Screen). */
  results: ResultsView | null;
}

/** The image viewer (files, the clipboard): the picture and what was found in it. */
export interface ViewerInit {
  imageUrl: string;
  /** The image's size in pixels; result points are in the same pixels. */
  width: number;
  height: number;
  title: string;
  results: ResultsView;
}

export type OpenTarget = { type: 'default' } | { type: 'browser'; id: string } | { type: 'device'; id: string };

/** The screen edge whose middle the scan toolbar sits at. */
export type ToolbarEdge = 'top' | 'bottom' | 'left' | 'right';
export type Appearance = 'system' | 'light' | 'dark';
export type WindowEffect = 'solid' | 'glass';

export interface Settings {
  appearance: Appearance;
  effect: WindowEffect;
  /** Glass transparency, 0 (opaque tint) to 100 (clear). */
  glassTransparency: number;
  /** Glass blur level: 0 is off (the window is see-through, nothing is blurred), 1..4 are macOS materials. */
  blurLevel: number;
  language: LangSetting;
  autoCopySingle: boolean;
  launchAtLogin: boolean;
  lastOpenTarget: OpenTarget;
  /** Top-left corner of the SnapQR window, where the user left it. */
  panelPos?: { x: number; y: number };
  /** Top-left corner of the device window. */
  devicePos?: { x: number; y: number };
  /** The "drag the frame to move" hint was dismissed by moving the device window once. */
  deviceHintSeen: boolean;
  /** Download new versions in the background (main/updater.ts). */
  autoUpdate: boolean;
  /** Where the scan toolbar sits while picking a code. */
  scanToolbar: ToolbarEdge;
  /** Global shortcuts as Electron accelerators; "" is off (main/shortcuts.ts). */
  shortcuts: Shortcuts;
  /** Scanned codes older than this many days are deleted; 0 keeps them. */
  keepDays: KeepDays;
  /** Devices URLs were last opened in, most recent first (the Open in menu lists them). */
  recentDevices: string[];
}

/** The Settings window's tabs, in sidebar order. */
export const SETTINGS_TABS = ['general', 'appearance', 'shortcuts', 'codes', 'about'] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

export const KEEP_DAYS = [1, 7, 30, 90, 365, 0] as const;
export type KeepDays = (typeof KEEP_DAYS)[number];

/** One page of saved codes for the panel's list, filtered in the main process so a long list stays quick. */
export interface CodeQuery {
  /** Text to look for in the code and its fields (not in secrets). */
  q: string;
  /** Scan time range, inclusive, in ms; either may be left out. */
  from?: number;
  to?: number;
  offset: number;
  limit: number;
}

export interface CodePage {
  items: ScanResult[];
  /** How many codes match the query. */
  total: number;
  /** How many codes are saved in all. */
  all: number;
  /** Local days ("2026-12-03") that have codes, for the calendar's dots. */
  days: string[];
}

/** What the renderers need to draw: settings plus resolved values. */
export interface AppState {
  settings: Settings;
  /** Resolved UI language. */
  lang: Lang;
  /** Language the system asks for, shown in "System (…)". */
  systemLang: Lang;
  dark: boolean;
  version: string;
  /** How each shortcut reads ("⌥⇧S", "" when off), and whether another app has its keys. */
  shortcuts: Record<ShortcutKind, { label: string; taken: boolean }>;
  /** Label for the primary open button, e.g. "Chrome" or "iPhone 16 Pro". */
  openLabel: string;
  update: UpdateState;
}

/**
 * SnapQR updating itself from the project's GitHub Releases (main/updater.ts). It checks by itself;
 * a new version downloads in the background with automatic updates on, or when the user asks, and
 * installs when SnapQR quits, or at once with "Restart to Update". `off`: this build does not update
 * itself (development, a build without update info).
 */
export type UpdateState =
  | { status: 'off' }
  /** Up to date as of `checkedAt`; null before the first check. */
  | { status: 'idle'; checkedAt: number | null }
  | { status: 'checking' }
  /** A new version, not downloaded (automatic updates are off). */
  | { status: 'available'; version: string }
  | { status: 'downloading'; version: string; percent: number }
  /** Downloaded: installs at the next quit, or now with a restart. */
  | { status: 'ready'; version: string }
  | { status: 'error'; message: string; checkedAt: number | null };

/** Where everything sits in the device window, in window DIPs. Computed by the main process. */
export interface DeviceLayout {
  view: DeviceView;
  device: { x: number; y: number };
  toolbar: { x: number; y: number };
  picker: { x: number; y: number; maxH: number };
  hint: { x: number; y: number };
  width: number;
  height: number;
}

export interface DeviceState {
  deviceId: string;
  landscape: boolean;
  spanned: boolean;
  url: string;
  title: string;
  pickerOpen: boolean;
  showHint: boolean;
  layout: DeviceLayout;
  /** Colour of the page, used for the screen around it (status bar, home indicator area). */
  screen: { bg: string; dark: boolean };
  /** A still of the page (data URL), shown in its place while the picker covers it; empty otherwise. */
  snapshot: string;
}
