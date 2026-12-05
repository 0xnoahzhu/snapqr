// Channels between SnapQR's pages and the main process. The preload script only lets these through.
import type { ShortcutKind } from './shortcuts';
import type { SymbolSet } from './symbols';
import type { AppState, CodePage, CodeQuery, DeviceState, Message, OverlayInit, PermissionState, ResultsView, ScanResult, Settings, SettingsTab, StatusPayload, Detection, ViewerInit } from './types';

export type RegionChoice =
  | { kind: 'rect'; displayIndex: number; rect: { x: number; y: number; w: number; h: number } }
  | { kind: 'pick'; displayIndex: number; index: number }
  | { kind: 'all' }
  | { kind: 'cancel' };

export type DeviceAction = 'picker' | 'device' | 'rotate' | 'fold' | 'reload' | 'open-external' | 'copy-url' | 'screenshot' | 'close';

/** Renderer → main requests and what they resolve to. */
export interface InvokeMap {
  'app:state': [[], AppState];
  'settings:set': [[patch: Partial<Settings>], void];
  'scan:region': [[], void];
  'scan:screen': [[], void];
  'scan:clipboard': [[], void];
  'scan:pick-file': [[], void];
  'scan:file': [[path: string], void];
  'panel:resize': [[height: number], void];
  'panel:hide': [[], void];
  'settings:open': [[], void];
  'update:check': [[], void];
  /** Sets a global shortcut ("" turns it off); ok is false when the keys are taken and the old one stays. */
  'shortcut:set': [[kind: ShortcutKind, accel: string], { ok: boolean }];
  /** Turns the global shortcuts off while the Settings window records new keys. */
  'shortcut:pause': [[on: boolean], void];
  'open:menu': [[url: string, x: number, y: number], void];
  /** Resolves to the name of what opened it, for the toast. */
  'open:primary': [[url: string], string | undefined];
  'open:external': [[uri: string], void];
  'open:search': [[text: string], void];
  'open:screen-settings': [[], void];
  /** Screen Recording permission: the guide window and restarting SnapQR once it is on. */
  'permission:open': [[], void];
  'permission:state': [[], PermissionState];
  'permission:resize': [[height: number], void];
  'permission:drag': [[], void];
  'permission:close': [[], void];
  'permission:restart': [[], void];
  copy: [[text: string], void];
  'history:query': [[query: CodeQuery], CodePage];
  /** Resolves to the removed code and where it was, for Undo. */
  'history:remove': [[id: string], { item: ScanResult; index: number } | null];
  'history:restore': [[item: ScanResult, index: number], void];
  /** Asks first (Settings window); resolves to true when the codes were deleted. */
  'history:clear': [[], boolean];
  /** Name of the app that opens a link such as weixin://…; empty when no app on this Mac does. */
  'link:app': [[uri: string], string];
  /** Hands a contact card to Contacts, which asks before adding it. */
  'contact:add': [[text: string], void];
  'overlay:init': [[], OverlayInit | null];
  'overlay:choose': [[choice: RegionChoice], void];
  /** Shows the card of another code found (Tab, or a click on its outline). */
  'overlay:select': [[index: number], void];
  'viewer:init': [[], ViewerInit | null];
  /** Opens the SnapQR window on a saved code's details page. */
  'code:show': [[id: string], void];
  'device:state': [[], DeviceState | null];
  'device:action': [[action: DeviceAction, arg?: unknown], Message | void];
  'device:passthrough': [[on: boolean], void];
  'update:download': [[], void];
  'update:install': [[], void];
  /** SF Symbols drawn by macOS, for the pages' icons. */
  'symbols:get': [[], SymbolSet];
  /** An error in a page, for the log; 'render' ones took the page's content away, and the page loads again. */
  'page:error': [[kind: 'render' | 'error' | 'rejection', message: string], void];
}

/** Main → renderer events. */
export interface EventMap {
  'app-state': AppState;
  status: StatusPayload;
  'overlay:detections': Detection[];
  'overlay:results': ResultsView;
  /** Nothing found in what was picked; the overlay stays open to try again. */
  'overlay:note': Message;
  /** Opens a saved code's details page (Show in SnapQR on a result card). */
  'panel:open-code': ScanResult;
  'device:state': DeviceState;
  'permission:state': PermissionState;
  /** The panel hid: next time it opens it starts over (the list, no search, no filter). */
  'panel:reset': null;
  'settings:tab': SettingsTab;
  /** Saved codes changed (a scan, a removal, clearing, codes expiring). */
  'history:changed': null;
}

export type InvokeChannel = keyof InvokeMap;
export type EventChannel = keyof EventMap;

export const INVOKE_CHANNELS: InvokeChannel[] = [
  'app:state', 'settings:set', 'scan:region', 'scan:screen', 'scan:clipboard', 'scan:pick-file', 'scan:file',
  'panel:resize', 'panel:hide', 'settings:open', 'update:check', 'shortcut:set', 'shortcut:pause', 'open:menu', 'open:primary', 'open:external', 'open:search',
  'open:screen-settings', 'copy', 'history:query', 'history:remove', 'history:restore', 'history:clear', 'link:app', 'contact:add', 'overlay:init', 'overlay:choose', 'overlay:select', 'viewer:init', 'code:show',
  'device:state', 'device:action', 'device:passthrough', 'update:download', 'update:install',
  'permission:open', 'permission:state', 'permission:resize', 'permission:drag', 'permission:close', 'permission:restart', 'page:error', 'symbols:get',
];
export const EVENT_CHANNELS: EventChannel[] = ['app-state', 'status', 'overlay:detections', 'overlay:results', 'overlay:note', 'panel:open-code', 'device:state', 'permission:state', 'panel:reset', 'history:changed', 'settings:tab'];
