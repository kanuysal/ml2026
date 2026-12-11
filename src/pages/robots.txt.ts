import type { APIRoute } from 'astro';
import { siteConfig } from '../lib/couture';

export const prerender = true;

export const GET: APIRoute = () => {
  const domain = siteConfig.brand.domain.replace(/\/$/, '');
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /studio',
    'Disallow: /studio/',
    'Disallow: /studyo',
    'Disallow: /studyo/',
    'Disallow: /api/',
    '',
    `Sitemap: ${domain}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};