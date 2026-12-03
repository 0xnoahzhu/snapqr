import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { EVENT_CHANNELS, INVOKE_CHANNELS, type EventChannel, type EventMap, type InvokeChannel, type InvokeMap } from '../shared/ipc';

const invokable = new Set<string>(INVOKE_CHANNELS);
const events = new Set<string>(EVENT_CHANNELS);

const api = {
  invoke<C extends InvokeChannel>(channel: C, ...args: InvokeMap[C][0]): Promise<InvokeMap[C][1]> {
    if (!invokable.has(channel)) return Promise.reject(new Error(`blocked channel ${channel}`));
    return ipcRenderer.invoke(channel, ...args) as Promise<InvokeMap[C][1]>;
  },
  on<C extends EventChannel>(channel: C, cb: (payload: EventMap[C]) => void): () => void {
    if (!events.has(channel)) return () => undefined;
    const listener = (_: Electron.IpcRendererEvent, payload: EventMap[C]) => cb(payload);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
  },
  /** Local path of a dropped file. */
  pathForFile(file: File): string {
    return webUtils.getPathForFile(file);
  },
};

export type SnapApi = typeof api;
contextBridge.exposeInMainWorld('snapqr', api);
