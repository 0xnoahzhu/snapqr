export interface BrowserInfo {
  /** Stable id: bundle id (macOS), registry key name (Windows) or desktop file id (Linux). */
  id: string;
  name: string;
  /** App bundle, exe or .desktop path; used for the icon and for launching. */
  path: string;
  isDefault: boolean;
  /** Linux: the Exec line from the .desktop file. */
  exec?: string;
}
