import { desktopCapturer, screen, systemPreferences, type Display, type NativeImage } from 'electron';

export interface DisplayShot {
  index: number;
  display: Display;
  image: NativeImage;
  /** Image pixels per DIP. */
  scale: number;
}

export type ScreenAccess = 'granted' | 'denied' | 'not-determined' | 'restricted' | 'unknown';

/** macOS requires Screen Recording permission; other platforms always report granted. */
export function screenAccess(): ScreenAccess {
  if (process.platform !== 'darwin') return 'granted';
  return systemPreferences.getMediaAccessStatus('screen');
}

/** Captures every display at full resolution. */
export async function captureDisplays(): Promise<DisplayShot[]> {
  const displays = screen.getAllDisplays();
  const width = Math.max(...displays.map((d) => Math.round(d.size.width * d.scaleFactor)));
  const height = Math.max(...displays.map((d) => Math.round(d.size.height * d.scaleFactor)));
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width, height } });

  const shots: DisplayShot[] = [];
  displays.forEach((display, index) => {
    // display_id is empty on some Linux setups; fall back to the order.
    const source = sources.find((s) => s.display_id && s.display_id === String(display.id)) ?? sources[index];
    if (!source) return;
    const image = source.thumbnail;
    const size = image.getSize();
    if (!size.width) return;
    shots.push({ index, display, image, scale: size.width / display.bounds.width });
  });
  return shots;
}
