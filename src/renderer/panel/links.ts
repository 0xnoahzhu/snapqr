// Names of the apps that open app links (weixin:// → WeChat), asked from macOS once per scheme.
import { useEffect } from 'react';
import { create } from 'zustand';
import type { ScanResult } from '../../shared/types';
import { api } from '../ui/api';

const useNames = create<{ names: Record<string, string> }>(() => ({ names: {} }));
const asked = new Set<string>();

/** The app that opens this code's link, or "" (not an app link, not known yet, or no app on this Mac). */
export function useAppName(r: ScanResult): string {
  const scheme = r.parsed.kind === 'link' ? r.text.split(':')[0].toLowerCase() : '';
  const name = useNames((s) => (scheme ? s.names[scheme] : undefined));
  useEffect(() => {
    if (!scheme || asked.has(scheme)) return;
    asked.add(scheme);
    void api.invoke('link:app', `${scheme}:`).then((n) => useNames.setState((s) => ({ names: { ...s.names, [scheme]: n } })));
  }, [scheme]);
  return name ?? '';
}
