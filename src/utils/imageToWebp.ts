const MAX_DIMENSION = 1200;
const TARGET_MAX_BASE64_BYTES = 400 * 1024; // ~400 KB target
const QUALITY_STEPS = [0.78, 0.68, 0.58, 0.48, 0.38];

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function loadImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    el.src = objectUrl;
  });

  return {
    width: img.naturalWidth,
    height: img.naturalHeight,
    draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    cleanup: () => URL.revokeObjectURL(objectUrl),
  };
}

/**
 * Converts a user-selected JPG, PNG, or WebP file into a resized (<= 1200px)
 * WebP Data URL (`data:image/webp;base64,...`) kept under ~400 KB for Vercel/MongoDB safety.
 */
export async function convertImageFileToWebpDataUrl(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Formato não suportado. Envie imagens JPG, PNG ou WebP.');
  }

  const source = await loadImageSource(file);
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(source.width, source.height));
    const targetWidth = Math.max(1, Math.round(source.width * scale));
    const targetHeight = Math.max(1, Math.round(source.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Seu navegador não suporta conversão de imagem via Canvas.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    source.draw(ctx, targetWidth, targetHeight);

    let dataUrl = '';
    for (const quality of QUALITY_STEPS) {
      dataUrl = canvas.toDataURL('image/webp', quality);
      if (!dataUrl.startsWith('data:image/webp;base64,')) {
        throw new Error('Seu navegador não suporta codificação WebP.');
      }
      if (dataUrl.length <= TARGET_MAX_BASE64_BYTES * 1.37) {
        break;
      }
    }

    return dataUrl;
  } finally {
    source.cleanup();
  }
}

export function estimateDataUrlKb(dataUrl: string): number {
  const idx = dataUrl.indexOf(',');
  const base64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
  return Math.max(1, Math.round(((base64.length * 3) / 4) / 1024));
}
