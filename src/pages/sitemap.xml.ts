import type { APIRoute } from 'astro';
import rawCollection from '../data/collection.json';
import { LOCALE_META, SUPPORTED_LOCALES, getGalleryPath, getLocalizedPath, getProductPath } from '../i18n/ui';
import { siteConfig } from '../lib/couture';
import type { CoutureProduct, SupportedLocale } from '../types/couture';

export const prerender = true;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface SitemapCluster {
  urls: Record<SupportedLocale, string>;
  lastmod?: string;
  changefreq: 'weekly' | 'monthly';
  priority: string;
  image?: {
    loc: string;
    title: string;
  };
}

export const GET: APIRoute = () => {
  const domain = siteConfig.brand.domain.replace(/\/$/, '');
  const products = (rawCollection as CoutureProduct[]).filter((p) => !p.hidden);
  const buildDate = new Date().toISOString().split('T')[0]!;

  const clusters: SitemapCluster[] = [
    {
      urls: {
        tr: `${domain}${getLocalizedPath('tr', '/')}`,
        en: `${domain}${getLocalizedPath('en', '/')}`,
        es: `${domain}${getLocalizedPath('es', '/')}`,
      },
      lastmod: buildDate,
      changefreq: 'weekly',
      priority: '1.0',
      image: {
        loc: `${domain}${siteConfig.seo.ogImage}`,
        title: siteConfig.brand.name,
      },
    },
    {
      urls: {
        tr: `${domain}${getGalleryPath('tr')}`,
        en: `${domain}${getGalleryPath('en')}`,
        es: `${domain}${getGalleryPath('es')}`,
      },
      lastmod: buildDate,
      changefreq: 'weekly',
      priority: '0.9',
      image: {
        loc: `${domain}${siteConfig.seo.ogImage}`,
        title: `${siteConfig.brand.name} Collection`,
      },
    },
  ];

  for (const product of products) {
    const parsedDate = product.createdAt ? new Date(product.createdAt) : null;
    const lastmod =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString().split('T')[0]!
        : buildDate;

    clusters.push({
      urls: {
        tr: `${domain}${getProductPath('tr', product.slug)}`,
        en: `${domain}${getProductPath('en', product.slug)}`,
        es: `${domain}${getProductPath('es', product.slug)}`,
      },
      lastmod,
      changefreq: 'monthly',
      priority: product.featured ? '0.85' : '0.75',
      image: product.coverImage
        ? {
            loc: `${domain}${product.coverImage}`,
            title: product.title.tr || product.title.en || siteConfig.brand.name,
          }
        : undefined,
    });
  }

  const urlEntries: string[] = [];

  for (const cluster of clusters) {
    for (const loc of SUPPORTED_LOCALES) {
      const currentUrl = cluster.urls[loc];
      const alternateLinks = SUPPORTED_LOCALES.map(
        (altLoc) =>
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(LOCALE_META[altLoc].hreflang)}" href="${escapeXml(cluster.urls[altLoc])}" />`
      ).join('\n');
      const xDefaultLink = `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(cluster.urls.tr)}" />`;

      const imageNode = cluster.image
        ? `\n    <image:image>\n      <image:loc>${escapeXml(cluster.image.loc)}</image:loc>\n      <image:title>${escapeXml(cluster.image.title)}</image:title>\n    </image:image>`
        : '';

      urlEntries.push(`  <url>
    <loc>${escapeXml(currentUrl)}</loc>
${alternateLinks}
${xDefaultLink}${cluster.lastmod ? `\n    <lastmod>${escapeXml(cluster.lastmod)}</lastmod>` : ''}
    <changefreq>${cluster.changefreq}</changefreq>
    <priority>${cluster.priority}</priority>${imageNode}
  </url>`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:xhtml="http://www.w3.org/1999/xhtml"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
>
${urlEntries.join('\n')}
</urlset>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};