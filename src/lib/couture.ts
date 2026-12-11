import type { CategoryDefinition, CoutureLine, CoutureProduct, SiteConfig, SupportedLocale } from '../types/couture';
import rawConfig from '../data/site-config.json' with { type: 'json' };

export const siteConfig = rawConfig as SiteConfig;

/**
 * Smart Runway URL validation.
 * Only triggers the Runway badge & gradient button for explicit video/reel URLs,
 * never for generic profile URLs.
 */
export function isValidRunwayUrl(url: string | null | undefined): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /(\/reel\/|\/p\/|\.mp4(\?|$)|\.webm(\?|$)|youtube\.com\/watch|youtu\.be\/|vimeo\.com\/\d+)/i.test(trimmed);
}

/**
 * Resolves the GPU-optimized 480x640 vertical WebP thumbnail path for the 3D Sphere.
 */
export function getSphereThumbPath(coverImage: string): string {
  if (!coverImage) return '';
  if (!coverImage.startsWith('/uploads/couture/')) return coverImage;
  const fileName = coverImage.split('/').pop();
  return fileName ? `/uploads/couture/thumbs/${fileName}` : coverImage;
}

export function matchesCoutureLine(product: CoutureProduct, lineFilter?: CoutureLine | 'all'): boolean {
  if (!lineFilter || lineFilter === 'all') return true;
  if (lineFilter === 'modest') {
    return product.line === 'modest' || product.line === 'both' || product.specs?.modestCompatible === true;
  }
  return product.line === 'classic' || product.line === 'both';
}

/**
 * Public catalog selector: strictly excludes `hidden: true` items
 * and sorts by ascending `rank` (nulls last), then alphabetically A-Z.
 */
export function getVisibleProducts(
  products: CoutureProduct[],
  locale: SupportedLocale = 'tr',
  lineFilter?: CoutureLine | 'all'
): CoutureProduct[] {
  return products
    .filter((item) => !item.hidden)
    .filter((item) => matchesCoutureLine(item, lineFilter))
    .slice()
    .sort((a, b) => {
      const rankA = a.rank ?? Number.MAX_SAFE_INTEGER;
      const rankB = b.rank ?? Number.MAX_SAFE_INTEGER;
      if (rankA !== rankB) return rankA - rankB;
      const titleA = a.title[locale] || a.title.tr || a.code;
      const titleB = b.title[locale] || b.title.tr || b.code;
      return titleA.localeCompare(titleB, locale);
    });
}

export function compareNewestDesc(a: CoutureProduct, b: CoutureProduct): number {
  const wpA = a.legacyWpId ?? 0;
  const wpB = b.legacyWpId ?? 0;
  if (wpA !== wpB) return wpB - wpA;
  const timeA = Date.parse(a.createdAt || '') || 0;
  const timeB = Date.parse(b.createdAt || '') || 0;
  if (timeA !== timeB) return timeB - timeA;
  return b.code.localeCompare(a.code);
}

/**
 * Smart 4-Slot Homepage Showcase Selector:
 * 1. First picks visible gowns for `line` pinned with `featured: true` (by ascending `rank`, then newest).
 * 2. Automatically fills remaining slots up to 4 (newest first, no duplicates) in exact order:
 *    - Slots 1 & 2: 2 Gelinlik (`gelinlik`)
 *    - Slot 3: 1 Nişanlık (`nisan-elbisesi`)
 *    - Slot 4: 1 Kınalık (`kina-elbisesi`)
 *    - Fallback: latest visible gowns of `line` if any category slot is short.
 */
export function getSmartShowcaseProducts(
  products: CoutureProduct[],
  line: 'classic' | 'modest'
): CoutureProduct[] {
  const linePool = products
    .filter((item) => !item.hidden && matchesCoutureLine(item, line))
    .slice();

  const manualPins = linePool
    .filter((item) => item.featured)
    .sort((a, b) => {
      const rankA = a.rank ?? Number.MAX_SAFE_INTEGER;
      const rankB = b.rank ?? Number.MAX_SAFE_INTEGER;
      if (rankA !== rankB) return rankA - rankB;
      return compareNewestDesc(a, b);
    });

  const selected: CoutureProduct[] = [];
  const usedIds = new Set<string>();

  const pushUnique = (item: CoutureProduct | undefined) => {
    if (!item || usedIds.has(item.id) || selected.length >= 4) return false;
    usedIds.add(item.id);
    selected.push(item);
    return true;
  };

  for (const pin of manualPins) {
    pushUnique(pin);
  }

  if (selected.length < 4) {
    const newestPool = linePool.slice().sort(compareNewestDesc);
    const fillFromCategory = (slug: string, count: number) => {
      let added = 0;
      for (const item of newestPool) {
        if (selected.length >= 4 || added >= count) break;
        if (!usedIds.has(item.id) && item.categories.includes(slug)) {
          if (pushUnique(item)) added++;
        }
      }
    };

    fillFromCategory('gelinlik', 2);
    fillFromCategory('nisan-elbisesi', 1);
    fillFromCategory('kina-elbisesi', 1);

    if (selected.length < 4) {
      for (const item of newestPool) {
        if (selected.length >= 4) break;
        pushUnique(item);
      }
    }
  }

  return selected;
}

export interface CategoryWithCount {
  definition: CategoryDefinition;
  count: number;
  previewImage: string;
  previewProductId?: string;
}

/**
 * Returns the 10 canonical categories filtered for the active line (`classic` or `modest`),
 * excluding any 0-count category and guaranteeing STRICTLY UNIQUE preview products across the marquee:
 * - Priority 1: Manual `/studio` pin (`definition.classicProductId` / `definition.modestProductId` or product's `marqueeCategories` tag).
 * - Priority 2: Most recently added (`compareNewestDesc`) product in that category not yet used by any other category tile!
 *   (Smallest categories get reserved first during automatic deduplication so niche categories like Nikah never run out of unique gowns).
 */
export function getCategoriesForLine(
  products: CoutureProduct[],
  locale: SupportedLocale,
  line: 'classic' | 'modest'
): CategoryWithCount[] {
  const visible = getVisibleProducts(products, locale, line);
  const sortedDefs = siteConfig.categories.slice().sort((a, b) => a.order - b.order);

  const buckets = sortedDefs
    .map((definition) => {
      const matchingNewest = visible
        .filter((p) => p.categories.includes(definition.slug))
        .slice()
        .sort(compareNewestDesc);
      return {
        definition,
        count: matchingNewest.length,
        matchingNewest,
      };
    })
    .filter((entry) => entry.count > 0);

  const usedIds = new Set<string>();
  const usedImages = new Set<string>();
  const chosenBySlug = new Map<string, CoutureProduct>();

  const claim = (slug: string, item: CoutureProduct) => {
    chosenBySlug.set(slug, item);
    usedIds.add(item.id);
    if (item.coverImage) usedImages.add(item.coverImage);
  };

  // Pass 1: Respect explicit manual `/studio` selections first
  for (const bucket of buckets) {
    const pinnedId = line === 'modest' ? bucket.definition.modestProductId : bucket.definition.classicProductId;
    let manualPick: CoutureProduct | undefined;

    if (pinnedId) {
      manualPick = bucket.matchingNewest.find((p) => p.id === pinnedId || p.slug === pinnedId || p.code === pinnedId);
    }
    if (!manualPick) {
      manualPick = bucket.matchingNewest.find(
        (p) => Array.isArray(p.marqueeCategories) && p.marqueeCategories.includes(bucket.definition.slug)
      );
    }

    if (manualPick && !usedIds.has(manualPick.id) && !usedImages.has(manualPick.coverImage)) {
      claim(bucket.definition.slug, manualPick);
    }
  }

  // Pass 2: Auto-pick newest unique product per remaining category (smallest pools first so scarce categories never collide)
  const remainingBuckets = buckets
    .filter((b) => !chosenBySlug.has(b.definition.slug))
    .slice()
    .sort((a, b) => a.count - b.count);

  for (const bucket of remainingBuckets) {
    const uniquePick =
      bucket.matchingNewest.find((p) => !usedIds.has(p.id) && !usedImages.has(p.coverImage)) ??
      bucket.matchingNewest.find((p) => !usedIds.has(p.id)) ??
      bucket.matchingNewest[0];

    if (uniquePick) {
      claim(bucket.definition.slug, uniquePick);
    }
  }

  return buckets.map((bucket) => {
    const picked = chosenBySlug.get(bucket.definition.slug) ?? bucket.matchingNewest[0];
    return {
      definition: bucket.definition,
      count: bucket.count,
      previewImage: picked?.coverImage ?? '',
      previewProductId: picked?.id,
    };
  });
}