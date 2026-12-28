const SPANISH_COUNTRIES = new Set([
  'ES', // Spain
  'AR', // Argentina
  'BO', // Bolivia
  'CL', // Chile
  'CO', // Colombia
  'CR', // Costa Rica
  'CU', // Cuba
  'DO', // Dominican Republic
  'EC', // Ecuador
  'SV', // El Salvador
  'GT', // Guatemala
  'HN', // Honduras
  'MX', // Mexico
  'NI', // Nicaragua
  'PA', // Panama
  'PY', // Paraguay
  'PE', // Peru
  'PR', // Puerto Rico
  'UY', // Uruguay
  'VE', // Venezuela
  'GQ', // Equatorial Guinea
]);

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|twitterbot|linkedinbot|telegrambot|pinterest|lighthouse|pagespeed/i;

function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return null;
}

function redirectWithNoStore(targetUrl: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: targetUrl,
      'Cache-Control': 'private, no-store, max-age=0',
      Vary: 'CF-IPCountry, Cookie',
    },
  });
}

export const onRequest: PagesFunction = async (context) => {
  const { request } = context;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return context.next();
  }

  const url = new URL(request.url);
  if (url.pathname !== '/' && url.pathname !== '/index.html') {
    return context.next();
  }

  const ua = request.headers.get('User-Agent') || '';
  if (BOT_UA_PATTERN.test(ua)) {
    return context.next();
  }

  // Respect explicit manual language choice first
  const manualPref = readCookie(request.headers.get('Cookie'), 'ml_lang_pref');
  if (manualPref === 'tr') {
    return context.next();
  }
  if (manualPref === 'es') {
    return redirectWithNoStore(`${url.origin}/es${url.search}`);
  }
  if (manualPref === 'en') {
    return redirectWithNoStore(`${url.origin}/en${url.search}`);
  }

  // Automatic Geo-IP routing via Cloudflare IP Country
  const cfCountry =
    (request.cf as { country?: string } | undefined)?.country ||
    request.headers.get('CF-IPCountry') ||
    '';
  const country = cfCountry.trim().toUpperCase();

  if (!country || country === 'XX' || country === 'T1' || country === 'TR') {
    return context.next();
  }

  if (SPANISH_COUNTRIES.has(country)) {
    return redirectWithNoStore(`${url.origin}/es${url.search}`);
  }

  return redirectWithNoStore(`${url.origin}/en${url.search}`);
};
