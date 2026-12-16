import { Platform } from 'react-native';

// Photos come from the browser's file picker (the app runs as an iPhone home-screen web app).
// On iPhone, capture="environment" opens the back camera straight away.
export const canPhoto = Platform.OS === 'web' && typeof document !== 'undefined';

export function pickPhoto(): Promise<File | null> {
  return new Promise((resolve) => {
    if (!canPhoto) return resolve(null);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.style.display = 'none';
    let done = false;
    const finish = (f: File | null) => { if (!done) { done = true; input.remove(); resolve(f); } };
    input.onchange = () => finish(input.files?.[0] ?? null);
    // If the picker is closed without a photo, the page gets focus back.
    window.addEventListener('focus', () => setTimeout(() => finish(input.files?.[0] ?? null), 800), { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

// Shrink to at most `max` px on the long side and return base64 JPEG (without the data: prefix).
export async function toJpegBase64(file: Blob, max = 1600): Promise<string> {
  const img = await loadImage(file);
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}

// Read a barcode from a still photo. A full-resolution photo is much sharper than a video frame,
// so this works for small, curved or shiny codes the live camera misses.
export async function barcodeFromPhoto(file: Blob): Promise<{ data: string; type: string } | null> {
  const { BarcodeDetector } = await import('barcode-detector/ponyfill');
  const det = new BarcodeDetector();
  const img = await loadImage(file);
  const tries: CanvasImageSource[] = [img];
  // Also try a smaller copy and the centre crop: helps when the code is tiny or the photo is huge.
  for (const [scale, crop] of [[0.5, 1], [1, 0.6]] as const) {
    const w = img.naturalWidth * crop, h = img.naturalHeight * crop;
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    c.getContext('2d')!.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, 0, 0, c.width, c.height);
    tries.push(c);
  }
  for (const src of tries) {
    const found = await det.detect(src as ImageBitmapSource).catch(() => []);
    const best = found.find((b) => /ean|upc/.test(b.format)) ?? found[0];
    if (best?.rawValue) return { data: best.rawValue, type: best.format };
  }
  return null;
}
