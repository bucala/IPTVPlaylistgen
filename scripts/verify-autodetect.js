const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let failed = false;

function fail(message) {
  failed = true;
  console.error(`FAIL ${message}`);
}

function ok(message) {
  console.log(`OK ${message}`);
}

function assert(condition, message) {
  if (condition) ok(message);
  else fail(message);
}

function extract(start, end) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  if (from === -1 || to === -1 || to <= from) {
    throw new Error(`Unable to extract block from ${start} to ${end}`);
  }
  return html.slice(from, to);
}

const aliasBlock = extract('const ALLOWED_TVG_URLS = new Set([', 'const app = createApp({');
const autodetectFunctions = extract('function stripChannelDecorations', 'function strSimilarity');
const similarityFunction = extract('function strSimilarity', 'function searchKeysFor');
const parseFunctions = extract('const EXTRA_ATTRS', 'function detectQuality');
const detectQualityBlock = extract('function detectQuality', 'function exportPlaylist');

const sandbox = {
  module: { exports: {} },
  document: {
    createElement() {
      return {
        value: '',
        set innerHTML(value) {
          this.value = String(value || '')
            .replace(/&amp;/g, '&')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>');
        },
      };
    },
  },
};

vm.createContext(sandbox);
vm.runInContext(`
${aliasBlock}
${autodetectFunctions}
${similarityFunction}
${parseFunctions}
${detectQualityBlock}
module.exports = {
  stripChannelDecorations,
  decodeXmlText,
  normName,
  cleanTvgId,
  canonicalEpgTvgId,
  canonicalEpgDisplayName,
  tvgCountry,
  supportedEpgCountry,
  pickPreferredEntry,
  tvgIdVariants,
  nameTvgIdVariants,
  preferredCandidateHit,
  aliasTvgIdVariants,
  channelLookupIds,
  allowedTvgUrl,
  currentEpgUrl,
  currentEpgEntry,
  compactEpgTvgId,
  exportableTvgUrl,
  epgTvgIdKeys,
  putEpgTvgUrl,
  putEpgSourceIndex,
  parseExtinf,
  detectQuality,
  cleanDisplayNameQuality,
  strSimilarity,
  tvLogoFor,
  channelNumbers,
  countryFromName,
  channelCountry,
};
`, sandbox, { filename: 'autodetect-regressions.vm.js' });

const {
  stripChannelDecorations,
  decodeXmlText,
  normName,
  cleanTvgId,
  canonicalEpgTvgId,
  canonicalEpgDisplayName,
  tvgCountry,
  supportedEpgCountry,
  pickPreferredEntry,
  tvgIdVariants,
  nameTvgIdVariants,
  preferredCandidateHit,
  aliasTvgIdVariants,
  channelLookupIds,
  allowedTvgUrl,
  currentEpgUrl,
  currentEpgEntry,
  compactEpgTvgId,
  exportableTvgUrl,
  epgTvgIdKeys,
  putEpgTvgUrl,
  putEpgSourceIndex,
  parseExtinf,
  detectQuality,
  cleanDisplayNameQuality,
  strSimilarity,
  tvLogoFor,
  channelNumbers,
  countryFromName,
  channelCountry,
} = sandbox.module.exports;

const dirtyNames = [
  ['(1080p) Doma HD.sk [Not 24/7]', 'Doma HD.sk'],
  ['[Not 24/7] DajTo (720p)', 'DajTo'],
  ['SK: Markiza HD', 'Markiza'],
  ['Slovenské - JOJ Svet [Backup]', 'JOJ Svet'],
  ['Prima LOVE [Geo-blocked]', 'Prima LOVE'],
  ['Prima MAX ©', 'Prima MAX'],
  ['TV Nova Ⓢ', 'TV Nova'],
];

for (const [input, expected] of dirtyNames) {
  assert(stripChannelDecorations(input) === expected, `strips playlist decorations from "${input}"`);
}

assert(normName('(1080p) DOMA HD.sk [Not 24/7]') === 'doma', 'normalizes decorated DOMA to canonical name');
assert(normName('SK: Markiza HD') === 'markiza', 'normalizes prefixed Markiza HD');
assert(cleanTvgId('(720p) Doma HD.sk@SD') === 'Doma.sk', 'cleans decorated tvg-id and quality suffix');
assert(cleanTvgId('CNNPrimaNewsHD.sk') === 'CNNPrimaNews.sk', 'cleans compact HD suffix before tvg-id country');
assert(canonicalEpgTvgId('Markíza HD.sk') === 'Markíza.sk', 'canonical EPG TVG-ID strips quality before country suffix');
assert(canonicalEpgTvgId('Markíza Klasik.sk') === 'Markíza Klasik.sk', 'canonical EPG TVG-ID keeps meaningful spaces');
assert(canonicalEpgDisplayName('DomaHD.sk') === 'Doma.sk', 'canonical EPG display-name strips compact quality suffix');
assert(tvgCountry('Dajto.sk') === 'sk', 'detects SK tvg-id country');
assert(tvgCountry('Dajto.cz') === 'cz', 'detects CZ tvg-id country');
assert(supportedEpgCountry('pl') === '', 'does not hard-filter unsupported playlist country suffixes');
assert(decodeXmlText('Crime &amp; Investigation.cz') === 'Crime & Investigation.cz', 'decodes XML entities before preserving exact channel text');

const preferred = pickPreferredEntry([
  { id: 'Doma.cz', name: 'Doma CZ' },
  { id: 'Doma.sk', name: 'Doma SK' },
]);
assert(preferred?.id === 'Doma.sk', 'prefers Slovak metadata entries before Czech entries');

const hit = preferredCandidateHit(
  ['Doma.cz', 'Doma.sk', 'Doma.us'],
  [{ 'doma.cz': 'cz.xml', 'doma.sk': 'sk.xml' }]
);
assert(hit?.id === 'Doma.sk' && hit.url === 'sk.xml', 'prefers SK EPG URL before CZ fallback');

const xmlIdx = {};
const nameIdx = {};
const idIdx = {};
const nameIdIdx = {};
const displayIdx = {};
const nameDisplayIdx = {};
putEpgSourceIndex('Markíza HD.sk', 'Markíza HD.sk', 'https://www.open-epg.com/files/slovakia.xml.gz', xmlIdx, nameIdx, idIdx, nameIdIdx, displayIdx, nameDisplayIdx);
assert(xmlIdx['markiza.sk'] === 'https://www.open-epg.com/files/slovakia.xml.gz', 'indexes diacritic-free EPG TVG-ID variants to source URL');
assert(idIdx['markiza.sk'] === 'Markíza.sk', 'stores XMLTV channel ID without quality suffix for canonical TVG-ID lookup');
assert(nameIdx.markiza === 'https://www.open-epg.com/files/slovakia.xml.gz', 'indexes cleaned EPG display-name to source URL');
assert(nameIdIdx.markiza === 'Markíza.sk', 'stores XMLTV channel ID without quality suffix for display-name lookup');
assert(displayIdx['markiza.sk'] === 'Markíza.sk', 'stores XMLTV display-name without quality suffix for canonical TVG-ID lookup');
assert(nameDisplayIdx.markiza === 'Markíza.sk', 'stores XMLTV display-name without quality suffix for display-name lookup');

const domaXmlIdx = {};
const domaNameIdx = {};
const domaIdIdx = {};
const domaNameIdIdx = {};
const domaDisplayIdx = {};
const domaNameDisplayIdx = {};
putEpgSourceIndex('Doma HD.sk', 'Doma HD.sk', 'https://www.open-epg.com/files/slovakia.xml.gz', domaXmlIdx, domaNameIdx, domaIdIdx, domaNameIdIdx, domaDisplayIdx, domaNameDisplayIdx);
assert(domaXmlIdx['doma.sk'] === 'https://www.open-epg.com/files/slovakia.xml.gz', 'indexes Doma HD.sk under canonical Doma.sk lookup');
assert(domaIdIdx['doma.sk'] === 'Doma.sk', 'stores Doma XMLTV channel ID without HD suffix');
assert(domaDisplayIdx['doma.sk'] === 'Doma.sk', 'stores Doma XMLTV display-name without HD suffix');

const hboXmlIdx = {};
const hboNameIdx = {};
const hboIdIdx = {};
const hboNameIdIdx = {};
const hboDisplayIdx = {};
const hboNameDisplayIdx = {};
putEpgSourceIndex('HBO 2.sk', 'HBO 2.sk', 'https://www.open-epg.com/files/slovakia.xml.gz', hboXmlIdx, hboNameIdx, hboIdIdx, hboNameIdIdx, hboDisplayIdx, hboNameDisplayIdx);
assert(hboXmlIdx['hbo2.sk'] === 'https://www.open-epg.com/files/slovakia.xml.gz', 'indexes HBO 2.sk under canonical HBO2.sk lookup');
assert(hboIdIdx['hbo2.sk'] === 'HBO 2.sk', 'keeps exact HBO 2 XMLTV channel ID including the space');
assert(hboDisplayIdx['hbo2.sk'] === 'HBO 2.sk', 'keeps exact HBO 2 XMLTV display-name including the space');

const czXmlIdx = {};
const czNameIdx = {};
const czIdIdx = {};
const czNameIdIdx = {};
const czDisplayIdx = {};
const czNameDisplayIdx = {};
putEpgSourceIndex('ČT2.sk', 'ČT2.sk', 'https://www.open-epg.com/files/czech.xml.gz', czXmlIdx, czNameIdx, czIdIdx, czNameIdIdx, czDisplayIdx, czNameDisplayIdx);
assert(czXmlIdx['ct2.sk'] === 'https://www.open-epg.com/files/czech.xml.gz', 'indexes CT2 without diacritics to Open EPG CZ source');
assert(czIdIdx['ct2.sk'] === 'ČT2.sk', 'keeps exact CT2 XMLTV channel ID');
assert(czDisplayIdx['ct2.sk'] === 'ČT2.sk', 'keeps exact CT2 XMLTV display-name');

const aliasCases = [
  ['DOMA', 'Doma.sk'],
  ['DajTo', 'Dajto.sk'],
  ['JOJ Svet', 'JOJSvet.sk'],
  ['Wau', 'Wau.sk'],
  ['Markíza', 'Markíza.sk'],
  ['TA3', 'TA3.sk'],
  ['Jednotka', 'Jednotka.sk'],
  ['Dvojka', 'Dvojka.sk'],
];

for (const [name, expected] of aliasCases) {
  const ids = aliasTvgIdVariants({ name, tvg_name: '', tvg_id: '' });
  assert(ids[0] === expected, `maps ${name} to primary ${expected}`);
}

// Aliases match the whole name: a longer name is a different channel with its own ID and logo
for (const [name, expected] of [['Sport 1 HD', 'Sport1.sk'], ['SK: Sport 2', 'Sport2.sk'], ['TV JOJ', 'JOJ.sk'], ['Markíza Doma', 'Doma.sk']]) {
  assert(aliasTvgIdVariants({ name, tvg_name: '', tvg_id: '' })[0] === expected, `alias still maps "${name}" to ${expected}`);
}
for (const name of ['Premier Sport 1', 'Oneplay Sport 1', 'NOVA SPORT 2', 'JOJ Sport 2', 'JOJ Šport', 'HBO Max', 'Markíza Krimi Plus']) {
  assert(aliasTvgIdVariants({ name, tvg_name: '', tvg_id: '' }).length === 0, `no alias for "${name}" (not a substring match of a shorter channel)`);
}

const staleDomaAliases = aliasTvgIdVariants({ name: 'Doma', tvg_name: 'MarkizaDoma.sk', tvg_id: 'MarkizaDoma.sk' });
assert(staleDomaAliases[0] === 'Doma.sk', 'prefers visible channel name before stale TVG metadata for aliases');

const axnLookupIds = channelLookupIds({ name: 'AXN', tvg_name: 'AXN', tvg_id: 'AXN.pl' }, supportedEpgCountry(tvgCountry('AXN.pl')));
assert(axnLookupIds.includes('axn.sk') && axnLookupIds.includes('axn.cz'), 'AXN.pl can still search selected SK/CZ Open EPG XML sources');

const hbo2LookupIds = channelLookupIds({ name: 'HBO 2', tvg_name: 'HBO 2', tvg_id: 'HBO2.sk' }, supportedEpgCountry(tvgCountry('HBO2.sk')));
assert(hbo2LookupIds.includes('hbo2.sk') && !hbo2LookupIds.includes('hbo2.cz'), 'HBO2.sk exact lookup stays in SK country');

const parsed = parseExtinf('#EXTINF:-1 tvg-id="Doma.sk@HD" tvg-name="(1080p) DOMA HD [Not 24/7]" tvg-logo="https://example.test/logo.png",SK: DOMA HD');
assert(parsed.name === 'DOMA', 'parseExtinf strips visible channel prefix/decorations');
assert(parsed.tvg_name === 'DOMA', 'parseExtinf strips tvg-name prefix/decorations');
assert(parsed.tvg_id === 'Doma.sk', 'parseExtinf cleans tvg-id quality suffix');
assert(parsed.quality === 'FHD', 'parseExtinf keeps quality detection from raw channel name');
const comma = parseExtinf('#EXTINF:-1 group-title="Filmy, seriály" tvg-logo="https://l/a.png?x=1&amp;y=2",Tom &amp; Jerry, 1. časť');
assert(comma.name === 'Tom & Jerry, 1. časť' && comma.group_title === 'Filmy, seriály', `a comma inside an attribute does not start the name (got ${comma.name} / ${comma.group_title})`);
assert(comma.tvg_logo === 'https://l/a.png?x=1&y=2', 'XML entities in M3U attributes are decoded');
assert(parseExtinf('#EXTINF:-1 catchup="append" catchup-source="?utc={utc}" radio="true",R').catchup_source === '?utc={utc}', 'parseExtinf keeps catchup-source');
assert(parseExtinf('#EXTINF:-1 group-title="A,Kanál').name === 'Kanál', 'an unclosed quote does not swallow the name');

assert(JSON.stringify(tvgIdVariants('Dajto.sk')) === JSON.stringify(['Dajto.sk', 'Dajto.cz']), 'tvgIdVariants orders SK before CZ');
assert(JSON.stringify(nameTvgIdVariants('JOJ Svet')) === JSON.stringify(['jojsvet.sk', 'jojsvet.cz']), 'nameTvgIdVariants creates SK then CZ fallbacks');
assert(detectQuality('(720p) DajTo') === 'HD', 'detectQuality recognizes decorated 720p source names');
assert(
  allowedTvgUrl('https://www.open-epg.com/files/slovakia.xml.gz') === 'https://www.open-epg.com/files/slovakia.xml.gz',
  'allows approved Open EPG TVG URLs'
);
assert(
  allowedTvgUrl('https://raw.githubusercontent.com/globetvapp/epg/main/Slovakia/slovakia1.xml') === '',
  'rejects Globe XML as a TVG URL while keeping it available for matching'
);
assert(
  exportableTvgUrl('http://example.test/custom.xml') === 'https://example.test/custom.xml',
  'normalizes custom HTTP EPG URLs for export'
);
assert(
  exportableTvgUrl('uploaded:guide.xml') === '',
  'does not export local uploaded file labels as TVG URLs'
);
assert(
  JSON.stringify(epgTvgIdKeys('Markiza Krimi HD.sk')) === JSON.stringify(['markiza krimi hd.sk', 'markizakrimi.sk']),
  'indexes raw and canonical Open EPG TVG-ID variants'
);

// open-epg.com merged its numbered files; stored channels and mappings follow
for (const old of ['https://www.open-epg.com/files/slovakia2.xml', 'http://open-epg.com/files/slovakia1.xml', 'https://www.open-epg.com/files/slovakia.xml']) {
  assert(currentEpgUrl(old) === 'https://www.open-epg.com/files/slovakia.xml.gz', `moves ${old} to the merged file`);
}
assert(currentEpgUrl('https://my.epg/slovakia1.xml') === 'https://my.epg/slovakia1.xml', 'leaves other EPG hosts alone');
assert(exportableTvgUrl('https://www.open-epg.com/files/czech4.xml') === 'https://www.open-epg.com/files/czech.xml.gz', 'never exports a removed EPG file');
for (const [from, to] of [['Markíza Klasik.sk', 'MarkizaKlasik.sk'], ['PREMIER SPORT 3.sk', 'PREMIERSPORT3.sk'], ['CANAL+ Sport 2.cz', 'CANALPlusSport2.cz'], ['JOJ Svet HD.sk', 'JOJSvet.sk'], ['ČT :D.cz', 'CTD.cz'], ['Current Time English.sk', 'CurrentTimeEn.sk'], ['Reality Kings TV.sk', 'RealityKings.sk'], ['', '']]) {
  assert(compactEpgTvgId(from) === to, `EPG id "${from}" becomes "${to}" (got "${compactEpgTvgId(from)}")`);
}
const ownEpg = { tvg_id: 'Markíza Klasik.sk', tvg_url: 'https://my.epg/own.xml' };
assert(currentEpgEntry(ownEpg) === ownEpg, 'does not touch channels with another EPG');

const epgUrlIndex = {};
putEpgTvgUrl(epgUrlIndex, 'Markiza Krimi HD.sk', 'https://www.open-epg.com/files/slovakia.xml.gz');
assert(
  epgUrlIndex['markizakrimi.sk'] === 'https://www.open-epg.com/files/slovakia.xml.gz',
  'maps canonical TVG-ID to the Open EPG file containing its decorated ID'
);
putEpgTvgUrl(epgUrlIndex, 'Markiza Krimi HD.sk', 'https://www.open-epg.com/files/czech.xml.gz');
assert(
  epgUrlIndex['markizakrimi.sk'] === 'https://www.open-epg.com/files/slovakia.xml.gz',
  'keeps deterministic Open EPG source priority when IDs occur more than once'
);
const exactMatchIndex = {};
putEpgTvgUrl(exactMatchIndex, 'Jednotka HD.sk', 'https://www.open-epg.com/files/czech.xml.gz');
putEpgTvgUrl(exactMatchIndex, 'Jednotka.sk', 'https://www.open-epg.com/files/slovakia.xml.gz');
assert(
  exactMatchIndex['jednotka.sk'] === 'https://www.open-epg.com/files/slovakia.xml.gz',
  'prefers an exact TVG-ID source over an earlier normalized HD alias'
);

assert(cleanDisplayNameQuality('Doma HD.sk') === 'Doma.sk', 'cleanDisplayNameQuality strips HD before .sk');
assert(cleanDisplayNameQuality('DAJTO HD.sk') === 'DAJTO.sk', 'cleanDisplayNameQuality strips HD before .sk (uppercase name)');
assert(cleanDisplayNameQuality('JOJ Svet HD.sk') === 'JOJ Svet.sk', 'cleanDisplayNameQuality strips HD from multi-word name before .sk');
assert(cleanDisplayNameQuality('Markíza Klasik.sk') === 'Markíza Klasik.sk', 'cleanDisplayNameQuality leaves name unchanged when no quality marker present');
assert(cleanDisplayNameQuality('Prima FHD.cz') === 'Prima.cz', 'cleanDisplayNameQuality strips FHD before .cz');
assert(cleanDisplayNameQuality('Doma.sk') === 'Doma.sk', 'cleanDisplayNameQuality leaves clean name unchanged');
assert(cleanDisplayNameQuality('TA3 HD') === 'TA3', 'cleanDisplayNameQuality strips trailing HD without country suffix');
assert(cleanDisplayNameQuality('Nova FHD') === 'Nova', 'cleanDisplayNameQuality strips trailing FHD without country suffix');
assert(cleanDisplayNameQuality('Sport1 4K') === 'Sport1', 'cleanDisplayNameQuality strips trailing 4K without country suffix');

const jojCinemaIds = aliasTvgIdVariants({ name: 'JOJ Cinema', tvg_name: '', tvg_id: '' });
assert(jojCinemaIds[0] === 'JOJCinema.sk', 'maps JOJ Cinema to JOJCinema.sk');

const trojkaIds = aliasTvgIdVariants({ name: 'Trojka', tvg_name: '', tvg_id: '' });
assert(trojkaIds[0] === 'Trojka.sk', 'maps Trojka to Trojka.sk');

const rtvs1Ids = aliasTvgIdVariants({ name: 'RTVS 1', tvg_name: '', tvg_id: '' });
assert(rtvs1Ids[0] === 'Jednotka.sk', 'maps RTVS 1 to Jednotka.sk');

const rtvs2Ids = aliasTvgIdVariants({ name: 'RTVS 2', tvg_name: '', tvg_id: '' });
assert(rtvs2Ids[0] === 'Dvojka.sk', 'maps RTVS 2 to Dvojka.sk');

const sport1Ids = aliasTvgIdVariants({ name: 'Sport 1', tvg_name: '', tvg_id: '' });
assert(sport1Ids[0] === 'Sport1.sk', 'maps Sport 1 to Sport1.sk');

const sport2Ids = aliasTvgIdVariants({ name: 'Sport 2', tvg_name: '', tvg_id: '' });
assert(sport2Ids[0] === 'Sport2.sk', 'maps Sport 2 to Sport2.sk');

// Different channel numbers must not reach the balanced-mode threshold (0.65)
for (const [a, b] of [['nova sport 1', 'nova sport 2'], ['premier sport 3', 'premier sport 1'], ['hbo 2', 'hbo 3']]) {
  assert(strSimilarity(a, b) < 0.65, `"${a}" vs "${b}" stays below the match threshold (${strSimilarity(a, b).toFixed(2)})`);
}
assert(strSimilarity('premier sport 3', 'premier sport 3') === 1, 'identical numbered names still match');

// SK/CZ logos are looked up by the full channel name, preferring the channel's country
const logo = (names, country) => (tvLogoFor(names, country) || '').replace(/^.*\/countries\//, '');
for (const [names, country, expected] of [
  [['PREMIER SPORT 3.sk'], 'sk', 'czech-republic/premier-sport-3-cz.png'],
  [['Premier Sport 1'], 'sk', 'czech-republic/premier-sport-1-cz.png'],
  [['Sport 1 HD'], 'sk', 'slovakia/sport1-sk.png'],
  [['Nova Sport 3'], 'sk', 'slovakia/nova-sport-3-sk-sk.png'],
  [['Nova Sport 3'], 'cz', 'czech-republic/nova-sport-3-cz.png'],
  [['Oneplay Sport 3'], 'sk', 'czech-republic/oneplay-sport-3-cz.png'],
  [['JOJ Šport'], 'sk', 'slovakia/joj-sport-sk.png'],
  [['TV JOJ HD'], 'sk', 'slovakia/joj-sk.png'],
  [['Dajto'], 'sk', 'slovakia/markiza-dajto-sk.png'],
  [['Canal+ Sport 2'], 'cz', 'czech-republic/canal-plus-sport-2-cz.png'],
  [['ČT1 HD'], 'sk', 'czech-republic/ct1-cz.png'],
  [['Bez názvu', 'PremierSport2.sk'], 'sk', 'czech-republic/premier-sport-2-cz.png'],
  [['Nova Sport 7'], 'cz', ''],
  [['Markíza Klasik'], 'sk', ''],
]) {
  assert(logo(names, country) === expected, `logo for ${JSON.stringify(names)} (${country}) is ${expected || 'none'} (got ${logo(names, country) || 'none'})`);
}

assert(channelNumbers('nova sport 3') === '3' && channelNumbers('ct1') === '1' && channelNumbers('markiza') === '', 'channelNumbers extracts channel numbers for the hard candidate filter');

// The country marked in a channel name counts as much as the .sk/.cz of a TVG-ID
for (const [name, country] of [
  ['CZ: Nova Sport 1', 'cz'], ['SK | JOJ', 'sk'], ['|CZ| Prima', 'cz'], ['[SK] JOJ HD', 'sk'], ['CZ - ČT Sport', 'cz'], ['Slovak: TA3', 'sk'],
  ['HBO 2 CZ HD', 'cz'], ['AXN (SK)', 'sk'], ['Film+ CZ [1080p]', 'cz'],
  ['Eurosport 1', ''], ['Czech Music', ''], ['SKY Sport', ''], ['Risk', ''], ['', ''], [undefined, ''],
]) {
  assert(countryFromName(name) === country, `country in "${name}" is "${country}" (got "${countryFromName(name)}")`);
}
assert(channelCountry({ name: 'CZ: Nova', tvg_id: 'Nova.sk' }) === 'sk', 'the TVG-ID decides before the name');
assert(channelCountry({ name: 'Nova', tvg_country: 'CZ' }) === 'cz' && channelCountry({ name: 'Nova', tvg_country: 'DE' }) === '', 'tvg-country is used for SK and CZ only');
const prefixed = parseExtinf('#EXTINF:-1,|CZ| Prima HD');
assert(prefixed.name === 'Prima' && prefixed.tvg_country === 'CZ', `an imported prefix is stripped but its country kept (got ${JSON.stringify([prefixed.name, prefixed.tvg_country])})`);
const czGuide = {};
putEpgTvgUrl(czGuide, 'PrimaZoom.cz', 'https://www.open-epg.com/files/czech.xml.gz');
assert(preferredCandidateHit(['primazoom.cz'], [czGuide]) && !preferredCandidateHit(['primazoom.cz'], [czGuide], hit => !/czech/.test(hit.url)), 'a rejected EPG hit is skipped');

process.exit(failed ? 1 : 0);
