// Checks that every EPG file the app writes into playlists (ALLOWED_TVG_URLS in index.html)
// still exists, is XMLTV and covers today. open-epg.com renamed its files once without
// redirects; the offline tests cannot notice that.
// Usage: node scripts/check-epg-sources.js   (one download per file; the site allows 20 per day)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const urls = [...html.match(/const ALLOWED_TVG_URLS = new Set\(\[([\s\S]*?)\]\)/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');

async function check(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'IPTVPlaylistGen/1.0' }, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let body = Buffer.from(await res.arrayBuffer());
  if (body[0] === 0x1f && body[1] === 0x8b) body = zlib.gunzipSync(body);
  const xml = body.toString('utf8');
  const channels = (xml.match(/<channel\s/g) || []).length;
  if (channels < 50) throw new Error(`only ${channels} channels`);
  const lastDay = [...xml.matchAll(/<programme[^>]*\sstart="(\d{8})/g)].reduce((max, m) => (m[1] > max ? m[1] : max), '');
  if (lastDay < today) throw new Error(`guide ends on ${lastDay || 'no date'}`);
  return `${channels} channels, guide until ${lastDay}`;
}

(async () => {
  let failed = urls.length === 0;
  for (const url of urls) {
    try { console.log(`OK ${url}: ${await check(url)}`); } catch (error) {
      failed = true;
      console.error(`FAIL ${url}: ${error.message}`);
    }
  }
  process.exitCode = failed ? 1 : 0;
})();
