# 📋 Changelog — IPTV Playlist Generator

Všetky významné zmeny v projekte sú dokumentované v tomto súbore.

> Formát je založený na [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)  
> Projekt používa [Sémantické verziovanie](https://semver.org/).

---

## [Unreleased]

### Rýchlejšia autodetekcia

#### Changed
- **Zhody bez čakania na logá** — výsledky sa zobrazia hneď po načítaní EPG a playlistov. Databáza log iptv-org sa doplní do otvoreného okna neskôr; upravené riadky, výber a poradie ostanú.

#### Fixed
- Sťahovanie zoznamu log nemalo časový limit a pri zaseknutom spojení mohlo okno zablokovať.

#### Removed
- Zdroje „Globe CZ“, „Globe SK“ a „CZ/SK EPG“: ich súbory na GitHube už neexistujú (chyba 404).

### Závislosti, Electron, Android a prístupnosť

#### Fixed
- **Bezpečnosť závislostí** — `npm audit` hlási 0 zraniteľností (predtým 14, všetky v nástrojoch na zostavenie). Electron 42 → 45.
- **Electron** — odkazy sa otvoria v systémovom prehliadači, okno neopustí aplikáciu a platí v ňom rovnaká CSP ako na webe.
- **Android** — export a záloha sa ponúknu cez systémové zdieľanie; WebView sťahovanie súborov ignoruje.
- **Čitateľnosť** — text tlačidiel, štítkov kvality a stavov má vo všetkých piatich témach kontrast aspoň 4,5 : 1.
- **Klávesnica a čítačky** — triedenie stĺpcov klávesnicou, popísané zaškrtávacie polia, preložené popisy; fokus ostáva v otvorenom okne a po zatvorení sa vráti na pôvodné tlačidlo.
- **Ručný výber v autodetekcii** — kanály krajiny z playlistu sú navrchu a vybrané ID sa už nezamení za rovnomenný kanál druhej krajiny.
- **Enigma2** — v adrese streamu sa kódujú všetky dvojbodky (`http%3a//`).
- **Ikony** — PNG pre iOS a inštaláciu PWA.
- **Service worker** si už neuloží `index.html` namiesto chýbajúceho skriptu.

#### Removed
- Zdroj „EPG index“ (`guides.json`): pri každej autodetekcii sťahoval 26 MB a pre SK/CZ kanály neobsahuje žiadnu adresu EPG.

### Presnosť autodetekcie

#### Fixed
- **Krajina v názve** — `CZ: Nova Sport 1`, `|SK| JOJ`, `HBO 2 CZ HD` alebo `AXN (SK)` dostanú kanál správnej krajiny. Predtým sa označenie pri importe odstránilo a vyhral slovenský kanál. Krajina z názvu sa uloží do `tvg-country`.
- **EPG adresa sa neháda** — kanál, ktorý nie je v žiadnom načítanom EPG súbore, už nedostane adresu súboru, v ktorom chýba. Vlastné EPG kanála ostane spolu s jeho TVG-ID.
- **Druhá krajina** — zálohové hľadanie v EPG už neponúkne slovenskému kanálu český zdroj (a naopak).
- **Teraz beží** — program sa zobrazí aj vtedy, keď EPG píše ID inak než playlist (`JOJ HD.sk` a `JOJ.sk`).

### Import, export a úložisko

#### Fixed
- **Plné úložisko prehliadača** — keď sa kanály nezmestia do `localStorage`, nad zoznamom ostane upozornenie s tlačidlom na zálohu a stránka sa pred zatvorením opýta. Predtým sa zobrazilo „Importovaných…“ a kanály po obnovení stránky zmizli. Profil sa v takom prípade neprepne.
- **Záložné streamy** — kanál s inou adresou a rovnakým TVG-ID sa už pri importe nezahodí; opakovaná adresa v jednom súbore sa importuje raz.
- **`&amp;` v M3U** — export M3U už nezapisuje XML entity do názvov, skupín a adries log; import ich zo starších exportov prevedie späť.
- **Čiarka v atribúte** — `group-title="Filmy, seriály"` už nepokazí názov kanála.
- **Zachované údaje** — `catchup-source`, `tvg-rec`, `radio`, `#EXTGRP`, `#KODIPROP` a ďalšie `#EXTVLCOPT` prežijú import aj export; XSPF obsahuje aj TVG URL, User-Agent a Referrer.
- **Súhrn importu** — ukáže aj počet nepodporovaných adries; súbor bez kanálov ohlási chybu namiesto „Importovaných 0“. Typ playlistu sa určí podľa obsahu.
- **Obnova zálohy** — záloha bez hlavného profilu sa odmietne skôr, než sa čokoľvek zmaže; keď sa nezmestí zoznam profilov, vráti sa pôvodný stav.
- **Export výberu** — keď sú všetky vybrané kanály vypnuté, neexportujú sa namiesto nich iné kanály.
- **Import `.xml.gz`** funguje aj vtedy, keď sa hlavička súboru načíta po častiach.

#### Added
- Podpora adries `srt://`, `mms://`, `mmsh://`, `rtmpe://` a `rtsps://`.

### EPG zdroje open-epg.com

#### Fixed
- **Autodetekcia nemala SK/CZ EPG** — open-epg.com zrušil súbory `slovakia1–3.xml` a `czech1–4.xml` (HTTP 404) a nahradil ich `slovakia.xml.gz` a `czech.xml.gz`. Aplikácia používa nové súbory a gzip rozbaľuje priamo pri sťahovaní.
- **Uložené kanály a párovania** so starou adresou sa pri štarte prevedú na nový súbor aj na nový tvar TVG-ID (`Markíza Klasik.sk` → `MarkizaKlasik.sk`). To isté platí pre importované playlisty; export už nikdy neobsahuje zrušenú adresu.
- **EPG proxy** povoľuje `.xml.gz` a drží súbory v cache 6 hodín (open-epg.com povoľuje 20 stiahnutí súboru denne).

#### Added
- **Import EPG** prijíma aj súbory `.xml.gz`.
- Týždenná kontrola dostupnosti EPG zdrojov (`scripts/check-epg-sources.js`, GitHub Actions).

### Spoľahlivý štart — žiadna čierna obrazovka

#### Fixed
- **Autodetekcia párovala kanály podľa kratšieho názvu** — aliasy typu „obsahuje slovo" priradili *Premier/Oneplay/Nova Sport 1* ID a logo kanála *Sport 1*, *JOJ Sport 2* dostal `JOJ.sk`. Aliasy teraz musia sedieť na celý názov; rozdielne číslo kanála (Nova Sport 1 vs 2) znižuje skóre zhody pod prah.
- **Logá SK/CZ staníc** — nový zdroj [tv-logo/tv-logos](https://github.com/tv-logo/tv-logos) (priehľadné PNG cez jsDelivr, ~150 SK/CZ log) sa páruje podľa celého názvu kanála s preferenciou krajiny (napr. *Premier Sport 3* → `premier-sport-3-cz.png`).
- **Export bez vybraných kanálov** — Export (M3U/XSPF/JSON/Enigma2) a „Odpojiť TVG URL" padali s `ReferenceError: isFiltered is not defined`, keď nebol vybraný žiadny riadok.
- **Autodetekcia na celú obrazovku** — tabuľka výsledkov využíva celú výšku, tlačidlá Zrušiť/Aplikovať sú vždy viditeľné (na nízkych obrazovkách boli orezané).
- **Telefón na šírku a tablet** — zoznam kanálov sa na šírku zrútil na 0 px a pohlcoval swipe; na dotykových zariadeniach sa posúva stránka.
- **Bezpečnostný audit** — `npm audit` hlásil 12 zraniteľností (10 high, 2 critical) vo vývojových a Capacitor závislostiach; lockfile aktualizovaný (len minor/patch verzie), `compression` cez `overrides` na 1.8.2.
- **Posúvanie prstom na mobile** — zoznam kanálov bol vnorený scroll kontajner s `overscroll-behavior: contain`, ktorý pohltil swipe začatý na karte; stránka sa teraz posúva odkiaľkoľvek.
- **Opravy sa nedostali k používateľom** — Service Worker (v1–v4) servíroval `index.html` cache-first, takže prehliadač s nainštalovaným SW zostal navždy na starej (pokazenej) verzii aj po deployi opravy. `sw.js` v5 načítava `index.html` network-first (cache len ako offline záloha) a stránky otvorené pod starým SW pri aktualizácii raz automaticky obnoví.
- **Čierna obrazovka po páde renderu** — chyba v šablóne (napr. chýbajúca väzba zo `setup()`) už nezanechá prázdnu stránku: aplikácia zavrie dialógy a pokračuje, a ak to nepomôže, zobrazí panel s textom chyby a tlačidlom *Obnoviť stránku*. To isté platí, ak sa nenačíta Vue runtime.
- **Autodetekcia „všetko alebo nič"** — jeden nedostupný zdroj (timeout, CORS, HTTP chyba) už nezruší celý beh; výsledky sa vytvoria z dostupných zdrojov a toast uvedie nedostupné. EPG XML má 20 s timeout a odpoveď sa overí, že je XMLTV (nie HTML stránka).
- **open-epg.com cez proxy všade** — na webe same-origin `/epg-proxy`, v Android/desktop aplikácii a lokálne verejná proxy, nakoniec priamy request. Proxy funkcia posiela `Content-Type: application/xml`, ošetruje chyby upstreamu a CORS hlavičky má aj na chybových odpovediach.

#### Added
- **Profily** — viac samostatných knižníc kanálov (napr. TV, Mobil, Šport) v menu ⚙; doterajšia knižnica je profil „Hlavný“.
- **Záloha jedným klikom** — ⚙ → *Zálohovať všetko* uloží všetky profily, uložené párovania a nastavenia do JSON; *Obnoviť zo zálohy* ich vráti. Ak sa záloha nezmestí do úložiska, doterajšie kanály ostanú bez zmeny.
- **Kontrola streamov** — *Úpravy → Skontrolovať streamy* overí vybrané alebo zobrazené kanály (odpovedá / neodpovedá / neoverené), farebná bodka pri kanáli a filter *Stream*.
- **Hromadné akcie** — pri výbere kanálov sa zobrazí lišta: presun do skupiny, zapnúť/vypnúť, export M3U, autodetekcia a vymazanie výberu.
- **Regresný test autodetekcie** — `npm run verify:browser` spustí autodetekciu v Chromiu nad fixtúrou SK/CZ kanálov s očakávanými TVG-ID a logami (aj v CI pri každom PR).
- **Týždenná aktualizácia log** — GitHub Action obnoví zoznam log tv-logos a otvorí PR.
- **Kontrola nedefinovaných identifikátorov** — `npm test` zlyhá, ak skript číta nedeklarovaný názov (ako `isFiltered`, ktorý rozbil Export).
- **Prečo bola zhoda navrhnutá** — pri každom výsledku autodetekcie je uvedený pôvod (uložené párovanie, presné TVG-ID v EPG + súbor, presný názov v iptv-org, podobný názov + zdroj + %, EPG podľa názvu).
- **Výber loga** — rozbalený riadok ukazuje náhľady všetkých nájdených log (tv-logos, iptv-org, zdroj playlistu, pôvodné); klik ho vyberie.
- **Zabudnúť uložené párovanie** — tlačidlo v rozbalenom riadku.

#### Changed
- **Uložené párovania majú prednosť** — hodnoty potvrdené pri predchádzajúcom aplikovaní (TVG-ID, názov, logo, TVG URL) už neprepisujú ďalšie kroky autodetekcie. Platia len pre rovnakú krajinu (párovanie *Nova Sport 5* zo SK sa nepoužije pre CZ kanál) a TVG-ID sa zapíše v tvare, aký má aktuálny EPG súbor.
- **Filter čísla kanála** — kandidát s iným číslom kanála sa pri autodetekcii vôbec neporovnáva.
- **Kompaktný horný panel** — tlačidlá sú zoskupené do menu **Import**, **Export** a **Úpravy** s ikonami a popismi; štatistiky sú v malom info paneli. Na mobile zaberá hlavička ~195 px namiesto ~800 px.
- **Bez tab panelu a bočného panela** — záložky Knižnica / Obsah / Dizajn zrušené; filtre sú v okne **Filter** z horného panela (skupiny s počtami, lišta aktívneho filtra nad tabuľkou), hromadné pravidlá a report kvality v menu **Úpravy**.
- **Jazyk a téma** v menu ⚙ vpravo hore.
- **Autodetekcia** je zvýraznené tlačidlo priamo v hornom paneli.
- **Vue 3.5.44 je vendorovaný** v `vendor/` (overená npm integrita) namiesto plávajúceho `unpkg.com/vue@3` — aplikácia štartuje offline a nová verzia Vue ju nezmení bez commitu. CSP už nepovoľuje skripty z `unpkg.com`.
- `npm test` kontroluje, že šablóna číta len väzby vrátené zo `setup()`, že `index.html` nenačítava skripty z cudzích domén a že SW servíruje shell network-first.

---

## [2.6.0] — 2026-06-15

### UI polish + Autodetekcia metadát z EPG

#### Added
- **🔍 Autodetekcia** — nové tlačidlo v hlavičke (aktívne po načítaní EPG) otvára modálne okno pre automatické priradenie metadát:
  - Fuzzy-matching každého kanálu podľa názvu oproti EPG channel ID a `display-name` (trigram similarity + substring matching)
  - Normalizácia diakritiky, quality markerov (HD/FHD/4K), kódov krajín pred porovnávaním
  - Farebné skóre zhody: 🟢 ≥ 70 %, 🟠 40–70 %, 🔴 < 40 %
  - Editovateľné polia TVG-ID, TVG-Name, Logo URL pri každom kanáli
  - Filtre: Všetky / Len nájdené / Bez zhody
  - Hromadný `select-all` checkbox + individuálny výber riadkov
  - Súhrnné karty: Nájdených / Vybraných / Celkovo + % pokrytie
  - Tlačidlo **Aplikovať vybrané** uloží zmeny do localStorage
  - **Spustiť znova** pre opakované spustenie matchingu po úprave

#### Fixed
- **Označovanie textu** — bunky tabuľky (`td`) majú explicitne `user-select: text; -webkit-user-select: text` tak, aby kopírovanie textu z kanálov fungovalo vo všetkých prehliadačoch
- **Šipky triedenia** — neaktívne stĺpce neukazujú `↕`; iba aktívny stĺpec zobrazuje `↑` alebo `↓`; ikona má vyhradený `min-width`, aby sa layout nemenšil pri prepínaní
- **Duplicitné ovládacie prvky** — tab Dizajn už neopakuje prepínač témy a jazyka; namiesto toho zobrazuje stručnú poznámku smerujúcu do hlavičky

#### Changed
- **EPG parser** — `parseXMLTV` teraz extrahuje aj `<channel>` elementy (display-name + icon/logo URL) do `epgChannelMeta` pre potreby Autodetekcie

---

## [2.5.0] — 2026-06-15

### Raditeľné stĺpce, Logo a EPG/XMLTV podpora

#### Added
- **Sortable column headers** — kliknutím na záhlavie stĺpca radiš tabuľku; ďalší klik otočí smer
  - Raditeľné: Názov, Skupina, Kvalita, Krajina, Stav
  - `↑` / `↓` indikátor na aktívnom stĺpci, `aria-sort` atribút pre screen readery
- **EPG/XMLTV import** — tlačidlo 📡 v hlavičke:
  - Parser XMLTV formátu (`<programme channel start stop>`) s ošetrením časových pásiem (`±HH:MM`)
  - Toast po načítaní: `N programov, M kanálov s EPG`
  - EPG Tlačidlo sa zmení na 🟢 **Zmazať EPG** po úspešnom načítaní
- **Teraz / Ďalší program** — v riadku kanálu pod názvom (keď je EPG načítané)
- **Denný plán** — kliknutím na riadok kanálu sa otvorí panel s dnešnými programami a zvýraznením `on-air` programu
- **EPG indikátor** v stĺpci TVG-ID: 🟢 zelená = EPG dostupné, ⚫ šedá = bez zhody
- **Logo fade-in animácia** pri načítaní obrázka kanálu
- **Initiálový placeholder** — 2-písmenový fallback pri chybe načítania loga
- **Live logo preview** v editačnom modalnom okne vedľa URL poľa
- **TVG URL pole** — nové pole `tvg_url` v dátovom modeli, formulári aj M3U exporte

#### Removed
- Duplicitný seg-button sort control (Názov / Skupina / Kvalita / Krajina) z hlavičky Library — nahradený raditeľnými záhlaviami stĺpcov

---

## [2.4.3] — 2026-06-15

### Oprava CSP: unsafe-eval a data: font-src

#### Fixed
- **Vue 3 EvalError** — Vue 3 runtime template compiler (`vue.global.prod.js`) používa `new Function()` na kompiláciu DOM šablón za behu; vyžaduje `'unsafe-eval'` (nie len `'wasm-unsafe-eval'`). Bez tejto direktívy Vue hodilo `EvalError` a aplikácia sa neodmontovala → čierna obrazovka
- **Font CSP chyba** — Tailwind v4 CDN embeduje fonty (Inter, …) ako base64 `data:` URI namiesto načítavania z `fonts.gstatic.com`. Predchádzajúci `font-src` povoloval len `https://fonts.gstatic.com` → všetky fonty boli blokované

---

## [2.4.2] — 2026-06-15

### Oprava wrangler.toml a prázdny build command

#### Fixed
- **Nesprávny Cloudflare deploy** — `wrangler.toml` spúšťal príkaz `wrangler deploy` (Cloudflare Workers príkaz) namiesto natívneho Pages statického deploymentu
- Odstraňuje sa `wrangler.toml`; Cloudflare Pages deploy funguje bez akéhokoľvek build commandu

#### Changed
- **README** — pridané explicitné upozornenie: build command musí zostať prázdny; vysvetlené dôsledky nesprávneho nastavenia

---

## [2.4.1] — 2026-06-15

### Oprava CSP pre Tailwind v4 CDN

#### Fixed
- **Čierna obrazovka na Cloudflare Pages** — `https://cdn.tailwindcss.com` servíruje Tailwind v4, ktorý používa Oxide (Rust/WASM) engine a blob-based Web Workers na kompiláciu CSS za behu. Predchádzajúci CSP blokoval obe, čo spôsobovalo tiché zlyhanie Tailwindu a kolaps layoutu

| Direktíva | Zmena |
|-----------|-------|
| `script-src` | `+ 'wasm-unsafe-eval'` |
| `style-src` | `+ https://cdn.tailwindcss.com` |
| `connect-src` | `+ https:` |
| `worker-src` | `+ blob: https://cdn.tailwindcss.com` |

---

## [2.4.0] — 2026-06-15

### Migrácia hostingu z Netlify na Cloudflare Pages

#### Added
- **`_headers`** — všetky bezpečnostné hlavičky (CSP, HSTS, Permissions-Policy, X-Frame-Options, …) pre Cloudflare Pages natívny formát
- **`_redirects`** — SPA fallback routing (`/* /index.html 200`)
- **No-op build script** — `"build": "echo 'Static site — no build step'"` v `package.json` zabraňuje Cloudflare inštalovať Electron a Capacitor závislosti pri každom deployi

#### Removed
- `netlify.toml` — nahradený `_headers` a `_redirects`
- `wrangler.toml` — spôsoboval nesprávny Workers deploy (opravené v 2.4.2)

#### Changed
- **README** — aktualizované inštrukcie pre Cloudflare Pages deploy

---

## [2.3.0] — 2026-06-15

### Mobile UX: tab bar, language switcher, filter panel

#### Added
- **Horizontálna mobilná tab-bar navigácia** (`.mob-tabs`) zobrazená pod hlavičkou na ≤ 1024px
  - Library 📺 / Content 📊 / Design 🎨 s badge počtu kanálov
  - Automaticky sa skryje pri ≥ 1024px
- **Kolapsovateľný filter panel** v Library tabe na mobile (`lg:hidden`)
  - Tlačidlo „Filter ▼" s indikátorom aktívnych filtrov (●)
  - Obsahuje search, group/quality select, country input, per-page, status seg-control
  - Auto-zatvára sa pri prepnutí taba
- **🌐 globe ikona** vo vnútri `lang-sw` pillu — SK/EN prepínač je okamžite rozpoznateľný
- `hasActiveFilters` computed — zobrazuje ● ked je aktívny akýkoľvek filter
- `mobFilterOpen` ref — riadi viditeľnosť mobilného filter panela

#### Removed
- Tab **Platforms** a sekcia **Platform Prep** — nie sú súčasťou novej statickej SPA

#### Fixed
- **Mobilný layout** — `.app-sidebar` je teraz `display:none` na ≤ 1024px; sidebar sa nezobrazoval pod hlavným obsahom

---

## [2.2.0] — 2026-06-15

### Bezpečnostný audit: URL validácia, 50 MB limit, duplicáty

#### Added
- **URL whitelist validácia** v `saveEdit()` — povolené schémy: `http`, `https`, `rtmp`, `rtmps`, `rtsp`, `udp`, `rtp`; pri odmietnutí sa zobrazí toast a kanál sa neuloží
- **50 MB limit** v `importFromFile()` — kontrola veľkosti súboru pred spustením `FileReader`; zobrazí toast a preruší import
- **Počet duplicít** v import toaste — „Importovaných N kanálov · M preskočených (duplicity)"
- Nové i18n kľúče: `invalidUrl`, `fileTooLarge`, `skippedDuplicates` (SK + EN)

---

## [2.1.0] — 2026-06-15

### PWA polish: anti-FOUC, Service Worker, toast fix

#### Added
- **Anti-FOUC inline skript** — číta `iptv-theme` a `iptv-lang` z `localStorage` pred akýmkoľvek Vue renderom; zabraňuje bliknutiu témy/jazyka pri načítaní stránky
- **`<noscript>` fallback** pre prostredia bez JavaScriptu
- **Service Worker registrácia** v `onMounted()` — aktivuje offline caching
- **`apple-touch-icon`** meta tag — ikona pre iOS home-screen

#### Changed
- **Toast Vue transition** — opravená: `margin-bottom` namiesto konfliktu s `transform: translateX(-50%)` centrovania
- **`manifest.json`** — opravené `short_name`, `theme_color` na `#0a84ff`, `orientation: any`, separátne maskable/any icon záznamy

#### Fixed
- Sort šípky (↑/↓) na aktívnom sort tlačidle s `aria-hidden`

---

## [2.0.0] — 2026-06-15

### Kompletná Apple HIG statická SPA

Kompletný prepis z FastAPI+SQLite backendu na plne klientskú Vue 3 aplikáciu bez akéhokoľvek backendu.

#### Added
- **Vue 3 Composition API** — celá logika v jedinom `index.html` (~1 500 riadkov), žiadny build krok
- **localStorage perzistencia** — kanály, téma, jazyk uložené lokálne v prehliadači
- **Knižnica (Library tab)** — tabuľka so sortovaním, filtrovaním (hľadanie / skupina / kvalita / krajina / stav), stránkovaním (50–500/strana)
- **Content tab** — kvalita stat karty (4K/FHD/HD/SD) + prehľad skupín s filtrovacím skratkou
- **Design tab** — prepínač témy (svetlá/tmavá) + prepínač jazyka (SK/EN) persist v localStorage
- **Import modál** — file picker (M3U/M3U8/XSPF) a URL režim s auto-detekciou formátu; deduplikácia URL
- **Edit/Add channel modál** — všetky TVG polia, quality selector, aktívny prepínač
- **Delete confirm alertdialog** — potvrdenie pred zmazaním kanálu
- **Unsaved Changes alertdialog** — `editIsDirty` dirty-check guard pre ochranu neuložených zmien
- **Toast notifikácie** — `aria-live="polite"` pre screen readery
- **Kompletná ARIA** — `role=dialog/alertdialog/grid/switch`, `aria-modal`, `aria-current="page"`, `aria-required`, `aria-pressed`, `aria-labelledby`, `aria-live`, `aria-atomic`
- **Klávesová skratka Escape** — zatvára najtopnejší otvorený modal v správnom poradí priority
- **SK/EN i18n** — kompletný preklad všetkých UI textov v oboch jazykoch
- **`xmlEsc()`** — bezpečný export M3U/XSPF atribútov (prevencia XSS)
- **M3U export** — EXTINF formát s plnými atribútmi; iba aktívne kanály
- **XSPF export** — XML formát

#### Changed
- **Architektúra** — z FastAPI+SQLite backendu na čisto statickú SPA hostovanú na Netlify (neskôr Cloudflare Pages)
- **Perzistencia** — z SQLite databázy na `localStorage`

---

## [2.0.0-beta] — 2026-06-14

### Prvý prepis na statickú SPA (Apple HIG)

#### Added
- Apple HIG dizajn systém — CSS premenné, glass morphism, Inter font
- Svetlá / tmavá téma
- Základná Library tabuľka so sortovaním a stránkovaním
- SK/EN jazykový prepínač (`lang-sw` pill)
- PWA manifest + Service Worker (`sw.js`)
- Electron shell pre Windows (`electron/main.js`)
- Capacitor config pre Android (`capacitor.config.json`)
- Bezpečnostné hlavičky cez `netlify.toml` (CSP, HSTS, Permissions-Policy)

---

## [1.0.0] — 2026-06-14

### Počiatočná verzia — FastAPI backend

Pôvodná implementácia s Python backendom. Neskôr nahradená statickou SPA (v2.x).

#### Added
- **FastAPI backend** s SQLite databázou (SQLAlchemy ORM)
- **Channel API** — CRUD operácie, filtrovanie, radenie, stránkovanie, bulk operácie
- **Import/Export API** — M3U, M3U8, XSPF, CSV, plain text
- **EPG service** — integrácia s iptv-org databázou pre TVG-ID a logo matching (fuzzy matching cez rapidfuzz)
- **Vue 3 + Tailwind CSS** frontend SPA bez build kroku
- Import modál s drag-and-drop
- Export modál s výberom formátu a filtrovania
- Channel editor s logo preview, bulk operácie
- EPG auto-matching modál
- Real-time štatistiky dashboard

---

<div align="center">

[⬆ Späť nahor](#-changelog--iptv-playlist-generator) · [📖 README](README.md) · [🌐 Live demo](https://iptvplaylistgen.pages.dev)

</div>
