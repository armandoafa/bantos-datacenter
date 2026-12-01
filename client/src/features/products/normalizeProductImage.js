// Normaliza la foto de un producto antes de subirla:
// recorta el fondo sobrante (blanco o transparente), centra el dispositivo en un lienzo
// cuadrado de SIZE px con un margen pequeño y la exporta como WebP (transparencia conservada).

const SIZE = 800;
const PADDING = 0.06; // 6 % de margen por lado
const BG_TOLERANCE = 18; // diferencia máxima respecto al color de fondo para considerarlo fondo

const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
  img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
  img.src = url;
});

// Caja que contiene los píxeles que no son fondo. El fondo se toma de la esquina superior izquierda.
const contentBox = (data, w, h) => {
  const [br, bg, bb, ba] = [data[0], data[1], data[2], data[3]];
  const isBg = (i) => {
    const a = data[i + 3];
    if (a < 16) return true; // transparente
    if (ba < 16) return false; // el fondo es transparente y este píxel no
    return Math.abs(data[i] - br) <= BG_TOLERANCE && Math.abs(data[i + 1] - bg) <= BG_TOLERANCE && Math.abs(data[i + 2] - bb) <= BG_TOLERANCE;
  };
  let top = h, left = w, right = -1, bottom = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isBg((y * w + x) * 4)) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0) return { x: 0, y: 0, w, h }; // imagen vacía/uniforme: no recortar
  return { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
};

/** Devuelve un File WebP de 800×800 listo para subir. Si algo falla, devuelve el archivo original. */
export async function normalizeProductImage(file) {
  if (!file?.type?.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
  try {
    const img = await loadImage(file);
    const sw = img.naturalWidth, sh = img.naturalHeight;
    const src = document.createElement('canvas');
    src.width = sw; src.height = sh;
    const sctx = src.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(img, 0, 0);
    const box = contentBox(sctx.getImageData(0, 0, sw, sh).data, sw, sh);

    const out = document.createElement('canvas');
    out.width = SIZE; out.height = SIZE;
    const ctx = out.getContext('2d');
    const opaqueBg = sctx.getImageData(0, 0, 1, 1).data[3] >= 16;
    if (opaqueBg) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, SIZE, SIZE); }
    const inner = SIZE * (1 - PADDING * 2);
    const scale = Math.min(inner / box.w, inner / box.h);
    const dw = box.w * scale, dh = box.h * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, box.x, box.y, box.w, box.h, (SIZE - dw) / 2, (SIZE - dh) / 2, dw, dh);

    const blob = await new Promise((r) => out.toBlob(r, 'image/webp', 0.88));
    if (!blob) return file;
    const base = (file.name || 'producto').replace(/\.[^.]+$/, '');
    return new File([blob], `${base}.webp`, { type: 'image/webp' });
  } catch (e) {
    console.warn('No se pudo normalizar la imagen, se sube la original:', e);
    return file;
  }
}
