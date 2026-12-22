// Autodetect regression test in a real browser (Chromium via Playwright).
// Imports tests/fixtures/autodetect/playlist.m3u through the app's own import, serves the fixture
// EPG files instead of open-epg.com (all other network is blocked), runs Autodetekcia and compares
// every row with tests/fixtures/autodetect/expected.json. Then checks the channel library:
// saved mappings per country, backup restore, stream filter, row selection, M3U/XSPF import and
// export, and full browser storage.
// Usage: npm run verify:browser   (skips with exit 0 when Playwright is not installed)
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

let chromium;
try { ({ chromium } = require('playwright')); } catch {
  console.log('SKIP verify:browser — Playwright is not installed (npm i -D playwright && npx playwright install chromium)');
  process.exit(0);
}

const root = path.resolve(__dirname, '..');
const fixtures = path.join(root, 'tests/fixtures/autodetect');
const expected = JSON.parse(fs.readFileSync(path.join(fixtures, 'expected.json'), 'utf8'));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let failed = false;
const ok = (m) => console.log(`OK ${m}`);
const fail = (m) => { failed = true; console.error(`FAIL ${m}`); };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let file = path.join(root, decodeURIComponent(url.pathname));
  if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const check = (condition, message, got) => (condition ? ok(message) : fail(`${message} (got ${JSON.stringify(got)})`));

async function verifyLibrary(context, origin, errors) {
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  const store = (key = 'iptv-channels') => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key);
  // Start the app with the given localStorage content
  const open = async (data) => {
    await page.goto(origin + '/');
    await page.evaluate((entries) => {
      localStorage.clear();
      for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value));
    }, Object.entries(data));
    await page.reload();
    await page.waitForSelector('#app[data-v-app]');
  };
  const channel = (id, name, extra = {}) => ({ id, name, tvg_id: '', tvg_name: '', tvg_logo: '', tvg_url: '', group_title: '', url: `https://stream.test/${id}`, is_active: true, ...extra });

  // Saved mappings: per country, and with the ids of the current EPG file
  await open({
    'iptv-channels': [channel('cz', 'Nova Sport 5', { tvg_id: 'NovaSport5.cz' }), channel('sk', 'Markíza Klasik'), channel('old', 'JOJ', { tvg_id: 'JOJ HD.sk', tvg_url: 'https://www.open-epg.com/files/slovakia1.xml' })],
    'iptv-confirmed-mappings': {
      'nova sport 5': { tvg_id: 'NovaSport5.sk', tvg_name: 'Nova Sport 5.sk', tvg_url: 'https://www.open-epg.com/files/slovakia.xml.gz' },
      'markiza klasik': { tvg_id: 'Markíza Klasik.sk', tvg_name: 'Moja Klasik', tvg_url: '' },
    },
  });
  await page.click('.tool-btn-primary');
  await page.waitForFunction(() => document.querySelectorAll('.auto-detect-table tbody tr').length >= 3, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.click('.auto-detect-footer .btn-primary');
  await page.waitForTimeout(100);
  const mapped = Object.fromEntries((await store()).map((c) => [c.id, c]));
  check(mapped.cz.tvg_id === 'NovaSport5.cz' && /czech/.test(mapped.cz.tvg_url), 'a mapping saved for the SK channel is not used for the CZ one', mapped.cz);
  check(mapped.sk.tvg_id === 'MarkizaKlasik.sk' && mapped.sk.tvg_name === 'Moja Klasik', 'a saved mapping gets the id used by the current EPG file', mapped.sk);
  check(mapped.old.tvg_id === 'JOJ.sk' && mapped.old.tvg_url === 'https://www.open-epg.com/files/slovakia.xml.gz', 'a channel with a removed EPG file moves to the merged one', mapped.old);

  // Country marked in the name, the channel's own EPG, and no guessed EPG address
  await open({ 'iptv-channels': [
    channel('cz', 'CZ: Nova Sport 5'), channel('sk', 'SK: Oneplay Sport 1'), channel('none', 'Neexistujúci kanál'),
    channel('own', 'Môj', { tvg_id: 'Môj kanál.sk', tvg_url: 'https://my.epg/own.xml' }),
  ] });
  await page.click('.tool-btn-primary');
  await page.waitForFunction(() => document.querySelectorAll('.auto-detect-table tbody tr').length >= 4, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.click('.auto-detect-footer .btn-primary');
  await page.waitForTimeout(100);
  const marked = Object.fromEntries((await store()).map((c) => [c.id, c]));
  check(marked.cz.tvg_id === 'NovaSport5.cz' && /czech/.test(marked.cz.tvg_url), 'a "CZ:" name gets the Czech channel', marked.cz);
  check(!/\.cz$/.test(marked.sk.tvg_id) && !/czech/.test(marked.sk.tvg_url), 'a "SK:" name never gets a Czech channel', marked.sk);
  check(!marked.none.tvg_id && !marked.none.tvg_url, 'an unknown channel gets no guessed EPG address', marked.none);
  check(marked.own.tvg_id === 'Môj kanál.sk' && marked.own.tvg_url === 'https://my.epg/own.xml', "a channel's own EPG and id are kept", marked.own);

  // Choosing a Czech channel by hand must not turn it into the Slovak one of the same name
  const czList = /iptv-org\.github\.io\/iptv\/countries\/cz\.m3u/;
  await context.route(czList, (route) => route.fulfill({ status: 200, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: '#EXTM3U\n#EXTINF:-1 tvg-id="MarkizaKlasik.cz",Markíza Klasik\nhttps://stream.test/x' }));
  await open({ 'iptv-channels': [channel('m', 'CZ: Markíza Klasik')] });
  await page.click('.tool-btn-primary');
  await page.waitForSelector('.auto-detect-table tbody .font-semibold', { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.click('.auto-detect-table tbody tr');
  await page.selectOption('.auto-detect-table select', { index: 1 });
  await page.click('.auto-detect-footer .btn-primary');
  await page.waitForTimeout(100);
  check((await store())[0].tvg_id === 'MarkizaKlasik.cz', 'a manually chosen Czech channel stays Czech', (await store())[0]);
  await context.unroute(czList);

  // Matches do not wait for the logo database, and its arrival keeps what the user changed
  const api = /iptv-org\.github\.io\/api\/(channels|logos)\.json/;
  const apiData = {
    channels: [{ id: 'JOJ.sk', name: 'JOJ' }, { id: 'LenApi.sk', name: 'Len Api Kanál' }],
    logos: [{ channel: 'JOJ.sk', url: 'https://logo.test/joj.png' }, { channel: 'LenApi.sk', url: 'https://logo.test/api.png' }],
  };
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const serveApi = async (route) => {
    await held;
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(apiData[route.request().url().match(api)[1]]) }).catch(() => {});
  };
  await context.route(api, serveApi);
  const names = () => page.$$eval('.auto-detect-table tbody tr td:nth-child(2) .font-semibold', (e) => e.map((x) => x.textContent));
  const row = (name) => `.auto-detect-table tbody tr:has(td:nth-child(2) .font-semibold:text-is("${name}"))`;
  await open({ 'iptv-channels': [channel('a', 'JOJ'), channel('b', 'Len Api Kanál'), channel('c', 'Markíza Klasik'), channel('d', 'Dajto')] });
  await page.click('.tool-btn-primary');
  await page.waitForSelector('.auto-detect-table tbody .font-semibold', { timeout: 5000 }).catch(() => {});
  check((await names()).length === 4 && await page.isVisible('.logos-loading'), 'matches are shown while the logo database is still loading', await names());
  await page.click(row('JOJ'));
  await page.fill('.auto-detect-edit-grid input >> nth=1', 'Moje JOJ');
  await page.uncheck(`${row('Dajto')} input[type="checkbox"]`);
  const order = await names();
  release();
  await page.waitForSelector('.logos-loading', { state: 'detached', timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(100);
  check(JSON.stringify(await names()) === JSON.stringify(order), 'rows stay in place when the logos arrive', await names());
  check(await page.inputValue('.auto-detect-edit-grid input >> nth=1') === 'Moje JOJ' && !(await page.isChecked(`${row('Dajto')} input[type="checkbox"]`)), "the user's changes survive the arrival of the logos");
  await page.click('.auto-detect-footer .btn-primary');
  await page.waitForTimeout(100);
  const late = Object.fromEntries((await store()).map((c) => [c.id, c]));
  check(late.a.tvg_name === 'Moje JOJ' && late.a.tvg_id === 'JOJ.sk' && !late.d.tvg_id, 'the edited values are applied', late);
  check(late.b.tvg_id === 'LenApi.sk' && late.b.tvg_logo === 'https://logo.test/api.png', 'a channel known only to the logo database is added later', late.b);
  await context.unroute(api, serveApi);

  // The same when the list is only being read
  let releaseAgain;
  const heldAgain = new Promise((resolve) => { releaseAgain = resolve; });
  const serveLate = async (route) => {
    await heldAgain;
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(apiData[route.request().url().match(api)[1]]) }).catch(() => {});
  };
  await context.route(api, serveLate);
  await open({ 'iptv-channels': [channel('x', 'Neexistujúci kanál'), channel('b', 'Len Api Kanál'), channel('a', 'JOJ')] });
  await page.click('.tool-btn-primary');
  await page.waitForSelector('.logos-loading', { timeout: 5000 });
  const reading = await names();
  releaseAgain();
  await page.waitForSelector('.logos-loading', { state: 'detached', timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(100);
  check(reading.length === 3 && JSON.stringify(await names()) === JSON.stringify(reading) && /LenApi\.sk/.test(await page.textContent('.auto-detect-table')), 'an untouched list does not jump when the logos arrive', [reading, await names()]);
  await context.unroute(api, serveLate);

  // With the logo database as the only source the window waits for it
  await context.route(api, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(apiData[route.request().url().match(api)[1]]) }));
  const openEpg = /open-epg\.com/;
  await context.route(openEpg, (route) => route.abort());
  await open({ 'iptv-channels': [channel('b', 'Len Api Kanál')] });
  await page.click('.tool-btn-primary');
  await page.waitForSelector('.auto-detect-table tbody .font-semibold', { timeout: 15000 }).catch(() => {});
  check(/LenApi\.sk/.test(await page.textContent('.auto-detect-table')), 'the logo database alone is enough for a match');
  await context.unroute(openEpg);
  await context.unroute(api);

  // The guide may spell the id differently than the channel
  await open({ 'iptv-channels': [channel('joj', 'JOJ', { tvg_id: 'JOJ.sk' })] });
  const stamp = (h) => new Date(Date.now() + h * 3600000).toISOString().replace(/[-:T]/g, '').slice(0, 14) + ' +0000';
  await page.setInputFiles('input[accept*="xmltv"]', { name: 'g.xml', mimeType: 'text/xml', buffer: Buffer.from(`<tv><channel id="JOJ HD.sk"><display-name>JOJ HD</display-name></channel><programme channel="JOJ HD.sk" start="${stamp(-1)}" stop="${stamp(1)}"><title>Noviny</title></programme></tv>`) });
  await page.waitForTimeout(300);
  check(/Noviny/.test(await page.textContent('.table-shell tbody')), 'the current programme is shown for "JOJ HD.sk" and "JOJ.sk"');

  // Backup that does not fit into localStorage must not cost the user their channels
  await open({ 'iptv-channels': [channel('mine', 'Môj kanál')] });
  const backup = (count) => ({
    name: 'backup.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      app: 'iptv-playlist-generator', version: 1, activeProfile: 'default', confirmedMappings: {}, settings: {},
      profiles: [{ id: 'default', name: '', channels: [channel('b1', 'Zo zálohy')] },
        { id: 'p1', name: 'Druhý', channels: Array.from({ length: count }, (_, i) => channel(`c${i}`, `Kanál ${i}`, { tvg_logo: 'x'.repeat(300) })) }],
    })),
  });
  const restore = async (count, message) => {
    if (!(await page.$('.hdr-settings .menu-pop'))) await page.click('.hdr-settings .icon-btn');
    await page.setInputFiles('input[type="file"][accept*="json"]', backup(count));
    await page.waitForFunction((text) => document.querySelector('.toast')?.textContent.includes(text), message, { timeout: 10000 })
      .catch(async () => fail(`no "${message}" message (got ${JSON.stringify(await page.textContent('.toast').catch(() => null))})`));
  };
  await restore(20000, 'nezmestí');
  check((await store())?.[0]?.id === 'mine' && (await store('iptv-channels:p1')) === null, 'a backup that does not fit leaves the library unchanged', await store());
  await page.setInputFiles('input[type="file"][accept*="json"]', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"iptv-playlist-generator","profiles":[]}') });
  await page.waitForTimeout(200);
  check((await store())?.[0]?.id === 'mine', 'a backup without the main profile is refused', await store());
  await restore(2, 'Záloha obnovená');
  check((await store())?.[0]?.id === 'b1', 'a backup that fits is restored', await store());

  // Changing the stream filter starts at page 1; deleted channels are not selected any more
  await open({ 'iptv-channels': Array.from({ length: 150 }, (_, i) => channel(`s${i}`, `Kanál ${i}`, { stream_status: i < 2 ? 'ok' : undefined })) });
  await page.click('button[aria-label="Ďalšia strana"]');
  await page.click('.tool-btn:has-text("Filter")');
  await page.selectOption('#filter-stream', 'ok');
  await page.keyboard.press('Escape');
  const shown = await page.$$eval('.table-shell tbody tr input[type="checkbox"]', (e) => e.length);
  check(shown === 2, 'the stream filter shows its channels from page 1', shown);
  await page.click('.table-shell tbody tr:first-child input[type="checkbox"]');
  check(await page.isVisible('.bulk-bar'), 'selecting a channel shows the bulk bar');
  await page.click('.table-shell tbody tr:first-child .btn-danger');
  await page.click('[aria-labelledby="delete-title"] .btn-danger');
  await page.waitForTimeout(400);
  check((await store()).length === 149 && !(await page.isVisible('.bulk-bar')), 'deleted channels do not stay selected', (await store()).length);

  // Import: every stream is kept once, the summary counts what was left out
  await open({});
  const importText = async (text, name = 'list.m3u') => {
    await page.click('.tool-btn:has-text("Import")');
    await page.click('.menu-pop button:has-text("Playlist")');
    await page.setInputFiles('input[type="file"][accept*=".m3u"]', { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
    await page.waitForTimeout(400);
    return page.textContent('.toast').catch(() => '');
  };
  const exportText = async (format) => {
    const [download] = await Promise.all([page.waitForEvent('download'),
      page.click('.tool-btn:has-text("Export")').then(() => page.click(`.menu-pop button:has-text("${format}")`))]);
    return fs.readFileSync(await download.path(), 'utf8');
  };
  await open({ 'iptv-channels': [channel('off', 'Vypnutý', { is_active: false }), channel('on', 'Zapnutý')] });
  await page.click('.table-shell tbody tr:first-child input[type="checkbox"]');
  await page.click('.tool-btn:has-text("Export")');
  await page.click('.menu-pop button:has-text("M3U")');
  await page.waitForTimeout(200);
  check(/Nie je čo exportovať/.test(await page.textContent('.toast')), 'exporting a switched-off selection does not export other channels');

  // The two gzip signature bytes may arrive in separate chunks
  const zipped = zlib.gzipSync(fs.readFileSync(path.join(fixtures, 'slovakia.xml')));
  await page.evaluate((bytes) => {
    File.prototype.stream = () => new ReadableStream({ start(c) { c.enqueue(new Uint8Array(bytes.slice(0, 1))); c.enqueue(new Uint8Array(bytes.slice(1))); c.close(); } });
  }, [...zipped]);
  await page.setInputFiles('input[accept*="xmltv"]', { name: 'g.xml.gz', mimeType: 'application/gzip', buffer: zipped });
  await page.waitForTimeout(300);
  check(/EPG načítané/.test(await page.textContent('.toast')), 'a gzipped guide split inside its signature is unpacked', await page.textContent('.toast'));

  await open({});
  const list = `#EXTM3U
#KODIPROP:inputstream.adaptive.license_type=clearkey
#EXTINF:-1 tvg-id="JOJ.sk" tvg-logo="https://l.test/a.png?x=1&y=2" group-title="Správy, šport" catchup="append" catchup-source="?utc={utc}" tvg-rec="7",JOJ & Plus, večer
#EXTVLCOPT:http-user-agent=Test/1.0
#EXTVLCOPT:network-caching=1000
https://stream.test/joj
#EXTINF:-1 tvg-id="JOJ.sk",JOJ záloha
https://stream.test/joj-backup
#EXTINF:-1 tvg-id="JOJ.sk",JOJ znova
https://stream.test/joj
#EXTINF:-1 radio="true",Rádio
#EXTGRP:Rádiá
https://stream.test/radio
#EXTINF:-1,Plugin
plugin://video/1
`;
  const summary = await importText(list);
  const imported = await store();
  check(imported.length === 3 && imported[1].name === 'JOJ záloha', 'a second stream with the same TVG-ID is kept, a repeated address is not', imported.map((c) => c.name));
  check(/\b3 /.test(summary) && /1 preskočených/.test(summary) && /1 s nepodporovanou/.test(summary), 'the import summary counts duplicates and unsupported addresses', summary);
  check(imported[2].group_title === 'Rádiá', '#EXTGRP sets the group', imported[2].group_title);
  const strip = (channels) => channels.map(({ id, ...rest }) => Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== '' && v !== undefined)));
  const m3u = await exportText('M3U');
  check(!m3u.includes('&amp;') && m3u.includes('#KODIPROP:inputstream.adaptive.license_type=clearkey') && m3u.includes('#EXTVLCOPT:network-caching=1000'), 'M3U export has no XML entities and keeps player options', m3u);
  const xspf = await exportText('XSPF');
  for (const [name, text] of [['list.m3u', m3u], ['list.txt.m3u', xspf]]) {
    await open({});
    await importText(text, name);
    const again = await store();
    check(JSON.stringify(strip(again || [])) !== '[]' && strip(again).every((c, i) => Object.entries(strip(imported)[i]).every(([k, v]) => JSON.stringify(c[k]) === JSON.stringify(v))),
      `${text === m3u ? 'M3U' : 'XSPF'} export and import give the same channels`, strip(again || []));
  }
  await open({});
  check(/nenašli žiadne kanály/.test(await importText('<html><body>404</body></html>')), 'a file without channels says so');

  // Enigma2 separates fields with ":", so the address must not contain any
  await open({ 'iptv-channels': [channel('a', 'Kanál A'), channel('b', 'Kanál B')] });
  const bouquet = await exportText('Enigma2');
  check(bouquet.includes(':https%3a//stream.test/a:Kanál A'), 'Enigma2 export escapes the address', bouquet);

  // Keyboard and screen readers: sorting, labels, focus kept in dialogs and returned after them
  await page.focus('th.sortable:has-text("Názov")');
  await page.keyboard.press('Enter');
  check((await page.getAttribute('th.sortable:has-text("Názov")', 'aria-sort')) !== 'none', 'columns can be sorted from the keyboard');
  check(await page.$$eval('.table-shell input[type="checkbox"]', (boxes) => boxes.length === 3 && boxes.every((box) => box.getAttribute('aria-label'))), 'channel checkboxes are labelled');
  const trigger = page.locator('.table-shell tbody tr:first-child button:has-text("Upraviť")').first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#modal-edit-title');
  const inDialog = () => page.evaluate(() => !!document.activeElement.closest('.modal-card'));
  let kept = await inDialog();
  for (let i = 0; i < 40; i++) { await page.keyboard.press(i < 30 ? 'Tab' : 'Shift+Tab'); kept = kept && await inDialog(); }
  check(kept, 'focus stays inside an open dialog');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check(await trigger.evaluate((el) => el === document.activeElement), 'focus returns to the button that opened the dialog');

  // Android: the WebView ignores downloads, files go through the share sheet
  await page.evaluate(() => {
    window.saved = [];
    window.Capacitor = { isNativePlatform: () => true, Plugins: {
      Filesystem: { writeFile: async (o) => { window.saved.push(o); return { uri: `file:///cache/${o.path}` }; } },
      Share: { share: async (o) => { window.saved.push(o); } },
    } };
  });
  await page.click('.tool-btn:has-text("Export")');
  await page.click('.menu-pop button:has-text("M3U")');
  await page.waitForTimeout(200);
  const [file, share] = await page.evaluate(() => window.saved);
  check(/^#EXTM3U/.test(file?.data || '') && file.directory === 'CACHE' && share?.files?.[0] === `file:///cache/${file.path}`, 'Android export is written and shared', { file, share });
  await open({});

  // Full storage: the user is told, nothing is dropped from memory
  await importText('#EXTM3U\n' + Array.from({ length: 20000 }, (_, i) => `#EXTINF:-1 tvg-logo="https://l.test/${'x'.repeat(200)}${i}.png",Kanál ${i}\nhttps://stream.test/${i}\n`).join(''));
  check(await page.isVisible('.filter-bar-danger'), 'a failed save stays visible above the list');
  await page.evaluate(() => { window.prompt = () => 'Nový'; });
  await page.click('.hdr-settings .icon-btn');
  await page.click('.profile-actions .btn-secondary');
  await page.waitForTimeout(200);
  check(/Profil sa nezmenil/.test(await page.textContent('.toast')) && (await store('iptv-profiles')) === null, 'unsaved channels are not dropped by switching the profile');
  await page.close();
}

(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', (route) => {
    const url = decodeURIComponent(route.request().url());
    const epg = url.match(/open-epg\.com\/files\/(slovakia|czech)\.xml\.gz/);
    if (epg) return route.fulfill({ status: 200, contentType: 'application/gzip', body: zlib.gzipSync(fs.readFileSync(path.join(fixtures, `${epg[1]}.xml`))) });
    if (/open-epg\.com/.test(url)) return route.fulfill({ status: 404, body: '' });
    if (url.startsWith(origin)) return route.continue();
    return route.abort('failed');
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(origin + '/');
  await page.waitForSelector('#app[data-v-app]');
  await page.click('.tool-btn:has-text("Import")');
  await page.click('.menu-pop button:has-text("Playlist")');
  await page.setInputFiles('input[type="file"][accept*=".m3u"]', path.join(fixtures, 'playlist.m3u'));
  await page.waitForFunction(() => document.querySelectorAll('.table-shell tbody tr').length >= 12, null, { timeout: 5000 });

  if (await page.$('.tool-btn-primary')) await page.click('.tool-btn-primary');
  else { await page.click('.tool-btn:has-text("Úpravy")'); await page.click('.menu-pop button:has-text("Autodetekcia")'); }
  await page.waitForFunction(() => document.querySelectorAll('.auto-detect-table tbody tr').length >= 12, null, { timeout: 15000 });
  await page.waitForTimeout(300);

  const rows = await page.$$eval('.auto-detect-table tbody tr', (trs) => trs
    .filter((tr) => tr.querySelector('td:nth-child(2) .font-semibold'))
    .map((tr) => ({
      name: tr.querySelector('td:nth-child(2) .font-semibold').textContent.trim(),
      tvgId: tr.querySelector('td:nth-child(3) .mono')?.textContent.trim() || null,
      logo: tr.querySelector('td:nth-child(3) img')?.getAttribute('src') || null,
    })));

  for (const [name, want] of Object.entries(expected)) {
    if (name.startsWith('_')) continue;
    const row = rows.find((r) => r.name === name);
    if (!row) { fail(`${name}: no autodetect row (rows: ${rows.map((r) => r.name).join(', ')})`); continue; }
    const gotId = row.tvgId && row.tvgId !== '—' ? row.tvgId : null;
    if (gotId === want.tvgId) ok(`${name}: TVG-ID ${gotId ?? 'not matched'}`);
    else fail(`${name}: TVG-ID expected ${want.tvgId ?? 'no match'}, got ${gotId ?? 'no match'}`);
    if (want.tvgId === null) continue;
    const gotLogo = row.logo ? row.logo.replace(/^.*\/countries\//, '') : null;
    if (gotLogo === want.logo) ok(`${name}: logo ${gotLogo ?? 'none'}`);
    else fail(`${name}: logo expected ${want.logo ?? 'none'}, got ${row.logo ?? 'none'}`);
  }
  await verifyLibrary(context, origin, errors);

  if (errors.length) fail(`page errors: ${errors.join(' | ')}`);
  else ok('no page errors');

  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
