/**
 * Cloudflare Pages Function: /epg-proxy?url=<encoded-url>
 *
 * Proxies EPG XML files from open-epg.com (which lacks CORS headers) so the
 * app can read them from the web, Android (https://localhost) and desktop (file://).
 * Only URLs matching the known open-epg.com XML pattern are allowed.
 */

// The guides are rebuilt about twice a day and open-epg.com allows 20 downloads per file per day
const CACHE_SECONDS = 6 * 3600

const ALLOWED_PATTERN = /^https:\/\/www\.open-epg\.com\/files\/[a-z0-9_-]+\.xml(?:\.gz)?$/i

function reply(body, status, extraHeaders = {}) {
  return new Response(body, {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': 'text/plain; charset=utf-8',
      ...extraHeaders,
    },
  })
}

export async function onRequest({ request }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return reply('Method Not Allowed', 405)

  const target = new URL(request.url).searchParams.get('url')
  if (!target || !ALLOWED_PATTERN.test(target)) return reply('Forbidden', 403)

  let upstream
  try {
    upstream = await fetch(target, {
      headers: { 'User-Agent': 'IPTVPlaylistGen/1.0', 'Accept': 'application/xml,text/xml,*/*' },
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': CACHE_SECONDS, '400-499': 300, '500-599': 0 } },
    })
  } catch {
    return reply('Bad Gateway', 502)
  }
  if (!upstream.ok) return reply(`Upstream HTTP ${upstream.status}`, upstream.status === 404 ? 404 : 502)

  // Gzipped files are passed through as they are; the app unpacks them while streaming
  return reply(request.method === 'HEAD' ? null : upstream.body, 200, {
    'Content-Type': target.toLowerCase().endsWith('.gz') ? 'application/gzip' : 'application/xml',
    'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
  })
}
