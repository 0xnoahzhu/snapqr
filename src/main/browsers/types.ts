export interface BrowserInfo {
  /** Stable id: bundle id (macOS), registry key name (Windows) or desktop file id (Linux). */
  id: string;
  name: string;
  /** App bundle, exe or .desktop path; used for the icon and for launching. */
  path: string;
  isDefault: boolean;
  /** macOS: the app's icon as a 32×32 PNG in base64, drawn by the system (a 16 pt menu icon at 2×). */
  iconPng?: string;
  /** Linux: the Exec line from the .desktop file. */
  exec?: string;
}
