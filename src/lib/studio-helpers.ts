import { COUTURE_TAXONOMY, translateCoutureTerm } from '../i18n/couture-taxonomy';
import type { AttributePoolConfig, ColorSwatch, CoutureProduct } from '../types/couture';

export const DEFAULT_COLOR_SWATCHES: ColorSwatch[] = [
  { name: 'Fildişi / Ivory', hex: '#F7F3E9' },
  { name: 'Kırık Beyaz / Off-White', hex: '#FAF8F5' },
  { name: 'Şampanya', hex: '#C5A880' },
  { name: 'Ekru', hex: '#EFE7D6' },
  { name: 'Pudra', hex: '#E8C7C8' },
  { name: 'Gold', hex: '#D4AF37' },
  { name: 'Gümüş', hex: '#C0C4C8' },
  { name: 'Bordo', hex: '#6E1423' },
  { name: 'Zümrüt', hex: '#1B5E43' },
  { name: 'Siyah', hex: '#0D0D0D' },
];

export const DEFAULT_SIZES: string[] = ['34', '36', '38', '40', '42', '44', '46', '48', '50', 'S', 'M', 'L', 'XL'];

export function slugifyTr(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Inspects all existing `ML-XXX` codes in `collection.json` (including `hidden: true` drafts)
 * and computes the next sequential zero-padded `ML-XXX` serial code (e.g. `ML-310`).
 */
export function computeNextModelCode(products: CoutureProduct[]): string {
  let maxNum = products.length;
  for (const p of products) {
    const m = p.code.trim().match(/^ML-(\d+)$/i);
    if (m?.[1]) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `ML-${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Returns ONLY `/uploads/couture/<file>` filenames referenced by `target`
 * that have ZERO references across `remainingProducts`.
 */
export function findOrphanMediaFiles(
  target: CoutureProduct,
  remainingProducts: CoutureProduct[]
): string[] {
  const extractFile = (url?: string): string | null => {
    if (!url || !url.startsWith('/uploads/couture/')) return null;
    const base = url.split('/').pop();
    return base || null;
  };

  const stillReferenced = new Set<string>();
  for (const item of remainingProducts) {
    const c = extractFile(item.coverImage);
    if (c) stillReferenced.add(c);
    for (const g of item.gallery) {
      const f = extractFile(g);
      if (f) stillReferenced.add(f);
    }
  }

  const candidateSet = new Set<string>();
  const tc = extractFile(target.coverImage);
  if (tc) candidateSet.add(tc);
  for (const g of target.gallery) {
    const tg = extractFile(g);
    if (tg) candidateSet.add(tg);
  }

  return Array.from(candidateSet).filter((name) => !stillReferenced.has(name));
}

export async function optimizeCoutureImage(
  file: File,
  code: string,
  titleOrSlug: string,
  seq: number
): Promise<{ fileName: string; fullBase64: string; thumbBase64: string }> {
  const bitmap = await createImageBitmap(file);
  const srcW = bitmap.width;
  const srcH = bitmap.height;

  // 1. Full vertical editorial plate: max 1800px height (sRGB WebP quality 0.86)
  const scaleFull = Math.min(1, 1800 / Math.max(srcH, 1));
  const fullW = Math.max(1, Math.round(srcW * scaleFull));
  const fullH = Math.max(1, Math.round(srcH * scaleFull));
  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = fullW;
  fullCanvas.height = fullH;
  const fullCtx = fullCanvas.getContext('2d');
  if (!fullCtx) throw new Error('Canvas 2D unsupported');
  fullCtx.fillStyle = '#FAF8F5';
  fullCtx.fillRect(0, 0, fullW, fullH);
  fullCtx.drawImage(bitmap, 0, 0, fullW, fullH);
  const fullBase64 = fullCanvas.toDataURL('image/webp', 0.86);

  // 2. Vertical 3:4 480x640 GPU sphere thumbnail (top-aligned crop to protect crowns & bodices)
  const thumbW = 480;
  const thumbH = 640;
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = thumbW;
  thumbCanvas.height = thumbH;
  const thumbCtx = thumbCanvas.getContext('2d');
  if (!thumbCtx) throw new Error('Canvas 2D unsupported');
  thumbCtx.fillStyle = '#FAF8F5';
  thumbCtx.fillRect(0, 0, thumbW, thumbH);

  const srcRatio = srcW / Math.max(srcH, 1);
  const dstRatio = thumbW / thumbH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > dstRatio) {
    sw = srcH * dstRatio;
    sx = (srcW - sw) * 0.5;
  } else {
    sh = srcW / dstRatio;
    sy = 0;
  }
  thumbCtx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, thumbW, thumbH);
  const thumbBase64 = thumbCanvas.toDataURL('image/webp', 0.84);
  bitmap.close();

  const cleanCode = slugifyTr(code || 'ml');
  const cleanTitle = slugifyTr(titleOrSlug || 'couture');
  const fileName = `${cleanCode}-${cleanTitle}-${String(seq).padStart(2, '0')}.webp`;
  return { fileName, fullBase64, thumbBase64 };
}

export interface AggregatedAttributePools {
  silhouettes: Array<{ key: string; label: string }>;
  fabrics: Array<{ key: string; label: string }>;
  necklines: Array<{ key: string; label: string }>;
  sleeves: Array<{ key: string; label: string }>;
  trains: string[];
  seasons: string[];
  sizes: string[];
  colors: ColorSwatch[];
}

export function aggregateAttributePools(
  collection: CoutureProduct[],
  poolConfig?: AttributePoolConfig
): AggregatedAttributePools {
  const mergeDictGroup = (
    group: 'silhouette' | 'fabric' | 'neckline' | 'sleeve',
    extraKeys: Array<string | undefined>
  ) => {
    const map = new Map<string, string>();
    for (const [k, v] of Object.entries(COUTURE_TAXONOMY[group])) {
      map.set(k, v.tr);
    }
    for (const raw of extraKeys) {
      if (!raw) continue;
      for (const token of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
        if (!map.has(token)) {
          map.set(token, translateCoutureTerm(group, token, 'tr') || token);
        }
      }
    }
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  };

  const trainSet = new Set<string>(poolConfig?.trains ?? ['Şapel Kuyruk', 'Katedral Kuyruk', 'Demonte Kuyruk', 'Yere Sıfır']);
  const seasonSet = new Set<string>(poolConfig?.seasons ?? ['2026', '2027']);
  const sizeSet = new Set<string>(poolConfig?.sizes ?? DEFAULT_SIZES);

  const colorMap = new Map<string, ColorSwatch>();
  for (const sw of DEFAULT_COLOR_SWATCHES) colorMap.set(sw.name.toLowerCase(), sw);
  for (const sw of poolConfig?.colors ?? []) colorMap.set(sw.name.toLowerCase(), sw);

  for (const item of collection) {
    if (item.specs.train) trainSet.add(item.specs.train);
    if (item.specs.season) seasonSet.add(item.specs.season);
    for (const s of item.specs.sizes ?? []) {
      if (s.trim()) sizeSet.add(s.trim());
    }
    for (const c of item.specs.colors ?? []) {
      const k = c.trim().toLowerCase();
      if (k && !colorMap.has(k)) {
        colorMap.set(k, { name: c.trim(), hex: '#C5A880' });
      }
    }
  }

  return {
    silhouettes: mergeDictGroup('silhouette', [
      ...collection.map((p) => p.specs.silhouette),
      ...(poolConfig?.silhouettes ?? []),
    ]),
    fabrics: mergeDictGroup('fabric', [
      ...collection.map((p) => p.specs.fabric),
      ...(poolConfig?.fabrics ?? []),
    ]),
    necklines: mergeDictGroup('neckline', [
      ...collection.map((p) => p.specs.neckline),
      ...(poolConfig?.necklines ?? []),
    ]),
    sleeves: mergeDictGroup('sleeve', [
      ...collection.map((p) => p.specs.sleeve),
      ...(poolConfig?.sleeves ?? []),
    ]),
    trains: Array.from(trainSet).filter(Boolean),
    seasons: Array.from(seasonSet).filter(Boolean),
    sizes: Array.from(sizeSet).filter(Boolean),
    colors: Array.from(colorMap.values()),
  };
}
