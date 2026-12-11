export interface HealthEnv {
  ASSETS?: Fetcher;
}

/**
 * Cloudflare Pages Function healthcheck endpoint.
 * Prepares `/functions/api/*` namespace for Phase 3 Studio CMS APIs.
 */
export const onRequestGet: PagesFunction<HealthEnv> = async () => {
  return new Response(
    JSON.stringify({
      ok: true,
      service: 'minalidya-couture-api',
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    }
  );
};
