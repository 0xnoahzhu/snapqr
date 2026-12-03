/// <reference types="vite/client" />
import type { SnapApi } from '../preload/index';

declare global {
  interface Window {
    snapqr: SnapApi;
  }
}
export {};
