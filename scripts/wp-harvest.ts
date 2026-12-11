import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { normalizeCategoryList, normalizeCoutureTerm, normalizeTurkishToken } from '../src/i18n/couture-taxonomy.ts';
import { isValidRunwayUrl } from '../src/lib/couture.ts';
import type { CoutureLine, CoutureProduct, CoutureSpecs } from '../src/types/couture.ts';

interface WcCategory {
  id: number;
  name: string;
  slug: string;
}

interface WcTag {
  id: number;
  name: string;
  slug: string;
}

interface WcAttribute {
  id: number;
  name: string;
  slug: string;
  options: string[];
}

interface WcImage {
  id: number;
  src: string;
  alt?: string;
}

interface WcMeta {
  id: number;
  key: string;
  value: unknown;
}

interface WcProduct {
  id: number;
  name: string;
  slug: string;
  status: string;
  catalog_visibility?: string;
  featured: boolean;
  menu_order: number;
  sku: string;
  description: string;
  short_description: string;
  date_created_gmt?: string;
  date_created?: string;
  external_url?: string;
  categories: WcCategory[];
  tags: WcTag[];
  attributes: WcAttribute[];
  images: WcImage[];
  meta_data: WcMeta[];
}

interface LegacyProduct {
  id: number;
  title?: Record<string, string>;
  shortDescription?: Record<string, string>;
  description?: Record<string, string>;
}

const ROOT_DIR = process.cwd();
const ENV_PATH = path.join(ROOT_DIR, '.env');
const OUTPUT_JSON = path.join(ROOT_DIR, 'src', 'data', 'collection.json');
const UPLOAD_DIR = path.join(ROOT_DIR, 'public', 'uploads', 'couture');
const LEGACY_PRODUCTS_PATH = path.join(ROOT_DIR, 'REFERANSLAR', 'Elite Couture', 'src', 'data', 'products.json');

const DEFAULT_WHATSAPP = '905421131641';
const IMAGE_CONCURRENCY = 3;
const MAX_RETRIES = 3;

sharp.concurrency(1);

function loadEnv(): { baseUrl: string; consumerKey: string; consumerSecret: string } {
  if (fs.existsSync(ENV_PATH) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(ENV_PATH);
  }
  const baseUrl = (process.env.WP_BASE_URL ?? '').replace(/\/+$/, '');
  const consumerKey = process.env.WC_CONSUMER_KEY ?? '';
  const consumerSecret = process.env.WC_CONSUMER_SECRET ?? '';

  if (!baseUrl || !consumerKey || !consumerSecret) {
    throw new Error('Missing WP_BASE_URL, WC_CONSUMER_KEY, or WC_CONSUMER_SECRET in .env');
  }
  return { baseUrl, consumerKey, consumerSecret };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#0?39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&rsquo;|&lsquo;|&#8217;|&#8216;/gi, "'")
    .replace(/&ldquo;|&rdquo;|&#8220;|&#8221;/gi, '"')
    .replace(/&ndash;|&#8211;/gi, '–')
    .replace(/&mdash;|&#8212;/gi, '—')
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCharCode(Number(dec)));
}

function coerceText(raw: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'children' in item && Array.isArray((item as { children?: unknown[] }).children)) {
          return ((item as { children: Array<{ text?: string }> }).children)
            .map((c) => c?.text ?? '')
            .join('');
        }
        return '';
      })
      .join(' ');
  }
  return String(raw);
}

function cleanPlainText(raw: unknown): string {
  const str = coerceText(raw);
  if (!str) return '';
  const withoutTags = str.replace(/<[^>]*>/g, ' ');
  return decodeHtmlEntities(withoutTags)
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

function sanitizeSlug(raw: string, fallbackId: number): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || `ml-${fallbackId}`;
}

function loadLegacyTranslations(): Map<number, LegacyProduct> {
  const map = new Map<number, LegacyProduct>();
  if (!fs.existsSync(LEGACY_PRODUCTS_PATH)) return map;
  try {
    const raw = fs.readFileSync(LEGACY_PRODUCTS_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as LegacyProduct[];
    for (const item of parsed) {
      if (typeof item.id === 'number') {
        map.set(item.id, item);
      }
    }
  } catch {
    // Optional enrichment only; ignore if unavailable
  }
  return map;
}

function getAttrOptions(product: WcProduct, slugOrName: string): string[] {
  const target = normalizeTurkishToken(slugOrName);
  const found = product.attributes.find((attr) => {
    const slugNorm = normalizeTurkishToken(attr.slug.replace(/^pa_/, ''));
    const nameNorm = normalizeTurkishToken(attr.name);
    return slugNorm === target || nameNorm === target || slugNorm.includes(target) || nameNorm.includes(target);
  });
  return found?.options?.map((o) => cleanPlainText(o)).filter(Boolean) ?? [];
}

function detectCoutureLine(product: WcProduct, categorySlugs: string[]): CoutureLine {
  const hasModestCat = categorySlugs.some((c) => c.startsWith('tesettur-'));
  const hasClassicCat = categorySlugs.some((c) => !c.startsWith('tesettur-'));
  const modestAttr = getAttrOptions(product, 'tesettur uyumu').map(normalizeTurkishToken);

  const supportsModest =
    hasModestCat || modestAttr.some((v) => v === 'evet' || v.includes('evet'));
  const supportsClassic =
    hasClassicCat || modestAttr.some((v) => v === 'hayir' || v.includes('hayir'));

  if (supportsModest && supportsClassic) return 'both';
  if (supportsModest) return 'modest';
  return 'classic';
}

function extractRunwayVideoUrl(product: WcProduct): string | null {
  const candidates: string[] = [];

  if (product.external_url) {
    candidates.push(product.external_url);
  }

  for (const meta of product.meta_data ?? []) {
    if (typeof meta.value === 'string' && meta.value.includes('http')) {
      candidates.push(meta.value);
    } else if (meta.value && typeof meta.value === 'object') {
      const serialized = JSON.stringify(meta.value);
      if (serialized.includes('http')) {
        candidates.push(serialized);
      }
    }
  }

  if (product.description) candidates.push(product.description);
  if (product.short_description) candidates.push(product.short_description);

  const urlRegex = /https?:\/\/[^\s"'<>\\)]+/gi;
  for (const chunk of candidates) {
    const matches = chunk.match(urlRegex);
    if (!matches) continue;
    for (const url of matches) {
      if (isValidRunwayUrl(url)) {
        return url;
      }
    }
  }

  return null;
}

function extractSpecs(product: WcProduct, line: CoutureLine): CoutureSpecs {
  const silhouetteRaw = getAttrOptions(product, 'etek kesimi')[0];
  const fabricOpts = getAttrOptions(product, 'kumas');
  const necklineRaw = getAttrOptions(product, 'yaka')[0];
  const sleeveRaw = getAttrOptions(product, 'kol')[0];
  const multiUseOpts = getAttrOptions(product, 'coklu kullanim');
  const statusOpts = getAttrOptions(product, 'durum');
  const rentalOpts = getAttrOptions(product, 'satilik kiralama');
  const colorOpts = getAttrOptions(product, 'renk');
  const sizeOpts = getAttrOptions(product, 'beden');

  const customTags = Array.from(
    new Set([
      ...(product.tags ?? []).map((t) => cleanPlainText(t.name)).filter(Boolean),
      ...multiUseOpts.filter((v) => normalizeTurkishToken(v) !== 'hayir'),
      ...statusOpts,
      ...rentalOpts,
      ...colorOpts,
      ...(sizeOpts.length ? [`Beden: ${sizeOpts.join(', ')}`] : []),
    ])
  );

  const specs: CoutureSpecs = {
    modestCompatible: line === 'modest' || line === 'both',
  };
  if (silhouetteRaw) specs.silhouette = normalizeCoutureTerm('silhouette', silhouetteRaw);
  if (fabricOpts.length > 0) {
    const normalizedFabrics = Array.from(
      new Set(
        fabricOpts
          .flatMap((entry) => entry.split(','))
          .map((item) => normalizeCoutureTerm('fabric', item.trim()))
          .filter(Boolean)
      )
    );
    specs.fabric = normalizedFabrics.join(', ');
  }
  if (necklineRaw) specs.neckline = normalizeCoutureTerm('neckline', necklineRaw);
  if (sleeveRaw) specs.sleeve = normalizeCoutureTerm('sleeve', sleeveRaw);
  if (product.sku && /^ML26/i.test(product.sku)) specs.season = '2026';
  if (customTags.length > 0) specs.customTags = customTags;

  return specs;
}

async function fetchJsonWithRetry(url: string, headers: Record<string, string>): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, { headers });
      if (response.ok) return response;
      if (response.status >= 500 || response.status === 429) {
        await new Promise((r) => setTimeout(r, attempt * 800));
        continue;
      }
      throw new Error(`HTTP ${response.status} ${response.statusText} for ${url}`);
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, attempt * 800));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function fetchAllProducts(baseUrl: string, key: string, secret: string): Promise<WcProduct[]> {
  const auth = Buffer.from(`${key}:${secret}`).toString('base64');
  const headers = {
    Authorization: `Basic ${auth}`,
    Accept: 'application/json',
    'User-Agent': 'MinaLidyaHarvester/2.0',
  };

  const all: WcProduct[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const endpoint = `${baseUrl}/wp-json/wc/v3/products?per_page=100&page=${page}`;
    const res = await fetchJsonWithRetry(endpoint, headers);
    const totalHeader = res.headers.get('x-wp-totalpages');
    if (totalHeader) {
      totalPages = Math.max(totalPages, Number.parseInt(totalHeader, 10) || 1);
    }

    const batch = (await res.json()) as WcProduct[];
    if (!Array.isArray(batch) || batch.length === 0) break;

    all.push(...batch);
    console.log(`Fetched WC page ${page}/${totalPages} (${batch.length} products, cumulative ${all.length})`);
    page++;
  }

  return all;
}

async function downloadAndConvertImage(srcUrl: string, targetFile: string): Promise<{ ok: boolean; reason?: string }> {
  if (fs.existsSync(targetFile) && fs.statSync(targetFile).size > 512) {
    return { ok: true };
  }

  let lastReason = 'unknown';
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(srcUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) {
        lastReason = `HTTP ${res.status} ${res.statusText}`;
        if (attempt < MAX_RETRIES) {
          await new Promise((r) => setTimeout(r, attempt * 700));
          continue;
        }
        return { ok: false, reason: lastReason };
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      await sharp(buffer)
        .rotate()
        .resize({
          width: 1200,
          height: 1600,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toFile(targetFile);

      return { ok: true };
    } catch (err) {
      lastReason = err instanceof Error ? err.message : String(err);
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, attempt * 700));
      }
    }
  }
  return { ok: false, reason: lastReason };
}

async function runPool<T>(items: T[], concurrency: number, worker: (item: T) => Promise<void>): Promise<void> {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const current = items[cursor++];
      if (current !== undefined) {
        await worker(current);
      }
    }
  });
  await Promise.all(workers);
}

async function main() {
  const skipImages = process.argv.includes('--skip-images');
  const { baseUrl, consumerKey, consumerSecret } = loadEnv();
  const legacyTranslations = loadLegacyTranslations();

  fs.mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  console.log(`Starting WooCommerce harvest from ${baseUrl}...`);
  const wcProducts = await fetchAllProducts(baseUrl, consumerKey, consumerSecret);
  console.log(`Total WooCommerce products fetched: ${wcProducts.length}`);

  interface ImageJob {
    srcUrl: string;
    diskPath: string;
    publicPath: string;
    productSlug: string;
    index: number;
  }

  const usedSlugs = new Set<string>();
  const imageJobs: ImageJob[] = [];
  const productImagesMap = new Map<number, string[]>();

  const normalizedDrafts = wcProducts.map((wp, idx) => {
    let slug = sanitizeSlug(wp.slug, wp.id);
    if (usedSlugs.has(slug)) {
      slug = `${slug}-${wp.id}`;
    }
    usedSlugs.add(slug);

    const rawCategorySlugs = Array.from(
      new Set((wp.categories ?? []).map((c) => c.slug).filter(Boolean))
    );
    const line = detectCoutureLine(wp, rawCategorySlugs);
    const categorySlugs = normalizeCategoryList(rawCategorySlugs);
    const legacy = legacyTranslations.get(wp.id);

    const trTitle = cleanPlainText(wp.name) || `Model ${wp.id}`;
    const enTitle = cleanPlainText(legacy?.title?.en) || trTitle;
    const esTitle = cleanPlainText(legacy?.title?.es) || enTitle;

    const trNote =
      cleanPlainText(wp.short_description) ||
      cleanPlainText(wp.description) ||
      `${trTitle} — Mina Lidya Haute Couture.`;
    const enNote =
      cleanPlainText(legacy?.shortDescription?.en) ||
      cleanPlainText(legacy?.description?.en) ||
      trNote;
    const esNote =
      cleanPlainText(legacy?.shortDescription?.es) ||
      cleanPlainText(legacy?.description?.es) ||
      enNote;

    const code = wp.sku?.trim()
      ? wp.sku.trim().toUpperCase()
      : `ML-${String(idx + 1).padStart(3, '0')}`;

    const rawImages = (wp.images ?? []).filter((img) => Boolean(img.src));
    const gallerySlots: string[] = [];
    rawImages.forEach((img, imgIdx) => {
      const fileName = `${slug}-${String(imgIdx + 1).padStart(2, '0')}.webp`;
      const diskPath = path.join(UPLOAD_DIR, fileName);
      const publicPath = `/uploads/couture/${fileName}`;
      gallerySlots.push(publicPath);
      imageJobs.push({
        srcUrl: img.src,
        diskPath,
        publicPath,
        productSlug: slug,
        index: imgIdx,
      });
    });

    productImagesMap.set(wp.id, gallerySlots);

    const hidden =
      wp.status !== 'publish' || wp.catalog_visibility === 'hidden';

    const product: CoutureProduct = {
      id: slug,
      code,
      slug,
      line,
      categories: categorySlugs,
      featured: Boolean(wp.featured),
      rank: typeof wp.menu_order === 'number' && wp.menu_order > 0 ? wp.menu_order : null,
      hidden,
      title: {
        tr: trTitle,
        en: enTitle,
        es: esTitle,
      },
      editorialNote: {
        tr: trNote,
        en: enNote,
        es: esNote,
      },
      specs: extractSpecs(wp, line),
      coverImage: gallerySlots[0] ?? '/uploads/couture/placeholder.webp',
      gallery: gallerySlots,
      videoUrl: extractRunwayVideoUrl(wp),
      whatsappPhone: DEFAULT_WHATSAPP,
      legacyWpId: wp.id,
      createdAt: wp.date_created_gmt
        ? `${wp.date_created_gmt}Z`
        : wp.date_created ?? new Date().toISOString(),
    };

    return product;
  });

  let downloadedCount = 0;
  let failedCount = 0;
  const failedPublicPaths = new Set<string>();

  if (!skipImages && imageJobs.length > 0) {
    console.log(`Optimizing ${imageJobs.length} couture images to vertical WebP (concurrency=${IMAGE_CONCURRENCY})...`);
    let processed = 0;
    await runPool(imageJobs, IMAGE_CONCURRENCY, async (job) => {
      const result = await downloadAndConvertImage(job.srcUrl, job.diskPath);
      processed++;
      if (result.ok) {
        downloadedCount++;
      } else {
        failedCount++;
        failedPublicPaths.add(job.publicPath);
        console.warn(`Failed image: ${job.srcUrl} (${result.reason ?? 'unknown'})`);
      }
      if (processed % 100 === 0 || processed === imageJobs.length) {
        console.log(`Image progress: ${processed}/${imageJobs.length} (ok=${downloadedCount}, failed=${failedCount})`);
      }
    });
  }

  const finalCollection = normalizedDrafts.map((product) => {
    const validGallery = product.gallery.filter((p) => !failedPublicPaths.has(p));
    return {
      ...product,
      coverImage: validGallery[0] ?? '',
      gallery: validGallery,
    };
  });

  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(finalCollection, null, 2), 'utf-8');

  const stats = {
    total: finalCollection.length,
    visible: finalCollection.filter((p) => !p.hidden).length,
    hidden: finalCollection.filter((p) => p.hidden).length,
    classic: finalCollection.filter((p) => p.line === 'classic').length,
    modest: finalCollection.filter((p) => p.line === 'modest').length,
    both: finalCollection.filter((p) => p.line === 'both').length,
    featured: finalCollection.filter((p) => p.featured).length,
    withVideo: finalCollection.filter((p) => Boolean(p.videoUrl)).length,
    imagesOptimized: downloadedCount,
    imagesFailed: failedCount,
  };

  console.log('Harvest complete:', JSON.stringify(stats, null, 2));
}

main().catch((error) => {
  console.error('Harvest failed:', error);
  process.exit(1);
});
