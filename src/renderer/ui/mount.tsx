// Starts a page and reports its errors to the main process for the log. An error React can't recover from takes the
// page's whole content away; the main process then loads the page again (main/recover.ts).
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api';
import { loadSymbols } from './Icon';

function text(err: unknown): string {
  return err instanceof Error ? (err.stack ?? `${err.name}: ${err.message}`) : String(err);
}

function report(kind: 'render' | 'error' | 'rejection', message: string): void {
  void api.invoke('page:error', kind, message).catch(() => undefined);
}

export function mount(page: ReactNode): void {
  addEventListener('error', (e) => report('error', text(e.error ?? e.message)));
  addEventListener('unhandledrejection', (e) => report('rejection', text(e.reason)));
  const root = createRoot(document.getElementById('root')!, {
    onUncaughtError: (err, info) => report('render', `${text(err)}${info.componentStack ?? ''}`),
  });
  // The SF Symbols arrive first, so icons don't switch from the drawings to the symbols in view.
  void loadSymbols().then(() => root.render(page));
}
