// Electron 45 replaced the synchronous clipboard with an async, W3C-style API.
import { clipboard, ClipboardItem, nativeImage, type NativeImage } from 'electron';
import { fileURLToPath } from 'node:url';

export function copyText(text: string): Promise<void> {
  return clipboard.writeText(text);
}

export function copyImage(image: NativeImage): Promise<void> {
  const png = image.toPNG();
  return clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) })]);
}

/** An image on the clipboard: pixels copied from an app, or an image file copied in Finder/Explorer. */
export async function readClipboardImage(): Promise<NativeImage> {
  const items = await clipboard.read().catch(() => []);
  for (const item of items) {
    const type = item.types.find((t) => t.startsWith('image/'));
    if (type) {
      const blob = (await item.getType(type)) as Blob;
      return nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()));
    }
  }
  for (const item of items) {
    if (!item.types.includes('text/uri-list')) continue;
    const list = await ((await item.getType('text/uri-list')) as Blob).text();
    const first = list.split(/\r?\n/).find((l) => l.startsWith('file://'));
    if (first) {
      const img = nativeImage.createFromPath(fileURLToPath(first));
      if (!img.isEmpty()) return img;
    }
  }
  return nativeImage.createEmpty();
}
