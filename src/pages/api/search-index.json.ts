import type { APIRoute } from 'astro';
import rawCollection from '../../data/collection.json';
import { translateCoutureTerm, translateFabricList } from '../../i18n/couture-taxonomy';
import { getSphereThumbPath, getVisibleProducts, isValidRunwayUrl } from '../../lib/couture';
import type { CoutureProduct, SupportedLocale } from '../../types/couture';

export const prerender = true;

export interface SearchIndexItem {
  slug: string;
  code: string;
  title: Record<SupportedLocale, string>;
  line: 'classic' | 'modest' | 'both';
  modestCompatible: boolean;
  categories: string[];
  catLabels: Record<SupportedLocale, string>;
  fabric: Record<SupportedLocale, string>;
  silhouette: Record<SupportedLocale, string>;
  neckline: Record<SupportedLocale, string>;
  train: string;
  season: string;
  sizes: string[];
  colors: string[];
  customTags: string[];
  keywords: string[];
  thumb: string;
  hasVideo: boolean;
}

export const GET: APIRoute = () => {
  const visible = getVisibleProducts(rawCollection as CoutureProduct[], 'tr');

  const payload: SearchIndexItem[] = visible.map((p) => {
    const primaryCat = p.categories[0] ?? 'gelinlik';
    return {
      slug: p.slug,
      code: p.code,
      title: {
        tr: p.title.tr,
        en: p.title.en || p.title.tr,
        es: p.title.es || p.title.tr,
      },
      line: p.line,
      modestCompatible: p.line === 'modest' || p.line === 'both' || p.specs.modestCompatible === true,
      categories: p.categories,
      catLabels: {
        tr: p.categories.map((c) => translateCoutureTerm('category', c, 'tr')).join(' '),
        en: p.categories.map((c) => translateCoutureTerm('category', c, 'en')).join(' '),
        es: p.categories.map((c) => translateCoutureTerm('category', c, 'es')).join(' '),
      },
      fabric: {
        tr: translateFabricList(p.specs.fabric, 'tr'),
        en: translateFabricList(p.specs.fabric, 'en'),
        es: translateFabricList(p.specs.fabric, 'es'),
      },
      silhouette: {
        tr: translateCoutureTerm('silhouette', p.specs.silhouette, 'tr') || translateCoutureTerm('category', primaryCat, 'tr'),
        en: translateCoutureTerm('silhouette', p.specs.silhouette, 'en') || translateCoutureTerm('category', primaryCat, 'en'),
        es: translateCoutureTerm('silhouette', p.specs.silhouette, 'es') || translateCoutureTerm('category', primaryCat, 'es'),
      },
      neckline: {
        tr: translateCoutureTerm('neckline', p.specs.neckline, 'tr'),
        en: translateCoutureTerm('neckline', p.specs.neckline, 'en'),
        es: translateCoutureTerm('neckline', p.specs.neckline, 'es'),
      },
      train: p.specs.train || '',
      season: p.specs.season || '',
      sizes: p.specs.sizes || [],
      colors: p.specs.colors || [],
      customTags: p.specs.customTags || [],
      keywords: p.keywords || [],
      thumb: getSphereThumbPath(p.coverImage),
      hasVideo: isValidRunwayUrl(p.videoUrl),
    };
  });

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
