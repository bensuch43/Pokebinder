'use strict';
/* ==========================================================================
   CONFIG — change here, nothing else is environment-specific
   ========================================================================== */
const CONFIG = {
  version: '3.12.0',
  apiBase: 'https://api.pokemontcg.io/v2',
  pageSize: 250,           // API max
  maxRetries: 2,           // for 429 / 5xx, exponential back-off (then TCGdex takes over for searches)
  setsCacheDays: 7,        // how long the set list (for autocomplete) is cached
  defaultLayout: '3x3',
  storageKey: 'state',     // IndexedDB key
  undoMs: 7000,
  /* Sets where the Pokémon TCG API has missing artist credits (whole sets from sv7 onwards are blank).
     Checked against PokemonTCG/pokemon-tcg-data, Sep 2026. Artist searches also pull uncredited cards
     from these sets so you can pick them by eye. Editable in Settings. */
  uncreditedSets: ['sv7','sv8','sv8pt5','sv9','sv10','me1','me3','me5','svp','swsh12pt5','sv2'],
  uncreditedCacheDays: 7,
  /* TCGdex (https://tcgdex.dev) — second community card database, used only to fill missing artist credits. */
  tcgdexRoot: 'https://api.tcgdex.net/v2',   // + /{language}
  tcgdexCacheDays: 7,
  /* Prices: the Pokémon TCG API returns Cardmarket (EUR, European market — closest to UK) and
     TCGplayer (USD, US market). Neither is in GBP, so we convert using the ECB reference rate. */
  priceSource: 'cardmarket',       // default; changeable in Settings
  priceStaleDays: 3,               // flag prices whose source date is older than this (TCGdex refreshes hourly, so 3 days old means something's wrong)
  priceBatch: 60,                  // card IDs per API call when refreshing prices
  fxUrl: 'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=GBP,USD',   // ECB rates, no key
  fxCacheHours: 12,
  /* Price-sticker sheets. Sizes/margins from Avery UK's published A4 templates — always do one test print
     on plain paper and hold it against a sheet; use the nudge boxes if your printer shifts things. */
  labelSheets: {
    L7160:{ name:'Avery L7160 / J8160 — 21 per sheet (63.5 × 38.1 mm)', cols:3, rows:7, w:63.5, h:38.1, top:15.15, left:7.25, px:66.04, py:38.1 },
    L7159:{ name:'Avery L7159 / J8159 — 24 per sheet (63.5 × 33.9 mm)', cols:3, rows:8, w:63.5, h:33.9, top:12.9, left:7.25, px:66.04, py:33.9 },
    L7163:{ name:'Avery L7163 / J8163 — 14 per sheet (99.1 × 38.1 mm)', cols:2, rows:7, w:99.1, h:38.1, top:15.15, left:4.65, px:101.6, py:38.1 },
    L7651:{ name:'Avery L7651 / J8651 — 65 per sheet (38.1 × 21.2 mm)', cols:5, rows:13, w:38.1, h:21.2, top:10.7, left:4.75, px:40.64, py:21.2 }
  },
  thermalSizes: { '50x30':'50 × 30 mm', '40x30':'40 × 30 mm', '40x20':'40 × 20 mm', '30x15':'30 × 15 mm', '60x40':'60 × 40 mm', 'custom':'Custom size' },
  thermalDpi: 203
};
/* TCGdex set ID → Pokémon TCG API set ID. Generated 2026-11-06 by matching set names (and release dates)
   across both open datasets; checked against all 212 physical Yuka Morii cards (100% matched).
   Sets not listed fall back to: learned mappings → the pattern rule (sv07→sv7, sv08.5→sv8pt5) → set-name lookup. */
const TCGDEX_SET_MAP = {"2011bw":"mcd11","2012bw":"mcd12","2014xy":"mcd14","2015xy":"mcd15","2016xy":"mcd16","2017sm":"mcd17","2018sm":"mcd18","2019sm":"mcd19","2021swsh":"mcd21","2022swsh":"mcd22","30th":"me55","base1":"base1","base2":"base2","base3":"base3","base4":"base4","base5":"base5","basep":"basep","bog":"bp","bw1":"bw1","bw10":"bw10","bw11":"bw11","bw2":"bw2","bw3":"bw3","bw4":"bw4","bw5":"bw5","bw6":"bw6","bw7":"bw7","bw8":"bw8","bw9":"bw9","bwp":"bwp","cel25":"cel25","cel25cc":"cel25c","col1":"col1","dc1":"dc1","det1":"det1","dp1":"dp1","dp2":"dp2","dp3":"dp3","dp4":"dp4","dp5":"dp5","dp6":"dp6","dp7":"dp7","dpp":"dpp","dv1":"dv1","ecard1":"ecard1","ecard2":"ecard2","ecard3":"ecard3","ex1":"ex1","ex10":"ex10","ex11":"ex11","ex12":"ex12","ex13":"ex13","ex14":"ex14","ex15":"ex15","ex16":"ex16","ex2":"ex2","ex3":"ex3","ex4":"ex4","ex5":"ex5","ex6":"ex6","ex7":"ex7","ex8":"ex8","ex9":"ex9","g1":"g1","gym1":"gym1","gym2":"gym2","hgss1":"hgss1","hgss2":"hgss2","hgss3":"hgss3","hgss4":"hgss4","hgssp":"hsp","lc":"base6","me01":"me1","me02":"me2","me02.5":"me2pt5","me03":"me3","me04":"me4","me05":"me5","neo1":"neo1","neo2":"neo2","neo3":"neo3","neo4":"neo4","np":"np","pl1":"pl1","pl2":"pl2","pl3":"pl3","pl4":"pl4","pop1":"pop1","pop2":"pop2","pop3":"pop3","pop4":"pop4","pop5":"pop5","pop6":"pop6","pop7":"pop7","pop8":"pop8","pop9":"pop9","ru1":"ru1","si1":"si1","sm1":"sm1","sm10":"sm10","sm11":"sm11","sm115":"sm115","sm12":"sm12","sm2":"sm2","sm3":"sm3","sm3.5":"sm35","sm4":"sm4","sm5":"sm5","sm6":"sm6","sm7":"sm7","sm7.5":"sm75","sm8":"sm8","sm9":"sm9","sma":"sma","smp":"smp","sv01":"sv1","sv02":"sv2","sv03":"sv3","sv03.5":"sv3pt5","sv04":"sv4","sv04.5":"sv4pt5","sv05":"sv5","sv06":"sv6","sv06.5":"sv6pt5","sv07":"sv7","sv08":"sv8","sv08.5":"sv8pt5","sv09":"sv9","sv10":"sv10","sv10.5b":"zsv10pt5","sv10.5w":"rsv10pt5","sve":"sve","svp":"svp","swsh1":"swsh1","swsh10":"swsh10","swsh10.5":"pgo","swsh10tg":"swsh10tg","swsh11":"swsh11","swsh11tg":"swsh11tg","swsh12":"swsh12","swsh12.5":"swsh12pt5","swsh12.5gg":"swsh12pt5gg","swsh12tg":"swsh12tg","swsh2":"swsh2","swsh3":"swsh3","swsh3.5":"swsh35","swsh4":"swsh4","swsh4.5":"swsh45","swsh4.5sv":"swsh45sv","swsh5":"swsh5","swsh6":"swsh6","swsh7":"swsh7","swsh8":"swsh8","swsh9":"swsh9","swsh9tg":"swsh9tg","swshp":"swshp","tk-ex-latia":"tk1a","tk-ex-latio":"tk1b","tk-ex-m":"tk2b","tk-ex-p":"tk2a","xy0":"xy0","xy1":"xy1","xy10":"xy10","xy11":"xy11","xy12":"xy12","xy2":"xy2","xy3":"xy3","xy4":"xy4","xy5":"xy5","xy6":"xy6","xy7":"xy7","xy8":"xy8","xy9":"xy9","xyp":"xyp"};
/* Printed set code (bottom of the card, e.g. "PBL") → Pokémon TCG API set ID(s). Built 2026-11-06 from the
   API's ptcgoCode values plus TCGdex's official abbreviations. Live ptcgoCodes from the API are merged in at runtime. */
const CODE_MAP = {"30C":["me55","me55c"],"AOR":["xy7"],"AQ":["ecard2"],"AR":["pl4"],"ASC":["me2pt5"],"ASR":["swsh10","swsh10tg"],"ASR:TG":["swsh10tg"],"B2":["base4"],"BCR":["bw7"],"BKP":["xy9"],"BKT":["xy8"],"BLK":["zsv10pt5"],"BLW":["bw1"],"BP":["bp"],"BRS":["swsh9","swsh9tg"],"BRS:TG":["swsh9tg"],"BS":["base1"],"BST":["swsh5"],"BUS":["sm3"],"BWP":["bwp"],"CEC":["sm12"],"CEL":["cel25","cel25c"],"CEL:CC":["cel25c"],"CES":["sm7"],"CG":["ex14"],"CIN":["sm4"],"CL":["col1"],"COL":["col1"],"CPA":["swsh35"],"CRE":["swsh6"],"CRI":["me4"],"CRZ":["swsh12pt5","swsh12pt5gg"],"CRZ:GG":["swsh12pt5gg"],"DAA":["swsh3"],"DCR":["dc1"],"DET":["det1"],"DEX":["bw5"],"DF":["ex15"],"DP":["dp1"],"DR":["ex3"],"DRI":["sv10"],"DRM":["sm75"],"DRV":["dv1"],"DRX":["bw6"],"DS":["ex11"],"DX":["ex8"],"EM":["ex9"],"EP":["bw2"],"EPO":["bw2"],"EVO":["xy12"],"EVS":["swsh7"],"EX":["ecard1"],"FCO":["xy10"],"FFI":["xy3"],"FLF":["xy2"],"FLI":["sm6"],"FO":["base3"],"FST":["swsh8"],"FUT20":["fut20"],"G1":["gym1"],"G2":["gym2"],"GE":["dp4"],"GEN":["g1"],"GRI":["sm2"],"HIF":["sm115","sma"],"HL":["ex5"],"HP":["ex13"],"HS":["hgss1"],"JTG":["sv9"],"JU":["base2"],"KSS":["xy0"],"LA":["dp6"],"LC":["base6"],"LM":["ex12"],"LOR":["swsh11","swsh11tg"],"LOR:TG":["swsh11tg"],"LOT":["sm8"],"LTR":["bw11"],"MA":["ex4"],"MCD11":["mcd11"],"MCD12":["mcd12"],"MCD14":["mcd14"],"MCD15":["mcd15"],"MCD16":["mcd16"],"MCD17":["mcd17"],"MCD18":["mcd18"],"MCD19":["mcd19"],"MCD21":["mcd21"],"MCD22":["mcd22"],"MD":["dp5"],"MEG":["me1"],"MEW":["sv3pt5"],"MT":["dp2"],"N1":["neo1"],"N2":["neo2"],"N3":["neo3"],"N4":["neo4"],"NVI":["bw3"],"NXD":["bw4"],"OBF":["sv3"],"P1":["pop1"],"P2":["pop2"],"P3":["pop3"],"P4":["pop4"],"P5":["pop5"],"P6":["pop6"],"P7":["pop7"],"P8":["pop8"],"P9":["pop9"],"PAF":["sv4pt5"],"PAL":["sv2"],"PAR":["sv4"],"PBL":["me5"],"PFL":["me2"],"PGO":["pgo"],"PHF":["xy4"],"PK":["ex16"],"PL":["pl1"],"PLB":["bw10"],"PLF":["bw9"],"PLS":["bw8"],"POR":["me3"],"PR":["basep"],"PR-BLW":["bwp"],"PR-DPP":["dpp"],"PR-HS":["hsp"],"PR-NP":["np"],"PR-SM":["smp"],"PR-SV":["svp"],"PR-SW":["swshp"],"PR-XY":["xyp"],"PRC":["xy5"],"PRE":["sv8pt5"],"RCL":["swsh2"],"RG":["ex6"],"RM":["ru1"],"RO":["base5"],"ROS":["xy6"],"RR":["pl2"],"RS":["ex1"],"SCR":["sv7"],"SF":["dp7"],"SFA":["sv6pt5"],"SHF":["swsh45","swsh45sv"],"SHF:SV":["swsh45sv"],"SI":["si1"],"SIT":["swsh12","swsh12tg"],"SIT:TG":["swsh12tg"],"SK":["ecard3"],"SLG":["sm35"],"SMP":["smp"],"SS":["ex2"],"SSH":["swsh1"],"SSP":["sv8"],"STS":["xy11"],"SUM":["sm1"],"SV":["pl3"],"SVE":["sve"],"SVI":["sv1"],"SVP":["svp"],"SW":["dp3"],"TEF":["sv5"],"TEU":["sm9"],"TK1A":["tk1a"],"TK1O":["tk1b"],"TK2M":["tk2b"],"TK2P":["tk2a"],"TM":["hgss4"],"TR":["base5","ex7"],"TRI":["hgss4"],"TRR":["ex7"],"TWM":["sv6"],"UD":["hgss3"],"UF":["ex10"],"UL":["hgss2"],"UNB":["sm10"],"UND":["hgss3"],"UNM":["sm11"],"UPR":["sm5"],"VIV":["swsh4"],"WHT":["rsv10pt5"],"XY":["xy1"]};
const LAYOUTS = { '2x2':[2,2], '3x3':[3,3], '4x3':[4,3], '3x4':[3,4], '4x4':[4,4] };
const SORT_LABEL = { release:'release date', dex:'Pokédex no.', set:'set name', name:'card name' };

/* ---------- helpers ---------- */
const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const slug = s => String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'x';
const cmpNum = (a, b) => String(a).localeCompare(String(b), undefined, { numeric:true, sensitivity:'base' });
const sleep = (ms, signal) => new Promise((res, rej) => { const t = setTimeout(res, ms); signal?.addEventListener('abort', () => { clearTimeout(t); rej(new DOMException('Aborted','AbortError')); }); });
const today = () => new Date().toISOString().slice(0,10);
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const ic = (name, cls = '') => `<svg class="i${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
/* Only ever put https:// URLs into href/src — data from APIs, backups or share links is untrusted. */
const safeUrl = u => { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VARIANTS = { normal:'Normal', holo:'Holo', reverse:'Reverse holo', first:'1st edition', pokeball:'Poké Ball', masterball:'Master Ball', any:'Unspecified' };
const VSHORT = { normal:'', holo:'Holo', reverse:'Rev', first:'1st', pokeball:'PB', masterball:'MB', any:'' };
/* Poké Ball / Master Ball reverse-holo patterns (Prismatic Evolutions, Black Bolt / White Flare, Japanese 151 …).
   No free feed prices them separately — TCGdex's Cardmarket figures are one "foil" price for every reverse —
   so they are never given a borrowed price: you set a value (typed in £, or $ straight from PriceCharting). */
/* What's new: shown once after an update (newest first). Keep each list to three plain bullets. */
const WHATS_NEW = [
  { v:'3.12.0', items:['Less in the way: every screen now starts with its own content. Full figures are on Overview → Summary, filters sit behind one button, and the ⋯ button holds refresh, share, print and settings.',
    'Correct any price: open a card and tap “Price wrong?” to type the right value (£ or $) or paste the right Cardmarket page.',
    'Trade from a shared list: ⋯ → Open a shared list, paste the link, and the cards you need are ticked ready to trade. Cards you trade or buy go to the collection that needs them, unless you change it.',
    'Turn binder pages by swiping. Prefer them all at once? Tap All pages under the binder.'] },
  { v:'3.11.3', items:['TCGplayer prices are now live from TCGdex (per printing, updated daily) instead of the Pokémon TCG API’s old figures. Card details show them next to Cardmarket in pounds, so you can see the gap between the two markets. Refresh prices to update.'] },
  { v:'3.11.2', items:['TCGplayer links open the exact card when TCGdex knows its product, so Venonat 10/196 no longer lands on the wrong Venonat. Otherwise they search name + number/set total. Refresh prices once to fill in the product links.'] },
  { v:'3.11.1', items:['Cardmarket estimates now model a minimum card price and postage per order plus per card, fitted from your checks. On your seven checks this roughly halves the error.',
    'New Shopping order, “Most card value (least postage)”: picks the cards that put the most card value in the basket for your budget. When postage eats most of a basket, the Shopping list offers to switch.'] },
  { v:'3.11.0', items:['Overview is split into Summary, Deals, Shopping and Reprints, so the budget planner is one tap away instead of below Deals.',
    'Shopping list estimates now match Cardmarket: record what the Shopping Wizard quotes and budgets scale to it, postage included. Your 1 Dec check (17 cards: £9.96 here, £15.60 + £12 postage there) is already loaded.',
    'Vendor searches mark cards you need, own or have in stock, and list them first. Sell and Trade can take a spare straight from a collection.'] },
  { v:'3.10.0', items:['Printed-code search now works for Japanese, Chinese and Korean cards (e.g. SV2a 151/165): pick the language, or leave it on English and unknown codes are tried in those languages. "Set codes" under the search box lists what each language accepts.',
    'Vendor → Stock → Export…: pick one or several expansions, then download a CSV or text list or share a link. Your cost price is optional in the CSV and never in a shared link.'] },
  { v:'3.9.8', items:['Cards from sets newer than the app (Delta Reign onwards) now link to TCGdex, so they get Cardmarket prices, holo / reverse versions and Poké Ball / Master Ball data. Refresh prices on Stock to fix cards you have already added.'] },
  { v:'3.9.7', items:['Deleting a collection, removing stock or voiding a ledger entry happens straight away, with Undo, instead of an "Are you sure?" step.',
    'Switching screens and vendor tabs eases across instead of jumping (off when Reduce Motion is on).',
    'Fill every pocket in a collection and it gets a small celebration, once.'] },
  { v:'3.9.6', items:['Japanese copies of English cards are valued at the matching Japanese print, Poké Ball / Master Ball included.',
    'Crossed Cardmarket Poké Ball / Master Ball listings are spotted and fixed automatically (button shows Auto-fixed).'] },
  { v:'3.9.3', items:['Poké Ball and Master Ball versions are detected from TCGdex and priced from their own Cardmarket / TCGplayer products.',
    'Stock has Refresh prices; Move spares lets you pick which spares go.'] }
];
const cmpVer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
function showWhatsNew() {
  const seen = S.settings.seenVersion; S.settings.seenVersion = CONFIG.version;
  if (!seen) { save(); return; }   // first run: nothing to announce
  const news = WHATS_NEW.filter(n => cmpVer(n.v, seen) > 0 && cmpVer(n.v, CONFIG.version) <= 0).slice(0, 3);
  save(); if (!news.length) return;
  $('#wn-title').textContent = `What's new in ${CONFIG.version}`;
  $('#wn-body').innerHTML = news.map(n => `<section><h4 class="small muted" style="margin:0 0 4px">Version ${esc(n.v)}</h4><ul class="wn-list">${n.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></section>`).join('')
    + '<p class="small muted" style="margin:0">Full release notes are in README.md alongside the app.</p>';
  $('#dlg-new').showModal();
}
/* Animated screen changes where the browser supports them (Safari 18+, Chrome); instant otherwise or with Reduce Motion. */
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const withTransition = fn => document.startViewTransition && !reducedMotion() ? document.startViewTransition(fn) : fn();
/* A small, one-off celebration when a collection's last pocket is filled. Canvas, no library; skipped with Reduce Motion. */
function celebrate(anchor) {
  if (reducedMotion()) return;
  const cv = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:200';
  document.body.append(cv); const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const r = anchor?.getBoundingClientRect?.() || { left:W / 2, top:H / 3, width:0, height:0 }, ox = r.left + r.width / 2, oy = r.top + r.height / 2;
  const css = getComputedStyle(document.documentElement), cols = ['--accent', '--ok', '--info', '--warn'].map(v => css.getPropertyValue(v).trim() || '#c9a227');
  const P = Array.from({ length:70 }, (_, i) => { const a = Math.PI * (1.1 + Math.random() * 0.8), sp = 4 + Math.random() * 6;
    return { x:ox, y:oy, vx:Math.cos(a) * sp, vy:Math.sin(a) * sp, s:4 + Math.random() * 4, rot:Math.random() * 6, vr:(Math.random() - .5) * .3, c:cols[i % cols.length] }; });
  const t0 = performance.now();
  const step = t => { const k = (t - t0) / 1100; g.clearRect(0, 0, W, H);
    for (const p of P) { p.vy += 0.22; p.x += p.vx; p.y += p.vy; p.rot += p.vr; g.save(); g.globalAlpha = Math.max(0, 1 - k); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
    if (k < 1) requestAnimationFrame(step); else cv.remove(); };
  requestAnimationFrame(step);
}
const PATTERNS = ['pokeball', 'masterball'];
const TD_PARSE = 2;   // bump when the way TCGdex card data is read changes, so saved cards are re-read
const isPattern = v => PATTERNS.includes(v);
const V_ALL = ['normal', 'holo', 'reverse', 'first', ...PATTERNS];
const patternEra = c => !!c && !c.custom && (c.release_date || '') >= '2023-01-01';   // patterns are a Scarlet & Violet-era thing
/* PriceCharting lists these as separate products ("Musharna [Master Ball] #36"); its search jumps straight to the product. */
function pricechartingUrl(c, v) {
  const q = [c?.name || '', v && v !== 'normal' && v !== 'any' ? ({ pokeball:'Poke Ball', masterball:'Master Ball', reverse:'Reverse Holo', first:'1st Edition', holo:'' })[v] : '', c?.lang === 'ja' ? 'Japanese' : '', String(c?.number || '').replace(/^0+(?=\d)/, '')].filter(Boolean).join(' ');
  return 'https://www.pricecharting.com/search-products?type=prices&q=' + encodeURIComponent(q);
}
const CONDITIONS = ['NM', 'LP', 'MP', 'HP', 'DMG'];

/* ---------- storage: IndexedDB with localStorage fallback ---------- */
const Store = {
  db: null,
  open() {
    return new Promise(res => {
      if (!('indexedDB' in window)) return res(null);
      try {
        const r = indexedDB.open('pokebinder', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(this.db = r.result);
        r.onerror = r.onblocked = () => res(null);
      } catch { res(null); }
    });
  },
  get(k) {
    if (!this.db) { try { return Promise.resolve(JSON.parse(localStorage.getItem('pb2_' + k))); } catch { return Promise.resolve(null); } }
    return new Promise(res => {
      const q = this.db.transaction('kv').objectStore('kv').get(k);
      q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null);
    });
  },
  set(k, v) {
    if (!this.db) { localStorage.setItem('pb2_' + k, JSON.stringify(v)); return Promise.resolve(); }
    return new Promise((res, rej) => {
      const tx = this.db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(v, k);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    });
  }
};

/* ---------- state ---------- */
let S;   // persisted state
const UI = { view:'binder', filters:{ text:'', set:'all', status:'all', rarity:'all' }, search:{ results:[], extra:[], extraFilter:'', artist:'', badges:new Map(), noSel:new Set(), sel:new Set(), abort:null, hideHave:false }, infoId:null, layout:null };

const blankState = () => ({ version:2, cards:{}, collections:{}, order:[], activeId:null,
  settings:{ apiKey:'', view:'binder' }, setsCache:null });
/* A collection's source of truth for ownership is `copies` (cardId → variant → {q,c,p,d}:
   quantity, condition, price paid per copy in GBP, date paid). `owned` is a derived cache keyed by
   binder entry (card id, or "cardId|variant" in master-set mode) — see syncOwned(). */
const newCollection = (name, opts={}) => ({ id:'c_' + uid(), name, cardIds:[], owned:{}, copies:{}, history:[],
  layout: opts.layout || CONFIG.defaultLayout, sort: opts.sort || 'release', variantSlots: !!opts.variantSlots, patternSlots: !!opts.patternSlots,
  setBreaks: !!opts.setBreaks, startRight: opts.startRight ?? true, created: Date.now(), updated: Date.now() });
const active = () => S.collections[S.activeId] || null;

let saveTimer;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 250); }
async function flush() {
  clearTimeout(saveTimer);
  try { await Store.set(CONFIG.storageKey, S); }
  catch (e) { toast('Could not save — storage may be full. Export a backup. (' + (e?.message || e) + ')', 'error'); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

/* ---------- card normalisation ---------- */
function normApi(c) {
  return { id:c.id, name:c.name || '?', number:String(c.number ?? ''), set_id:c.set?.id || 'unknown', set_name:c.set?.name || 'Unknown set', ...(c.set?.printedTotal > 0 ? { set_total:+c.set.printedTotal } : {}),
    series:c.set?.series || '', release_date:(c.set?.releaseDate || '').replace(/\//g,'-'), artist:c.artist || '', rarity:c.rarity || '',
    dex:c.nationalPokedexNumbers?.[0] ?? null, supertype:c.supertype || '', ...(/^\d{1,3}$/.test(c.level || '') ? { level:String(c.level) } : {}), img_s:safeUrl(c.images?.small), img_l:safeUrl(c.images?.large), custom:false,
    ...(variantsFromApi(c).length ? { variants:variantsFromApi(c), vEv:Object.fromEntries(variantsFromApi(c).map(v => [v, ['Pokémon TCG API']])) } : {}),
    ...(normPrice(c) ? { price:normPrice(c) } : {}) };   // omit when absent so a merge never wipes older prices
}
/* Which printings exist, inferred from the price feeds (TCGplayer lists one price per printing). */
const TCP_VARIANT = { normal:'normal', holofoil:'holo', unlimitedHolofoil:'holo', reverseHolofoil:'reverse', '1stEditionHolofoil':'first', '1stEditionNormal':'first', unlimitedNormal:'normal' };
function variantsFromApi(c) {
  const v = new Set(Object.keys(c.tcgplayer?.prices || {}).map(k => TCP_VARIANT[k]).filter(Boolean));
  if (c.cardmarket?.prices?.reverseHoloTrend > 0 || c.cardmarket?.prices?.reverseHoloSell > 0) v.add('reverse');
  return ['normal','holo','reverse','first'].filter(x => v.has(x));
}
/* Keep the native-currency figures + the source's own date; convert to GBP at display time. */
function normPrice(c) {
  const out = {}, cm = c.cardmarket, tp = c.tcgplayer, d = s => (s || '').replace(/\//g, '-').slice(0, 10);
  if (cm?.prices) {
    const P = cm.prices;
    const hit = [['trend', P.trendPrice], ['30-day avg', P.avg30], ['avg sell', P.averageSellPrice], ['low', P.lowPrice]].find(([, v]) => v > 0);
    const n = v => v > 0 ? +v : null;
    if (hit) out.cm = { value:hit[1], metric:hit[0], low:n(P.lowPrice), avg30:n(P.avg30), avg7:n(P.avg7), avg1:n(P.avg1), trend:n(P.trendPrice),
      exLow:n(P.lowPriceExPlus),   // lowest listing in Excellent or better — the preferred figure
      updated:d(cm.updatedAt), url:safeUrl(cm.url),
      rev:[P.reverseHoloTrend, P.reverseHoloAvg30, P.reverseHoloSell].find(v => v > 0) ?? null, revLow:n(P.reverseHoloLow), revAvg30:n(P.reverseHoloAvg30), revAvg7:n(P.reverseHoloAvg7) };
  }
  if (tp?.prices) {
    const pref = ['normal','holofoil','1stEditionHolofoil','1stEditionNormal','unlimitedHolofoil','reverseHolofoil'];
    const keys = [...pref.filter(k => tp.prices[k]), ...Object.keys(tp.prices).filter(k => !pref.includes(k))];
    for (const k of keys) { const v = tp.prices[k], val = v?.market ?? v?.mid;
      if (val > 0) { out.tcp = { value:val, metric:`${v.market != null ? 'market' : 'mid'}, ${k.replace(/([A-Z])/g, ' $1').toLowerCase()}`, low:v.low ?? null, updated:d(tp.updatedAt), url:safeUrl(tp.url) }; break; } }
    if (out.tcp) { out.tcp.vars = {};
      for (const [k, v] of Object.entries(tp.prices)) { const vn = TCP_VARIANT[k], val = v?.market ?? v?.mid; if (vn && val > 0 && out.tcp.vars[vn] == null) out.tcp.vars[vn] = val; } }
  }
  if (!out.cm && !out.tcp) return null;
  out.fetched = new Date().toISOString();
  return out;
}
function normV1(c) {   // cards from PokéBinder v1 localStorage
  const img = c.image_url || '';
  return { id:c.card_id, name:c.name || '?', number:String(c.number ?? ''), set_id:c.set_code || 'unknown', set_name:c.set_name || 'Unknown set',
    series:'', release_date:(c.release_date || '').replace(/\//g,'-'), artist:c.artist || '', rarity:'', dex:null, supertype:'',
    img_s:img, img_l:img.replace(/\.png$/, '_hires.png'), custom:c.set_code === 'custom' || String(c.card_id).startsWith('custom-') };
}
function migrateV1() {
  let db, cols, owned;
  try {
    db = JSON.parse(localStorage.getItem('poke_master_db') || 'null');
    cols = JSON.parse(localStorage.getItem('poke_user_collections') || 'null');
    owned = JSON.parse(localStorage.getItem('poke_collected_ids') || '{}') || {};
  } catch { return null; }
  if (!cols || !Object.keys(cols).length) return null;
  const st = blankState();
  (db || []).forEach(c => { if (c?.card_id) st.cards[c.card_id] = normV1(c); });
  for (const [name, arr] of Object.entries(cols)) {
    const col = newCollection(name);
    for (const c of (arr || [])) {
      if (!c?.card_id) continue;
      st.cards[c.card_id] ??= normV1(c);
      if (!col.cardIds.includes(c.card_id)) col.cardIds.push(c.card_id);
      if (owned[c.card_id]) col.copies[c.card_id] = { any:{ q:1 } };
    }
    st.collections[col.id] = col; st.order.push(col.id);
  }
  st.activeId = st.order[0] || null;
  return st;
}

/* ---------- sorting, filtering, binder layout ---------- */
const SORTS = {
  release: (a,b) => (a.release_date||'9999').localeCompare(b.release_date||'9999') || a.set_id.localeCompare(b.set_id) || cmpNum(a.number,b.number) || a.name.localeCompare(b.name),
  dex:     (a,b) => (a.dex ?? 1e6) - (b.dex ?? 1e6) || SORTS.release(a,b),
  set:     (a,b) => a.set_name.localeCompare(b.set_name) || cmpNum(a.number,b.number),
  name:    (a,b) => a.name.localeCompare(b.name) || SORTS.release(a,b)
};
const cardsOf = col => col.cardIds.map(id => S.cards[id]).filter(Boolean);
const cardIdOf = entryId => String(entryId).split('|')[0];
const variantOfEntry = entryId => String(entryId).split('|')[1] || null;
/* Printings for a card in this collection: what the price feeds say exists, plus anything you've logged. */
function variantsOf(c, col) {
  const hide = c.vHide || [], pats = !col || col.patternSlots;
  const set = new Set((c.variants?.length ? c.variants : ['normal']).filter(v => !hide.includes(v) && (pats || !isPattern(v))));
  Object.keys(col?.copies?.[c.id] || {}).forEach(v => { if (v !== 'any' && VARIANTS[v]) set.add(v); });   // anything you've logged always shows
  if (!set.size) set.add((c.variants || []).find(v => !hide.includes(v)) || 'normal');
  return V_ALL.filter(v => set.has(v));
}
/* ---------- which printings exist ----------
   No single source is complete (about a third of TCGdex's English cards have no printing data), so a printing counts
   if ANY of these says it exists. c.vEv records which ones did, shown in the card's details:
     TCGdex       its curated printing list (variants_detailed); entries it generated from defaults only count for Normal, and only when nothing else is known
     TCGplayer    live market listings via TCGdex: one price per printing (Normal / Reverse Holofoil / Holofoil / 1st Edition …)
     Cardmarket   live price guide via TCGdex: reverse-holo price columns (cards from 2002 on, when reverse holos began)
     Pokémon TCG API  TCGplayer/Cardmarket printing keys captured when the card was added (frozen, but printings don't change)
   You can hide a printing that isn't real, or add one; logged copies always show. */
const V_ORDER = ['normal','holo','reverse','first'];
function tcpPrinting(k) { k = String(k).toLowerCase(); return /1st/.test(k) ? 'first' : /reverse/.test(k) ? 'reverse' : /holo/.test(k) ? 'holo' : /normal/.test(k) ? 'normal' : null; }
/* Live TCGplayer prices from TCGdex (market price per printing, USD, updated daily). Replaces the Pokémon TCG API's
   TCGplayer figures, which stopped updating. Main value: normal, then holo, 1st edition, reverse — as the API did. */
function tdTcp(tp) {
  if (!tp || typeof tp !== 'object') return null;
  const vars = {}, low = {};
  for (const [k, v] of Object.entries(tp)) { if (!v || typeof v !== 'object') continue;
    const vn = tcpPrinting(k), val = +v.marketPrice > 0 ? +v.marketPrice : +v.midPrice > 0 ? +v.midPrice : null;
    if (vn && val && val < 1e6 && vars[vn] == null) { vars[vn] = val; if (+v.lowPrice > 0) low[vn] = +v.lowPrice; } }
  const main = ['normal', 'holo', 'first', 'reverse'].find(v => vars[v]); if (!main) return null;
  return { value:vars[main], metric:`market, ${VARIANTS[main].toLowerCase()} (TCGdex)`, low:low[main] ?? null, updated:String(tp.updated || '').slice(0, 10), vars };
}
function printingsFromTd(j, released) {
  const ev = {}, add = (v, s) => { if (v) (ev[v] ||= new Set()).add(s); };
  let weakNormal = false;
  for (const d of Array.isArray(j?.variants_detailed) ? j.variants_detailed : []) {
    const st = (d?.stamp || []).map(String), foil = String(d?.foil || '').toLowerCase();
    const v = st.includes('1st-edition') ? 'first' : st.some(s => s !== 'set-logo') ? null : isPattern(foil) ? foil   // TCGdex marks patterns as foil: "pokeball" / "masterball"
      : ({ normal:'normal', holo:'holo', reverse:'reverse' })[d?.type] || null;   // other stamps (staff, prerelease…) aren't printings here
    if (!v) continue;
    if (d.variantId === 'generated' && v === 'normal') weakNormal = true; else add(v, 'TCGdex');
  }
  for (const k of Object.keys(j?.pricing?.tcgplayer || {})) if (!['unit', 'updated'].includes(k)) add(tcpPrinting(k), 'TCGplayer');
  const cm = j?.pricing?.cardmarket;
  // Cardmarket's foil column means "a reverse exists" — unless TCGdex says the only foils are patterns (Japanese 151 has no plain reverse)
  const patOnly = (ev.pokeball || ev.masterball) && !ev.reverse;
  if (!patOnly && cm && (cm['trend-holo'] > 0 || cm['avg30-holo'] > 0 || cm['low-holo'] > 0) && (released || '9999') >= '2002-05') add('reverse', 'Cardmarket');
  if (weakNormal && !Object.keys(ev).length) add('normal', 'TCGdex');
  return Object.fromEntries(Object.entries(ev).map(([v, s]) => [v, [...s]]));
}
/* Marketplace ids for each pattern from TCGdex. own = Cardmarket has a separate product for the pattern
   (seen on Japanese 151); otherwise the pattern shares the plain card's listing and its figures aren't the pattern's. */
function patternIdsFromTd(j) {
  const vd = Array.isArray(j?.variants_detailed) ? j.variants_detailed : [], base = vd.find(d => !isPattern(String(d?.foil || '').toLowerCase()));
  const id = x => { const n = Number(x); return Number.isInteger(n) && n > 0 && n < 1e9 ? n : null; };
  const baseCm = id(base?.thirdParty?.cardmarket), baseTcp = id(base?.thirdParty?.tcgplayer), out = {};
  for (const d of vd) { const f = String(d?.foil || '').toLowerCase(); if (!isPattern(f) || out[f]) continue;
    const cm = id(d?.thirdParty?.cardmarket), tcp = id(d?.thirdParty?.tcgplayer);
    out[f] = { ...(cm ? { cm } : {}), ...(tcp ? { tcp } : {}), own:!!(cm && cm !== baseCm), ownTcp:!!(tcp && tcp !== baseTcp) }; }
  return out;
}
/* Per-pattern market prices from TCGdex. Each pattern is its own Cardmarket and TCGplayer product. Sellers list
   them as foil, so Cardmarket's "-holo" columns are the pattern's price; its plain columns are thin or empty
   (Master Ball Exeggutor: plain trend €0.25, foil trend €6.50, TCGplayer $9.93). */
function patternPricesFromTd(j) {
  const out = {}, n = x => x > 0 && x < 1e6 ? +x : null;
  for (const d of Array.isArray(j?.variants_detailed) ? j.variants_detailed : []) {
    const f = String(d?.foil || '').toLowerCase(); if (!isPattern(f) || out[f]) continue;
    const cm = d?.pricing?.cardmarket, tp = d?.pricing?.tcgplayer;
    const tpRow = tp && typeof tp === 'object' ? (tp.holofoil || tp['reverse-holofoil'] || Object.values(tp).find(x => x && typeof x === 'object' && x.marketPrice > 0)) : null;
    const rec = { trendH:n(cm?.['trend-holo']), avg30H:n(cm?.['avg30-holo']), avg7H:n(cm?.['avg7-holo']), lowH:n(cm?.['low-holo']), updated:String(cm?.updated || '').slice(0, 10),
      tcp:n(tpRow?.marketPrice), tcpUpd:String(tp?.updated || '').slice(0, 10) };
    if (rec.trendH || rec.avg30H || rec.avg7H || rec.tcp) out[f] = rec;
  }
  return out;
}
function applyPrintings(c, ev) {
  if (!c || !ev || !Object.keys(ev).length) return;
  c.vEv ||= {};
  for (const [v, srcs] of Object.entries(ev)) c.vEv[v] = [...new Set([...(c.vEv[v] || []), ...srcs])];
  c.variants = V_ALL.filter(v => c.vEv[v] || c.variants?.includes(v));
}
const primaryVariant = (c, col) => variantsOf(c, col)[0];
const qtyOf = (col, cardId, v) => col.copies?.[cardId]?.[v]?.q || 0;
const totalQty = (col, cardId) => Object.values(col.copies?.[cardId] || {}).reduce((n, r) => n + (r?.q || 0), 0);
/* Copies held for a binder entry ('any' = migrated / unspecified copies count towards the primary printing). */
function entryQty(col, e) {
  if (!e.variant) return totalQty(col, e.cardId);
  return qtyOf(col, e.cardId, e.variant) + (e.variant === primaryVariant(S.cards[e.cardId] || e, col) ? qtyOf(col, e.cardId, 'any') : 0);
}
/* Spare copies beyond the one that fills the pocket(s). Returns [{v, n}]. */
function sparesOf(col, c) {
  const rec = col.copies?.[c.id]; if (!rec) return [];
  const out = [];
  if (col.variantSlots) {
    const prim = primaryVariant(c, col);
    for (const v of Object.keys(rec)) {
      const slotV = v === 'any' ? prim : v;
      const filledBy = v === 'any' ? (qtyOf(col, c.id, prim) > 0 ? 0 : 1) : 1;   // 'any' only fills if primary has none
      const n = (rec[v]?.q || 0) - (variantsOf(c, col).includes(slotV) ? filledBy : 0);
      if (n > 0) out.push({ v, n });
    }
  } else {
    let slotUsed = false;
    for (const v of [...variantsOf(c, col), 'any'].filter(v => rec[v]?.q > 0)) {
      let n = rec[v].q; if (!slotUsed) { n--; slotUsed = true; }
      if (n > 0) out.push({ v, n });
    }
  }
  return out;
}
const spareCount = (col, c) => sparesOf(col, c).reduce((n, s) => n + s.n, 0);
/* Spares attributable to one binder entry (whole card, or one printing in master-set mode). */
function entrySpares(col, e) {
  const c = S.cards[e.cardId || e.id] || e, sp = sparesOf(col, c);
  if (!e.variant) return sp.reduce((n, s) => n + s.n, 0);
  const prim = primaryVariant(c, col);
  return sp.filter(s => s.v === e.variant || (s.v === 'any' && e.variant === prim)).reduce((n, s) => n + s.n, 0);
}
/* Rebuild the derived `owned` cache from `copies`. */
function syncOwned(col) {
  col.copies ||= {}; const owned = {};
  for (const id of col.cardIds) {
    const c = S.cards[id]; if (!c) continue;
    if (col.variantSlots) { for (const v of variantsOf(c, col)) if (entryQty(col, { cardId:id, variant:v }) > 0) owned[`${id}|${v}`] = true; }
    else if (totalQty(col, id) > 0) owned[id] = true;
  }
  col.owned = owned;
}
const dispName = e => e.variant && e.variant !== 'normal' ? `${e.name} (${VARIANTS[e.variant]})` : e.name;

/* Binder positions are computed over the WHOLE collection (never the filtered view)
   so a card's page/slot is stable regardless of what you're filtering on. */
function computeLayout(col) {
  const [cols, rows] = LAYOUTS[col.layout] || LAYOUTS['3x3'];
  const per = cols * rows;
  const sorted = cardsOf(col).sort(SORTS[col.sort] || SORTS.release);
  // binder entries: one per card, or one per printing in master-set mode
  const cards = col.variantSlots
    ? sorted.flatMap(c => variantsOf(c, col).map(v => ({ ...c, id:`${c.id}|${v}`, cardId:c.id, variant:v })))
    : sorted.map(c => ({ ...c, cardId:c.id, variant:null }));
  const slots = []; let lastSet = null;
  for (const c of cards) {
    if (col.setBreaks && lastSet !== null && c.set_id !== lastSet) while (slots.length % per) slots.push(null);
    slots.push(c); lastSet = c.set_id;
  }
  const pages = [];
  for (let i = 0; i < slots.length; i += per) pages.push(slots.slice(i, i + per));
  if (pages.length) { const last = pages[pages.length - 1]; while (last.length < per) last.push(null); }
  const pos = new Map();
  pages.forEach((p, pi) => p.forEach((c, si) => { if (c) pos.set(c.id, { page:pi + 1, slot:si + 1 }); }));
  return { cols, rows, per, cards, pages, pos };
}
function spreadOf(page, startRight) {
  return startRight ? { spread:Math.floor(page / 2) + 1, side:page % 2 ? 'right' : 'left' }
                    : { spread:Math.ceil(page / 2),      side:page % 2 ? 'left' : 'right' };
}
const posLabel = (col, p) => { if (!p) return '—'; const s = spreadOf(p.page, col.startRight); return `Page ${p.page}, slot ${p.slot} (spread ${s.spread}, ${s.side})`; };

function filtersActive(f = UI.filters) { return !!(f.text || f.set !== 'all' || f.status !== 'all' || f.rarity !== 'all'); }
function matches(c, col, f = UI.filters) {
  if (f.set !== 'all' && c.set_id !== f.set) return false;
  if (f.rarity !== 'all' && (c.rarity || '—') !== f.rarity) return false;
  const own = !!col.owned[c.id];
  if (f.status === 'owned' && !own) return false;
  if (f.status === 'needed' && own) return false;
  if (f.status === 'spare' && !entrySpares(col, c)) return false;
  if (f.text) {
    const hay = `${c.name} ${c.number} ${c.set_name} ${c.set_id} ${c.artist} ${c.rarity} ${c.series}`.toLowerCase();
    if (!f.text.toLowerCase().split(/\s+/).filter(Boolean).every(t => hay.includes(t))) return false;
  }
  return true;
}
function ownedElsewhere(id, exceptId) {
  const cid0 = cardIdOf(id);
  return S.order.filter(cid => cid !== exceptId && totalQty(S.collections[cid], cid0) > 0).map(cid => S.collections[cid].name);
}

/* ==========================================================================
   RENDER
   ========================================================================== */
function render() {
  const col = active();
  renderHeader(col);
  const vendor = UI.view === 'vendor';
  toolbarMode();
  if (col) { syncOwned(col); UI.layout = computeLayout(col); }
  if (vendor) { renderVendor(); return; }
  if (!col) { renderWelcome(); return; }
  syncOwned(col);
  UI.layout = computeLayout(col);
  renderFilterOptions(col);
  renderProgress();
  renderView();
}

/* What sits above the view: Binder and Checklist get one progress line plus search; Overview → Summary gets the full
   figures; the other Overview sections and Vendor get nothing, so their own content starts at the top. */
function toolbarMode() {
  const col = active();
  $('#toolbar').dataset.mode = !col || UI.view === 'vendor' ? 'none' : UI.view === 'sets' ? (ovTab() === 'summary' ? 'summary' : 'overview') : 'cards';
  $('.appbar').classList.toggle('nocol', !col);
  const f = UI.filters, n = ['set', 'status', 'rarity'].filter(k => f[k] !== 'all').length;
  $('#toolbar').classList.toggle('filters-open', !!UI.filtersOpen); $('#f-toggle').setAttribute('aria-expanded', !!UI.filtersOpen); $('#f-toggle').classList.toggle('on', n > 0); $('#f-count').textContent = n || '';
}
function renderHeader(col) {
  const sel = $('#col-select');
  sel.innerHTML = S.order.map(id => { const c = S.collections[id]; return `<option value="${esc(id)}"${id === S.activeId ? ' selected' : ''}>${esc(c.name)} (${c.cardIds.length})</option>`; }).join('');
  $('#colpick').classList.toggle('hidden', !col);
  $$('[data-view]').forEach(b => b.setAttribute('aria-selected', b.dataset.view === UI.view));
  if (col) {
    const [c, r] = LAYOUTS[col.layout] || [3,3];
    $('#layout-note').textContent = `${c * r}-pocket · ${SORT_LABEL[col.sort] || col.sort} order${col.variantSlots ? ' · master set' : ''}${col.setBreaks ? ' · new page per set' : ''}`;
  }
}

function renderFilterOptions(col) {
  const cards = UI.layout.cards;
  const sets = new Map();
  [...cards].sort(SORTS.release).forEach(c => { if (!sets.has(c.set_id)) sets.set(c.set_id, c); });
  const f = UI.filters;
  if (f.set !== 'all' && !sets.has(f.set)) f.set = 'all';
  $('#f-set').innerHTML = `<option value="all">All sets (${sets.size})</option>` +
    [...sets.values()].map(c => `<option value="${esc(c.set_id)}"${c.set_id === f.set ? ' selected' : ''}>${esc(c.set_name)}${c.release_date ? ' · ' + esc(c.release_date.slice(0,4)) : ''}</option>`).join('');
  const rar = [...new Set(cards.map(c => c.rarity || '—'))].sort();
  if (f.rarity !== 'all' && !rar.includes(f.rarity)) f.rarity = 'all';
  $('#f-rarity').innerHTML = `<option value="all">All rarities</option>` + rar.map(r => `<option${r === f.rarity ? ' selected' : ''}>${esc(r)}</option>`).join('');
  $('#f-status').value = f.status;
  if ($('#f-text').value !== f.text) $('#f-text').value = f.text;
}

/* ---------- prices ---------- */
const GBP = new Intl.NumberFormat('en-GB', { style:'currency', currency:'GBP' });
const NATIVE = { GBP:new Intl.NumberFormat('en-GB', { style:'currency', currency:'GBP' }), EUR:new Intl.NumberFormat('en-GB', { style:'currency', currency:'EUR' }), USD:new Intl.NumberFormat('en-GB', { style:'currency', currency:'USD' }) };
function fxRate(cur) {
  const m = parseFloat(S.settings.fx?.[cur]); if (m > 0) return m;
  if (!S.fx) return null;
  return cur === 'EUR' ? S.fx.eur : S.fx.usd;
}
function fxLabel(cur) {
  if (parseFloat(S.settings.fx?.[cur]) > 0) return `your rate £${S.settings.fx[cur]} per ${cur === 'EUR' ? '€' : '$'}1`;
  return S.fx ? `£${(cur === 'EUR' ? S.fx.eur : S.fx.usd).toFixed(4)} per ${cur === 'EUR' ? '€' : '$'}1, ECB ${S.fx.date}` : 'no exchange rate yet';
}
/* → { gbp, native, cur, src, metric, date, url, fetched, stale, fallback } or null */
/* ---------- price figures, data quality and trend ----------
   Primary source: TCGdex, which republishes Cardmarket's official price guide every hour.
   The Pokémon TCG API's own prices stopped updating (last data 1 July 2026), so they're only used
   when TCGdex has nothing for a card — and then they're flagged stale.
     good     = your chosen figure, price date within CONFIG.priceStaleDays
     fallback = chosen figure missing, so another fresh figure (trend → 30-day → 7-day average) is used
     stale    = only old data exists — shown, but flagged red */
const PRICE_FIG = { trend:'trend', avg30:'30-day average', avg7:'7-day average', low:'lowest listing (any condition)' };
const FIG_FALLBACK = ['trend', 'avg30', 'avg7'];
const figPref = () => PRICE_FIG[S.settings.priceFig] ? S.settings.priceFig : 'trend';
const isFresh = d => !!d && (Date.now() - Date.parse(d)) / 864e5 <= CONFIG.priceStaleDays;
function cmFigures(c, variant) {
  const pr = c?.price || {}, cm = pr.cm, td = pr.td, rev = variant === 'reverse', out = [];
  const add = (fig, value, src, date) => { if (value > 0) out.push({ fig, value:+value, src, date:date || '', fresh:isFresh(date) }); };
  if (td) {
    const S_ = 'Cardmarket (via TCGdex, hourly)';
    // Cardmarket's "-holo" columns are the reverse-holo/foil version of the product
    if (rev) { add('trend', td.trendH, S_, td.updated); add('avg30', td.avg30H, S_, td.updated); add('avg7', td.avg7H, S_, td.updated); add('low', td.lowH, S_, td.updated); }
    else { add('trend', td.trend, S_, td.updated); add('avg30', td.avg30, S_, td.updated); add('avg7', td.avg7, S_, td.updated); add('low', td.low, S_, td.updated); }
  } else if (cm) {   // legacy: Pokémon TCG API prices (frozen since July 2026)
    const S_ = 'Cardmarket (via Pokémon TCG API, no longer updated)';
    if (rev) { add('trend', cm.rev, S_, cm.updated); add('avg30', cm.revAvg30, S_, cm.updated); add('avg7', cm.revAvg7, S_, cm.updated); add('low', cm.revLow, S_, cm.updated); }
    else { add('trend', cm.trend ?? (cm.metric === 'trend' ? cm.value : null), S_, cm.updated); add('avg30', cm.avg30, S_, cm.updated); add('avg7', cm.avg7, S_, cm.updated); add('low', cm.low, S_, cm.updated); }
  }
  return out;
}
/* 7-day vs 30-day average from the freshest source: ▲ / ▼ when they differ by more than 5%. */
function cmTrend(c, variant) {
  const pr = c?.price || {}, rev = variant === 'reverse', cands = [];
  if (pr.td) cands.push({ a7:rev ? pr.td.avg7H : pr.td.avg7, a30:rev ? pr.td.avg30H : pr.td.avg30, d:pr.td.updated });
  else if (pr.cm) cands.push({ a7:rev ? pr.cm.revAvg7 : pr.cm.avg7, a30:rev ? pr.cm.revAvg30 : pr.cm.avg30, d:pr.cm.updated });
  const t = cands.filter(x => x.a7 > 0 && x.a30 > 0).sort((x, y) => (y.d || '').localeCompare(x.d || ''))[0];
  if (!t) return null;
  const pct = Math.round((t.a7 - t.a30) / t.a30 * 100);
  return { pct, dir:pct > 5 ? 'up' : pct < -5 ? 'down' : 'flat', fresh:isFresh(t.d) };
}
function pickCardmarket(c, variant) {
  const figs = cmFigures(c, variant); if (!figs.length) return null;
  const want = figPref();
  const best = list => list.sort((x, y) => (y.date || '').localeCompare(x.date || '') || (y.src.includes('TCGdex') - x.src.includes('TCGdex')))[0];   // newest; TCGdex wins ties
  let hit = best(figs.filter(f => f.fig === want && f.fresh)), status = 'good';
  if (!hit) { for (const fb of FIG_FALLBACK) { hit = best(figs.filter(f => f.fig === fb && f.fresh)); if (hit) break; } status = 'fallback'; }
  if (!hit) { hit = best(figs.filter(f => f.fig === want)) || FIG_FALLBACK.map(f => best(figs.filter(x => x.fig === f))).find(Boolean) || best(figs); status = 'stale'; }
  return { hit, status, want };
}
/* Market figure for a pattern from its own product: Cardmarket foil columns or TCGplayer, by your price-source setting. */
/* TCGdex has some cards' Cardmarket Poké Ball and Master Ball products the wrong way round (White Flare Vanillish,
   Simisear, Heatmor, Swadloon …). When TCGplayer prices both patterns, a crossed match is easy to see:
   Cardmarket's Poké Ball ≈ TCGplayer's Master Ball and vice versa. Corrected automatically when the crossed pairing
   fits at least 4× better than the straight one; you can override per card (c.patSwap true/false; unset = automatic). */
function cmSwapAuto(c) {
  const P = c?.patPx?.pokeball, M = c?.patPx?.masterball; if (!P || !M) return false;
  const cmv = x => x?.trendH || x?.avg30H || x?.avg7H, a = cmv(P), b = cmv(M), p = P.tcp, m = M.tcp;
  if (!(a > 0 && b > 0 && p > 0 && m > 0)) return false;
  const er = fxRate('EUR') || 1, ur = fxRate('USD') || 1, L = (x, y) => Math.abs(Math.log((x * er) / (y * ur)));
  const straight = L(a, p) + L(b, m), crossed = L(a, m) + L(b, p);
  return straight - crossed > Math.log(4) && crossed < Math.log(9);
}
const cmSwapped = c => typeof c?.patSwap === 'boolean' ? c.patSwap : cmSwapAuto(c);
const patKey = (c, v) => cmSwapped(c) ? (v === 'pokeball' ? 'masterball' : 'pokeball') : v;
function patternFeed(c, v) {
  const fc = c?.patPx?.[patKey(c, v)], ft = c?.patPx?.[v];   // the swap applies to Cardmarket only; TCGplayer keeps its own mapping
  if (!fc && !ft) return null;
  const f = { trendH:fc?.trendH, avg30H:fc?.avg30H, avg7H:fc?.avg7H, lowH:fc?.lowH, updated:fc?.updated || '', tcp:ft?.tcp, tcpUpd:ft?.tcpUpd || '' };
  const MAP = { trend:'trendH', avg30:'avg30H', avg7:'avg7H', low:'lowH' }, want = figPref();
  let fig = want, cmV = f[MAP[want]];
  if (!(cmV > 0)) for (const k of FIG_FALLBACK) if (f[MAP[k]] > 0) { fig = k; cmV = f[MAP[k]]; break; }
  const er = fxRate('EUR'), ur = fxRate('USD');
  const cm = cmV > 0 ? { gbp:er ? cmV * er : null, native:cmV, cur:'EUR', src:'Cardmarket, foil (pattern product, via TCGdex)', metric:PRICE_FIG[fig], fig, date:f.updated } : null;
  const tp = f.tcp > 0 ? { gbp:ur ? f.tcp * ur : null, native:f.tcp, cur:'USD', src:'TCGplayer (pattern product, via TCGdex)', metric:'market price', fig:'market', date:f.tcpUpd } : null;
  const tcpFirst = (S.settings.priceSource || CONFIG.priceSource) === 'tcgplayer', pick = (tcpFirst ? tp || cm : cm || tp);
  return pick ? { ...pick, cm, tp, fallbackSrc:pick === (tcpFirst ? cm : tp) } : null;
}
/* Your value wins. Otherwise the pattern's market price, marked amber when the sources look mixed up:
   Cardmarket and TCGplayer more than 3× apart, or a Poké Ball priced well above the same card's Master Ball. */
const valueKey = (c, v) => v && v !== 'any' ? v : primaryVariant(c);
const manualOf = (c, v) => { if (!c?.pp) return null; const x = c.pp[valueKey(c, v)]; return x?.gbp > 0 ? x : null; };
const manualPrice = (x, url) => ({ gbp:x.gbp, native:x.gbp, cur:'GBP', src:x.usd ? `your value ($${x.usd.toFixed(2)})` : 'your value', metric:'value you set', fig:'manual', want:'manual',
  date:x.at || '', url, fetched:x.at || '', status:'manual', stale:false, fallback:false, trend:null });
function patternPrice(c, v) {
  const x = c?.pp?.[v];
  if (x?.gbp > 0) return manualPrice(x, pricechartingUrl(c, v));
  const f = patternFeed(c, v); if (!f) return null;
  const notes = [];
  if (f.cm?.gbp && f.tp?.gbp) { const hi = Math.max(f.cm.gbp, f.tp.gbp), lo = Math.min(f.cm.gbp, f.tp.gbp); if (hi > 1 && hi / lo > 3) notes.push(`Cardmarket ${GBP.format(f.cm.gbp)} vs TCGplayer ${GBP.format(f.tp.gbp)}`); }
  const pb = patternFeed(c, 'pokeball')?.gbp, mb = patternFeed(c, 'masterball')?.gbp;
  if (pb > 1 && mb > 0 && pb > mb * 1.5) notes.push('Poké Ball priced above Master Ball');
  const fresh = isFresh(f.date || f.cm?.date || f.tp?.date), status = notes.length || f.fallbackSrc ? 'fallback' : fresh ? 'good' : 'stale';
  const fixed = f.cur === 'EUR' && cmSwapped(c) ? (typeof c.patSwap === 'boolean' ? '; Poké Ball / Master Ball listings swapped by you' : '; TCGdex had the Poké Ball / Master Ball listings the wrong way round, corrected automatically') : '';
  return { gbp:f.gbp, native:f.native, cur:f.cur, src:f.src.replace(/\)$/, fixed + ')'), metric:f.metric, fig:f.fig, want:figPref(), date:f.date, url:patternCmUrl(c, v) || pricechartingUrl(c, v), fetched:c.price?.td?.fetched || '',
    status, stale:status === 'stale', fallback:status === 'fallback', trend:null, note:notes.join('; '), feed:f };
}
/* Set (or clear) your value for one printing of a card. Accepts "8.50", "£8.50" or "$11.06" (converted at the current $ rate). */
function setPatternValue(id, v, raw) {
  const c = S.cards[id]; if (!c || !V_ALL.includes(v)) return false;
  const t = String(raw || '').trim().replace(/,/g, '');
  if (!t) { if (c.pp) { delete c.pp[v]; if (!Object.keys(c.pp).length) delete c.pp; } save(); return true; }
  const usd = /^(\$|us\$|usd)/i.test(t) || /usd$/i.test(t), n = parseFloat(t.replace(/[^0-9.]/g, ''));
  if (!(n > 0 && n < 1e6)) { toast('Type a value like 8.50 or $11.06', 'warn'); return false; }
  let gbp = n;
  if (usd) { const r = fxRate('USD'); if (!r) { toast('No $ exchange rate yet — type the value in £, or go online once', 'warn'); return false; } gbp = n * r; }
  (c.pp ||= {})[v] = { gbp:Math.round(gbp * 100) / 100, at:today(), ...(usd ? { usd:Math.round(n * 100) / 100 } : {}) };
  save(); return true;
}
function patternValueHtml(id, v, compact) {
  const c = S.cards[id]; if (!c || !V_ALL.includes(v)) return '';
  const pat = isPattern(v), x = c.pp?.[v], f = pat ? patternFeed(c, v) : null, mk = !pat || f ? priceOf({ ...c, pp:null }, v) : null;   // market figure, ignoring your value
  const other = f?.cm && f?.tp ? (f.cur === 'EUR' ? `TCGplayer ${NATIVE.USD.format(f.tp.native)}` : `Cardmarket ${NATIVE.EUR.format(f.cm.native)}`) : '';
  const feedLine = mk ? `Market ${priceHtml(mk)}${other ? ` <span class="muted">(${other})</span>` : ''}${mk.note ? `<br><span class="down">${esc(mk.note)}: listings may be mixed up, check before trading</span>` : ''}` : '';
  return `<div class="ppv${compact ? ' compact' : ''}"><span class="small ppv-h">${esc(VARIANTS[v])} value <span class="muted">(£, or $)</span></span>
    <input class="inp" data-ppv="${esc(id)}" data-v="${v}" inputmode="decimal" autocomplete="off" placeholder="${mk?.gbp != null ? mk.gbp.toFixed(2) : 'e.g. 8.50'}" value="${x ? x.gbp.toFixed(2) : ''}" aria-label="${esc(VARIANTS[v])} value in pounds, or dollars with a $ sign">
    <span class="ppv-links"><a class="btn sm ghost" href="${esc(pricechartingUrl(c, v))}" target="_blank" rel="noopener noreferrer">PriceCharting</a>${patternCmUrl(c, v) ? `<a class="btn sm ghost" href="${esc(patternCmUrl(c, v))}" target="_blank" rel="noopener noreferrer">Cardmarket</a>` : ''}
      ${c.patIds?.pokeball && c.patIds?.masterball ? `<button type="button" class="btn sm ghost" data-patswap="${esc(id)}" aria-pressed="${cmSwapped(c)}" title="${typeof c.patSwap === 'boolean' ? 'Your setting. Tap to go back to automatic.' : cmSwapAuto(c) ? 'Cardmarket listings were the wrong way round in TCGdex and have been corrected automatically. Tap if that is wrong.' : 'Cardmarket link and price for Poké Ball and Master Ball the wrong way round? Tap to swap them (Cardmarket only).'}" aria-label="Cardmarket Poké Ball and Master Ball swap">${typeof c.patSwap === 'boolean' ? (c.patSwap ? 'Swapped (you) ✓' : 'Not swapped (you)') : cmSwapAuto(c) ? 'Auto-fixed ✓' : 'Swapped?'}</button>` : ''}
      ${c.custom || !pat ? '' : `<button type="button" class="btn sm ghost" data-tdcopy="${esc(id)}" title="Copy this card's raw TCGdex data to report a problem">Data</button>`}</span>
    ${x ? `<small class="muted">Your value: ${x.usd ? `$${x.usd.toFixed(2)} → ` : ''}set ${esc(x.at)}${feedLine ? ` · overrides ${feedLine.replace(/^Market /, 'market ')}` : ''}. Clear the box to use the market price.</small>`
      : feedLine ? `<small>${feedLine}. Type a value to override it.</small>` : `<small class="muted">${compact ? 'No market price yet — refresh prices, or look it up.' : 'No market price yet. Look it up and type a value.'}</small>`}</div>`;
}
document.addEventListener('click', async e => {
  const sw = e.target.closest?.('[data-patswap]'), cp = e.target.closest?.('[data-tdcopy]'); if (!sw && !cp) return;
  if (sw) { const c = S.cards[sw.dataset.patswap]; if (!c) return;
    if (typeof c.patSwap === 'boolean') { delete c.patSwap; toast(`${c.name}: back to automatic — ${cmSwapAuto(c) ? 'listings corrected' : 'listings used as TCGdex has them'}`, 'success'); }
    else { c.patSwap = !cmSwapAuto(c); toast(c.patSwap ? `${c.name}: Cardmarket's Poké Ball and Master Ball listings swapped` : `${c.name}: automatic correction turned off for this card`, 'success'); }
    save();
    render(); if ($('#dlg-info')?.open && UI.infoId) openInfo(UI.infoId); if ($('#dlg-lot')?.open && typeof lotMarketNote === 'function') lotMarketNote(); return; }
  copyTdData(cp.dataset.tdcopy, cp);
});
/* One card's raw TCGdex version data, for reporting a problem (copied to the clipboard). */
/* Other cards with the same name in the same set, with the Cardmarket / TCGplayer ids TCGdex gives them —
   shows straight away if two of them point at each other's product. */
async function sameNameSiblings(lang, j) {
  try {
    const st = await tdSet(lang, String(j.set?.id || '')), sib = Object.values(st?.m || {}).filter(b => b.id !== j.id && normName(b.name) === normName(j.name)).slice(0, 4);
    if (!sib.length) return ['same name in this set: none'];
    return ['same name in this set:', ...await Promise.all(sib.map(async b => { const s = await tdJson(lang, `/cards/${encodeURIComponent(b.id)}`).catch(() => null);
      return `- ${b.id} #${b.localId}: card-level cm=${s?.thirdParty?.cardmarket ?? '-'} tcp=${s?.thirdParty?.tcgplayer ?? '-'} · versions ${(s?.variants_detailed || []).map(d => `${d.type} cm=${d.thirdParty?.cardmarket ?? '-'}`).join(', ') || '-'} · pricing idProduct ${s?.pricing?.cardmarket?.idProduct ?? '-'} trend ${s?.pricing?.cardmarket?.trend ?? '-'}`; }))];
  } catch { return ['same name in this set: could not check']; }
}
async function copyTdData(id, btn) {
  const c = S.cards[id]; if (!c) return;
  if (btn) { btn.disabled = true; btn.textContent = 'Fetching…'; }
  let text;
  try {
    const tid = c.tdId || await tcgdexIdFor(c), j = tid ? await tdJson(c.lang || 'en', `/cards/${encodeURIComponent(tid)}`) : null;
    if (!j) text = `${c.name} (${c.id}): TCGdex has no card for ${tid || 'this card'}`;
    else { const vd = Array.isArray(j.variants_detailed) ? j.variants_detailed : [];
      text = [`PokéBinder ${CONFIG.version} · TCGdex data · ${c.lang || 'en'}/${j.id} ${j.name} (${j.rarity || '?'}) · set ${j.set?.name || '?'}`,
        `app: versions ${variantsOf(c).join(', ')} · patterns read ${Object.keys(patternIdsFromTd(j)).join(', ') || 'none'}${typeof c.patSwap === 'boolean' ? (c.patSwap ? ' · swapped by you' : ' · swap turned off by you') : cmSwapAuto(c) ? ' · Cardmarket auto-corrected (crossed with TCGplayer)' : ''}`,
        `app: card ${c.id} #${c.number} · tdId ${tid} · cmId ${c.cmId ?? '-'} · tcpId ${c.tcpId ?? '-'} · card-level cm=${j.thirdParty?.cardmarket ?? '-'} tcp=${j.thirdParty?.tcgplayer ?? '-'} · pricing idProduct ${j.pricing?.cardmarket?.idProduct ?? '-'} trend ${j.pricing?.cardmarket?.trend ?? '-'}`,
        ...(await sameNameSiblings(c.lang || 'en', j)),
        `variants: ${JSON.stringify(j.variants || null)}`,
        ...vd.map(d => `- ${d.type}${d.foil ? '/' + d.foil : ''}${(d.stamp || []).length ? ' stamp=' + d.stamp.join('+') : ''} cm=${d.thirdParty?.cardmarket ?? '-'} tcp=${d.thirdParty?.tcgplayer ?? '-'} · cm foil trend ${d.pricing?.cardmarket?.['trend-holo'] ?? '-'} · tcp ${Object.values(d.pricing?.tcgplayer || {}).find(x => x?.marketPrice)?.marketPrice ?? '-'}`)].join('\n'); }
  } catch (e) { text = `${c.name} (${c.id}): couldn't reach TCGdex (${e.message})`; }
  try { await navigator.clipboard.writeText(text); toast('TCGdex data copied — paste it into the chat', 'success'); }
  catch { $('#tdc-out').value = text; $('#tdc-status').textContent = 'Couldn’t copy automatically: select the text below and copy it.'; $('#tdc-copy').disabled = false; if (!$('#dlg-tdcheck').open) $('#dlg-tdcheck').showModal(); }
  if (btn) { btn.disabled = false; btn.textContent = btn.closest('.ppv') ? 'Data' : 'TCGdex data'; }
}
document.addEventListener('change', e => {
  const el = e.target; if (!el?.dataset?.ppv) return;
  if (!setPatternValue(el.dataset.ppv, el.dataset.v, el.value)) return;
  toast(el.value.trim() ? `${VARIANTS[el.dataset.v]} value saved` : `${VARIANTS[el.dataset.v]} value cleared`, 'success');
  render(); if ($('#dlg-info')?.open && UI.infoId) openInfo(UI.infoId); if ($('#dlg-lot')?.open && typeof lotMarketNote === 'function') lotMarketNote();
});
/* Price for a card, or for one printing of it (entries carry .variant; or pass one explicitly). */
function priceOf(c, variant = c?.variant) {
  if (isPattern(variant)) return patternPrice(c, variant);
  const own = manualOf(c, variant); if (own) return manualPrice(own, cardmarketUrl(c));   // your correction wins over every feed
  const pr = c?.price; if (!pr) return null;
  const pref = S.settings.priceSource || CONFIG.priceSource;
  if (pref !== 'tcgplayer' && (pr.cm || pr.td)) {
    const p = pickCardmarket(c, variant && variant !== 'any' ? variant : null);
    if (p) { const rate = fxRate('EUR'), h = p.hit;
      return { gbp:rate ? h.value * rate : null, native:h.value, cur:'EUR', src:h.src, metric:PRICE_FIG[h.fig], fig:h.fig, want:p.want, date:h.date, url:cardmarketUrl(c),
        fetched:pr.td?.fetched && pr.td.fetched > (pr.fetched || '') ? pr.td.fetched : pr.fetched, status:p.status, stale:p.status === 'stale', fallback:p.status === 'fallback', trend:cmTrend(c, variant) }; }
  }
  const order = pref === 'tcgplayer' ? ['tcp','cm'] : ['cm','tcp'];
  for (const k of order) {
    const q = pr[k]; if (!q || !(q.value > 0)) continue;
    let value = q.value, metric = q.metric;
    if (variant && variant !== 'any') {
      if (k === 'tcp' && q.vars?.[variant] > 0) { value = q.vars[variant]; metric = `market, ${VARIANTS[variant].toLowerCase()}`; }
      else if (k === 'cm' && variant === 'reverse' && q.rev > 0) { value = q.rev; metric = 'reverse holo trend'; }
    }
    const cur = k === 'cm' ? 'EUR' : 'USD', rate = fxRate(cur);
    const age = q.updated ? (Date.now() - Date.parse(q.updated)) / 864e5 : Infinity;
    const st = age > CONFIG.priceStaleDays ? 'stale' : k !== order[0] ? 'fallback' : 'good';
    return { gbp:rate ? value * rate : null, native:value, cur, src:k === 'cm' ? 'Cardmarket' : 'TCGplayer', metric,
      date:q.updated, url:k === 'cm' ? cardmarketUrl(c) : tcgplayerUrl(c), fetched:pr.fetched, status:st, stale:st === 'stale', fallback:st === 'fallback', trend:null };
  }
  return null;
}
/* Value of every copy you hold (all printings × quantity), what you paid, and gain/loss on copies with a price paid. */
function ownedTotals(col, onlyIds) {
  let value = 0, paid = 0, plValue = 0, copies = 0, withPaid = 0, unpriced = 0;
  for (const id of (onlyIds || col.cardIds)) {
    const c = S.cards[id], rec = col.copies?.[id]; if (!c || !rec) continue;
    for (const [v, r] of Object.entries(rec)) {
      const q = r?.q || 0; if (!q) continue;
      copies += q;
      const g = copyGbp(c, v === 'any' ? primaryVariant(c, col) : v, r);
      if (g != null) value += g * q; else unpriced += q;
      if (r.p > 0) { paid += r.p * q; withPaid += q; if (g != null) plValue += g * q; }
    }
  }
  return { value, paid, pl:plValue - paid, copies, withPaid, unpriced };
}
/* Japanese print with the same artwork (same Pokémon, artist and rarity tier — see jpAlternatives), from the
   saved matches, skipping ones you've said aren't the same card. Cheapest with a usable price wins. */
/* Cheapest matching Japanese print (same Pokémon, artist and rarity tier). With a Poké Ball / Master Ball version,
   the Japanese print's own pattern product (Cardmarket lists those separately, e.g. "White Flare JP: Additional"). */
function bestJp(c, v) {
  const hit = S.jpAlt?.[c?.id]; if (!hit || hit.v < 3) return null;
  let best = null; const pat = isPattern(v);
  for (const id of hit.ids) { if ((S.jpReject?.[c.id] || []).includes(id)) continue; const j = S.cards[id], pi = j && (pat ? priceOf(j, v) : priceOf(j));
    if (pi?.gbp > 0 && pi.status !== 'stale' && (!best || pi.gbp < best.pi.gbp)) best = { c:j, pi }; }
  return best;
}
const jpEligible = (c, v) => !!(c && !c.custom && !c.lang && c.dex && c.artist && (!v || v === 'normal' || v === 'holo'));   // Japanese sets have no like-for-like reverse holo / 1st edition
/* Value of one logged copy. A Japanese copy is valued at its matching Japanese print when one is known. Other
   languages use the card's Cardmarket price: the price guide has one set of figures per card, not per language. */
function copyGbp(c, v, rec) {
  if (rec?.l === 'ja') { const j = bestJp(c, v); if (j) return j.pi.gbp; }
  return priceOf(c, v)?.gbp ?? null;
}
/* One value snapshot per collection per day, for the Overview chart. Uses the latest prices you've fetched. */
function recordSnapshot(col) {
  if (!col) return;
  const t = ownedTotals(col), need = sumValue(UI.layout && col.id === S.activeId ? UI.layout.cards.filter(e => !col.owned[e.id]) : []);
  if (!t.value && !need.gbp) return;
  col.history ||= [];
  const snap = { d:today(), v:Math.round(t.value * 100) / 100, n:Math.round(need.gbp * 100) / 100, p:Math.round(t.paid * 100) / 100 };
  const last = col.history[col.history.length - 1];
  if (last?.d === snap.d) col.history[col.history.length - 1] = snap; else col.history.push(snap);
  if (col.history.length > 730) col.history.splice(0, col.history.length - 730);
  save();
}
const fmtPrice = pi => !pi ? '—' : pi.gbp != null ? GBP.format(pi.gbp) : NATIVE[pi.cur].format(pi.native);
/* prices.pokemontcg.io redirect links no longer load, so link to each marketplace's own search instead. */
/* Cardmarket product page when TCGdex gave us the product id (Products?idProduct=…), otherwise a name search.
   Japanese/Korean/Chinese cards fall back to searching the English name you pass as `fallbackName`, as Cardmarket lists them in English. */
/* A Cardmarket product address pasted by you. Only www.cardmarket.com product pages are accepted. */
function cleanCmUrl(raw) {
  try { const u = new URL(String(raw).trim()); u.hash = '';
    const ok = u.protocol === 'https:' && u.hostname === 'www.cardmarket.com' && /^\/[a-z]{2}\/Pokemon\/Products(\/Singles\/|$|\?)/i.test(u.pathname) && (u.pathname.length > 25 || /^\d+$/.test(u.searchParams.get('idProduct') || ''));
    return ok && u.href.length <= 300 && !u.username && !u.port ? u.href : ''; } catch { return ''; }
}
const cardmarketUrl = (c, fallbackName) => c?.cmUrl ? c.cmUrl : c?.cmId > 0 ? `https://www.cardmarket.com/en/Pokemon/Products?idProduct=${c.cmId}`
  : (fallbackName || (!c?.lang && c?.name)) ? `https://www.cardmarket.com/en/Pokemon/Products/Search?searchString=${encodeURIComponent(fallbackName || c.name)}` : '';
/* Cardmarket product id from a TCGdex card: card-level, first variant that has one, or the price record. */
const cmIdOf = j => [j?.thirdParty?.cardmarket, ...(j?.variants_detailed || []).map(v => v?.thirdParty?.cardmarket), j?.pricing?.cardmarket?.idProduct]
  .map(Number).find(n => Number.isInteger(n) && n > 0 && n < 1e9) || null;
/* TCGplayer product id from a TCGdex card: card level, else the first plain (non-pattern, unstamped) version that has one.
   Normal and reverse share one TCGplayer product; Poké Ball / Master Ball have their own (kept in patIds). */
const cmTwin = c => c?.cmId > 0 && !c.cmUrl ? Object.values(S.cards).find(x => x.id !== c.id && x.cmId === c.cmId && x.set_id === c.set_id && normNo(x.number) !== normNo(c.number)) || null : null;
const tcpIdOf = j => [j?.thirdParty?.tcgplayer, ...(j?.variants_detailed || []).filter(d => !isPattern(String(d?.foil || '').toLowerCase()) && !(d?.stamp || []).length).map(d => d?.thirdParty?.tcgplayer)]
  .map(Number).find(n => Number.isInteger(n) && n > 0 && n < 1e9) || null;
const setTotalOf = j => { const n = +(j?.set?.cardCount?.official); return Number.isInteger(n) && n > 0 && n < 2000 ? n : null; };
const patternCmUrl = (c, v) => { const k = patKey(c, v); return c?.patIds?.[k]?.own ? `https://www.cardmarket.com/en/Pokemon/Products?idProduct=${c.patIds[k].cm}` : ''; };
/* TCGplayer: the exact product page when TCGdex gave us its id. Otherwise a search on name + number/set total
   ("Venonat 10/214"): name + set alone lists every card of that name in the set, so the first hit could be the wrong one. */
function tcgplayerUrl(c, v) {
  if (!c?.name) return '';
  const p = isPattern(v) ? c.patIds?.[v] : null, id = p ? (p.ownTcp ? p.tcp : null) : c.tcpId;
  if (id > 0) return `https://www.tcgplayer.com/product/${id}`;
  const num = String(c.number || '').replace(/^0+(?=\d)/, '');
  const q = num ? `${c.name} ${num}${c.set_total ? '/' + c.set_total : ' ' + (c.set_name || '')}` : `${c.name} ${c.set_name || ''}`;
  return `https://www.tcgplayer.com/search/pokemon/product?q=${encodeURIComponent(q.trim())}`;
}
const QUALITY = { good:'Good data', fallback:'Fallback figure', stale:'Stale price', manual:'Your value' };
function qualityText(pi) {
  if (!pi) return 'No price available';
  if (pi.status === 'manual') return `Your value${pi.date ? ', set ' + pi.date : ''} — ${pi.src}`;
  if (pi.note) return `Check this price (${pi.note}; listings may be mixed up). ${pi.metric} · ${pi.src} · price date ${pi.date || 'unknown'}`;
  const base = `${pi.metric} · ${pi.src} · price date ${pi.date || 'unknown'}`;
  return pi.status === 'good' ? `Good data: ${base}` : pi.status === 'fallback' ? `Fallback: ${pi.want ? PRICE_FIG[pi.want] + ' not available or out of date, using ' : ''}${base}` : `Stale: ${base} — older than ${CONFIG.priceStaleDays} days`;
}
const priceDot = pi => pi ? `<span class="pdot ${pi.status}" role="img" aria-label="${esc(QUALITY[pi.status])}" title="${esc(qualityText(pi))}"></span>` : '';
const trendTag = pi => { const t = pi?.trend; if (!t || t.dir === 'flat') return ''; return `<span class="ptrend ${t.dir}" title="7-day average is ${Math.abs(t.pct)}% ${t.dir === 'up' ? 'above' : 'below'} the 30-day average" aria-label="trending ${t.dir} ${Math.abs(t.pct)}%">${t.dir === 'up' ? '▲' : '▼'}${Math.abs(t.pct)}%</span>`; };
const priceHtml = pi => pi ? `<span class="pwrap">${priceDot(pi)}${fmtPrice(pi)}${trendTag(pi)}</span>` : '—';
const priceTitle = pi => !pi ? 'No price in the API' : `${pi.src} ${pi.metric}: ${NATIVE[pi.cur].format(pi.native)} · price date ${pi.date || 'unknown'}${pi.stale ? ' (stale)' : ''} · ${fxLabel(pi.cur)}`;
function sumValue(cards) {
  let gbp = 0, priced = 0, unconverted = 0, minD = '', maxD = '';
  for (const c of cards) { const pi = priceOf(c); if (!pi) continue;
    if (pi.gbp == null) { unconverted++; continue; }
    gbp += pi.gbp; priced++;
    if (pi.date) { if (!minD || pi.date < minD) minD = pi.date; if (pi.date > maxD) maxD = pi.date; } }
  return { gbp, priced, unpriced:cards.length - priced - unconverted, unconverted, minD, maxD };
}
const dateRange = v => !v.minD ? '' : v.minD === v.maxD ? v.minD : `${v.minD} → ${v.maxD}`;

async function loadFx(force) {
  if (!force && S.fx && Date.now() - S.fx.fetchedAt < CONFIG.fxCacheHours * 36e5) return;
  try {
    const r = await fetch(CONFIG.fxUrl); if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (!(j.rates?.GBP > 0 && j.rates?.USD > 0)) throw new Error('unexpected response');
    S.fx = { date:j.date, eur:j.rates.GBP, usd:j.rates.GBP / j.rates.USD, fetchedAt:Date.now() };
    save(); if (active()) { renderProgress(); if (UI.view !== 'binder') renderView(); }
    if (force) toast(`Exchange rate updated: €1 = £${S.fx.eur.toFixed(4)} (ECB ${S.fx.date})`, 'success');
  } catch (e) { if (force || !S.fx) toast(`Couldn't get an exchange rate (${e.message}). ${S.fx ? 'Using the last one saved.' : 'Prices show in EUR/USD until it works, or set a rate in Settings.'}`, 'warn'); }
}
/* Find (or refresh) the matching Japanese prints for these English cards, so Japanese copies get Japanese prices. */
async function refreshJpFor(ids, onProgress) {
  const todo = [...new Set(ids)].map(id => S.cards[id]).filter(c => c && !c.custom && !c.lang && c.dex && c.artist); let n = 0;
  for (let i = 0; i < todo.length; i += 6) await Promise.all(todo.slice(i, i + 6).map(async c => { try { await jpAlternatives(c); } catch { /* offline or busy: keep what we have */ } onProgress?.(++n, todo.length); }));
  const jpIds = todo.flatMap(c => S.jpAlt?.[c.id]?.ids || []);
  if (jpIds.length) await tcgdexPrices(jpIds).catch(() => 0);
  return todo.length;
}
async function refreshPrices() {
  const col = active(); if (!col) return;
  const ids = col.cardIds.filter(id => S.cards[id] && !S.cards[id].custom);
  if (!ids.length) { toast('No API cards to price', 'warn'); return; }
  const btns = $$('[data-act=refresh-prices]'); btns.forEach(b => b.disabled = true);
  let done = 0;
  try {
    // 1) Cardmarket's hourly price guide via TCGdex (force a re-check of every card)
    ids.forEach(id => { if (S.cards[id].price?.td) S.cards[id].price.td.fetched = ''; });
    const tdGot = await tcgdexPrices(ids, (n, t) => { done = n; $('#prog-value').textContent = `Refreshing Cardmarket prices… ${n} / ${t}`; });
    // 2) cards TCGdex can't match: try the Pokémon TCG API (old prices, flagged stale)
    const missing = ids.filter(id => !S.cards[id].price?.td && S.cards[id].src !== 'tcgdex' && !S.cards[id].lang);
    for (let i = 0; i < missing.length; i += CONFIG.priceBatch) {
      $('#prog-value').textContent = `Checking ${missing.length} card(s) TCGdex couldn't price…`;
      try { (await apiFetchAll('(' + missing.slice(i, i + CONFIG.priceBatch).map(id => `id:"${id.replace(/"/g, '')}"`).join(' OR ') + ')')).forEach(mergeCard); } catch { break; }
    }
    const jaIds = ids.filter(id => Object.values(col.copies?.[id] || {}).some(r => r?.l === 'ja' && r.q > 0));
    if (jaIds.length) await refreshJpFor(jaIds, (n, t) => { $('#prog-value').textContent = `Matching Japanese prints for your Japanese copies… ${n} / ${t}`; });
    await loadFx(); save(); render(); recordSnapshot(col); if (UI.view === 'sets') renderView();
    const failed = tdFailed;
    toast(`Cardmarket prices refreshed for ${tdGot} of ${ids.length} cards${failed ? ` · ${failed} couldn't be checked (TCGdex busy or offline) — try again in a minute` : missing.length ? ` · ${missing.length} not found on TCGdex (shown with old prices, if any)` : ''}`, tdGot && !failed ? 'success' : 'warn');
  } catch (e) { render(); toast(`Price refresh stopped after ${done} cards: ${e.message}`, 'error'); }
  finally { btns.forEach(b => b.disabled = false); }
}

function renderProgress() {
  const col = active(); if (!col) return;
  const cards = UI.layout.cards, fa = filtersActive() && UI.view !== 'sets';   // Overview always shows the whole collection
  const base = fa ? cards.filter(c => matches(c, col)) : cards;
  const own = base.filter(c => col.owned[c.id]).length, p = pct(own, base.length);
  $('#prog-text').textContent = `${own} / ${base.length}`;
  if (!fa) { const done = base.length > 0 && own === base.length, was = (UI.prevDone ||= {})[col.id];
    if (done && was === false && !(UI.cheered ||= {})[col.id]) { UI.cheered[col.id] = true; celebrate($('#st-ring')); toast(`“${col.name}” is complete: every pocket filled`, 'success'); }
    UI.prevDone[col.id] = done; }
  $('#st-ring').style.setProperty('--p', p); $('#st-ring').dataset.label = p + '%';
  $('#prog-bar').style.width = $('#strip-bar').style.width = p + '%';
  $('#strip-text').textContent = `${own} / ${base.length}${fa ? ' shown' : ''}`;
  toolbarMode();
  const pages = UI.layout.pages.length, spares = col.cardIds.reduce((n, id) => n + (S.cards[id] ? spareCount(col, S.cards[id]) : 0), 0);
  $('#prog-filter').textContent = fa ? 'Filtered view' : `${pages} binder page${pages === 1 ? '' : 's'}${spares ? ` · ${spares} spare${spares === 1 ? '' : 's'}` : ''}`;
  // values
  const ids = fa ? [...new Set(base.map(e => e.cardId))] : null;
  const t = ownedTotals(col, ids), vn = sumValue(base.filter(c => !col.owned[c.id])), all = sumValue(base);
  const src = (S.settings.priceSource || CONFIG.priceSource) === 'tcgplayer' ? 'TCGplayer' : 'Cardmarket';
  const any = all.priced || t.value;
  $('#sv-own').textContent = any ? GBP.format(t.value) : '—';
  $('#sv-own-s').textContent = any ? `${t.copies} cop${t.copies === 1 ? 'y' : 'ies'}${t.unpriced ? ` · ${t.unpriced} unpriced` : ''}` : 'Tap Refresh prices';
  $('#sv-need').textContent = any ? GBP.format(vn.gbp) : '—';
  const M = buyModel(), buyN = M.n ? base.filter(c => !col.owned[c.id]).reduce((n, c) => { const g = priceOf(c)?.gbp; return g != null ? n + buyCost(g, M) : n; }, 0) : 0;
  $('#sv-need-s').textContent = any ? `${base.length - own} needed${buyN ? ` · ≈ ${GBP.format(buyN)} to buy` : ''}${vn.unpriced ? ` · ${vn.unpriced} unpriced` : ''}` : '';
  $('#sv-need-s').title = buyN ? 'Guide price above; “to buy” is the Cardmarket estimate from your Shopping Wizard checks, before postage' : '';
  $('#strip-val').textContent = any ? `${GBP.format(t.value)} owned · ${GBP.format(vn.gbp)} to go` : 'No prices yet';
  const pl = $('#sv-pl');
  if (t.withPaid) { pl.textContent = (t.pl >= 0 ? '+' : '−') + GBP.format(Math.abs(t.pl)); pl.className = 'v ' + (t.pl >= 0 ? 'up' : 'down');
    $('#sv-pl-s').textContent = `on ${t.withPaid} cop${t.withPaid === 1 ? 'y' : 'ies'} · paid ${GBP.format(t.paid)}`; }
  else { pl.textContent = '—'; pl.className = 'v'; $('#sv-pl-s').textContent = 'Add prices paid'; }
  const q = { good:0, fallback:0, stale:0, manual:0 }; base.forEach(e => { const pi = priceOf(e); if (pi) q[pi.status]++; });
  $('#prog-value').innerHTML = all.priced ? `${esc(src)} · <span class="pwrap" title="Your chosen figure, under ${CONFIG.priceStaleDays} days old"><span class="pdot good"></span>${q.good} good</span> · <span class="pwrap" title="Fresh fallback figure"><span class="pdot fallback"></span>${q.fallback} fallback</span> · <span class="pwrap" title="Only old prices — refresh"><span class="pdot stale"></span>${q.stale} stale</span>${q.manual ? ` · <span class="pwrap" title="Prices you corrected"><span class="pdot manual"></span>${q.manual} yours</span>` : ''}` : (all.unconverted ? 'Prices loaded but no exchange rate yet — check Settings' : 'No prices yet');
}

function renderView() {
  const col = active(); const v = $('#view');
  if (!col) return;
  if (!UI.layout.cards.length) {
    v.innerHTML = `<div class="empty-msg">${ic('layers')}<p style="margin:0">This collection is empty.</p><div class="row" style="justify-content:center"><button class="btn primary" data-act="add-cards">${ic('search', 'sm')}Add cards</button><button class="btn" data-act="custom-card">${ic('plus', 'sm')}Custom card</button></div></div>`;
    return;
  }
  toolbarMode();
  if (UI.view === 'list') v.innerHTML = listHtml(col);
  else if (UI.view === 'sets') v.innerHTML = overviewHtml(col);
  else if (UI.view === 'vendor') { renderVendor(); return; }
  else v.innerHTML = binderHtml(col);
  // image skeletons: stop the shimmer once each image has loaded (or failed)
  $$('.pocket img', v).forEach(img => { const done = () => img.closest('.pocket')?.classList.add('loaded'); if (img.complete) done(); else { img.addEventListener('load', done, { once:true }); img.addEventListener('error', done, { once:true }); } });
  $$('.pocket:not(:has(img))', v).forEach(p => p.classList.add('loaded'));
}

function pocketHtml(c, col, slot, dimmed) {
  if (!c) return `<div class="pocket empty" aria-hidden="true"></div>`;
  const own = !!col.owned[c.id], q = entryQty(col, c);
  const elsewhere = !own && ownedElsewhere(c.id, col.id).length;
  const img = safeUrl(c.img_s);
  return `<div class="pocket${own ? ' owned' : ''}${dimmed ? ' dim' : ''}" role="button" tabindex="0" data-id="${esc(c.id)}" data-act="toggle" aria-pressed="${own}" aria-label="${esc(dispName(c))} ${esc(c.number)}, ${own ? 'owned' : 'needed'}" title="${esc(dispName(c))} · ${esc(c.set_name)} ${esc(c.number)}">
    ${img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async">` : `<span class="noimg">${esc(c.name)}<br>${esc(c.number)}</span>`}
    <span class="slotno">${slot}</span>${q > 1 ? `<span class="qty" title="${q} copies">×${q}</span>` : ''}<span class="tick">${ic('check')}</span>
    <span class="info" data-act="info" role="button" tabindex="0" aria-label="Details for ${esc(dispName(c))}">${ic('info')}</span>
    ${elsewhere ? `<span class="elsewhere" title="Owned in another collection"></span>` : ''}
    <span class="meta"><span class="nm">${c.variant && VSHORT[c.variant] ? `<span class="vtag">${VSHORT[c.variant]}</span>` : ''}${esc(c.name)}</span><span class="no">${esc(c.number)} · ${esc(c.set_id)}</span></span>
  </div>`;
}

function binderHtml(col) {
  const L = UI.layout, fa = filtersActive();
  const pageHtml = (p, pi) => {
    const pageNo = pi + 1, sp = spreadOf(pageNo, col.startRight);
    const n = p.filter(Boolean).length, o = p.filter(c => c && col.owned[c.id]).length;
    return `<article class="page" style="--cols:${L.cols}" aria-label="Binder page ${pageNo}">
      <header class="page-h"><b>Page ${pageNo}</b><span>Spread ${sp.spread} · ${sp.side}</span><span>${o}/${n}</span></header>
      <div class="pockets">${p.map((c, si) => pocketHtml(c, col, si + 1, fa && c && !matches(c, col))).join('')}</div></article>`;
  };
  if (fa) {   // filtered: only pages that contain a match, flat grid
    const out = L.pages.map((p, i) => p.some(c => c && matches(c, col)) ? pageHtml(p, i) : '').join('');
    return out ? `<div class="flat">${out}</div>` : `<div class="empty-msg">No cards match these filters.</div>`;
  }
  const items = L.pages.map(pageHtml);
  const modeBtn = `<button type="button" class="btn sm ghost" data-act="binder-mode">${ic(binderMode() === 'flip' ? 'grid' : 'binder', 'sm')}${binderMode() === 'flip' ? 'All pages' : 'One page'}</button>`;
  if (binderMode() === 'flip' && L.pages.length > 1) {
    const U = flipUnits(col), at = flipAt(col, U);
    const name = i => { const p = L.pages[i], f = p?.find(Boolean); return `${i + 1} of ${L.pages.length}${f ? ` · ${f.set_name}` : ''}`; };
    return `<div class="flipbar"><button type="button" class="btn icon" data-act="flip" data-d="-1" aria-label="Previous page"${at ? '' : ' disabled'}>‹</button>
      <select class="inp" id="flip-jump" aria-label="Go to page">${L.pages.map((_, i) => `<option value="${i}"${U[at].includes(i) && i === U[at].find(x => x != null) ? ' selected' : ''}>${esc(name(i))}</option>`).join('')}</select>
      <button type="button" class="btn icon" data-act="flip" data-d="1" aria-label="Next page"${at < U.length - 1 ? '' : ' disabled'}>›</button></div>
      <div class="flip${narrow.matches ? '' : ' two'}" id="flip">${U[at].map(i => i === null ? '<div class="page cover">Inside front cover</div>' : i === undefined ? '<div></div>' : items[i]).join('')}</div>
      <div class="row" style="justify-content:center;margin-top:10px">${modeBtn}</div>`;
  }
  if (col.startRight) items.unshift(`<div class="page cover">Inside front cover</div>`);
  let html = L.pages.length > 1 ? `<div class="row" style="justify-content:flex-end;margin-bottom:8px">${modeBtn}</div>` : '';
  for (let i = 0, s = 1; i < items.length; i += 2, s++) {
    html += `<section class="spread"><div class="spread-label">Spread ${s}</div>${items[i]}${items[i + 1] || '<div></div>'}</section>`;
  }
  return html;
}
/* ---------- turning pages ----------
   One page at a time on a phone, a two-page spread on a wider screen. The page you're on is remembered per collection
   (by page number, so rotating the device keeps your place). The turn itself is decoration: with Reduce Motion the
   page just changes. */
const narrow = matchMedia('(max-width:860px)');
const binderMode = () => S.settings.binderMode === 'scroll' ? 'scroll' : 'flip';
function flipUnits(col) {   // [[page], …] or [[left, right], …]; null = inside cover
  const n = UI.layout.pages.length, all = [...Array(n).keys()]; if (narrow.matches) return all.map(i => [i]);
  const seq = col.startRight ? [null, ...all] : all, out = []; for (let i = 0; i < seq.length; i += 2) out.push([seq[i], seq[i + 1]]); return out;
}
const flipAt = (col, U) => { const pg = Math.max(0, Math.min(UI.layout.pages.length - 1, UI.flipPage?.[col.id] || 0)); return Math.max(0, U.findIndex(u => u.includes(pg))); };
function flipTo(d, page) {
  const col = active(), box = $('#flip'); if (!col || !box || UI.flipping) return;
  const U = flipUnits(col), at = flipAt(col, U), to = page != null ? U.findIndex(u => u.includes(page)) : at + d;
  if (to < 0 || to >= U.length || to === at) return;
  const next = to > at, old = [...box.children].map(x => x.cloneNode(true)), focus = document.activeElement?.closest?.('[data-act=flip]')?.dataset.d;
  (UI.flipPage ||= {})[col.id] = U[to].find(x => x != null); renderView();
  if (focus) $(`[data-act=flip][data-d="${focus}"]`)?.focus({ preventScroll:true });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // the turning sheet: old page on the front, new page on the back, hinged at the spine
  const now = $('#flip'), kids = [...now.children], two = !narrow.matches, side = two && next ? 1 : 0, sheet = document.createElement('div');
  sheet.className = `sheet ${next ? 'fwd' : 'rev'}`; sheet.setAttribute('aria-hidden', 'true');
  const face = (el, cls) => { const f = document.createElement('div'); f.className = 'face ' + cls; el.querySelectorAll?.('[tabindex]').forEach(x => x.removeAttribute('tabindex')); f.append(el); return f; };
  let under = null;
  if (two) { sheet.append(face(old[side], 'front'), face(kids[1 - side].cloneNode(true), 'back')); under = old[1 - side]; under.classList.add('under'); under.style.gridColumn = 2 - side; now.append(under); sheet.style.gridColumn = side + 1; }
  else sheet.append(face((next ? old[0] : kids[0]).cloneNode(true), 'front'));
  now.append(sheet); sheet.querySelectorAll('.pocket').forEach(x => x.classList.add('loaded'));
  UI.flipping = true; const end = () => { sheet.remove(); under?.remove(); UI.flipping = false; };
  sheet.addEventListener('animationend', end, { once:true }); setTimeout(() => { if (UI.flipping && sheet.isConnected) end(); UI.flipping = false; }, 700);
}
narrow.addEventListener('change', () => { if (UI.view === 'binder' && active() && !UI.share) renderView(); });
document.addEventListener('change', e => { if (e.target.id === 'flip-jump') flipTo(0, +e.target.value); });
{ let x0 = null, y0 = 0;
  $('#view').addEventListener('touchstart', e => { const on = e.touches.length === 1 && e.target.closest('#flip'); x0 = on ? e.touches[0].clientX : null; y0 = on ? e.touches[0].clientY : 0; }, { passive:true });
  $('#view').addEventListener('touchend', e => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (e.cancelable) e.preventDefault(); flipTo(dx < 0 ? 1 : -1); } }); }   // preventDefault: a swipe never ticks a card
document.addEventListener('keydown', e => { if (UI.view !== 'binder' || UI.share || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]') || e.target.matches?.('input,select,textarea')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (!$('#flip')) return; e.preventDefault(); flipTo(e.key === 'ArrowRight' ? 1 : -1); } });

function listHtml(col) {
  const L = UI.layout;
  const rows = L.cards.filter(c => matches(c, col));
  if (!rows.length) return `<div class="empty-msg">No cards match these filters.</div>`;
  if (UI.listSort === 'value') rows.sort((a, b) => (priceOf(b)?.gbp ?? priceOf(b)?.native ?? -1) - (priceOf(a)?.gbp ?? priceOf(a)?.native ?? -1));
  const nCustom = col.cardIds.filter(id => S.cards[id]?.custom).length, rep = UI.matchReport;
  const banner = nCustom || rep ? `<div class="panel match-banner"><div class="row" style="justify-content:space-between;align-items:center">
      <span class="small">${nCustom ? `<b>${nCustom} custom card${nCustom === 1 ? '' : 's'}</b> — these have no images or prices. TCGdex may now have some of them.` : 'All custom cards matched.'}</span>
      ${nCustom ? `<button class="btn sm" data-act="match-custom">${ic('search', 'sm')}Match to TCGdex</button>` : ''}</div>
      ${rep?.missed.length ? `<details class="small muted" style="margin-top:6px"><summary>${rep.done} matched last time · ${rep.missed.length} couldn't be matched</summary><ul style="margin:6px 0 0 18px;padding:0">${rep.missed.slice(0, 200).map(m => `<li>${esc(m)}</li>`).join('')}</ul></details>` : ''}</div>` : '';
  return `${banner}<div class="panel"><div class="bulk"><span class="small muted">${rows.length} card${rows.length === 1 ? '' : 's'} · tap a row to tick it off</span>
    <details class="bulk-more small"><summary>Mark all</summary><div class="row"><button class="btn sm" data-act="bulk-own">${ic('check', 'sm')}Owned</button><button class="btn sm" data-act="bulk-need">Needed</button></div></details></div>
    <div style="overflow-x:auto"><table class="tbl"><thead><tr><th><span class="sr">Owned</span></th><th>Card</th><th class="hide-m">No.</th><th class="hide-m">Set</th><th class="hide-m">Released</th><th class="hide-m">Rarity</th><th class="hide-m">Qty</th><th data-sort="value" data-act="sort-value" title="Sort by value" aria-sort="${UI.listSort === 'value' ? 'descending' : 'none'}">${UI.listSort === 'value' ? 'Value ↓' : 'Value'}</th><th>Binder</th><th><span class="sr">Details</span></th></tr></thead><tbody>
    ${rows.map(c => { const own = !!col.owned[c.id], p = L.pos.get(c.id), pi = priceOf(c), q = entryQty(col, c);
      return `<tr data-id="${esc(c.id)}" data-act="toggle" class="${own ? 'owned' : ''}"><td><span class="ck" role="checkbox" aria-checked="${own}" aria-label="${own ? 'Owned' : 'Needed'}">${ic('check')}</span></td>
        <td><span class="nm">${c.variant && VSHORT[c.variant] ? `<span class="vtag">${VSHORT[c.variant]}</span> ` : ''}${esc(c.name)}</span><span class="sub">${esc(c.number)} · ${esc(c.set_name)}${c.rarity ? ' · ' + esc(c.rarity) : ''}${q > 1 ? ` · ×${q}` : ''}</span></td>
        <td class="hide-m mono">${esc(c.number)}</td><td class="hide-m">${esc(c.set_name)}</td><td class="hide-m mono small">${esc(c.release_date || '—')}</td>
        <td class="hide-m small">${esc(c.rarity || '—')}</td><td class="hide-m small num">${q || '—'}</td>
        <td class="price small" title="${esc(qualityText(pi))}">${priceHtml(pi)}</td>
        <td class="mono small" title="${esc(posLabel(col, p))}">${p ? `p${p.page}·${p.slot}` : '—'}</td>
        <td><button class="btn sm ghost icon" data-act="info" aria-label="Details for ${esc(dispName(c))}">${ic('info')}</button></td></tr>`; }).join('')}
    </tbody></table></div></div>`;
}

/* Overview is split into sections so the Shopping list isn't buried under Deals. Summary shows a tile for each. */
const OVTABS = { summary:'Summary', deals:'Deals', shop:'Shopping list', reprints:'Reprints' };
const ovTab = () => OVTABS[UI.ovTab] ? UI.ovTab : OVTABS[S.settings.ovTab] ? S.settings.ovTab : 'summary';
function setOvTab(tab) { UI.ovTab = S.settings.ovTab = OVTABS[tab] ? tab : 'summary'; save(); }
function overviewHtml(col) {
  const tab = ovTab(), d = dealsView(col), need = UI.layout.cards.filter(e => !col.owned[e.id]).length;
  const cnt = n => n ? ` <span class="cnt">${n}</span>` : '';
  const bar = `<div class="tabs ovtabs" role="tablist" aria-label="Overview sections">${[['summary', 'Summary'], ['deals', 'Deals' + cnt(d?.rows.length)], ['shop', 'Shopping' + cnt(need)], ['reprints', 'Reprints']]
    .map(([k, n]) => `<button role="tab" data-act="ovtab" data-tab="${k}" aria-selected="${tab === k}">${n}</button>`).join('')}</div>`;
  const body = tab === 'deals' ? dealsHtml(col) : tab === 'shop' ? (completeHtml(col) || `<section class="panel"><h2>Shopping list</h2><p class="small muted" style="margin:0">Nothing to buy: every pocket in this collection is filled.</p></section>`)
    : tab === 'reprints' ? reprintsHtml(col) : summaryHtml(col, d, need);
  $('#ov-bar').innerHTML = bar;   // lives in the toolbar so it doesn't move when the figures under it come and go
  return `<div class="ov">${body}</div>`;
}
function summaryHtml(col, d, need) {
  const t = ownedTotals(col);
  let shop = '';
  if (need) { UI.complete ||= { set:'all', budget:'' }; const set0 = UI.complete.set; UI.complete.set = 'all';
    const { priced } = completeRows(col); UI.complete.set = set0; const M = buyModel(), g = priced.reduce((n, x) => n + x.gbp, 0);
    shop = `≈ ${GBP.format(M.n ? priced.reduce((n, x) => n + buyCost(x.gbp, M), 0) : g)} for ${priced.length} card${priced.length === 1 ? '' : 's'}${M.n ? ' on Cardmarket' : ' at guide prices'}`; }
  const tile = (tab, title, line, btn) => `<button type="button" class="ov-tile" data-act="ovtab" data-tab="${tab}"><span class="k">${title}</span><span class="v">${line}</span><span class="s">${btn} ›</span></button>`;
  return `${watchHtml(col)}
    <div class="ov-tiles">
      ${tile('deals', 'Deals', d ? (d.rows.length ? `<b>${d.rows.length}</b> flagged${d.rows.some(x => x.isNew) ? ` · ${d.rows.filter(x => x.isNew).length} new` : ''}` : 'Nothing flagged') : 'Not scanned yet', d ? 'See deals' : 'Scan for deals')}
      ${tile('shop', 'Shopping list', need ? shop : 'Nothing to buy', need ? 'Plan a budget' : 'Open')}
    </div>
    <section class="panel"><div class="row" style="justify-content:space-between"><div><h2>Collection value</h2>
      <p class="muted small" style="margin:0">Recorded once a day from the latest prices you've fetched${col.history?.length ? ` · since ${esc(col.history[0].d)}` : ''}.</p></div>
      <div class="legend"><span>Owned value</span>${t.withPaid ? '<span class="paid">Paid</span>' : ''}</div></div>
      ${chartSvg(col.history || [])}</section>
    <div class="row" style="justify-content:flex-end"><button class="btn sm" data-act="share-want"${need ? '' : ' disabled'}>${ic('share', 'sm')}Share want list (${need})</button></div>
    ${setsHtml(col)}`;
}
/* ==========================================================================
   DEALS — cards in this collection trading below their recent average, plus cheaper Japanese prints
   Uses Cardmarket's price guide via TCGdex. These are market-wide averages, not individual listings:
   they show good moments to buy, not specific underpriced copies.
   ========================================================================== */
const DEAL_DEFAULTS = { scope:'needed', dip:10, min:1, jp:true, auto:true };
const dealCfg = col => ({ ...DEAL_DEFAULTS, ...(col.deals || {}) });
/* Cardmarket figures for one printing, from TCGdex (reverse holos use the "-holo" columns). */
function tdFigs(c, v) {
  const td = c?.price?.td; if (!td || !isFresh(td.updated) || manualOf(c, v)) return null;   // you've corrected this price, so the feed's dips and trends don't apply
  const rev = v === 'reverse';
  const f = { avg7:rev ? td.avg7H : td.avg7, avg30:rev ? td.avg30H : td.avg30, trend:rev ? td.trendH : td.trend, low:rev ? td.lowH : td.low, date:td.updated };
  return f.avg30 > 0 ? f : null;
}
const eurGbp = v => { const r = fxRate('EUR'); return v > 0 && r ? v * r : null; };
/* Rarity tier, so a Full Art is only compared with a Full Art, a Rainbow/gold with a Hyper Rare, a promo with a promo.
   Works on both the Pokémon TCG API's rarity names and TCGdex's (TCGdex keeps English rarity names for Japanese cards). */
function rarityTier(rarity, setId) {
  const r = String(rarity || '').toLowerCase();
  if (/promo/.test(r) || /-p$/i.test(setId || '') || /^(svp|swshp|smp|xyp|bwp|hsp|dpp|np|basep|mep)$/i.test(setId || '')) return 'promo';
  if (/special illustration/.test(r)) return 'sir';
  if (/illustration/.test(r)) return 'ir';
  if (/rainbow|hyper|secret|gold/.test(r)) return 'gold';
  if (/shiny/.test(r)) return 'shiny';
  if (/ultra|full art/.test(r)) return 'fullart';
  if (/gallery|character/.test(r)) return 'gallery';
  if (/amazing|radiant|prism|legend|break|shining|ace|classic|mega_attack|futuristic|black white|pikachu rare/.test(r)) return 'other:' + r.replace(/\s+/g, ' ').trim();
  if (!r || r === 'none') return 'unknown';
  return 'regular';   // common, uncommon, rare, holo, double/triple rare, GX/V/VMAX/ex/LV.X and so on
}
const tierLabel = { promo:'promo', sir:'Special Illustration Rare', ir:'Illustration Rare', gold:'Rainbow/gold', shiny:'shiny', fullart:'Full Art', gallery:'gallery', regular:'regular', unknown:'rarity not recorded' };
const sameTier = (en, jp) => { const a = rarityTier(en.rarity, en.set_id), b = rarityTier(jp.rarity, jp.set_id); return a === b || (a === 'regular' && b === 'unknown'); };
/* Japanese prints of the same Pokémon, by the same artist, at the same rarity tier (usually the same artwork). Cached for a week. */
async function jpAlternatives(c, signal) {
  if (!c.dex || !c.artist || c.lang) return [];
  S.jpAlt ||= {}; const hit = S.jpAlt[c.id];
  if (hit && hit.v >= 4 && Date.now() - hit.ts < 7 * 864e5) return hit.ids.map(id => S.cards[id]).filter(Boolean);
  const list = await tdJson('ja', `/cards?dexId=eq:${c.dex}&illustrator=${encodeURIComponent(c.artist)}`, signal) || [];
  const cards = (await tdFull(list.filter(b => b?.id && !isPocketSet(tdBriefSet(b))).slice(0, 12), 'ja', null, signal))
    .filter(x => x.dex === c.dex && normName(x.artist) === normName(c.artist) && sameTier(c, x));   // same Pokémon, same artist, same rarity tier
  cards.forEach(mergeCard);
  S.jpAlt[c.id] = { v:4, ts:Date.now(), ids:cards.map(x => x.id) }; save();   // v3: stricter matching; v4: re-fetched with Poké Ball / Master Ball data
  return cards.map(x => S.cards[x.id]);
}
function dealEntries(col, cfg) {
  const seen = new Set();
  return UI.layout.cards.filter(e => (cfg.scope === 'all' || !col.owned[e.id]) && !S.cards[e.cardId]?.custom)
    .filter(e => { const k = `${e.cardId}|${e.variant || ''}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
async function scanDeals(opts = {}) {
  const quiet = !!opts.quiet, col = active(); if (!col || UI.dealsBusy) return null;
  const cfg = dealCfg(col), entries = dealEntries(col, cfg);
  if (!entries.length) { if (!quiet) toast(cfg.scope === 'needed' ? 'Nothing needed in this collection — switch the scan to all cards' : 'No cards to scan', 'warn'); return null; }
  UI.dealsBusy = true; if (!quiet) renderView();
  const ac = new AbortController(); UI.dealsAbort = ac;
  const prog = t => { const el = $('#deal-prog'); if (el) el.textContent = t; };
  let summary = null;
  try {
    await loadFx();
    const ids = [...new Set(entries.map(e => e.cardId))];
    const needId = list => list.forEach(id => { const k = S.cards[id]; if (k && !k.cmId && k.price?.td) k.price.td.fetched = ''; });   // re-fetch once to pick up Cardmarket product ids
    needId(ids);
    await tcgdexPrices(ids, (n, t) => prog(`Checking Cardmarket prices… ${n} / ${t}`), ac.signal);
    const jp = new Map();
    if (cfg.jp) {
      const en = ids.map(id => S.cards[id]).filter(c => c && !c.lang && c.dex && c.artist);
      let n = 0;
      for (let i = 0; i < en.length && !ac.signal.aborted; i += 6) {
        await Promise.all(en.slice(i, i + 6).map(async c => { try { jp.set(c.id, await jpAlternatives(c, ac.signal)); } catch (e) { if (e.name === 'AbortError') throw e; } prog(`Looking for Japanese prints… ${++n} / ${en.length}`); }));
      }
      const alt = [...new Set([...jp.values()].flat().map(c => c.id))];
      needId(alt);
      if (alt.length) await tcgdexPrices(alt, (n, t) => prog(`Pricing Japanese prints… ${n} / ${t}`), ac.signal);
    }
    const rows = [];
    for (const e of entries) {
      const c = S.cards[e.cardId], v = e.variant || (c.variants?.length === 1 ? c.variants[0] : null), f = tdFigs(c, v);
      const pi = priceOf(c, e.variant || undefined), now = pi?.gbp;
      const flags = []; let score = 0;
      const target = col.targets?.[c.id];
      if (target > 0 && now != null && now <= target) { flags.push({ k:'target', t:`At or below your target of ${GBP.format(target)}`, s:200 }); score = 200 + (target - now) / target * 100; }
      if (f && (now == null || now >= cfg.min)) {
        if (f.avg7 > 0) { const d = (f.avg7 - f.avg30) / f.avg30 * 100; if (d <= -cfg.dip) { flags.push({ k:'dip', t:`7-day average ${Math.round(-d)}% below 30-day`, s:-d }); score = Math.max(score, -d); } }
        if (f.trend > 0) { const d = (f.trend - f.avg30) / f.avg30 * 100; if (d <= -cfg.dip) { flags.push({ k:'trend', t:`Trend ${Math.round(-d)}% under 30-day average`, s:-d }); score = Math.max(score, -d * 0.8); } }
        if (f.low > 0 && f.trend > 0 && f.low <= f.trend * 0.5) flags.push({ k:'low', t:`A copy is listed at ${GBP.format(eurGbp(f.low) ?? 0)} — any condition, so check it`, s:0 });
      }
      let jpBest = null;
      if (cfg.jp && now > 0) {
        for (const j of (jp.get(c.id) || []).filter(j => !(S.jpReject?.[c.id] || []).includes(j.id))) { const jpPi = priceOf(j); if (jpPi?.gbp > 0 && jpPi.status !== 'stale' && (!jpBest || jpPi.gbp < jpBest.pi.gbp)) jpBest = { c:j, pi:jpPi }; }
        if (jpBest) { const save = (now - jpBest.pi.gbp) / now * 100;
          if (save >= cfg.dip && now - jpBest.pi.gbp >= 0.5) { flags.push({ k:'jp', t:`Japanese print by the same artist: ${GBP.format(jpBest.pi.gbp)} (${Math.round(save)}% less)`, s:save }); score = Math.max(score, save * 0.9); }
          else jpBest = null; }
      }
      if (flags.length) rows.push({ e, c, pi, flags, score, jp:jpBest });
    }
    rows.sort((x, y) => y.score - x.score || (y.pi?.gbp || 0) - (x.pi?.gbp || 0));
    // saved per collection, so results survive closing the app; anything not in the previous scan is marked new
    S.dealsSaved ||= {}; const prev = S.dealsSaved[col.id], prevKeys = prev ? new Set(prev.rows.map(dealKey)) : null;
    const saved = rows.slice(0, 200).map(x => ({ eid:x.e.id, cardId:x.c.id, v:x.e.variant || '', flags:x.flags.map(f => ({ k:f.k, t:f.t })), score:Math.round(x.score * 10) / 10, jp:x.jp?.c.id || null }));
    saved.forEach(x => { if (prevKeys && !prevKeys.has(dealKey(x))) x.isNew = true; });
    S.dealsSaved[col.id] = { at:Date.now(), prevAt:prev?.at || null, scanned:entries.length, cfg:{ ...cfg }, rows:saved };
    summary = { fresh:saved.filter(x => x.isNew).length, targets:saved.filter(x => x.isNew && x.flags.some(f => f.k === 'target')).length };
    if (tdFailed && !quiet) toast(`${tdFailed} card(s) couldn't be checked (TCGdex busy or offline) — scan again in a minute`, 'warn');
  } catch (e) { if (e.name !== 'AbortError' && !quiet) toast(`Deal scan stopped: ${e.message}`, 'error'); }
  finally { UI.dealsBusy = false; UI.dealsAbort = null; save(); if (active() === col && !UI.share) render(); recordSnapshot(col); }   // render() rebuilds the layout so the tiles see new prices
  return summary;
}
const dealKey = x => `${x.eid}|${x.flags.map(f => f.k).sort().join(',')}`;
/* Saved rows → rows to draw, using today's card data and prices. */
function dealsView(col) {
  const d = S.dealsSaved?.[col.id]; if (!d) return null;
  const rows = d.rows.map(x => { const c = S.cards[x.cardId]; if (!c || !col.cardIds.includes(x.cardId)) return null;
    const e = UI.layout.cards.find(k => k.id === x.eid) || { ...c, id:x.eid, cardId:x.cardId, variant:x.v || null }, j = x.jp && S.cards[x.jp];
    return { e, c, pi:priceOf(c, x.v || undefined), flags:x.flags, score:x.score, isNew:!!x.isNew, jp:j ? { c:j, pi:priceOf(j) } : null }; }).filter(Boolean);
  return { ...d, rows };
}
function dealsHtml(col) {
  const cfg = dealCfg(col), d = dealsView(col), n = dealEntries(col, cfg).length;
  const when = t => { const dt = new Date(t), today = dt.toDateString() === new Date().toDateString(); return `${today ? 'today' : dt.toLocaleDateString('en-GB', { day:'numeric', month:'short' })} at ${dt.toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })}`; };
  const hidden = Object.entries(S.jpReject || {}).flatMap(([en, list]) => col.cardIds.includes(en) && S.cards[en] ? list.map(jp => ({ en, jp })) : []);
  const sel = (k, opts) => `<select class="inp sm" data-deal="${k}" aria-label="${k}">${opts.map(([v, t]) => `<option value="${v}"${String(cfg[k]) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const row = x => { const c = x.c, v = x.e.variant;
    return `<li class="deal"><button class="deal-main" data-act="info" data-id="${esc(x.e.id)}" aria-label="Details for ${esc(dispName(x.e))}">
      ${safeUrl(c.img_s) ? `<img src="${esc(safeUrl(c.img_s))}" alt="" loading="lazy">` : '<span class="ph"></span>'}
      <span class="t"><b>${esc(c.name)}${v && v !== 'normal' ? ` <span class="vtag">${esc(VARIANTS[v])}</span>` : ''}${x.isNew ? ' <span class="newtag">New</span>' : ''}</b><span class="small muted">${esc(c.set_name)} · ${esc(c.number)}${col.owned[x.e.id] ? ' · owned' : ''}</span>
        <span class="flags">${x.flags.map(f => `<span class="flag ${f.k}">${f.k === 'jp' ? '' : f.k === 'low' ? '⚠ ' : f.k === 'target' ? '★ ' : '▼ '}${esc(f.t)}</span>`).join('')}</span></span>
      <span class="price">${priceHtml(x.pi)}</span></button>
      <span class="deal-links small"><a href="${esc(cardmarketUrl(c))}" target="_blank" rel="noopener noreferrer">${c.cmId ? 'Open on Cardmarket' : 'Find on Cardmarket'}</a></span>
      ${x.jp ? `<div class="deal-jp"><div class="pair">
          <figure>${safeUrl(c.img_s) ? `<img src="${esc(safeUrl(c.img_s))}" alt="English card: ${esc(c.name)}" loading="lazy">` : '<span class="ph"></span>'}<figcaption>English · ${fmtPrice(x.pi)}</figcaption></figure>
          <figure>${safeUrl(x.jp.c.img_s) ? `<img src="${esc(safeUrl(x.jp.c.img_s))}" alt="Japanese print: ${esc(x.jp.c.set_name)} ${esc(x.jp.c.number)}" loading="lazy">` : '<span class="ph">No picture on TCGdex</span>'}<figcaption>Japanese · ${fmtPrice(x.jp.pi)}</figcaption></figure></div>
        <span class="small"><b>${esc(x.jp.c.set_name)} ${esc(x.jp.c.number)}</b> · ${esc(tierLabel[rarityTier(x.jp.c.rarity, x.jp.c.set_id)] || x.jp.c.rarity || '')}<br>
        <span class="muted">Same artist and rarity. Compare the two pictures before buying.</span></span>
        <span class="deal-actions"><a class="btn sm" href="${esc(cardmarketUrl(x.jp.c, c.name))}" target="_blank" rel="noopener noreferrer">${x.jp.c.cmId ? 'Open Japanese print' : 'Search Cardmarket'}</a>
        <button type="button" class="btn sm ghost" data-act="deal-reject" data-en="${esc(c.id)}" data-jp="${esc(x.jp.c.id)}">Not the same card</button></span></div>` : ''}</li>`; };
  return `<section class="panel deals" aria-labelledby="deals-h">
    <div class="row" style="justify-content:space-between;align-items:flex-start"><div><h2 id="deals-h">Deals</h2>
      <p class="muted small" style="margin:0">Cards trading below their recent Cardmarket average${cfg.jp ? ', and cheaper Japanese prints by the same artist' : ''}. These are market averages, not individual listings — use them to time a purchase, then check the copies on Cardmarket.</p></div></div>
    <div class="row deal-cfg">
      <label class="small">Scan ${sel('scope', [['needed', 'needed cards'], ['all', 'all cards']])}</label>
      <label class="small">Flag drops of ${sel('dip', [[5, '5%+'], [10, '10%+'], [15, '15%+'], [20, '20%+'], [30, '30%+']])}</label>
      <label class="small">Ignore under ${sel('min', [[0, '£0'], [0.5, '£0.50'], [1, '£1'], [2, '£2'], [5, '£5'], [10, '£10']])}</label>
      <label class="chk small" style="margin:0"><input type="checkbox" data-deal="jp"${cfg.jp ? ' checked' : ''}><span>Compare Japanese prints</span></label>
      <label class="chk small" style="margin:0"><input type="checkbox" data-deal="auto"${cfg.auto ? ' checked' : ''}><span>Re-check once a day when I open the app</span></label>
      ${UI.dealsBusy ? `<button class="btn sm" data-act="deals-stop">Stop</button>` : `<button class="btn sm primary" data-act="deals-scan">${ic('search', 'sm')}Scan ${n} card${n === 1 ? '' : 's'}</button>`}</div>
    ${UI.dealsBusy ? `<p class="small muted" id="deal-prog" role="status">Starting…</p>` : ''}
    ${d && !UI.dealsBusy ? (d.rows.length ? `<p class="small muted" style="margin:0" role="status">${d.rows.length} of ${d.scanned} card${d.scanned === 1 ? '' : 's'} flagged · scanned ${when(d.at)}${d.prevAt ? ` · <b>${d.rows.filter(x => x.isNew).length} new</b> since ${when(d.prevAt)}` : ''}. Targets first, then biggest drop.</p><ul class="deal-list">${d.rows.slice(0, 100).map(row).join('')}</ul>`
      : `<p class="small muted" style="margin:0">Nothing below its 30-day average by ${d.cfg.dip}% or more right now (${d.scanned} scanned). Try a smaller threshold, or scan again another day.</p>`) : ''}
    ${hidden.length && !UI.dealsBusy ? `<details class="small hidden-jp"><summary>${hidden.length} hidden Japanese match${hidden.length === 1 ? '' : 'es'}</summary><ul>${hidden.map(h => { const en = S.cards[h.en], jp = S.cards[h.jp];
      return `<li><span>${esc(en.name)} <span class="muted">(${esc(en.set_name)} ${esc(en.number)})</span> ≠ ${jp ? `${esc(jp.set_name)} ${esc(jp.number)}` : esc(h.jp)}</span><button type="button" class="btn sm ghost" data-act="deal-unreject" data-en="${esc(h.en)}" data-jp="${esc(h.jp)}">Restore</button></li>`; }).join('')}</ul></details>` : ''}
  </section>`;
}
function chartSvg(h) {
  if (h.length < 2) return `<div class="empty-msg" style="padding:28px 8px">${ic('chart')}<span class="small">The chart fills in as you use the app — refresh prices on another day to see a trend.${h.length ? ` Today: <b class="price">${GBP.format(h[0].v)}</b>` : ''}</span></div>`;
  const W = Math.max(300, Math.min(1280, ($('#view')?.clientWidth || 720) - 30)), H = W < 500 ? 200 : 240, L = 52, R = 12, T = 12, B = 26;
  const xs = h.map(r => Date.parse(r.d)), x0 = Math.min(...xs), x1 = Math.max(...xs) || x0 + 1;
  const ymax = Math.max(1, ...h.map(r => Math.max(r.v, r.p || 0))) * 1.08;
  const X = t => L + (W - L - R) * ((t - x0) / ((x1 - x0) || 1)), Y = v => T + (H - T - B) * (1 - v / ymax);
  const line = k => h.map((r, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(r[k] || 0).toFixed(1)}`).join('');
  const ticks = [0, .25, .5, .75, 1].map(f => ymax * f);
  const fmt0 = new Intl.NumberFormat('en-GB', { style:'currency', currency:'GBP', maximumFractionDigits:0 });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Owned value from ${esc(h[0].d)} (${GBP.format(h[0].v)}) to ${esc(h[h.length - 1].d)} (${GBP.format(h[h.length - 1].v)})">
    <defs><linearGradient id="g-own" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".28"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
    <g class="grid">${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${L - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${fmt0.format(v)}</text>`).join('')}</g>
    <text x="${L}" y="${H - 6}">${esc(h[0].d)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${esc(h[h.length - 1].d)}</text>
    <path class="a-own" d="${line('v')}L${X(x1).toFixed(1)},${Y(0)}L${X(x0).toFixed(1)},${Y(0)}Z"/>
    <path class="l-own" d="${line('v')}"/>${h.some(r => r.p) ? `<path class="l-paid" d="${line('p')}"/>` : ''}
  </svg>`;
}
function setsHtml(col) {
  const groups = new Map();
  for (const c of [...UI.layout.cards].sort(SORTS.release)) {
    if (!groups.has(c.set_id)) groups.set(c.set_id, { c, n:0, o:0, need:[] });
    const g = groups.get(c.set_id); g.n++; if (col.owned[c.id]) g.o++; else g.need.push(c);
  }
  return `<div class="sets">${[...groups.entries()].map(([id, g]) => { const p = pct(g.o, g.n);
    return `<button class="setcard${g.o === g.n ? ' done' : ''}" data-act="goto-set" data-set="${esc(id)}">
      <span class="t">${esc(g.c.set_name)}</span><span class="small muted">${esc(g.c.series || '')}${g.c.series ? ' · ' : ''}${esc(g.c.release_date || 'no date')} · ${esc(id)}</span>
      <span class="row small" style="justify-content:space-between"><span><b>${g.o}</b> / ${g.n} owned</span><span>${p}%</span></span>
      <span class="bar"><i style="width:${p}%"></i></span>
      ${g.need.length ? (v => v.priced ? `<span class="small muted">To complete ≈ <b class="price">${GBP.format(v.gbp)}</b>${v.priced < g.need.length ? ` (${g.need.length - v.priced} unpriced)` : ''}</span>` : '')(sumValue(g.need)) : ''}</button>`; }).join('')}</div>`;
}

function renderWelcome() {
  $('#view').innerHTML = `<div class="welcome">
    <div class="badge-ic">${ic('binder')}</div>
    <h2>Build your first binder</h2>
    <p class="muted" style="margin:0">Create a collection, pull in cards by artist, set, Pokémon or the code printed on the card, then tick them off as you collect. PokéBinder works out exactly which page and pocket each card belongs in, and what it's worth.</p>
    <div class="row"><button class="btn primary" data-act="add-cards">${ic('search', 'sm')}Search &amp; create</button><button class="btn" data-act="new-col">${ic('plus', 'sm')}Empty collection</button><button class="btn" data-act="export">${ic('upload', 'sm')}Restore a backup</button></div>
  </div>`;
}

/* Fast path: update one card's DOM without a full re-render (keeps scroll position). */
function refreshCard(id) {
  const col = active(), own = !!col.owned[id];
  $$(`[data-id="${CSS.escape(id)}"]`, $('#view')).forEach(el => {
    el.classList.toggle('owned', own);
    if (el.matches('.pocket')) { el.setAttribute('aria-pressed', own); el.querySelector('.elsewhere')?.remove(); }
    const ck = el.querySelector('.ck'); if (ck) ck.setAttribute('aria-checked', own);
  });
  // page header counters in binder view
  if (UI.view === 'binder') $$('.page', $('#view')).forEach(pg => {
    const ps = $$('.pocket[data-id]', pg); const h = pg.querySelector('.page-h span:last-child');
    if (h && ps.some(p => p.dataset.id === id)) h.textContent = `${ps.filter(p => p.classList.contains('owned')).length}/${ps.length}`;
  });
}

/* ==========================================================================
   ACTIONS
   ========================================================================== */
/* Tick = "I have one of these". Untick = "I have none of this printing" (undo is offered on bulk). */
function setOwned(entryIds, val) {
  const col = active(); col.copies ||= {};
  for (const eid of entryIds) {
    const cid = cardIdOf(eid), v = variantOfEntry(eid), c = S.cards[cid]; if (!c) continue;
    const rec = col.copies[cid] ||= {};
    if (val) {
      const has = v ? entryQty(col, { cardId:cid, variant:v }) > 0 : totalQty(col, cid) > 0;
      if (!has) { const tv = v || primaryVariant(c, col); rec[tv] = { ...rec[tv], q:1 }; }
    } else if (v) {
      if (rec[v]) rec[v].q = 0;
      if (v === primaryVariant(c, col) && rec.any) rec.any.q = 0;
    } else Object.values(rec).forEach(r => { if (r) r.q = 0; });
    for (const k of Object.keys(rec)) if (!rec[k]?.q && !rec[k]?.p && !rec[k]?.c) delete rec[k];
    if (!Object.keys(rec).length) delete col.copies[cid];
  }
  syncOwned(col); col.updated = Date.now(); save();
}
function toggleOwned(id) {
  const col = active(); setOwned([id], !col.owned[id]);
  if (UI.view === 'binder' || UI.view === 'list') { refreshCard(id); renderProgress(); }
  else { renderProgress(); renderView(); }
}
function switchCollection(id) {
  if (!S.collections[id]) return;
  S.activeId = id; UI.filters = { text:'', set:'all', status:'all', rarity:'all' };
  save(); render(); window.scrollTo({ top:0 });
}

/* undo: snapshot collection data (cards are never deleted by undoable actions) */
function snapshot() { return JSON.stringify({ collections:S.collections, order:S.order, activeId:S.activeId, stock:S.stock, ledger:S.ledger, vendor:S.vendor }); }
function undoable(msg, snap) {
  toast(msg, 'info', { label:'Undo', fn:() => { Object.assign(S, JSON.parse(snap)); save(); render(); toast('Undone', 'success'); } });
}

/* ---------- collection dialog ---------- */
let colMode = 'new';
function setWatch(col, artist) {
  artist = String(artist || '').trim().slice(0, 80);
  if (!artist) { delete col.watch; return; }
  if (col.watch?.artist?.toLowerCase() !== artist.toLowerCase()) col.watch = { artist, seen:[], at:0 };   // new artist: start a fresh baseline
}
function openColDialog(mode) {
  colMode = mode; const col = active();
  const isEdit = mode === 'edit' && col;
  $('#col-title').textContent = isEdit ? 'Collection settings' : 'New collection';
  $('#col-ok').textContent = isEdit ? 'Save' : 'Create';
  $('#col-name').value = isEdit ? col.name : '';
  $('#col-layout').value = isEdit ? col.layout : CONFIG.defaultLayout;
  $('#col-sort').value = isEdit ? col.sort : 'release';
  $('#col-setbreaks').checked = isEdit ? col.setBreaks : false;
  $('#col-variants').checked = isEdit ? !!col.variantSlots : false; $('#col-patterns').checked = isEdit ? !!col.patternSlots : false;
  $('#col-startright').checked = isEdit ? col.startRight : true;
  $('#col-watch').value = isEdit ? col.watch?.artist || '' : '';
  $('#col-delete').classList.toggle('hidden', !isEdit);
  $('#col-dup').classList.toggle('hidden', !isEdit);
  $('#dlg-col').showModal();
}
$('#form-col').addEventListener('submit', e => {
  if (e.submitter?.value !== 'ok') return;
  const name = $('#col-name').value.trim(); if (!name) { e.preventDefault(); return; }
  const opts = { layout:$('#col-layout').value, sort:$('#col-sort').value, setBreaks:$('#col-setbreaks').checked, startRight:$('#col-startright').checked, variantSlots:$('#col-variants').checked, patternSlots:$('#col-variants').checked && $('#col-patterns').checked };
  if (colMode === 'edit' && active()) {
    const was = active().variantSlots; Object.assign(active(), opts, { name, updated:Date.now() }); setWatch(active(), $('#col-watch').value); toast('Collection updated', 'success');
    const unknown = active().cardIds.filter(id => S.cards[id] && !S.cards[id].custom && !S.cards[id].vEv).length;
    if (opts.variantSlots && !was && unknown) { toast(`Checking which printings exist for ${unknown} card${unknown === 1 ? '' : 's'}…`, 'info'); setTimeout(refreshPrices, 50); }
  }
  else { const c = newCollection(uniqueName(name), opts); setWatch(c, $('#col-watch').value); S.collections[c.id] = c; S.order.push(c.id); S.activeId = c.id; toast(`Created "${c.name}"`, 'success'); }
  save(); render();
});
$('#col-dup').addEventListener('click', () => {
  const src = active(); const c = { ...structuredClone(src), id:'c_' + uid(), name:uniqueName(src.name + ' (copy)'), created:Date.now(), updated:Date.now() };
  S.collections[c.id] = c; S.order.splice(S.order.indexOf(src.id) + 1, 0, c.id); S.activeId = c.id;
  $('#dlg-col').close(); save(); render(); toast(`Duplicated as "${c.name}"`, 'success');
});
$('#col-delete').addEventListener('click', async () => {
  const col = active();
  const snap = snapshot();   // undo instead of an "Are you sure?" step
  delete S.collections[col.id]; S.order = S.order.filter(id => id !== col.id); S.activeId = S.order[0] || null;
  $('#dlg-col').close(); save(); render(); undoable(`Deleted "${col.name}"`, snap);
});
function uniqueName(name) {
  const names = new Set(S.order.map(id => S.collections[id].name.toLowerCase()));
  if (!names.has(name.toLowerCase())) return name;
  let i = 2; while (names.has(`${name} ${i}`.toLowerCase())) i++; return `${name} ${i}`;
}

/* ---------- confirm dialog (promise) ---------- */
function confirmDlg(title, msg, yes = 'Confirm') {
  return new Promise(res => {
    const d = $('#dlg-confirm'); $('#cf-title').textContent = title; $('#cf-msg').textContent = msg; $('#cf-yes').textContent = yes;
    d.returnValue = ''; d.showModal(); d.addEventListener('close', () => res(d.returnValue === 'yes'), { once:true });
  });
}

/* ---------- info dialog: details, inventory (variants × qty × condition × price paid), price ---------- */
function openInfo(entryId) {
  const col = active(), id = cardIdOf(entryId), c = S.cards[id]; if (!c) return;
  UI.infoId = entryId;
  const entry = UI.layout.cards.find(e => e.id === entryId) || { ...c, cardId:id, variant:variantOfEntry(entryId) };
  const p = UI.layout.pos.get(entryId), els = ownedElsewhere(id, col.id);
  const others = S.order.filter(cid => cid !== col.id && !S.collections[cid].cardIds.includes(id));
  const img = safeUrl(c.img_l || c.img_s);
  const rec = col.copies?.[id] || {};
  const vlist = [...variantsOf(c, col), ...(rec.any ? ['any'] : [])];
  const addable = V_ALL.filter(v => !vlist.includes(v));
  const t = ownedTotals(col, [id]), spares = sparesOf(col, c);
  $('#i-title').textContent = dispName(entry);
  if (UI.infoFor !== entryId) { UI.infoFor = entryId; UI.infoFolds = new Set(); }   // sections you open stay open while you're on this card
  const F = UI.infoFolds, fold = (k, title, sub, body) => `<details class="fold" data-fold="${k}"${F.has(k) ? ' open' : ''}><summary><span><b>${title}</b>${sub ? ` <span class="muted">${sub}</span>` : ''}</span></summary><div class="fold-b">${body}</div></details>`;
  const shownV = valueKey(c, entry.variant), pi = priceOf(c, shownV), fixed = V_ALL.some(v => c.pp?.[v]) || c.cmUrl, target = col.targets?.[id];
  const num = `${esc(c.number || '—')}${c.set_total ? '/' + c.set_total : ''}`;
  $('#i-body').innerHTML = `<div class="hero-card">
    ${img ? `<img src="${esc(img)}" alt="${esc(c.name)}">` : `<div class="page cover">No image</div>`}
    <div class="hero-main"><p class="small muted" style="margin:0">${num} · ${esc(c.set_name)}<br>${esc([c.rarity, c.artist].filter(Boolean).join(' · ') || 'No artist credit')}</p>
      ${priceHeroHtml(c, shownV, pi)}</div></div>
    <section class="inv" aria-label="Your copies">
      <div class="row" style="justify-content:space-between"><b>Your copies</b><span class="small muted">${t.copies ? `${t.copies} held${spares.length ? ` · ${spares.reduce((n, s) => n + s.n, 0)} spare` : ''}${t.value ? ` · worth ${GBP.format(t.value)}` : ''}${t.withPaid ? ` · <span class="${t.pl >= 0 ? 'up' : 'down'}">${t.pl >= 0 ? '+' : '−'}${GBP.format(Math.abs(t.pl))}</span>` : ''}` : 'None yet'}</span></div>
      ${vlist.map(v => { const r = rec[v] || {}, rv = v === 'any' ? primaryVariant(c, col) : v, pv = (r.l === 'ja' && bestJp(c, rv)?.pi) || priceOf(c, rv);
        const set = [r.c, r.p ? `paid ${GBP.format(r.p)}` : '', r.d ? new Date(r.d).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'2-digit' }) : '', r.l && r.l !== 'en' ? LANGS[r.l] : ''].filter(Boolean);
        return `<div class="inv-row" data-v="${v}">
          <div><span class="vn">${VARIANTS[v]}</span>${pv ? ` <span class="small muted">· ${priceHtml(pv)} each</span>` : ''}</div>
          <div class="stepper" role="group" aria-label="${VARIANTS[v]} quantity"><button type="button" data-q="-1" aria-label="One fewer">${ic('minus', 'sm')}</button><output>${r.q || 0}</output><button type="button" data-q="1" aria-label="One more">${ic('plus', 'sm')}</button></div>
          ${r.q > 0 || set.length ? `<details class="copy-more" data-fold="copy-${v}"${F.has('copy-' + v) ? ' open' : ''}><summary class="small">${set.length ? esc(set.join(' · ')) : 'Add condition, price paid or language'}</summary><div class="more">
            <select class="inp" data-f="c" aria-label="${VARIANTS[v]} condition"><option value="">Condition</option>${CONDITIONS.map(k => `<option${r.c === k ? ' selected' : ''}>${k}</option>`).join('')}</select>
            <input class="inp" data-f="p" inputmode="decimal" placeholder="Paid £ each" aria-label="${VARIANTS[v]} price paid per copy (£)" value="${r.p ? esc(r.p) : ''}">
            <input class="inp date" data-f="d" type="date" aria-label="${VARIANTS[v]} date paid" value="${esc(r.d || '')}">
            ${c.lang ? '' : `<select class="inp" data-f="l" aria-label="${VARIANTS[v]} language">${Object.entries(LANGS).map(([k, n]) => `<option value="${k}"${(r.l || 'en') === k ? ' selected' : ''}>${n}</option>`).join('')}</select>`}
          </div></details>` : ''}${r.q > 0 && r.l && r.l !== 'en' ? `<p class="small muted lang-note">${r.l === 'ja' ? (bestJp(c, v) ? `${LANGS.ja} copy — counts for this slot, valued at the matching Japanese print (${esc(bestJp(c, v).c.set_name)} ${esc(bestJp(c, v).c.number)}, ${GBP.format(bestJp(c, v).pi.gbp)}).` : `${LANGS.ja} copy — counts for this slot. No matching Japanese print found yet, so it's valued at the English price.`) : `${esc(LANGS[r.l])} copy — counts for this slot, valued at the card's Cardmarket price (Cardmarket doesn't split prices by language).`}</p>` : ''}</div>`; }).join('')}
    </section>
    ${fold('fix', 'Correct the price', fixed ? '· corrected by you' : '· if it looks wrong', `
      ${vlist.filter(v => v !== 'any').map(v => patternValueHtml(id, v, true)).join('') || patternValueHtml(id, shownV, true)}
      ${c.custom ? '' : `<label class="f" for="i-cmurl" style="margin-top:10px">Cardmarket page for this card</label>
        <input id="i-cmurl" class="inp" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the right page's address" value="${esc(c.cmUrl || '')}">
        <small class="muted">Only needed if the Cardmarket link opens a different card. This fixes the link; type the right price above too, because the feed's price belongs to the wrong page.</small>`}`)}
    ${c.custom ? '' : fold('price', 'Price details', '', priceBoxHtml(c, shownV))}
    ${c.custom ? '' : fold('target', 'Target price', target > 0 ? `· ${GBP.format(target)}` : '· none', `<input id="i-target" class="inp" inputmode="decimal" autocomplete="off" placeholder="e.g. 25.00" aria-label="Your target price in pounds" value="${target > 0 ? target.toFixed(2) : ''}" aria-describedby="i-target-h">
      <small class="muted" id="i-target-h">Deals flags this card when its price is at or below this. Leave blank for none.</small>`)}
    ${fold('info', 'Card info and printings', '', `<dl class="kv">
      <dt>Binder</dt><dd>${esc(posLabel(col, p))}</dd>
      <dt>Released</dt><dd>${esc(c.release_date || '—')}</dd>
      ${c.dex ? `<dt>Pokédex</dt><dd>#${c.dex}</dd>` : ''}
      <dt>Artist</dt><dd><input id="i-artist" class="inp" style="font-size:16px" value="${esc(c.artist)}" maxlength="80" placeholder="Not credited — type to set" aria-label="Artist">${c.artist_assigned ? '<small>set by you</small>' : c.artist_tcgdex ? '<small>credit from TCGdex (blank in the Pokémon TCG API)</small>' : ''}</dd>
      ${els.length ? `<dt>Also owned in</dt><dd>${els.map(esc).join(', ')}</dd>` : ''}</dl>
      ${c.custom ? '' : `<div class="printings small"><b>Printings that exist</b>
        <ul>${V_ALL.filter(v => c.variants?.includes(v) || c.vEv?.[v] || c.vHide?.includes(v)).map(v => { const hidden = c.vHide?.includes(v), srcs = c.vEv?.[v] || [], held = rec[v]?.q > 0;
          return `<li${hidden ? ' class="off"' : ''}><span><b>${VARIANTS[v]}</b> <span class="muted">${hidden ? 'hidden by you' : srcs.length ? 'per ' + esc(srcs.join(', ')) : 'listed'}</span></span>${held ? '<span class="muted">you have copies</span>' : `<button type="button" class="btn sm ghost" data-pv="${v}">${hidden ? 'Restore' : 'Not a real printing'}</button>`}</li>`; }).join('') || '<li class="muted">Not known yet — refresh this price to check.</li>'}</ul></div>`}
      ${addable.length ? `<div class="row" style="flex-wrap:nowrap"><select id="i-addv" class="inp" style="flex:1" aria-label="Add a printing">${addable.map(v => `<option value="${v}">${VARIANTS[v]}</option>`).join('')}</select><button class="btn sm" id="i-addv-go">${ic('plus', 'sm')}Add printing</button></div>` : ''}
      ${others.length ? `<div class="row" style="flex-wrap:nowrap;margin-top:8px"><select id="i-copy-to" class="inp" style="flex:1" aria-label="Copy to collection">${others.map(cid => `<option value="${esc(cid)}">${esc(S.collections[cid].name)}</option>`).join('')}</select><button class="btn sm" id="i-copy">${ic('copy', 'sm')}Copy to</button></div>` : ''}
      ${c.custom ? '' : `<p class="small muted" style="margin:8px 0 0">Card data: ${c.src === 'tcgdex' ? 'TCGdex' : 'Pokémon TCG API'} · <span class="mono">${esc(c.id)}</span> · <button type="button" class="btn sm ghost" data-tdcopy="${esc(id)}">TCGdex data</button></p>`}`)}`;
  $('#i-cmurl')?.addEventListener('change', e => {
    const raw = e.target.value.trim(), u = cleanCmUrl(raw);
    if (raw && !u) { e.target.setAttribute('aria-invalid', 'true'); toast('Paste a Cardmarket product address, starting https://www.cardmarket.com/', 'warn'); return; }
    if (u) c.cmUrl = u; else delete c.cmUrl; save(); toast(u ? 'Cardmarket link corrected' : 'Back to the automatic Cardmarket link', 'success'); renderView(); openInfo(entryId);
  });
  $('#i-toggle').innerHTML = col.owned[entryId] ? 'Mark as needed' : `${ic('check', 'sm')}Mark as owned`;
  $('#i-target')?.addEventListener('change', e => {
    const raw = e.target.value.trim(), v = parseFloat(raw.replace(/[£,\s]/g, ''));
    col.targets ||= {};
    if (!raw) { delete col.targets[id]; toast('Target removed', 'info'); }
    else if (!(v > 0 && v < 1e6)) { e.target.setAttribute('aria-invalid', 'true'); toast('Enter a price such as 25 or 12.50', 'warn'); return; }
    else { col.targets[id] = Math.round(v * 100) / 100; e.target.value = col.targets[id].toFixed(2); toast(`Target set: ${GBP.format(col.targets[id])}`, 'success'); }
    e.target.removeAttribute('aria-invalid'); col.updated = Date.now(); save();
  });
  $('#i-artist').addEventListener('change', e => {
    const v = e.target.value.trim().slice(0, 80); c.artist = v; c.artist_assigned = !!v; delete c.artist_tcgdex; save();
    toast(v ? `Artist set to ${v}` : 'Artist cleared', 'success'); openInfo(entryId); if (UI.view === 'list') renderView();
  });
  const commit = () => { syncOwned(col); col.updated = Date.now(); save(); renderProgress(); renderView(); openInfo(entryId); };
  $$('.inv-row', $('#i-body')).forEach(row => {
    const v = row.dataset.v, get = () => ((col.copies ||= {})[id] ||= {})[v] ||= { q:0 };
    row.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { const r = get(); r.q = Math.max(0, Math.min(999, (r.q || 0) + Number(b.dataset.q))); commit(); }));
    row.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('change', () => {
      const r = get(), f = inp.dataset.f;
      if (f === 'p') { const n = parseFloat(inp.value.replace(/[£,\s]/g, '')); if (n > 0 && n < 1e6) r.p = Math.round(n * 100) / 100; else delete r.p; }
      else if (f === 'c') { if (CONDITIONS.includes(inp.value)) r.c = inp.value; else delete r.c; }
      else if (f === 'd') { if (/^\d{4}-\d{2}-\d{2}$/.test(inp.value)) r.d = inp.value; else delete r.d; }
      else if (f === 'l') { if (LANGS[inp.value] && inp.value !== 'en') r.l = inp.value; else delete r.l; }
      commit();
    }));
  });
  $$('[data-pv]', $('#i-body')).forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.pv; c.vHide = (c.vHide || []).includes(v) ? c.vHide.filter(x => x !== v) : [...(c.vHide || []), v];
    if (!c.vHide.length) delete c.vHide;
    for (const k of Object.values(S.collections)) if (k.cardIds.includes(id)) syncOwned(k);
    save(); render(); openInfo(col.variantSlots && c.vHide?.includes(v) && variantOfEntry(entryId) === v ? id + '|' + primaryVariant(c, col) : entryId);   // rebuild pockets
    toast(c.vHide?.includes(v) ? `${VARIANTS[v]} hidden for this card` : `${VARIANTS[v]} restored`, 'success');
  }));
  $('#i-addv-go')?.addEventListener('click', () => { const v = $('#i-addv').value; ((col.copies ||= {})[id] ||= {})[v] ||= { q:0 }; commit(); });
  $('#i-copy')?.addEventListener('click', () => {
    const tc = S.collections[$('#i-copy-to').value]; tc.cardIds.push(id); tc.updated = Date.now(); save(); renderHeader(active());
    toast(`Copied to "${tc.name}"`, 'success'); openInfo(entryId);
  });
  if (!$('#dlg-info').open) $('#dlg-info').showModal();
}
$('#i-toggle').addEventListener('click', () => { toggleOwned(UI.infoId); openInfo(UI.infoId); });
$('#i-remove').addEventListener('click', () => {
  const col = active(), id = cardIdOf(UI.infoId), snap = snapshot();
  col.cardIds = col.cardIds.filter(x => x !== id); delete col.copies?.[id]; col.updated = Date.now();
  $('#dlg-info').close(); save(); render(); undoable(`Removed ${S.cards[id]?.name || 'card'}`, snap);
});

document.addEventListener('toggle', e => { const k = e.target.dataset?.fold; if (!k || !e.target.isConnected) return; e.target.open ? UI.infoFolds?.add(k) : UI.infoFolds?.delete(k); }, true);
/* Top of the card details: one price, where it came from, and the way to fix it. The full tables are under Price details. */
function priceHeroHtml(c, v, pi) {
  const pr = c.price || {}, tv = pr.tcp && (pr.tcp.vars?.[v] || (v === 'normal' ? pr.tcp.value : null)), ur = fxRate('USD'), cm = cardmarketUrl(c), twin = cmTwin(c), man = pi?.status === 'manual';
  const when = d => { const t = Date.parse(d); return t ? new Date(t).toLocaleDateString('en-GB', { day:'numeric', month:'short' }) : ''; };
  const mk = man && !isPattern(v) ? priceOf({ ...c, pp:null }, v) : null;
  return `<div class="hero-price">${pi ? `<span class="big">${priceDot(pi)}${fmtPrice(pi)}${trendTag(pi)}</span>
      <span class="small muted">${esc(VARIANTS[v])} · ${man ? `your value, set ${esc(when(pi.date))}${mk ? ` (feed says ${fmtPrice(mk)})` : ''}` : `${pi.src.startsWith('TCGplayer') ? 'TCGplayer' : 'Cardmarket'} ${esc(pi.metric)}${pi.date ? `, ${esc(when(pi.date))}` : ''}${pi.status === 'stale' ? ' · <b class="down">old price</b>' : pi.status === 'fallback' ? ' · <b>stand-in figure</b>' : ''}`}</span>`
      : '<span class="big muted">No price</span>'}
    ${tv > 0 && !(pi?.src || '').startsWith('TCGplayer') ? `<span class="small muted">TCGplayer (US) ${NATIVE.USD.format(tv)}${ur ? ` ≈ ${GBP.format(tv * ur)}` : ''}</span>` : ''}</div>
    ${twin && !man ? `<p class="small warn-note" style="margin:6px 0 0">TCGdex gives this card the same Cardmarket page as ${esc(twin.name)} ${esc(twin.number)}, so this may be that card's price.</p>` : ''}
    <div class="hero-links">${cm ? `<a class="btn sm" href="${esc(cm)}" target="_blank" rel="noopener noreferrer">Cardmarket</a>` : ''}${c.custom || c.lang ? '' : `<a class="btn sm" href="${esc(tcgplayerUrl(c, v))}" target="_blank" rel="noopener noreferrer">TCGplayer</a>`}<button type="button" class="btn sm ghost" data-act="fix-price">${man ? 'Edit price' : pi ? 'Price wrong?' : 'Set a price'}</button></div>`;
}
function priceBoxHtml(c, variant) {
  if (c.custom) return '';
  if (isPattern(variant)) return `<div class="pricebox"><span class="muted">Pattern prices come from their own Cardmarket and TCGplayer products. See Correct the price for both figures.</span><button class="btn sm" data-act="refresh-one" style="justify-self:start">${ic('refresh', 'sm')}Refresh this price</button></div>`;
  const pi = priceOf({ ...c, pp:null }, variant), pr = c.price || {};   // the feed's own figures, even when you've corrected the price
  if (!pi) return `<div class="pricebox"><span class="muted">No price in the API for this card.</span><button class="btn sm" data-act="refresh-one" style="justify-self:start">${ic('refresh', 'sm')}Check again</button></div>`;
  const r = fxRate('EUR'), eur = v => `${NATIVE.EUR.format(v)}${r ? `<span class="gbp">≈ ${GBP.format(v * r)}</span>` : ''}`;
  const short = d => { const t = Date.parse(d); return t ? new Date(t).toLocaleDateString('en-GB', { day:'numeric', month:'short', ...(new Date(t).getFullYear() !== new Date().getFullYear() ? { year:'2-digit' } : {}) }) : '?'; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const figs = cmFigures(c, variant), t = pi.trend;
  const rows = ['trend', 'avg30', 'avg7', 'low'].map(f => { const list = figs.filter(x => x.fig === f).sort((x, y) => (y.date || '').localeCompare(x.date || ''));
    if (!list.length) return ''; const x = list[0];
    return `<tr${pi.fig === f && pi.src === x.src ? ' class="pick"' : ''}><td>${esc(cap(PRICE_FIG[f]))}<span class="via">via ${x.src.includes('TCGdex') ? 'TCGdex (hourly)' : 'Pokémon TCG API (frozen)'}</span></td><td>${eur(x.value)}</td><td title="${esc(x.date)}"><span class="pdot ${x.fresh ? 'good' : 'stale'}" aria-label="${x.fresh ? 'fresh' : 'stale'}"></span>${esc(short(x.date))}</td></tr>`; }).join('');
  const tv = pr.tcp ? (variant && variant !== 'any' && pr.tcp.vars?.[variant] > 0 ? pr.tcp.vars[variant] : pr.tcp.value) : null, ur = fxRate('USD');
  const tcp = pr.tcp ? `<div class="small muted">TCGplayer (US): ${NATIVE.USD.format(tv)}${ur ? ` ≈ ${GBP.format(tv * ur)}` : ''} (${esc(tv === pr.tcp.value ? pr.tcp.metric : `market, ${VARIANTS[variant].toLowerCase()}${/TCGdex/.test(pr.tcp.metric) ? ' (TCGdex)' : ''}`)}) · price date ${esc(pr.tcp.updated || '?')}${/TCGdex/.test(pr.tcp.metric) ? '' : ' <b>(old: Pokémon TCG API, no longer updated — refresh prices)</b>'} · <a href="${esc(tcgplayerUrl(c, variant))}" target="_blank" rel="noopener noreferrer">${(isPattern(variant) ? c.patIds?.[variant]?.ownTcp : c.tcpId) ? 'open on TCGplayer' : 'search TCGplayer'}</a></div>` : '';
  const cmUrl = cardmarketUrl(c);
  return `<div class="pricebox">
    <div class="row" style="justify-content:space-between;align-items:baseline"><span class="big">${priceDot(pi)}${fmtPrice(pi)}${trendTag(pi)}</span><span class="small muted">${esc(pi.metric)}</span></div>
    <div class="small qual ${pi.status}"><b>${QUALITY[pi.status]}.</b> ${pi.status === 'good' ? `Your chosen figure from Cardmarket's hourly price guide, dated ${esc(pi.date)}.` : pi.status === 'fallback' ? `${esc(cap(PRICE_FIG[pi.want] || 'your chosen figure'))} isn't available or is out of date, so this is the ${esc(pi.metric)} from ${esc(pi.date)}.` : (pi.src.includes('TCGdex') ? `Newest price is from ${esc(pi.date || 'an unknown date')} — older than ${CONFIG.priceStaleDays} days. Tap refresh; treat it with care.` : `TCGdex has no price for this card, so this is the old Pokémon TCG API figure from ${esc(pi.date || 'an unknown date')}. Treat it with care.`)}
      ${t ? ` Trend: 7-day average ${t.pct >= 0 ? '+' : ''}${t.pct}% vs 30-day.` : ''}</div>
    ${rows ? `<table class="ptable small"><thead><tr><th>Cardmarket</th><th>Price</th><th>Dated</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
    ${tcp}
    <div class="row"><button class="btn sm" data-act="refresh-one">${ic('refresh', 'sm')}Refresh this price</button>${cmUrl ? (c.cmId ? `<a class="small" href="${esc(cmUrl)}" target="_blank" rel="noopener noreferrer">Open on Cardmarket</a>` : `<a class="small" href="${esc(cmUrl)}" target="_blank" rel="noopener noreferrer" title="Searches Cardmarket for “${esc(c.name)}” — pick ${esc(c.set_name || 'the set')} ${esc(c.number || '')}">Find on Cardmarket</a>`) : ''}</div></div>`;
}

/* ==========================================================================
   TCGDEX — primary card catalogue (all languages, new sets) and hourly Cardmarket prices
   ========================================================================== */
const TD_LANGS = { en:'English', ja:'Japanese', ko:'Korean', 'zh-tw':'Chinese (Traditional)', 'zh-cn':'Chinese (Simplified)' };
const PT_TO_TD = (() => { const m = {}; for (const [td, pt] of Object.entries(TCGDEX_SET_MAP)) (m[pt] ||= []).push(td); return m; })();
const normNo = n => String(n || '').toUpperCase().replace(/^([A-Z]*)0+(?=\d)/, '$1');
const tdLang = l => TD_LANGS[l] ? l : 'en';
async function tdJson(lang, path, signal) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`${CONFIG.tcgdexRoot}/${tdLang(lang)}${path}`, { signal });
    if (r.status === 404) return null;
    if (r.ok) return r.json();
    if ((r.status === 429 || r.status >= 500) && attempt < 2) { await sleep(700 * 2 ** attempt, signal); continue; }   // busy: wait 0.7s, then 1.4s
    throw new Error(`TCGdex HTTP ${r.status}`);
  }
}
let tdFailed = 0;   // cards the last tcgdexPrices() call couldn't check (network error or TCGdex busy)
const tdBriefSet = b => b.id.slice(0, b.id.length - String(b.localId).length - 1);
/* One set's details + card index, cached (7 days; 1 day for sets under a month old, which TCGdex is still filling in). */
async function tdSet(lang, id, signal) {
  S.tdSetCache ||= {}; const key = `${tdLang(lang)}:${id}`, hit = S.tdSetCache[key];
  if (hit && hit.v === 2 && Date.now() - hit.ts < (Date.now() - Date.parse(hit.rel || 0) < 30 * 864e5 ? 864e5 : 7 * 864e5)) return hit;
  const j = await tdJson(lang, `/sets/${encodeURIComponent(id)}`, signal); if (!j) return null;
  const m = {}; for (const c of j.cards || []) if (c?.id && c.localId != null) m[normNo(c.localId)] = { id:String(c.id), name:String(c.name || ''), localId:String(c.localId), ...(safeUrl(c.image) ? { img:safeUrl(c.image) } : {}) };
  const out = S.tdSetCache[key] = { v:2, ts:Date.now(), id:String(j.id), name:String(j.name || id), serie:String(j.serie?.name || ''), rel:String(j.releaseDate || '').slice(0, 10), code:String(j.abbreviation?.official || ''), m };
  save(); return out;
}
async function tdSetIndex(tdSetId) { return (await tdSet('en', tdSetId))?.m || null; }   // used by price matching
async function tdSetsList(lang, signal) {
  S.tdSetsList ||= {}; const hit = S.tdSetsList[tdLang(lang)];
  if (hit && Date.now() - hit.ts < 864e5) return hit.sets;
  const j = await tdJson(lang, '/sets', signal);
  const sets = (j || []).filter(s => s?.id && !isPocketSet(s.id)).map(s => ({ id:String(s.id), name:String(s.name || s.id) }));
  S.tdSetsList[tdLang(lang)] = { ts:Date.now(), sets }; save(); return sets;
}
/* Does the (frozen) Pokémon TCG API have this TCGdex set? Synchronous best guess, used to avoid duplicate work. */
const ptHasTdSet = td => !!(TCGDEX_SET_MAP[td] || S.tcgdexSetMap?.[td] || (S.setsCache?.data || []).some(s => s.id === ruleSetId(td)));
const tdPrice = cm => { const n = v => v > 0 && v < 1e6 ? +v : null;
  return { trend:n(cm.trend), avg1:n(cm.avg1), avg7:n(cm.avg7), avg30:n(cm.avg30), low:n(cm.low),
    trendH:n(cm['trend-holo']), avg7H:n(cm['avg7-holo']), avg30H:n(cm['avg30-holo']), lowH:n(cm['low-holo']),
    updated:String(cm.updated || '').slice(0, 10), fetched:new Date().toISOString() }; };
/* A full TCGdex card → the app's card shape. English cards in sets the Pokémon TCG API also has keep that API's id
   (e.g. swsh8-80) so they line up with cards already in your collections; everything else uses the TCGdex id,
   prefixed with the language for non-English cards (ja-SV3-118). */
async function tdToCard(j, lang = 'en', signal) {
  lang = tdLang(lang);
  const setId = String(j.set?.id || tdBriefSet(j)), set = await tdSet(lang, setId, signal).catch(() => null);
  const num = String(j.localId ?? '').replace(/^0+(?=\d)/, '');
  let pt = null;
  if (lang === 'en') pt = TCGDEX_SET_MAP[setId] || S.tcgdexSetMap?.[setId] || (ptHasTdSet(setId) ? ruleSetId(setId) : null);
  let id = pt ? `${pt}-${num}` : lang === 'en' ? String(j.id) : `${lang}-${j.id}`;
  if (pt && S.cards[id] && normName(S.cards[id].name) !== normName(j.name)) { id = String(j.id); pt = null; }   // numbering differs: don't collide
  if (!ID_RE.test(id)) id = (lang === 'en' ? '' : lang + '-') + String(j.id).replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 50);
  const vEv = printingsFromTd(j, set?.rel), variants = V_ALL.filter(k => vEv[k]), patIds = patternIdsFromTd(j), patPx = patternPricesFromTd(j);
  const cat = String(j.category || ''), isMon = (j.dexId?.length > 0) || /^pok/i.test(cat);
  const img = safeUrl(j.image || ''), cm = j.pricing?.cardmarket;
  return { id, name:String(j.name || '?'), number:num, set_id:pt || (lang === 'en' ? setId : `${lang}-${setId}`), set_name:set?.name || String(j.set?.name || setId),
    series:(lang !== 'en' ? TD_LANGS[lang] + (set?.serie ? ' · ' : '') : '') + (set?.serie || ''), release_date:/^\d{4}-\d{2}-\d{2}$/.test(set?.rel) ? set.rel : '',
    artist:String(j.illustrator || ''), rarity:j.rarity && j.rarity !== 'None' ? String(j.rarity) : '', dex:j.dexId?.[0] ?? null,
    supertype:isMon ? 'Pokémon' : /trainer/i.test(cat) ? 'Trainer' : /energy/i.test(cat) ? 'Energy' : cat, img_s:img ? img + '/low.webp' : '', img_l:img ? img + '/high.webp' : '',
    custom:false, src:'tcgdex', tdId:String(j.id), ...(cmIdOf(j) ? { cmId:cmIdOf(j) } : {}), ...(tcpIdOf(j) ? { tcpId:tcpIdOf(j) } : {}), ...(setTotalOf(j) ? { set_total:setTotalOf(j) } : {}), ...(lang !== 'en' ? { lang } : {}), ...(variants.length ? { variants, vEv } : {}), ...(Object.keys(patIds).length ? { patIds } : {}), ...(Object.keys(patPx).length ? { patPx } : {}),
    ...(cm || tdTcp(j.pricing?.tcgplayer) ? { price:{ ...(cm ? { td:tdPrice(cm) } : {}), ...(tdTcp(j.pricing?.tcgplayer) ? { tcp:tdTcp(j.pricing.tcgplayer) } : {}), fetched:new Date().toISOString() } } : {}) };
}
/* Fetch full details for brief TCGdex cards, 8 at a time. */
async function tdFull(briefs, lang, onProgress, signal) {
  const out = []; let done = 0;
  for (let i = 0; i < briefs.length; i += 8) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const got = await Promise.all(briefs.slice(i, i + 8).map(async b => {
      try { const j = await tdJson(lang, `/cards/${encodeURIComponent(b.id)}`, signal); return j ? await tdToCard(j, lang, signal) : null; }
      catch (e) { if (e.name === 'AbortError') throw e; return null; }
      finally { onProgress?.(++done, briefs.length); }
    }));
    out.push(...got.filter(Boolean));
  }
  return out;
}
/* English name → National Dex number, so "Pidgey" can find ポッポ in Japanese sets. */
const dexCache = new Map();
async function dexFor(name, signal) {
  const k = normName(name); if (dexCache.has(k)) return dexCache.get(k);
  const list = await tdJson('en', `/cards?name=${encodeURIComponent(name)}`, signal) || [];
  const b = list.find(x => normName(x.name) === k) || list.find(x => normName(x.name).startsWith(k));
  const j = b ? await tdJson('en', `/cards/${encodeURIComponent(b.id)}`, signal) : null;
  const d = j?.dexId?.[0] ?? null; dexCache.set(k, d); return d;
}
const TD_CAP = 300;
/* Search TCGdex. mode: artist | set | name. Returns { cards, total, truncated, note }. `keep(brief)` can skip cards. */
async function tdSearch(mode, term, lang, onProgress, signal, keep = () => true) {
  lang = tdLang(lang); let briefs = [], note = '';
  if (mode === 'artist') briefs = await tdJson(lang, `/cards?illustrator=${encodeURIComponent(term)}`, signal) || [];
  else if (mode === 'set') {
    const sets = await tdSetsList(lang, signal), t = normName(term);
    const hit = sets.find(s => s.id.toLowerCase() === term.toLowerCase()) || sets.find(s => normName(s.name) === t)
      || (sets.filter(s => normName(s.name).includes(t)).length === 1 ? sets.find(s => normName(s.name).includes(t)) : null);
    if (!hit) { const near = sets.filter(s => normName(s.name).includes(t) || s.id.toLowerCase().includes(term.toLowerCase())).slice(0, 6);
      return { cards:[], total:0, note:near.length ? `Several sets match — try one of: ${near.map(s => `${s.name} (${s.id})`).join(', ')}.` : 'No TCGdex set by that name.' }; }
    const st = await tdSet(lang, hit.id, signal); briefs = Object.values(st?.m || {}).map(b => ({ ...b }));
    note = `${st?.name || hit.name} (${hit.id})`;
  } else {
    if (lang !== 'en' && /^[\x20-\x7e]+$/.test(term)) {   // Latin text in a non-English search: go via the Pokédex number
      const dex = await dexFor(term, signal);
      if (dex == null) return { cards:[], total:0, note:`Couldn't find "${term}" as a Pokémon. For Trainer cards, type the ${TD_LANGS[lang]} name.` };
      briefs = await tdJson(lang, `/cards?dexId=eq:${dex}`, signal) || []; note = `Pokédex #${dex}`;
    } else briefs = await tdJson(lang, `/cards?name=${encodeURIComponent(term)}`, signal) || [];
  }
  briefs = briefs.filter(b => b?.id && !isPocketSet(tdBriefSet(b)) && keep(b));
  const total = briefs.length, truncated = total > TD_CAP;
  let cards = await tdFull(briefs.slice(0, TD_CAP), lang, onProgress, signal);
  const dexWanted = note.startsWith('Pokédex #') ? +note.slice(9) : null;
  if (dexWanted) cards = cards.filter(c => c.dex === dexWanted);
  return { cards:cards.sort(SORTS.release), total, truncated, note };
}
/* A Pokémon TCG API set the built-in table doesn't know yet (newer than it, e.g. Delta Reign me6 → TCGdex me06):
   find it in TCGdex's set list by name, or by the id pattern, and remember the match. */
async function tdSetForPt(c) {
  if (!c?.set_id || c.lang) return null;
  let list = await tdSetsList('en').catch(() => []);
  const known = l => l.some(s => normName(s.name) === normName(c.set_name) || ruleSetId(s.id) === c.set_id);
  if (!known(list) && Date.now() - (S.tdSetsList?.en?.ts || 0) > 36e5) { delete S.tdSetsList.en; list = await tdSetsList('en').catch(() => []); }   // TCGdex may have added it since
  const byName = list.filter(s => normName(s.name) === normName(c.set_name)), byId = list.filter(s => ruleSetId(s.id) === c.set_id);
  const hit = (byName.length === 1 ? byName[0] : byId.length === 1 ? byId[0] : byName.find(s => byId.includes(s)))?.id || null;
  if (hit) { (S.tcgdexSetMap ||= {})[hit] = c.set_id; save(); }
  return hit;
}
async function tcgdexIdFor(c) {
  const sets = [...(Object.hasOwn(PT_TO_TD, c.set_id) ? PT_TO_TD[c.set_id] : []), ...Object.entries(S.tcgdexSetMap || {}).filter(([, pt]) => pt === c.set_id).map(([td]) => td)];
  if (!sets.length) { const td = await tdSetForPt(c); if (td) sets.push(td); }
  for (const td of [...new Set(sets)]) {
    const m = await tdSetIndex(td).catch(() => null); const e = m?.[normNo(c.number)];
    if (e && normName(e.name) === normName(c.name)) return e.id;   // same card name on both sides, or no match
  }
  return null;
}
/* Fetch TCGdex prices for these cards (skips ones fetched in the last hour). Never throws; returns how many updated. */
async function tcgdexPrices(ids, onProgress, signal) {
  const todo = [...new Set(ids)].map(id => S.cards[id]).filter(c => c && !c.custom && !((c.tdParse || 0) >= TD_PARSE && c.price?.td?.fetched && Date.now() - Date.parse(c.price.td.fetched) < 36e5));   // older parse: re-read now
  let done = 0, got = 0; tdFailed = 0;
  const work = async c => {
    try {
      if (signal?.aborted) return;
      if (!c.tdId && !c.lang) c.tdId = await tcgdexIdFor(c);
      if (c.tdId) {
        const j = await tdJson(c.lang || 'en', `/cards/${encodeURIComponent(c.tdId)}`, signal), cm = j?.pricing?.cardmarket;
        if (j && cmIdOf(j)) c.cmId = cmIdOf(j);
        if (j && tcpIdOf(j)) c.tcpId = tcpIdOf(j); if (j && setTotalOf(j) && !c.set_total) c.set_total = setTotalOf(j);
        if (j) { applyPrintings(c, printingsFromTd(j, c.release_date)); const pid = patternIdsFromTd(j); if (Object.keys(pid).length) c.patIds = pid; else delete c.patIds; const ppx = patternPricesFromTd(j); if (Object.keys(ppx).length) c.patPx = ppx; else delete c.patPx; c.tdParse = TD_PARSE; }
        const tcp = tdTcp(j?.pricing?.tcgplayer);
        if (tcp) { c.price ||= {}; c.price.tcp = tcp; }
        if (cm) { c.price ||= {}; c.price.td = tdPrice(cm); c.price.fetched = c.price.td.fetched; got++; } else if (tcp) { c.price.fetched = new Date().toISOString(); got++; }
      }
    } catch (e) { if (e.name !== 'AbortError') tdFailed++; /* offline or TCGdex busy: keep what we have, and say so */ }
    onProgress?.(++done, todo.length);
  };
  for (let i = 0; i < todo.length && !signal?.aborted; i += 6) await Promise.all(todo.slice(i, i + 6).map(work));   // 6 at a time
  if (todo.length) save();
  return got;
}

/* ---------- diagnostic: does TCGdex know about Poké Ball / Master Ball patterns yet? ----------
   Pulls a few cards from the sets that have patterns and reports exactly what TCGdex returns, so the answer
   comes from the live data rather than guesswork. Read-only: nothing is saved apart from the usual set-list cache. */
const PATTERN_PROBE = [
  { lang:'en', label:'Prismatic Evolutions', test:s => /prismatic evolutions/i.test(s.name) },
  { lang:'en', label:'Black Bolt', test:s => /black bolt/i.test(s.name) },
  { lang:'en', label:'White Flare', test:s => /white flare/i.test(s.name) },
  { lang:'ja', label:'Japanese 151 (SV2a)', test:s => /^sv2a$/i.test(s.id) }
];
function patternHits(obj, path = '', out = []) {
  const RX = /pok[eé]\s?-?ball|master\s?-?ball/i;
  if (out.length > 40 || obj == null) return out;
  if (typeof obj === 'string') { if (RX.test(obj)) out.push(`${path} = "${obj.slice(0, 60)}"`); return out; }
  if (typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) { const pth = path ? `${path}.${k}` : k; if (RX.test(k)) out.push(`${pth} (key)`); patternHits(v, pth, out); }
  return out;
}
async function runPatternCheck() {
  const out = $('#tdc-out'), status = $('#tdc-status'), go = $('#tdc-run');
  if (navigator.onLine === false) { status.textContent = 'You’re offline — connect and try again.'; return; }
  go.disabled = true; out.value = '';
  const lines = [`PokéBinder ${CONFIG.version} · TCGdex pattern check v2 · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`], allHits = [];
  let cardsSeen = 0, withDetailed = 0;
  for (const t of PATTERN_PROBE) {
    status.textContent = `Checking ${t.label}…`;
    try {
      const set = (await tdSetsList(t.lang)).find(t.test);
      if (!set) { lines.push('', `## ${t.label}: set not found on TCGdex (${t.lang})`); continue; }
      const full = await tdJson(t.lang, `/sets/${encodeURIComponent(set.id)}`);
      const briefs = (full?.cards || []).slice(0, 2);
      lines.push('', `## ${t.label} → ${t.lang}/${set.id} · ${full?.cards?.length ?? '?'} cards listed`);
      for (const b of briefs) {
        const j = await tdJson(t.lang, `/cards/${encodeURIComponent(b.id)}`); cardsSeen++;
        if (!j) { lines.push(`- ${b.id}: no card data`); continue; }
        const vd = Array.isArray(j.variants_detailed) ? j.variants_detailed : null; if (vd) withDetailed++;
        const hits = patternHits(j); allHits.push(...hits.map(h => `${b.id}: ${h}`));
        const pid = patternIdsFromTd(j);
        lines.push(`- ${b.id} ${j.name} (${j.rarity || 'no rarity'})`,
          `  versions: ${vd ? vd.map(d => `${d.type}${d.foil ? '/' + d.foil : ''}${(d.stamp || []).length ? '+' + d.stamp.join('+') : ''} cm=${d.thirdParty?.cardmarket ?? '-'} tcp=${d.thirdParty?.tcgplayer ?? '-'}`).join(' | ') : 'no detailed list'}`,
          `  app reads: ${Object.entries(printingsFromTd(j, '')).map(([v, s2]) => `${v}(${s2.join('+')})`).join(', ') || 'nothing'}${Object.keys(pid).length ? ' · ' + Object.entries(pid).map(([v, x]) => `${v}: Cardmarket ${x.own ? 'own product' : 'shared with plain card'}, TCGplayer ${x.ownTcp ? 'own product' : x.tcp ? 'shared' : 'none'}`).join(' · ') : ''}`);
        for (const d of (vd || []).filter(d => isPattern(String(d?.foil || '').toLowerCase())))
          lines.push(`  ${d.foil} prices: ${JSON.stringify(d.pricing || null).slice(0, 1600)}`);
      }
    } catch (e) { lines.push('', `## ${t.label}: error — ${e.message}`); }
  }
  const verdict = allHits.length ? `YES — TCGdex mentions patterns (${allHits.length} place${allHits.length === 1 ? '' : 's'}). Auto-detection looks possible.`
    : `NO — none of the ${cardsSeen} cards checked mention Poké Ball or Master Ball (${withDetailed} had a detailed versions list). Values stay manual for now.`;
  lines.splice(1, 0, `Result: ${verdict}`);
  out.value = lines.join('\n'); status.textContent = verdict; go.disabled = false; $('#tdc-copy').disabled = false;
}
$('#tdc-run')?.addEventListener('click', runPatternCheck);
$('#tdc-copy')?.addEventListener('click', async () => {
  const t = $('#tdc-out').value; if (!t) return;
  try { await navigator.clipboard.writeText(t); toast('Results copied — paste them into the chat', 'success'); }
  catch { $('#tdc-out').select(); toast('Select all and copy the text in the box', 'info'); }
});

/* ---------- API search ---------- */
function apiHeaders() { return S.settings.apiKey ? { 'X-Api-Key': S.settings.apiKey } : {}; }
/* Phone keyboards turn " into “ ”, capitalise the first word (Artist:) and can add a space after
   a colon. The API's field names are case-sensitive and it only understands straight quotes, so any
   of these gives HTTP 400. Fix them up before sending. */
const API_FIELDS = ['id','name','supertype','subtypes','hp','types','evolvesFrom','evolvesTo','rules','abilities.name','abilities.text','attacks.name',
  'attacks.text','attacks.damage','attacks.cost','convertedRetreatCost','weaknesses.type','resistances.type','number','artist','rarity','flavorText',
  'nationalPokedexNumbers','regulationMark','legalities.standard','legalities.expanded','legalities.unlimited',
  'set.id','set.name','set.series','set.releaseDate','set.ptcgoCode','set.legalities.standard','set.legalities.expanded','set.legalities.unlimited'];
const FIELD_MAP = Object.fromEntries(API_FIELDS.map(f => [f.toLowerCase(), f]));
function cleanAdvanced(q) {
  return q.replace(/[\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB]/g, '"').replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
    .replace(/[`\u00A0]/g, m => m === '`' ? '' : ' ')
    .replace(/([\w.]+)\s*:\s+/g, '$1:')                                          // "artist: Yuka" → "artist:Yuka"
    .replace(/(^|[\s(])([-!]?)([A-Za-z][\w.]*):/g, (m, pre, neg, f) => pre + neg + (FIELD_MAP[f.toLowerCase()] || f) + ':')
    .replace(/\s+/g, ' ').trim();
}
function buildQuery(mode, term) {
  const t = term.trim(), q = t.replace(/["\\]/g, '');
  if (mode === 'advanced') return cleanAdvanced(t);
  if (mode === 'code') return '';
  if (mode === 'artist') return `artist:"${q}"`;
  if (mode === 'set') {
    const hit = (S.setsCache?.data || []).find(s => s.name.toLowerCase() === q.toLowerCase() || s.id.toLowerCase() === q.toLowerCase());
    return hit ? `set.id:${hit.id}` : `set.name:"${q}"`;
  }
  // card name: single word → prefix wildcard (Pikachu → Pikachu V, Pikachu ex…); phrase → exact phrase
  return /\s/.test(q) ? `name:"${q}"` : `name:${q.replace(/[^\p{L}\p{N}'.\-é]/gu, '')}*`;
}
async function apiFetchAll(query, onProgress, signal, limit = Infinity) {
  const select = 'id,name,number,artist,rarity,supertype,nationalPokedexNumbers,set,images,tcgplayer,cardmarket,level';
  let page = 1, retries = 0, total = Infinity; const all = [];
  while (all.length < total) {
    const size = Math.min(CONFIG.pageSize, limit);
    const url = `${CONFIG.apiBase}/cards?q=${encodeURIComponent(query)}&page=${page}&pageSize=${size}&orderBy=set.releaseDate&select=${select}`;
    const res = await fetch(url, { headers:apiHeaders(), signal });
    if (res.status === 429 || res.status >= 500) {
      if (++retries > CONFIG.maxRetries) throw new Error(`API busy (HTTP ${res.status}). Try again shortly${S.settings.apiKey ? '' : ', or add an API key in Settings'}.`);
      onProgress?.(all.length, total, `API busy — retrying in ${2 ** retries}s…`);
      await sleep(1000 * 2 ** retries, signal); continue;
    }
    if (!res.ok) {
      let msg = ''; try { const j = await res.json(); msg = j?.error?.message || j?.message || ''; } catch {}
      const err = new Error(`HTTP ${res.status}${msg ? ': ' + msg : ''}`); err.status = res.status; err.query = query; throw err;
    }
    retries = 0;
    const j = await res.json(); const d = j.data || [];
    total = j.totalCount ?? d.length; all.push(...d);
    onProgress?.(all.length, total);
    if (!d.length || d.length < size || all.length >= limit) break;
    page++;
  }
  return all.map(normApi);
}
/* Merge fresh API data into the cache without losing an artist credit that came from you or TCGdex
   (the API returns an empty artist for those cards, which must not overwrite it). Once the API itself
   credits a card, its credit wins and the provenance flags are dropped. */
function mergeCard(c) {
  const old = S.cards[c.id], m = { ...old, ...c };
  const ours = c.artist_assigned || c.artist_tcgdex;
  if (!c.artist && old?.artist) { m.artist = old.artist; }
  else if (c.artist && !ours) { delete m.artist_assigned; delete m.artist_tcgdex; }
  if (!c.price && old?.price) m.price = old.price;
  else if (c.price && old?.price) m.price = { ...old.price, ...c.price, td:c.price.td || old.price.td };
  if (old?.src === 'tcgdex' && !c.src) { m.src = 'tcgdex'; if (old.img_s && !c.img_s) { m.img_s = old.img_s; m.img_l = old.img_l; } }
  if (old?.tdId && !m.tdId) m.tdId = old.tdId;
  if (old?.cmId && !m.cmId) m.cmId = old.cmId;
  if (old?.vHide && !c.vHide) m.vHide = old.vHide;
  if (old?.vEv || c.vEv) { m.vEv = { ...(old?.vEv || {}) }; for (const [v, s] of Object.entries(c.vEv || {})) m.vEv[v] = [...new Set([...(m.vEv[v] || []), ...s])];
    m.variants = V_ALL.filter(v => m.vEv[v] || old?.variants?.includes(v) || c.variants?.includes(v)); }
  S.cards[c.id] = m;
}
const artistSource = c => c.artist_assigned ? 'assigned by you' : c.artist_tcgdex ? 'TCGdex' : (c.artist ? 'API' : '');

/* ---------- TCGdex: fill in missing artist credits ---------- */
const normName = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const isPocketSet = id => /^(?:[AB]\d+[a-z]?|P-[AB])$/.test(id);   // TCG Pocket (digital only) — never in a binder
function ruleSetId(id) { const m = id.match(/^([a-z]+)0*(\d+)(?:\.(5))?$/i); return m ? `${m[1].toLowerCase()}${m[2]}${m[3] ? 'pt5' : ''}` : id; }
function tcgdexJson(path, signal) { return tdJson('en', path, signal); }
async function mapTcgdexSet(id, signal) {
  if (TCGDEX_SET_MAP[id]) return TCGDEX_SET_MAP[id];
  S.tcgdexSetMap ||= {};
  if (id in S.tcgdexSetMap) return S.tcgdexSetMap[id];
  await loadSets();
  const ptSets = S.setsCache?.data || [];
  let hit = ptSets.find(s => s.id === ruleSetId(id))?.id || null;
  if (!hit) {   // new set: look up its name on TCGdex and match by name (+ release date if ambiguous)
    try {
      const td = await tcgdexJson(`/sets/${encodeURIComponent(id)}`, signal);
      if (td?.serie?.id === 'tcgp') hit = null;
      else if (td?.name) {
        const c = ptSets.filter(s => normName(s.name) === normName(td.name));
        const d = c.filter(s => (s.releaseDate || '').replace(/\//g, '-') === td.releaseDate);
        hit = (d.length === 1 ? d[0] : c.length === 1 ? c[0] : null)?.id || null;
      }
    } catch (e) { if (e.name === 'AbortError') throw e; return ruleSetId(id); }   // don't cache a guess
  }
  if (hit) { S.tcgdexSetMap[id] = hit; save(); }   // only remember confirmed matches; unknown sets are retried
  return hit;
}
/* Returns cards TCGdex credits to this artist that the API search didn't return, as full API cards
   (images, prices) with the artist filled in. Each match is verified: same card name on both sides. */
async function tcgdexEnrich(artist, apiResults, onProgress, signal) {
  const haveIds = new Set(apiResults.map(c => c.id));
  const key = artist.toLowerCase(); S.tcgdexCache ||= {};
  let list = S.tcgdexCache[key];
  if (!list || Date.now() - list.ts > CONFIG.tcgdexCacheDays * 864e5) {
    onProgress?.('Checking TCGdex for missing credits…');
    const j = await tcgdexJson(`/illustrators/${encodeURIComponent(artist)}`, signal);
    list = S.tcgdexCache[key] = { ts:Date.now(), cards:(j?.cards || []).map(c => ({ id:c.id, localId:String(c.localId), name:c.name })) };
    save();
  }
  const out = { added:[], disputed:[], unmatched:[], tdOnly:[], pocket:0, total:list.cards.length };
  const want = [];
  for (const t of list.cards) {
    const setId = t.id.slice(0, t.id.length - t.localId.length - 1);
    if (isPocketSet(setId)) { out.pocket++; continue; }
    const pt = await mapTcgdexSet(setId, signal);
    if (!pt) { out.tdOnly.push(t); continue; }
    const ptId = `${pt}-${t.localId.replace(/^0+(?=\d)/, '')}`;
    if (!haveIds.has(ptId)) want.push({ ...t, ptId });
  }
  const finish = async () => {   // cards only TCGdex has (new sets, or numbering the old API doesn't match)
    if (!out.tdOnly.length) return out;
    onProgress?.(`Fetching ${out.tdOnly.length} card(s) only TCGdex has…`);
    const cards = await tdFull(out.tdOnly, 'en', null, signal), seen = new Set([...apiResults, ...out.added].map(c => c.id));
    out.tdCards = cards.filter(c => !seen.has(c.id));
    const got = new Set(cards.map(c => c.tdId)); out.unmatched.push(...out.tdOnly.filter(t => !got.has(t.id)).map(t => `${t.name} (${t.id})`));
    return out;
  };
  if (!want.length) return finish();
  onProgress?.(`Fetching ${want.length} card(s) credited by TCGdex…`);
  const got = new Map();
  for (let i = 0; i < want.length; i += CONFIG.priceBatch) {
    const ids = want.slice(i, i + CONFIG.priceBatch).map(w => `id:"${w.ptId}"`).join(' OR ');
    (await apiFetchAll(`(${ids})`, null, signal)).forEach(c => got.set(c.id, c));
  }
  const proper = apiResults.map(c => c.artist).find(a => a && a.toLowerCase() === key) || artist;   // use the API's spelling/case
  for (const w of want) {
    const c = got.get(w.ptId);
    if (!c || normName(c.name) !== normName(w.name)) { out.tdOnly.push(w); continue; }
    if (c.artist && c.artist.toLowerCase() !== key) { out.disputed.push({ ...c, tcgdexArtist:proper }); continue; }
    out.added.push({ ...c, artist:proper, artist_tcgdex:true });
  }
  return finish();
}
function gapSets() {
  const s = (S.settings.uncreditedSets || '').split(/[\s,]+/).filter(Boolean);
  return s.length ? s : CONFIG.uncreditedSets;
}
/* All cards with an empty artist in the gap sets. Cached for a week; cards are kept in S.cards. */
async function fetchUncredited(onProgress, signal) {
  const sets = gapSets(), key = sets.join(',');
  const gc = S.gapCache;
  const fresh = gc && gc.key === key && (Date.now() - gc.ts) < CONFIG.uncreditedCacheDays * 864e5 && gc.ids.every(id => S.cards[id]);
  if (fresh) return gc.ids.map(id => S.cards[id]);
  const q = '(' + sets.map(id => `set.id:${id.replace(/[^\w.-]/g, '')}`).join(' OR ') + ')';
  const cards = (await apiFetchAll(q, onProgress, signal)).filter(c => !c.artist);
  cards.forEach(mergeCard);
  S.gapCache = { ts:Date.now(), key, ids:cards.map(c => c.id) }; save();
  return cards.map(c => S.cards[c.id]);
}
/* "PBL 42, MEW 001, SVI 107/198, SWSH050, sv3pt5 1" → candidate API ids. Ambiguous codes try every match. */
function parseCodes(text) {
  const out = [], bad = [], retry = [];   // retry: codes the English tables don't know — may be Japanese/Chinese/Korean
  for (const raw of text.split(/[,;\n]+/).map(t => t.trim()).filter(Boolean).slice(0, 200)) {
    const t = raw.replace(/\s+/g, ' ');
    let m = t.match(/^([A-Za-z]{2,5}|PR-[A-Za-z]{2,4})[\s-]*([A-Za-z]{0,4}\d{1,4}[a-z]?)(?:\s*\/\s*[A-Za-z]*\d+)?$/);
    let sets = [], num;
    if (m) {
      const code = m[1].toUpperCase(); num = m[2];
      sets = [...new Set([...(CODE_MAP[code] || []), ...(S.setsCache?.data || []).filter(x => (x.ptcgoCode || '').toUpperCase() === code).map(x => x.id)])];
      const asId = (S.setsCache?.data || []).find(x => x.id.toLowerCase() === m[1].toLowerCase());
      if (asId) sets.push(asId.id);
      if (!sets.length) { retry.push(raw); continue; }
      const n0 = num.replace(/^([A-Za-z]*)0+(?=\d)/, '$1');
      const nums = [...new Set([num, n0, num.toUpperCase(), n0.toUpperCase(), code + num, code + n0])];
      out.push({ raw, ids:sets.flatMap(st => nums.map(n => `${st}-${n}`)) });
    } else if ((m = t.match(/^([a-z0-9.]+)[\s-]+([A-Za-z]{0,4}\d{1,4}[a-z]?)$/i))) {
      const n0 = m[2].replace(/^([A-Za-z]*)0+(?=\d)/, '$1');
      out.push({ raw, api:true, ids:[...new Set([`${m[1].toLowerCase()}-${m[2]}`, `${m[1].toLowerCase()}-${n0}`])] });
    } else retry.push(raw);
  }
  return { items:out, bad, retry };
}
/* Printed codes in other languages ("SV2a 151/165", "CSV1C 001", "S12a-100"): matched against TCGdex's own set ids for
   that language. Number matching ignores zero-padding. Nothing is guessed: an unknown code is reported. */
const codeKey = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const CODE_FALLBACK = ['ja', 'zh-tw', 'zh-cn', 'ko'];   // tried, in this order, for codes English doesn't know
function splitCode(raw) {
  const m = String(raw).trim().replace(/\s+/g, ' ').match(/^([A-Za-z0-9][A-Za-z0-9.]{0,11}?)[\s\-_]+([A-Za-z]{0,4}\d{1,4}[A-Za-z]?)(?:\s*\/\s*[A-Za-z0-9]+)?(?:\s+[A-Za-z]{1,3})?$/);
  return m ? { code:m[1], num:m[2] } : null;
}
async function tdCodeSearch(raws, langs, onProgress, signal) {
  const missing = [], lists = {}, want = [];
  for (const lg of langs) lists[lg] = await tdSetsList(lg, signal).catch(() => []);
  for (const raw of raws) {
    const p = splitCode(raw); if (!p) { missing.push(`${raw} (not recognised)`); continue; }
    let hit = null, setSeen = false;
    for (const lg of langs) {
      for (const s of (lists[lg] || []).filter(s => codeKey(s.id) === codeKey(p.code))) {
        setSeen = true;
        const b = (await tdSet(lg, s.id, signal).catch(() => null))?.m?.[normNo(p.num)];
        if (b) { hit = { lg, b, raw }; break; }
      }
      if (hit) break;
    }
    if (hit) want.push(hit); else missing.push(`${raw} (${setSeen ? 'no such card in that set' : 'unknown set code — see "Set codes" below'})`);
  }
  const byId = new Map();
  for (const lg of [...new Set(want.map(w => w.lg))]) {
    const briefs = [...new Map(want.filter(w => w.lg === lg).map(w => [w.b.id, w.b])).values()];
    (await tdFull(briefs, lg, onProgress, signal)).forEach(c => byId.set(`${lg}:${c.tdId}`, c));
  }
  const results = [];
  for (const w of want) { const c = byId.get(`${w.lg}:${w.b.id}`); if (c && !results.includes(c)) results.push(c); else if (!c) missing.push(`${w.raw} (TCGdex didn't return the card)`); }
  return { results, missing };
}
async function codeSearch(text, onProgress, signal, lang = 'en') {
  if (lang !== 'en') return tdCodeSearch(text.split(/[,;\n]+/).map(t => t.trim()).filter(Boolean).slice(0, 200), [lang], onProgress, signal);
  await loadSets();
  const { items, bad, retry } = parseCodes(text);
  const ids = [...new Set(items.flatMap(i => i.ids))].filter(id => /^[A-Za-z0-9.-]{1,40}$/.test(id));
  const got = new Map();
  for (let i = 0; i < ids.length; i += CONFIG.priceBatch) {
    (await apiFetchAll('(' + ids.slice(i, i + CONFIG.priceBatch).map(id => `id:"${id}"`).join(' OR ') + ')', onProgress, signal)).forEach(c => got.set(c.id, c));
  }
  const results = [], missing = [...bad];
  for (const it of items) { const hit = it.ids.map(id => got.get(id)).find(Boolean); if (hit) { if (!results.includes(hit)) results.push(hit); } else if (it.api) retry.push(it.raw); else missing.push(`${it.raw} (no such card)`); }   // an id-style code ("S12a 001") may be Japanese
  if (retry.length) {   // not an English code: try the Japanese, Chinese and Korean set lists
    try { const r = await tdCodeSearch(retry, CODE_FALLBACK, onProgress, signal); results.push(...r.results); missing.push(...r.missing); }
    catch (e) { if (e.name === 'AbortError') throw e; missing.push(...retry.map(t => `${t} (unknown set code; couldn't reach TCGdex to check other languages)`)); }
  }
  return { results, missing };
}
function localSearch(mode, term) {
  const t = term.toLowerCase().trim();
  return Object.values(S.cards).filter(c =>
    mode === 'artist' ? c.artist.toLowerCase().includes(t) :
    mode === 'set' ? (c.set_name.toLowerCase().includes(t) || c.set_id.toLowerCase() === t) :
    mode === 'name' ? c.name.toLowerCase().includes(t) :
    `${c.name} ${c.artist} ${c.set_name}`.toLowerCase().includes(t)).sort(SORTS.release);
}
async function loadSets() {
  const fresh = S.setsCache && S.setsCache.v === 2 && (Date.now() - S.setsCache.ts) < CONFIG.setsCacheDays * 864e5;
  if (!fresh) {
    try {
      const r = await fetch(`${CONFIG.apiBase}/sets?orderBy=-releaseDate&pageSize=250&select=id,name,series,releaseDate,ptcgoCode`, { headers:apiHeaders() });
      if (r.ok) { S.setsCache = { v:2, ts:Date.now(), data:(await r.json()).data || [] }; save(); }
    } catch { /* offline — use stale cache */ }
  }
  $('#set-list').innerHTML = (S.setsCache?.data || []).map(s => `<option value="${esc(s.name)}">${esc(s.series)} · ${esc((s.releaseDate || '').slice(0,4))}</option>`).join('');
}

function openAdd() {
  const col = active();
  $('#s-target-name').textContent = col ? col.name : '—';
  $$('input[name=s-target]').forEach(r => { r.disabled = r.value === 'current' && !col; r.checked = col ? r.value === 'current' : r.value === 'new'; });
  $('#s-newname').classList.toggle('hidden', !!col);
  $('#s-unc-note').textContent = `(${gapSets().length} sets: ${gapSets().join(', ')})`;
  $('#s-unc-wrap').classList.toggle('hidden', $('#s-mode').value !== 'artist');
  renderResults();
  $('#dlg-add').showModal();
  if (!$('#s-term').value) $('#s-term').focus();
  loadSets();
}
const CODE_EG = { en:'e.g. PBL 42, MEW 1, SVI 107/198', ja:'e.g. SV2a 151/165, S12a 100', ko:'e.g. SV2a 151/165', 'zh-tw':'e.g. SV1V 001', 'zh-cn':'e.g. CSV1C 001' };
function codeHelp() {
  const code = $('#s-mode').value === 'code', lang = tdLang($('#s-lang').value);
  if (code) $('#s-term').placeholder = CODE_EG[lang];
  $('#s-code-help').classList.toggle('hidden', !code);
  $('#s-code-sets').classList.toggle('hidden', !code); $('#s-code-sets').open = false; $('#s-code-list').textContent = '';
}
$('#s-lang').addEventListener('change', codeHelp);
$('#s-code-sets').addEventListener('toggle', async e => {
  if (!e.target.open) return; const lang = tdLang($('#s-lang').value), box = $('#s-code-list'); box.textContent = 'Loading…';
  try {
    if (lang === 'en') { await loadSets(); box.textContent = (S.setsCache?.data || []).filter(s => s.ptcgoCode).map(s => `${s.ptcgoCode}  ${s.name}`).join('\n') || 'No set list yet — connect and try again.'; }
    else box.textContent = (await tdSetsList(lang)).map(s => `${s.id}  ${s.name}`).join('\n') || 'TCGdex returned no sets.';
  } catch (err) { box.textContent = `Couldn't load the list (${err.message}).`; }
});
$('#s-mode').addEventListener('change', e => {
  const ph = { artist:'e.g. Yuka Morii', set:'e.g. Scarlet & Violet—151', name:'e.g. Pikachu or Rare Candy', code:'e.g. PBL 42, MEW 1, SVI 107/198', advanced:'e.g. artist:"Mitsuhiro Arita" rarity:"Rare Holo"' };
  $('#s-term').placeholder = ph[e.target.value];
  codeHelp();
  $('#s-term').setAttribute('list', e.target.value === 'set' ? 'set-list' : '');
  $('#s-unc-wrap').classList.toggle('hidden', e.target.value !== 'artist');
});
$('#form-search').addEventListener('submit', async e => {
  e.preventDefault();
  const mode = $('#s-mode').value, term = $('#s-term').value.trim(); if (!term) return;
  UI.search.abort?.abort(); const ac = UI.search.abort = new AbortController();
  const status = $('#s-status'), btn = $('#s-go');
  btn.disabled = true; status.textContent = 'Searching…';
  let results = [], extra = [], offline = false;
  const wantGaps = mode === 'artist' && $('#s-uncredited').checked;
  const prog = label => (n, total, note) => { status.textContent = note || `${label}: fetched ${n}${isFinite(total) ? ' of ' + total : ''} cards…`; };
  let td = null, tdError = '';
  UI.search.badges = new Map(); UI.search.noSel = new Set();
  const lang = tdLang($('#s-lang').value); let tdNote = '', tdCount = 0;
  const tdProg = (n, t) => { status.textContent = `TCGdex: fetching card ${n} of ${t}…`; };
  const addTd = r => { const have = new Set(results.map(c => c.id)); const fresh = r.cards.filter(c => !have.has(c.id));
    fresh.forEach(c => UI.search.badges.set(c.id, lang === 'en' ? 'TCGdex' : LSHORT[lang === 'zh-tw' || lang === 'zh-cn' ? 'zh' : lang] || lang));
    results = [...results, ...fresh]; tdCount += fresh.length;
    if (r.truncated) tdNote += ` TCGdex returned ${r.total}; showing the first ${TD_CAP} — narrow the search to see the rest.`;
    if (r.note && !r.cards.length) tdNote += ' ' + r.note; };
  try {
    UI.search.missing = [];
    if (lang !== 'en') {   // other languages: TCGdex only
      if (mode === 'advanced') { status.textContent = `Advanced search is English-only. Use Artist, Expansion set, Card name or Printed code for ${TD_LANGS[lang]} cards.`; btn.disabled = false; return; }
      if (mode === 'code') { const r = await codeSearch(term, tdProg, ac.signal, lang); results = r.results; UI.search.missing = r.missing; }
      else addTd(await tdSearch(mode, term, lang, tdProg, ac.signal));
    } else {
      if (mode === 'code') { const r = await codeSearch(term, prog('Looking up'), ac.signal); results = r.results; UI.search.missing = r.missing; }
      else if (mode === 'set' && !(await loadSets(), (S.setsCache?.data || []).some(s => s.name.toLowerCase() === term.toLowerCase() || s.id.toLowerCase() === term.toLowerCase()))) {
        addTd(await tdSearch('set', term, 'en', tdProg, ac.signal));   // a set the old API doesn't have (e.g. anything after September 2026)
      } else {
        results = await apiFetchAll(buildQuery(mode, term), prog(mode === 'artist' ? 'Artist search' : 'Search'), ac.signal);
        if (mode === 'name') addTd(await tdSearch('name', term, 'en', tdProg, ac.signal, b => !ptHasTdSet(tdBriefSet(b))).catch(e => { if (e.name === 'AbortError') throw e; tdError = e.message; return { cards:[] }; }));
      }
    }
    if (lang === 'en' && mode === 'artist' && S.settings.tcgdex !== false) {
      try { td = await tcgdexEnrich(term, results, note => { status.textContent = note; }, ac.signal); }
      catch (e) { if (e.name === 'AbortError') throw e; tdError = e.message; }
      if (td) {
        td.added.forEach(c => UI.search.badges.set(c.id, 'via TCGdex'));
        td.disputed.forEach(c => { UI.search.badges.set(c.id, `API: ${c.artist}`); UI.search.noSel.add(c.id); });
        results = [...results, ...td.added, ...td.disputed];
        (td.tdCards || []).forEach(c => UI.search.badges.set(c.id, 'TCGdex'));
        results = [...results, ...(td.tdCards || [])]; tdCount += (td.tdCards || []).length;
      }
    }
    if (mode === 'code') results.filter(c => c.src === 'tcgdex' && c.lang).forEach(c => UI.search.badges.set(c.id, LSHORT[c.lang === 'zh-tw' || c.lang === 'zh-cn' ? 'zh' : c.lang] || c.lang));
    if (wantGaps) extra = await fetchUncredited(prog('Uncredited cards'), ac.signal);
  } catch (e) {
    let err = e;
    if (err.name === 'AbortError') return;
    if (err.status >= 400 && err.status < 500 && err.status !== 429) {   // the API understood us and said no: not an offline problem
      status.innerHTML = `The API rejected the query (${esc(err.message)}).<br>Sent: <code class="mono">${esc(err.query)}</code>${mode === 'advanced' ? '<br>Field names are case-sensitive, e.g. <code>artist:</code>, <code>set.id:</code>, <code>nationalPokedexNumbers:</code>. Use straight quotes for phrases.' : ''}`;
      UI.search.results = []; UI.search.extra = []; renderResults(); return;
    }
    if (lang === 'en' && ['artist', 'set', 'name'].includes(mode)) {   // old API down: TCGdex can still answer
      try { addTd(await tdSearch(mode, term, 'en', tdProg, ac.signal)); if (results.length) { tdNote = ` The Pokémon TCG API didn't respond (${err.message}), so these came from TCGdex.` + tdNote; err = null; } }
      catch (e2) { if (e2.name === 'AbortError') return; }
    }
    if (err) {
    offline = true; results = results.length ? results : localSearch(mode, term);
    if (wantGaps && S.gapCache) extra = S.gapCache.ids.map(id => S.cards[id]).filter(Boolean);
    status.textContent = `Couldn't reach the card databases (${err.message}). Showing ${results.length} matching card(s) already saved on this device.`;
    }
  } finally { btn.disabled = false; }
  if (mode === 'artist') {
    // cards you previously assigned to this artist join the main results; the rest stay "uncredited"
    const t = term.toLowerCase(), ids = new Set(results.map(c => c.id));
    const assigned = Object.values(S.cards).filter(c => (c.artist_assigned || c.artist_tcgdex) && c.artist.toLowerCase().includes(t) && !ids.has(c.id));
    assigned.forEach(c => UI.search.badges.set(c.id, c.artist_tcgdex ? 'via TCGdex' : 'set by you'));
    results = [...results, ...assigned].sort(SORTS.release);
    assigned.forEach(c => ids.add(c.id));
    extra = extra.filter(c => !ids.has(c.id) && !c.artist_assigned && !c.artist_tcgdex).sort(SORTS.release);
  }
  UI.search.results = results; UI.search.extra = extra; UI.search.artist = mode === 'artist' ? term : '';
  UI.search.extraFilter = ''; $('#s-extra-filter').value = '';
  const have = new Set(active()?.cardIds || []);
  const excl = active()?.excluded || {};
  results.forEach(c => { if (excl[c.id]) { UI.search.badges.set(c.id, 'Reprint, excluded'); UI.search.noSel.add(c.id); } });
  UI.search.sel = new Set(results.filter(c => !have.has(c.id) && !UI.search.noSel.has(c.id)).map(c => c.id));
  UI.search.hideHave = false;
  if (!offline) {
    const nTd = [...UI.search.badges.values()].filter(v => v === 'via TCGdex').length, nDisp = td?.disputed.length || 0;
    const parts = [];
    const nPt = results.length - nTd - nDisp - tdCount - [...UI.search.badges.values()].filter(v => v === 'set by you').length;
    if (lang === 'en' && nPt > 0 && (mode === 'artist' || tdCount)) parts.push(`${nPt} from the Pokémon TCG API`);
    if (tdCount) parts.push(`${tdCount} from TCGdex${lang !== 'en' ? ` (${TD_LANGS[lang]})` : ''}`);
    if (nTd) parts.push(`${nTd} credited via TCGdex`);
    if ([...UI.search.badges.values()].includes('set by you')) parts.push(`${[...UI.search.badges.values()].filter(v => v === 'set by you').length} set by you`);
    if (nDisp) parts.push(`${nDisp} where the two databases disagree (not selected)`);
    let msg = results.length ? (parts.length ? `Found ${results.length}: ${parts.join(' · ')}.` : `Found ${results.length} card${results.length === 1 ? '' : 's'}.`) + ' Tap to deselect any you don\'t want.' : 'No cards found. Check the spelling, or try Advanced query.';
    if (td?.unmatched.length) msg += ` ${td.unmatched.length} TCGdex card(s) couldn't be matched: ${td.unmatched.slice(0, 5).join(', ')}${td.unmatched.length > 5 ? '…' : ''}.`;
    msg += tdNote;
    if (tdError) msg += ` TCGdex unavailable (${tdError})${wantGaps ? '' : ' — tick "Also list every card with no artist credit" to find newer cards by eye'}.`;
    if (extra.length) msg += ` + ${extra.length} uncredited to check (below).`;
    if (UI.search.missing?.length) msg += ` Not found: ${UI.search.missing.slice(0, 8).join(', ')}${UI.search.missing.length > 8 ? '…' : ''}.`;
    status.textContent = msg;
  }
  if (!$('#s-newname').value || $('#s-newname').dataset.auto) { $('#s-newname').value = term; $('#s-newname').dataset.auto = '1'; }
  renderResults();
});
$('#s-newname').addEventListener('input', e => delete e.target.dataset.auto);
function renderResults() {
  const { results, extra, sel, hideHave } = UI.search;
  const target = $('input[name=s-target]:checked')?.value;
  const have = new Set(target === 'current' ? (active()?.cardIds || []) : []);
  const shown = hideHave ? results.filter(c => !have.has(c.id)) : results;
  $('#s-tools').classList.toggle('hidden', !results.length && !extra.length);
  const tile = c => `<button type="button" class="res${sel.has(c.id) ? ' sel' : ''}${have.has(c.id) ? ' have' : ''}" data-rid="${esc(c.id)}" aria-pressed="${sel.has(c.id)}" title="${esc(c.name)} · ${esc(c.set_name)} ${esc(c.number)}">
    ${c.img_s ? `<img src="${esc(c.img_s)}" alt="" loading="lazy">` : `<span class="noimg">${esc(c.name)}</span>`}
    ${have.has(c.id) ? '<span class="badge">In collection</span>' : UI.search.badges.has(c.id) ? `<span class="badge">${esc(UI.search.badges.get(c.id))}</span>` : ''}
    <span class="cap"><b>${esc(c.name)}</b>${esc(c.set_name)} · ${esc(c.number)}</span></button>`;
  $('#s-results').innerHTML = shown.map(tile).join('');
  $('#s-extra').classList.toggle('hidden', !extra.length);
  $('#s-jump').classList.toggle('hidden', !extra.length);
  if (extra.length) {
    const f = UI.search.extraFilter.toLowerCase().split(/\s+/).filter(Boolean);
    const ex = extra.filter(c => (!hideHave || !have.has(c.id)) && f.every(t => `${c.name} ${c.set_name} ${c.set_id} ${c.number}`.toLowerCase().includes(t)));
    const cap = 120;   // keep the DOM light; filter to narrow down
    $('#s-extra-artist').textContent = UI.search.artist;
    $('#s-extra-count').textContent = `${ex.length} of ${extra.length} uncredited cards${ex.length > cap ? ` — showing the first ${cap}, type a name to narrow down` : ''} · ${extra.filter(c => sel.has(c.id)).length} selected`;
    $('#s-extra-results').innerHTML = ex.slice(0, cap).map(tile).join('');
  }
  const n = [...sel].filter(id => !have.has(id)).length;
  $('#s-count').textContent = `${sel.size} selected`;
  $('#s-add').textContent = `Add ${n} card${n === 1 ? '' : 's'}`;
  $('#s-add').disabled = !n;
}
['#s-results','#s-extra-results'].forEach(sel => $(sel).addEventListener('click', e => {
  const b = e.target.closest('[data-rid]'); if (!b) return;
  const id = b.dataset.rid, s = UI.search.sel; s.has(id) ? s.delete(id) : s.add(id); renderResults();
}));
let exT;
$('#s-extra-filter').addEventListener('input', e => { clearTimeout(exT); exT = setTimeout(() => { UI.search.extraFilter = e.target.value.trim(); renderResults(); }, 150); });
$('#s-tools').addEventListener('click', e => {
  const k = e.target.closest('[data-sel]')?.dataset.sel; if (!k) return;
  const r = UI.search.results, have = new Set(active()?.cardIds || []);
  if (k === 'all') UI.search.sel = new Set(r.filter(c => !have.has(c.id) && !UI.search.noSel.has(c.id)).map(c => c.id));
  if (k === 'none') UI.search.sel = new Set();
  if (k === 'pokemon') UI.search.sel = new Set([...UI.search.sel].filter(id => [...r, ...UI.search.extra].find(c => c.id === id)?.supertype === 'Pokémon'));
  if (k === 'new') UI.search.hideHave = !UI.search.hideHave;
  if (k === 'jump') { $('#s-extra').scrollIntoView({ behavior:'smooth', block:'start' }); $('#s-extra-filter').focus({ preventScroll:true }); return; }
  renderResults();
});
$$('input[name=s-target]').forEach(r => r.addEventListener('change', () => { $('#s-newname').classList.toggle('hidden', r.value !== 'new' || !r.checked); renderResults(); }));
$('#s-add').addEventListener('click', () => {
  const extraIds = new Set(UI.search.extra.map(c => c.id));
  const picked = [...UI.search.results, ...UI.search.extra].filter(c => UI.search.sel.has(c.id));
  let col;
  if ($('input[name=s-target]:checked').value === 'new') {
    col = newCollection(uniqueName($('#s-newname').value.trim() || 'New collection'));
    if (UI.search.artist && tdLang($('#s-lang').value) === 'en') setWatch(col, UI.search.artist);   // follow the artist you searched for (change in collection settings)
    S.collections[col.id] = col; S.order.push(col.id); S.activeId = col.id;
  } else col = active();
  const have = new Set(col.cardIds); let n = 0;
  let assigned = 0;
  for (const c of picked) {
    mergeCard(c);
    if (extraIds.has(c.id) && UI.search.artist && !S.cards[c.id].artist) { S.cards[c.id].artist = UI.search.artist; S.cards[c.id].artist_assigned = true; assigned++; }
    if (!have.has(c.id)) { col.cardIds.push(c.id); n++; }
  }
  col.updated = Date.now(); save();
  $('#dlg-add').close(); UI.filters = { text:'', set:'all', status:'all', rarity:'all' }; render();
  const keys = new Map(); let dup = 0;
  for (const id of col.cardIds) { const c = S.cards[id]; if (!c || c.custom || !c.artist) continue; const k = `${normName(c.name)}|${normName(c.artist)}`; const s = keys.get(k); if (s && s !== c.set_id) dup++; else keys.set(k, c.set_id); }
  toast(`Added ${n} card${n === 1 ? '' : 's'} to "${col.name}"${assigned ? ` (${assigned} credited to ${UI.search.artist} by you)` : ''}`, 'success',
    dup && n ? { label:'Check reprints', fn:() => { UI.view = S.settings.view = 'sets'; setOvTab('reprints'); UI.reprintsOpen = true; render(); $('[data-act=rp-scan]')?.click(); } } : undefined);
});
$('#dlg-add').addEventListener('close', () => UI.search.abort?.abort());

document.addEventListener('change', e => {
  if (e.target.matches?.('[data-shipin]')) { S.settings.cmShipIn = e.target.checked; save(); renderView(); return; }
  if (e.target.matches?.('[data-calfloor]')) { const f = parseGbp(e.target.value); S.settings.cmFloor = f > 0 && f < 100 ? f : 0; UI.calOpen = true; save(); renderView(); if (UI.cmSend?.rows) renderCmSend(); return; }
  const ck = e.target.closest?.('[data-complete]')?.dataset.complete; if (!ck) return;
  UI.complete[ck] = e.target.value; UI.complete.open = true; renderView();
});
document.addEventListener('change', e => {
  const k = e.target.closest?.('[data-copt]')?.dataset.copt; if (!k) return;
  const col = active(); if (!col) return;
  col.completeOpts = { ...completeOpts(col), [k]:k === 'jp' ? e.target.checked : (['value', 'worth'].includes(e.target.value) ? e.target.value : 'cheap') };
  UI.complete.open = true; save(); renderView();
  if (k === 'jp' && e.target.checked) { const n = UI.layout.cards.filter(x => !col.owned[x.id] && jpEligible(S.cards[x.cardId], x.variant) && S.jpAlt?.[x.cardId]?.v !== 3).length; if (n && n <= 60) completeLookupJp(); }   // small lists: look up straight away
});
document.addEventListener('change', e => { const k = e.target.dataset?.rp; if (k == null || !UI.reprints?.pick) return;
  e.target.checked ? UI.reprints.pick.add(k) : UI.reprints.pick.delete(k); const b = $('[data-act=rp-apply]'); if (b) { b.disabled = !UI.reprints.pick.size; b.textContent = `Exclude ${UI.reprints.pick.size} reprint${UI.reprints.pick.size === 1 ? '' : 's'}`; } });
document.addEventListener('toggle', e => { if (e.target.classList?.contains('reprints')) UI.reprintsOpen = e.target.open; }, true);
document.addEventListener('toggle', e => { if (e.target.classList?.contains('cal')) UI.calOpen = e.target.open; else if (e.target.classList?.contains('shop-opts')) UI.shopOpts = e.target.open; }, true);
document.addEventListener('change', e => {
  const k = e.target.closest?.('[data-deal]')?.dataset.deal; if (!k) return;
  const col = active(); if (!col) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  col.deals = { ...dealCfg(col), [k]:k === 'dip' || k === 'min' ? +v : v }; save(); renderView();
});

/* ---------- cache housekeeping ----------
   Lookups (set indexes, artist lists, Japanese-print matches) are caches: they expire, and Japanese candidate cards
   that nothing refers to any more are dropped. all=true clears every cache plus unused cards. Returns what was removed. */
function pruneCaches(all = false) {
  const out = { lookups:0, cards:0 };
  const sweep = (obj, maxAgeDays) => { for (const [k, v] of Object.entries(obj || {})) if (all || !v?.ts || Date.now() - v.ts > maxAgeDays * 864e5) { delete obj[k]; out.lookups++; } };
  sweep(S.tdSetCache, 30); sweep(S.jpAlt, 30); sweep(S.tcgdexCache, 30); sweep(S.tdSetsList, 7);
  if (all) { S.setsCache = null; S.gapCache = null; S.tdIndex = {}; S.dealsSaved = {}; }
  const keep = new Set([...S.order.flatMap(id => [...S.collections[id].cardIds, ...Object.keys(S.collections[id].excluded || {})]), ...(typeof vendorCardIds === 'function' ? vendorCardIds() : [])]);
  if (!all) { Object.values(S.jpAlt || {}).forEach(v => v.ids.forEach(id => keep.add(id))); Object.values(S.dealsSaved || {}).forEach(d => d.rows.forEach(x => x.jp && keep.add(x.jp))); (S.gapCache?.ids || []).forEach(id => keep.add(id)); }
  for (const [id, c] of Object.entries(S.cards)) if (!keep.has(id) && (all || c.lang)) { delete S.cards[id]; out.cards++; }   // routine sweeps only drop orphaned Japanese candidates
  return out;
}

/* ---------- "since you last looked": a banner above the view ---------- */
function showSince(html, actions = []) {
  let el = $('#since'); if (!el) { el = document.createElement('div'); el.id = 'since'; el.className = 'since panel'; el.setAttribute('role', 'status'); $('#view').before(el); }
  el.innerHTML = `<div class="since-msg">${html}</div><div class="since-act">${actions.map((x, i) => `<button type="button" class="btn sm${i ? '' : ' primary'}" data-since="${i}">${esc(x.label)}</button>`).join('')}<button type="button" class="btn sm ghost" data-since="x" aria-label="Dismiss">Dismiss</button></div>`;
  el.classList.remove('hidden');
  el.onclick = e => { const k = e.target.closest('[data-since]')?.dataset.since; if (k == null) return; el.classList.add('hidden'); if (k !== 'x') actions[+k]?.fn(); };
}
/* ---------- new-card watch: tells you when TCGdex lists new cards by the artist a collection follows ---------- */
const briefInCol = (b, col) => { const set = tdBriefSet(b), pt = TCGDEX_SET_MAP[set] || S.tcgdexSetMap?.[set];
  const ptId = pt && `${pt}-${String(b.localId).replace(/^0+(?=\d)/, '')}`;
  return col.cardIds.includes(b.id) || (ptId && col.cardIds.includes(ptId)) || !!col.excluded?.[b.id] || !!(ptId && col.excluded?.[ptId]); };
async function checkWatch(col, force = false) {
  const w = col.watch; if (!w?.artist || (!force && Date.now() - (w.at || 0) < 20 * 36e5)) return null;
  const list = ((await tdJson('en', `/cards?illustrator=${encodeURIComponent(w.artist)}`)) || []).filter(b => b?.id && !isPocketSet(tdBriefSet(b)));
  const first = !w.seen?.length, seen = new Set(w.seen || []), fresh = list.filter(b => !seen.has(b.id));
  w.seen = [...new Set([...(w.seen || []), ...list.map(b => b.id)])].slice(-5000); w.at = Date.now(); save();
  return { first, fresh:first ? [] : fresh, missing:list.filter(b => !briefInCol(b, col)).length, total:list.length };
}
function reviewArtist(colId, artist) {
  if (S.collections[colId]) { S.activeId = colId; render(); }
  openAdd(); $('#s-lang').value = 'en'; $('#s-mode').value = 'artist'; $('#s-mode').dispatchEvent(new Event('change')); $('#s-term').value = artist;
  UI.search.hideHave = true; $('#form-search').requestSubmit();
}
async function startupChecks() {
  if (UI.share || navigator.onLine === false) return;
  const notes = [], acts = [];
  for (const id of S.order) {   // 1. followed artists (one request each, at most once a day)
    const col = S.collections[id];
    try { const r = await checkWatch(col); if (r?.fresh.length) { notes.push(`<b>${r.fresh.length} new ${esc(col.watch.artist)} card${r.fresh.length === 1 ? '' : 's'}</b> on TCGdex for “${esc(col.name)}”`); acts.push({ label:`Review ${col.watch.artist}`, fn:() => reviewArtist(id, col.watch.artist) }); } } catch { /* offline: try next time */ }
  }
  const col = active(), d = col && S.dealsSaved?.[col.id];   // 2. daily Deals re-check for the open collection, if you've scanned it before
  if (col && d && dealCfg(col).auto && Date.now() - d.at > 20 * 36e5) {
    const s = await scanDeals({ quiet:true });
    if (s && (s.fresh || s.targets)) { notes.push(`${s.targets ? `<b>${s.targets} target${s.targets === 1 ? '' : 's'} hit</b> · ` : ''}<b>${s.fresh} new deal${s.fresh === 1 ? '' : 's'}</b> in “${esc(col.name)}”`); acts.push({ label:'View deals', fn:() => { UI.view = S.settings.view = 'sets'; setOvTab('deals'); render(); } }); }
  }
  if (notes.length) showSince(`Since you last looked: ${notes.join(' · ')}`, acts.slice(0, 2));
}

/* ---------- cost to complete ----------
   Order (per collection, default "most cards"):
     cheap  cheapest first: the most cards for the money, no guesswork
     value  "best value now": cards trading furthest below their own 30-day average first; cards that jumped this
            week (7-day average 15%+ over 30-day) go last with a "wait" note. Trend signals only apply at or above the
            Deals minimum price, because one sale moves the average of a cheap card.
   "Any language": each card can be filled by the matching Japanese print (same artwork and rarity type, as in Deals)
   when that's cheaper — a copy in any language counts for the slot. */
const completeOpts = col => ({ mode:'cheap', jp:false, ...(col.completeOpts || {}) });
function completeRows(col) {
  const o = completeOpts(col), minP = dealCfg(col).min;
  const need = UI.layout.cards.filter(e => !col.owned[e.id] && (UI.complete.set === 'all' || e.set_id === UI.complete.set));
  const rows = need.map(e => {
    const c = S.cards[e.cardId] || e, en = priceOf(c, e.variant || undefined);
    let pick = { c, pi:en, jp:false };
    if (o.jp && jpEligible(c, e.variant)) { const j = bestJp(c); if (j && (!(en?.gbp > 0) || j.pi.gbp < en.gbp)) pick = { c:j.c, pi:j.pi, jp:true, en }; }
    const f = tdFigs(pick.c, pick.jp ? null : e.variant), gbp = pick.pi?.gbp;
    let disc = 0, spike = 0;
    if (f && gbp >= minP) { if (f.trend > 0) disc = (f.avg30 - f.trend) / f.avg30 * 100; if (f.avg7 > 0) spike = (f.avg7 - f.avg30) / f.avg30 * 100; }
    return { e, ...pick, gbp, disc, wait:spike >= 15 ? Math.round(spike) : 0 };
  });
  const priced = rows.filter(x => x.gbp != null);
  if (o.mode === 'value') priced.sort((x, y) => (!!x.wait - !!y.wait) || (x.wait ? x.gbp - y.gbp : (y.disc - x.disc) || (x.gbp - y.gbp)));
  else priced.sort((x, y) => x.gbp - y.gbp);
  return { o, need, priced, unpriced:rows.length - priced.length };
}
/* ---------- what a basket really costs on Cardmarket ----------
   The price guide (trend / averages) describes the whole market. A real basket costs more: fewer sellers ship to the UK,
   cheap cards sit at sellers' minimum prices, and every seller adds postage. Listings can't be read (Cardmarket's API is
   closed), so the app learns from you instead: after the Shopping Wizard, record what it quoted, and every estimate and
   budget is scaled to match. Model (deliberately simple): card cost = max(guide, minimum per card) × factor, plus
   postage per card. Factor and postage are pooled over your last five checks made with the same price figure. */
const parseGbp = v => { const n = parseFloat(String(v ?? '').replace(/[£,\s]/g, '')); return Number.isFinite(n) ? n : null; };
const cmCal = () => (Array.isArray(S.settings.cmCal) ? S.settings.cmCal : []).filter(x => x && x.n > 0 && x.est > 0 && x.cards > 0);
/* Fitted from your checks (last 12 with the same price figure):
   cards:   each card costs max(guide, F) × k — F is the price below which cards stop getting cheaper (sellers' minimums).
            F and k minimise the log error across checks; with one check, or a minimum you've typed, only k is fitted.
   postage: a + b × cards — a straight line through your checks (a ≥ 0), or a flat rate per card with under three
            checks of different sizes. Checks recorded before the app kept the card list use the average card price. */
function buyModel() {
  const manual = Math.max(0, +S.settings.cmFloor || 0), cal = cmCal().filter(x => (x.fig || 'trend') === figPref()).slice(-12);
  const flat = { factor:1, floor:manual, a:0, b:0, n:0, other:cmCal().length, post:() => 0, auto:false };
  if (!cal.length) return flat;
  const sum = (x, F) => x.items?.length === x.n ? x.items.reduce((m, g) => m + Math.max(g, F), 0) : x.n * Math.max(x.est / x.n, F);
  let best = null;
  for (const F of manual || cal.length < 2 ? [manual] : Array.from({ length:201 }, (_, i) => i / 100)) {
    const r = cal.map(x => Math.log(x.cards) - Math.log(sum(x, F))), lk = r.reduce((s, v) => s + v, 0) / r.length, err = r.reduce((s, v) => s + (v - lk) ** 2, 0);
    if (!best || err < best.err - 1e-12) best = { F, k:Math.exp(lk), err };
  }
  const ns = new Set(cal.map(x => x.n)), perCard = cal.reduce((s, x) => s + (x.ship || 0), 0) / cal.reduce((s, x) => s + x.n, 0);
  let pa = 0, pb = perCard;
  if (cal.length >= 3 && ns.size >= 2) {
    const mx = cal.reduce((s, x) => s + x.n, 0) / cal.length, my = cal.reduce((s, x) => s + (x.ship || 0), 0) / cal.length;
    const sxx = cal.reduce((s, x) => s + (x.n - mx) ** 2, 0), sxy = cal.reduce((s, x) => s + (x.n - mx) * ((x.ship || 0) - my), 0);
    pb = sxy / sxx; pa = my - pb * mx;
    if (pa < 0 || pb < 0) { pa = 0; pb = perCard; }
  }
  pa = Math.min(10, pa); pb = Math.min(5, Math.max(0, pb));
  return { factor:Math.min(6, Math.max(0.3, best.k)), floor:best.F, a:pa, b:pb, n:cal.length, auto:!manual && cal.length >= 2, post:k => k > 0 ? pa + pb * k : 0 };
}
const buyCost = (gbp, M = buyModel()) => Math.max(gbp, M.floor) * M.factor;   // card only, no postage
/* Which cards fit a budget. a = postage per order, b = postage per card (0 when postage is off).
   cheap / value: walk the list in order, skipping what doesn't fit. worth: most card value for the money — a 0/1
   knapsack on pence (falls back to dearest-first when the table would be too big for a phone). */
function fitBudget(list, budget, M, withShip, mode) {
  const a = withShip ? M.a : 0, b = withShip ? M.b : 0, cap = budget - a, fit = new Set();
  if (budget > 0 && cap > 0) {
    if (mode === 'worth') {
      const W = Math.floor(cap * 100 + 1e-6), items = list.map(x => ({ x, w:Math.max(1, Math.round((x.buy + b) * 100)), v:Math.round(x.buy * 100) })).filter(t => t.w <= W);
      if (items.length && items.length * (W + 1) <= 12e6) {
        const dp = new Int32Array(W + 1), take = new Uint8Array(items.length * (W + 1));
        items.forEach((t, i) => { for (let c = W; c >= t.w; c--) if (dp[c - t.w] + t.v > dp[c]) { dp[c] = dp[c - t.w] + t.v; take[i * (W + 1) + c] = 1; } });
        for (let i = items.length - 1, c = W; i >= 0; i--) if (take[i * (W + 1) + c]) { fit.add(items[i].x); c -= items[i].w; }
      } else { let s = 0; for (const t of [...items].sort((p, q) => q.v - p.v)) if (s + t.w <= W) { s += t.w; fit.add(t.x); } }
    } else { let s = 0; for (const x of list) if (s + x.buy + b <= cap + 1e-9) { s += x.buy + b; fit.add(x); } }
  }
  const cardsIn = [...fit].reduce((s, x) => s + x.buy, 0), post = fit.size ? a + b * fit.size : 0;
  return { fit, cardsIn, post, spent:cardsIn + post };
}
const shipIn = () => S.settings.cmShipIn !== false;
const modelText = M => `cards ×${M.factor.toFixed(2)}${M.floor ? `, none under ≈ ${GBP.format(M.floor * M.factor)}` : ''} · postage ≈ ${M.a >= 0.005 ? `${GBP.format(M.a)} + ` : ''}${GBP.format(M.b)} a card`;
function calHtml(M = buyModel()) {
  const last = S.settings.cmLastSent, cal = cmCal();
  return `<details class="cal"${UI.calOpen ? ' open' : ''}><summary class="small"><span><b>Match Cardmarket's real prices</b> · ${M.n ? `from ${M.n} check${M.n === 1 ? '' : 's'}: ${modelText(M)}` : '<span class="warn-t">not calibrated yet</span>'}</span></summary>
    <p class="small muted" style="margin:6px 0">The guide price is a market average, not what a basket costs you. After sending a list, run the Shopping Wizard (<b>Reduce Price</b> is usually cheapest overall) and type in what it quotes. Estimates and budgets then scale to match.</p>
    <div class="grid2 cal-form">
      <label class="small">Cards in the list<input class="inp sm" data-cal="n" inputmode="numeric" value="${last?.n ?? ''}"></label>
      <label class="small">App estimate £<input class="inp sm" data-cal="est" inputmode="decimal" value="${last?.est != null ? last.est.toFixed(2) : ''}"></label>
      <label class="small">Wizard: cards £<input class="inp sm" data-cal="cards" inputmode="decimal" placeholder="e.g. 15.60"></label>
      <label class="small">Wizard: postage £<input class="inp sm" data-cal="ship" inputmode="decimal" placeholder="e.g. 12.00"></label>
    </div>
    <div class="row" style="margin-top:6px"><button type="button" class="btn sm primary" data-act="cal-save">Save check</button>
      <label class="small">Minimum guide price £ <input class="inp sm" data-calfloor inputmode="decimal" placeholder="${M.auto ? 'auto ' + M.floor.toFixed(2) : 'auto'}" value="${+S.settings.cmFloor > 0 ? (+S.settings.cmFloor).toFixed(2) : ''}" style="width:104px"></label></div>
    <p class="small muted" style="margin:4px 0 0">With two or more checks the app works out the minimum itself: below it, cards cost the same however cheap the guide says they are. Type a value only to override it.</p>
    ${last ? `<p class="small muted" style="margin:4px 0 0">Prefilled from the list you last sent (${esc(new Date(last.at).toLocaleDateString('en-GB', { day:'numeric', month:'short' }))}).</p>` : ''}
    ${cal.length ? `<ul class="cal-list small">${cal.map((x, k) => `<li><span>${esc(x.at.slice(0, 10))} · ${x.n} card${x.n === 1 ? '' : 's'} · app ${GBP.format(x.est)} → Cardmarket ${GBP.format(x.cards)} + ${GBP.format(x.ship || 0)} postage${(x.fig || 'trend') !== figPref() ? ` <span class="muted">(${esc(PRICE_FIG[x.fig] || x.fig)}, not used)</span>` : ''}${x.note ? ` <span class="muted">· ${esc(x.note)}</span>` : ''}</span><button type="button" class="btn sm ghost" data-act="cal-del" data-i="${S.settings.cmCal.indexOf(x)}" aria-label="Remove this check">${ic('x', 'sm')}</button></li>`).join('')}</ul>` : ''}
  </details>`;
}
function saveCal(box) {
  if (!box) return;
  const n = Math.floor(parseGbp(box.querySelector('[data-cal=n]')?.value) || 0), est = parseGbp(box.querySelector('[data-cal=est]')?.value), cards = parseGbp(box.querySelector('[data-cal=cards]')?.value), ship = parseGbp(box.querySelector('[data-cal=ship]')?.value) ?? 0;
  if (!(n > 0 && est > 0 && cards > 0) || ship < 0) { toast('Fill in the number of cards, the app estimate and the Wizard’s card total', 'warn'); return; }
  const last = S.settings.cmLastSent, same = last && last.n === n && Math.abs(last.est - est) < 0.005;
  S.settings.cmCal = [...cmCal(), { at:new Date().toISOString(), n, est, cards, ship, fig:figPref(), ...(same && last.items ? { items:last.items } : {}) }].slice(-20);
  UI.calOpen = true; save(); renderView(); if (UI.cmSend?.rows) renderCmSend();
  const M = buyModel(), b = parseGbp(UI.complete?.budget);
  toast(`Saved. Estimates now use ${modelText(M)}${b > 0 ? ` — your ${GBP.format(b)} budget fits ${UI.completeFit?.size ?? 0} card${UI.completeFit?.size === 1 ? '' : 's'}` : ''}`, 'success');
}
function completeHtml(col) {
  UI.complete ||= { set:'all', budget:'' };
  const all = UI.layout.cards.filter(e => !col.owned[e.id]);
  if (!all.length) return '';
  const sets = new Map(); all.forEach(e => sets.set(e.set_id, e.set_name));
  if (UI.complete.set !== 'all' && !sets.has(UI.complete.set)) UI.complete.set = 'all';
  const { o, priced, unpriced, need } = completeRows(col), M = buyModel(), withShip = shipIn() && M.n > 0;
  priced.forEach(x => { x.buy = buyCost(x.gbp, M); });
  if (o.mode === 'worth') priced.sort((x, y) => y.buy - x.buy);
  const guide = priced.reduce((n, x) => n + x.gbp, 0), buyAll = priced.reduce((n, x) => n + x.buy, 0), budget = parseGbp(UI.complete.budget);
  const { fit, spent, cardsIn, post } = fitBudget(priced, budget, M, withShip, o.mode);
  // postage-heavy basket? show what "most card value" would get for the same money
  const alt = budget > 0 && withShip && o.mode !== 'worth' && fit.size ? fitBudget(priced, budget, M, true, 'worth') : null, better = alt && alt.cardsIn > cardsIn * 1.25 + 0.5 ? alt : null;
  if (o.mode === 'worth' && fit.size) priced.sort((x, y) => fit.has(y) - fit.has(x));   // stable: picked cards first, dearest first
  UI.completeList = priced; UI.completeFit = fit;
  const eligible = o.jp ? need.filter(e => jpEligible(S.cards[e.cardId], e.variant)) : [], known = eligible.filter(e => S.jpAlt?.[e.cardId]?.v === 3).length;
  const nJp = priced.filter(x => x.jp).length;
  const note = x => o.mode !== 'value' ? '' : x.wait ? `<span class="flag low">Wait — up ${x.wait}% this week</span>` : x.disc >= 1 ? `<span class="flag dip">${Math.round(x.disc)}% below 30-day avg</span>` : '';
  const head = M.n ? `≈ <b>${GBP.format(buyAll)}</b> on Cardmarket${withShip ? ` + ≈ ${GBP.format(M.post(priced.length))} postage` : ''} for ${priced.length} card${priced.length === 1 ? '' : 's'} <span class="muted">(guide ${GBP.format(guide)})</span>`
    : `≈ <b>${GBP.format(guide)}</b> at guide prices for ${priced.length} card${priced.length === 1 ? '' : 's'}`;
  return `<section class="panel complete"><h2>Shopping list</h2>
    <p class="small" style="margin:0 0 8px">${head}${unpriced ? ` <span class="muted">· +${unpriced} unpriced</span>` : ''}${nJp ? ` <span class="muted">· ${nJp} as Japanese prints</span>` : ''}</p>
    <div class="shop-budget">
      <label class="f" for="cb-budget" style="margin:0">Budget</label>
      <div class="row" style="flex-wrap:nowrap;gap:8px"><span class="cur">£</span><input class="inp" id="cb-budget" data-complete="budget" inputmode="decimal" placeholder="e.g. 10" value="${esc(UI.complete.budget)}" style="max-width:120px">
        ${M.n ? `<label class="chk small" style="margin:0"><input type="checkbox" data-shipin${withShip ? ' checked' : ''}><span>Include postage</span></label>` : ''}</div>
      ${budget > 0 ? (fit.size ? `<p class="shop-fit" role="status"><b>${fit.size} of ${priced.length}</b> card${priced.length === 1 ? '' : 's'} for ≈ ${GBP.format(spent)}${withShip ? ` <span class="muted">(${GBP.format(cardsIn)} cards + ${GBP.format(post)} postage)</span>` : ''}${o.mode === 'value' ? ', best value first' : o.mode === 'worth' ? ', most card value' : ', cheapest first'} — highlighted below.</p>`
        : `<p class="shop-fit" role="status">Nothing fits${withShip && M.post(1) >= budget ? `: postage alone is ≈ ${GBP.format(M.post(1))}` : ''}.</p>`) : ''}
      ${better ? `<p class="small shop-alt" style="margin:2px 0 0">Postage is ${Math.round(post / spent * 100)}% of this basket. <b>Most card value</b> gets ≈ ${GBP.format(better.cardsIn)} of cards (${better.fit.size}) for the same budget. <button type="button" class="btn sm" data-act="shop-worth">Switch</button></p>` : ''}
      ${M.n ? '' : `<p class="small warn-note" style="margin:6px 0 0">These are guide prices; real baskets cost more. Send a list, then record the Wizard's quote below to match Cardmarket.</p>`}
      <div class="row" style="margin-top:8px"><button type="button" class="btn primary" data-act="cm-send"${priced.length ? '' : ' disabled'}>${ic('share', 'sm')}Send ${budget > 0 && fit.size ? fit.size : 'all'} to Cardmarket</button>
        <button type="button" class="btn" data-act="copy-buylist"${priced.length ? '' : ' disabled'}>${ic('copy', 'sm')}Copy list</button></div>
    </div>
    ${calHtml(M)}
    <details class="shop-opts small"${UI.shopOpts ? ' open' : ''}><summary><span><b>Options</b> · ${o.mode === 'value' ? 'best value first' : o.mode === 'worth' ? 'most card value' : 'cheapest first'}${UI.complete.set !== 'all' ? ` · ${esc(sets.get(UI.complete.set))}` : ''}${o.jp ? ' · any language' : ''}</span></summary>
      <div class="row complete-cfg">
        <label class="small">Order <select class="inp sm" data-copt="mode"><option value="cheap"${o.mode === 'cheap' ? ' selected' : ''}>Most cards for the money</option><option value="worth"${o.mode === 'worth' ? ' selected' : ''}>Most card value (least postage)</option><option value="value"${o.mode === 'value' ? ' selected' : ''}>Best value now</option></select></label>
        <label class="small">Set <select class="inp sm" data-complete="set"><option value="all">All sets (${all.length})</option>${[...sets].map(([id, n]) => `<option value="${esc(id)}"${UI.complete.set === id ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        <label class="chk small" style="margin:0"><input type="checkbox" data-copt="jp"${o.jp ? ' checked' : ''}><span>Any language: use the matching Japanese print when cheaper</span></label></div>
      <p class="small muted" style="margin:4px 0 0">${o.mode === 'value' ? 'Biggest discount against each card’s own 30-day average first; cards that jumped this week go last. Below the Deals minimum price, cards are simply cheapest first.' : o.mode === 'worth' ? 'Picks the cards that put the most card value in the basket for your budget. Postage is charged per card, so fewer, dearer cards waste less of it.' : 'Cheapest first: the most cards for the money, though on Cardmarket most of a small basket of cheap cards goes on postage.'}</p></details>
    ${o.jp && eligible.length ? (UI.completeBusy ? `<p class="small muted" role="status" id="complete-prog" style="margin:0">Looking up Japanese prints…</p>`
      : known < eligible.length ? `<p class="small" style="margin:0">Japanese prints checked for ${known} of ${eligible.length} cards. <button type="button" class="btn sm" data-act="complete-jp">Check the other ${eligible.length - known}</button></p>`
      : `<p class="small muted" style="margin:0">Japanese prints checked for all ${eligible.length} eligible cards (reverse holo and 1st edition slots use English prices). Compare the pictures before buying.</p>`) : ''}
    <ol class="buylist">${priced.slice(0, 200).map(x => { const c = x.c;
      return `<li class="${fit.has(x) ? 'fit' : ''}${x.jp ? ' jp' : ''}">${x.jp ? (safeUrl(c.img_s) ? `<img src="${esc(safeUrl(c.img_s))}" alt="Japanese print" loading="lazy">` : '<span class="ph"></span>') : ''}
        <button class="t" data-act="info" data-id="${esc(x.e.id)}"><b>${esc(dispName(x.e))}</b><span class="small muted">${esc(x.e.set_name)} · ${esc(x.e.number)}${withShip && x.buy < M.b ? ' · <span title="Postage per card is more than the card itself — cheaper at a show or in a bulk lot">postage costs more</span>' : ''}${x.jp ? ` · <b>Japanese print</b> ${esc(c.set_name)} ${esc(c.number)}${x.en?.gbp > 0 ? ` (English ${GBP.format(x.en.gbp)})` : ''}` : ''}</span>${note(x)}</button>
        <span class="price">${M.n ? `<span title="Guide ${esc(fmtPrice(x.pi))}">≈ ${GBP.format(x.buy)}</span><span class="small muted guide">guide ${priceHtml(x.pi)}</span>` : priceHtml(x.pi)}</span><a class="small" href="${esc(cardmarketUrl(c, x.jp ? (S.cards[x.e.cardId] || x.e).name : undefined))}" target="_blank" rel="noopener noreferrer">${c.cmId ? 'Open' : 'Find'}<span class="sr"> ${esc(x.e.name)} on Cardmarket</span></a></li>`; }).join('')}</ol>
    ${priced.length > 200 ? `<p class="small muted">Showing the first 200. Pick a set under Options to narrow it down.</p>` : ''}</section>`;
}
async function completeLookupJp() {
  const col = active(); if (!col || UI.completeBusy) return;
  const ids = [...new Set(UI.layout.cards.filter(e => !col.owned[e.id] && jpEligible(S.cards[e.cardId], e.variant) && S.jpAlt?.[e.cardId]?.v !== 3).map(e => e.cardId))];
  UI.completeBusy = true; UI.complete.open = true; renderView();
  let n = 0;
  try {
    for (let i = 0; i < ids.length; i += 6) await Promise.all(ids.slice(i, i + 6).map(async id => { try { await jpAlternatives(S.cards[id]); } catch { /* skip; retry next time */ }
      const el = $('#complete-prog'); if (el) el.textContent = `Looking up Japanese prints… ${++n} / ${ids.length}`; }));
    const alt = [...new Set(ids.flatMap(id => S.jpAlt?.[id]?.ids || []))];
    if (alt.length) await tcgdexPrices(alt, (k, t) => { const el = $('#complete-prog'); if (el) el.textContent = `Pricing Japanese prints… ${k} / ${t}`; });
  } finally { UI.completeBusy = false; save(); renderView(); }
}
function watchHtml(col) {
  const w = col.watch; if (!w?.artist) return '';
  return `<div class="watch-line small"><span>${ic('search', 'sm')} Watching for new <b>${esc(w.artist)}</b> cards${w.at ? ` · checked ${new Date(w.at).toLocaleDateString('en-GB', { day:'numeric', month:'short' })}` : ''}</span>
    <span class="row"><button type="button" class="btn sm" data-act="watch-check">Check now</button><button type="button" class="btn sm ghost" data-act="watch-review">Review ${esc(w.artist)} cards</button></span></div>`;
}

/* ---------- Send to Cardmarket ----------
   Cardmarket has no way for another site to fill your basket, but its wants list accepts pasted text and its Shopping
   Wizard can then reduce the number of sellers. Tested format for Pokémon (v3.6.1): "1x Name Ability Attack…" — set
   codes and plain names are rejected. A line matches the card "in any version and expansion", so the steps ask you to
   check versions. At most 150 lines per paste. */
const CM_BLOCK = 150;
const cmBatch = () => { const n = +S.settings.cmBatch; return n >= 5 && n <= 150 ? n : 50; };
/* Cardmarket's card names include things TCGdex leaves out: the level on Diamond & Pearl-era cards ("Larvitar LV.13")
   and "Delta Species" after δ ("Ekans δ Delta Species"). Found by testing a 62-card list. */
const cmName = c => `${c.name}${c.level && !/\bLV\./i.test(c.name) ? ` LV.${c.level}` : ''}${/\sδ$/.test(c.name) ? ' Delta Species' : ''}`;
/* Levels come from the Pokémon TCG API (TCGdex has none). Only cards from the levelled era (2007–2010) are checked, once each. */
async function fillLevels(ids) {
  const need = ids.map(id => S.cards[id]).filter(c => c && !c.custom && c.src !== 'tcgdex' && !c.lang && !c.lvChecked && (c.release_date || '') >= '2007-05' && (c.release_date || '') < '2010-11');
  for (let i = 0; i < need.length; i += CONFIG.priceBatch) {
    const batch = need.slice(i, i + CONFIG.priceBatch);
    try { const got = new Map((await apiFetchAll('(' + batch.map(c => `id:"${c.id}"`).join(' OR ') + ')')).map(c => [c.id, c]));
      batch.forEach(c => { const g = got.get(c.id); if (g) { if (g.level) c.level = g.level; c.lvChecked = true; } }); }
    catch { return; }   // old API unreachable: lines go without levels; the retry box can still help
  }
  if (need.length) save();
}
async function openCmSend() {
  const fitOnly = UI.completeFit?.size > 0, src = (UI.completeList || []).filter(x => !fitOnly || UI.completeFit.has(x));
  const list = src.filter(x => !S.cards[x.e.cardId]?.custom && !isPattern(x.e.variant)), pats = src.filter(x => isPattern(x.e.variant)).length;
  if (!list.length) { toast(pats ? 'Poké Ball / Master Ball patterns aren\'t sent — a pasted line can\'t pick a pattern, so find those on Cardmarket by hand' : 'No cards to send', 'warn'); return; }
  UI.cmSend = { list, fitOnly, rows:null, skipped:src.length - list.length - pats, pats };
  S.settings.cmLastSent = { at:new Date().toISOString(), n:list.length, est:Math.round(list.reduce((n, x) => n + (x.gbp || 0), 0) * 100) / 100, items:list.map(x => x.gbp || 0).slice(0, 300), fig:figPref() }; save();   // prefills the calibration form
  $('#cmt-title').textContent = 'Send to Cardmarket'; $('#cmt-body').innerHTML = `<p class="small muted" role="status" id="cmt-status">Getting attack names for ${list.length} card${list.length === 1 ? '' : 's'}…</p>`;
  $('#cmt-go').classList.add('hidden'); $('#dlg-cmtest').showModal();
  const byCard = new Map(); let n = 0;
  const ids = [...new Set(list.map(x => x.e.cardId))];
  await fillLevels(ids);
  for (let i = 0; i < ids.length; i += 6) await Promise.all(ids.slice(i, i + 6).map(async id => {
    const c = S.cards[id]; let j = null;
    try { const tid = c.src === 'tcgdex' ? c.tdId : (c.tdId || await tcgdexIdFor(c)); j = tid ? await tdJson('en', `/cards/${encodeURIComponent(tid)}`) : null; } catch { /* listed below as missing */ }
    byCard.set(id, j ? [...(j.abilities || []).map(x => x?.name), ...(j.attacks || []).map(x => x?.name)].filter(Boolean).map(s => String(s).replace(/[\n\r]/g, ' ').trim()) : null);
    const el = $('#cmt-status'); if (el) el.textContent = `Getting attack names… ${++n} / ${ids.length}`; }));
  // one line per distinct card; printings of the same card (normal + reverse in master-set mode) share a line, so count them
  const lines = new Map();
  for (const x of list) { const c = S.cards[x.e.cardId], moves = byCard.get(c.id);
    const text = `${cmName(c)}${moves?.length ? ' ' + moves.join(' ') : ''}`, k = text.toLowerCase();
    if (!lines.has(k)) lines.set(k, { text, name:cmName(c), moves:moves || [], q:0, items:[], missing:moves == null && c.supertype === 'Pokémon' });
    const L = lines.get(k); L.q++; L.items.push(x); }
  UI.cmSend.rows = [...lines.values()]; UI.cmSend.rows.forEach(r2 => { r2.cards = new Set(r2.items.map(x => x.e.cardId)).size; }); renderCmSend();
}
function renderCmSend() {
  const T = UI.cmSend, rows = T.rows, blocks = [];
  // the same card needed from several sets can't be told apart in a paste (no set field), so those go to "add individually"
  const paste = T.paste = rows.filter(r2 => r2.cards <= 1), solo = rows.filter(r2 => r2.cards > 1);
  // Split into wants lists the Shopping Wizard will accept (Cardmarket has limited it to 50 cards per list; adjustable).
  // Each part holds pasted lines plus the cards to add individually, counted by copies.
  const lim = cmBatch(), parts = [];
  let cur = null; const room = n => { if (!cur || cur.n + n > lim) { cur = { lines:[], solo:[], n:0 }; parts.push(cur); } };
  for (const r2 of paste) { room(Math.min(r2.q, lim)); cur.lines.push(r2); cur.n += r2.q; }
  for (const x of solo.flatMap(r2 => r2.items)) { room(1); cur.solo.push(x); cur.n += 1; }
  T.parts = parts; parts.forEach(p => { for (let i = 0; i < p.lines.length; i += CM_BLOCK) blocks.push(p.lines.slice(i, i + CM_BLOCK)); });
  const total = rows.reduce((n, r2) => n + r2.items.reduce((m, x) => m + (x.gbp || 0), 0), 0), missing = rows.filter(r2 => r2.missing).length;
  $('#cmt-body').innerHTML = `
    <p class="small" style="margin:0 0 8px">${T.fitOnly ? 'The cards within your budget' : 'Every card in the list'}: <b>${rows.reduce((n, r2) => n + r2.q, 0)} card${rows.length === 1 ? '' : 's'}</b>, ≈ ${GBP.format(total)} at guide prices${(M => M.n ? `, <b>≈ ${GBP.format(rows.reduce((n, r2) => n + r2.items.reduce((m, x) => m + buyCost(x.gbp || 0, M), 0), 0))} + ≈ ${GBP.format(M.post(rows.reduce((n, r2) => n + r2.items.length, 0)))} postage on Cardmarket</b> (from your ${M.n} check${M.n === 1 ? '' : 's'})` : '')(buyModel())}${T.skipped ? ` · ${T.skipped} custom card(s) left out` : ''}${T.pats ? ` · ${T.pats} Poké Ball / Master Ball pattern(s) left out — a pasted line can't ask for a pattern, so buy those by hand` : ''}.</p>
    <div class="cmt-routes">
      <section><h4>Exact versions <span class="muted small">(best for artwork lists)</span></h4>
        <ol class="cmt-steps small"><li>On Cardmarket, go to <b>Wants</b> and create a new list.</li>
          <li>Work down <b>“Your cards”</b> below: <b>Open</b> takes you to that exact card's page. Add it to your new wants list there. Opened rows are ticked so you can keep your place.</li>
          <li>Then run the <b>Shopping Wizard</b> on the list (step 4 below).</li></ol></section>
      <section><h4>Quick paste <span class="muted small">(any version)</span></h4>
        <ol class="cmt-steps small"><li>Create a new wants list${parts.length > 1 ? ' for each part below' : ''}, paste its block and press the green <b>Add</b> button. Add the “individually” cards to the same list.</li>
          <li><b>Pasted lines aren't pinned to a set.</b> Cardmarket matches “this card, any expansion”, shows a sample picture (often a Japanese print) and the Wizard may buy any version. Edit each entry to the set and number below, or use Exact versions instead.</li></ol></section>
    </div>
    <ol class="cmt-steps small" start="4"><li><b>Shopping Wizard:</b> choose <b>Reduce Shipments</b> for fewer sellers (or Reduce Price for the lowest total). <b>Languages:</b> entries allow any language unless you set one, so you may get French or German copies; set English or Japanese only if you prefer. Check shipping in your cart before paying.</li></ol>
    <a class="btn sm" href="https://www.cardmarket.com/en/Pokemon/Wants" target="_blank" rel="noopener noreferrer">Open Cardmarket Wants</a>
    ${missing ? `<p class="small" style="margin:10px 0 0"><b>${missing} Pokémon line${missing === 1 ? '' : 's'} have no attack names</b> (TCGdex didn't have them), so Cardmarket will probably reject ${missing === 1 ? 'it' : 'them'}. Add ${missing === 1 ? 'it' : 'them'} by hand.</p>` : ''}
    <div class="row cmt-batch"><label class="small">Cards per wants list <input class="inp sm" data-cmbatch inputmode="numeric" value="${lim}" style="width:70px"></label>
      <span class="small muted">The Shopping Wizard takes up to 50 cards per list${parts.length > 1 ? `, so this is split into <b>${parts.length} wants lists</b>. Run the Wizard on each; sellers are only combined within a list, so you may pay a little more shipping than one big order.` : '.'}</span></div>
    ${parts.map((p, pi) => `<section class="cmt-part"><h4>${parts.length > 1 ? `Wants list ${pi + 1} of ${parts.length}` : 'Your wants list'} · ${p.n} card${p.n === 1 ? '' : 's'}</h4>
      ${p.lines.length ? `<div class="cmt-block"><div class="row" style="justify-content:space-between;align-items:center"><b class="small">Paste · ${p.lines.length} line${p.lines.length === 1 ? '' : 's'}</b><button type="button" class="btn sm primary" data-cmpart="${pi}">${ic('copy', 'sm')}Copy</button></div>
        <pre class="mono small">${esc(p.lines.map(r2 => `${r2.q}x ${r2.text}`).join('\n'))}</pre></div>` : ''}
      ${p.solo.length ? `<div class="cmt-solo"><b class="small">Add individually to this list · ${p.solo.length}</b>
        <p class="small muted" style="margin:2px 0 6px">The same card from more than one set: a pasted line can't say which set, so <b>Open</b> each and add it from its own page.</p>
        <ul class="cmt-cards">${p.solo.map(x => { const c = x.c, en = S.cards[x.e.cardId] || x.e;
          return `<li>${safeUrl(c.img_s) ? `<img src="${esc(safeUrl(c.img_s))}" alt="" loading="lazy">` : '<span class="ph"></span>'}<span><b>${esc(dispName(x.e))}</b><span class="small muted">${esc(en.set_name)} · ${esc(en.number)}${x.e.variant && x.e.variant !== 'normal' ? ` · ${esc(VARIANTS[x.e.variant])}` : ''}</span></span><a class="small" data-cmopen href="${esc(cardmarketUrl(c, en.name))}" target="_blank" rel="noopener noreferrer">${c.cmId ? 'Open' : 'Find'}<span class="sr"> ${esc(en.name)} on Cardmarket</span></a></li>`; }).join('')}</ul></div>` : ''}
    </section>`).join('')}
    <details class="cmt-check" open><summary class="small"><b>Your cards</b> (${rows.reduce((n, r2) => n + r2.items.length, 0)}) — exact set and number to pin</summary><ul class="cmt-cards">${rows.flatMap(r2 => r2.items).map(x => { const c = x.c, en = S.cards[x.e.cardId] || x.e;
      const shared = rows.find(r2 => r2.items.includes(x))?.cards > 1;
      return `<li>${safeUrl(c.img_s) ? `<img src="${esc(safeUrl(c.img_s))}" alt="" loading="lazy">` : '<span class="ph"></span>'}<span><b>${shared ? '<span title="Shares a pasted line with another card">⧉ </span>' : ''}${esc(dispName(x.e))}</b><span class="small muted">${x.jp ? `<b>Japanese print</b> ${esc(c.set_name)} ${esc(c.number)} — set the entry to that Japanese expansion` : `${esc(en.set_name)} · ${esc(en.number)}${x.e.variant && x.e.variant !== 'normal' ? ` · ${esc(VARIANTS[x.e.variant])}` : ''}`} · ${x.gbp != null ? GBP.format(x.gbp) : '—'}</span></span><a class="small" data-cmopen href="${esc(cardmarketUrl(c, en.name))}" target="_blank" rel="noopener noreferrer">${c.cmId ? 'Open' : 'Find'}<span class="sr"> ${esc(en.name)} on Cardmarket</span></a></li>`; }).join('')}</ul>
      ${rows.flatMap(r2 => r2.items).some(x => !x.c.cmId) ? '<p class="small muted" style="margin:6px 0 0">“Find” rows have no direct product link yet, so they open a Cardmarket search: pick the matching set and number.</p>' : ''}</details>
    <section class="cmt-after"><h4>After the Wizard</h4><p class="small muted" style="margin:0 0 4px">Type in what it quoted so future estimates and budgets match Cardmarket.</p>${calHtml()}</section>
    <section class="cmt-retry"><h4>Some lines went red?</h4>
      <p class="small muted" style="margin:0 0 6px">Cardmarket only matches its own spelling of attack names. Paste the rejected lines here and the app makes alternatives to try: symbols removed (δ, ★), older spellings modernised (Solarbeam → Solar Beam), hyphens changed, and each attack on its own. Lines that match twice just show as “already added”.</p>
      <textarea id="cmt-rejected" class="inp mono" rows="4" placeholder="1x Cherubi Ram Solarbeam" aria-label="Lines Cardmarket rejected"></textarea>
      <div class="row" style="margin-top:6px"><button type="button" class="btn sm" data-act="cm-retry">Make alternatives</button></div>
      <div id="cmt-alt"></div></section>`;
}
document.addEventListener('click', e => { const a2 = e.target.closest?.('[data-cmopen]'); if (a2) a2.closest('li')?.classList.add('done'); });
document.addEventListener('click', e => { const i = e.target.closest?.('[data-cmpart]')?.dataset.cmpart; if (i == null || !UI.cmSend?.parts) return;
  const text = UI.cmSend.parts[+i].lines.map(r2 => `${r2.q}x ${r2.text}`).join('\n');
  navigator.clipboard.writeText(text).then(() => toast(`Wants list ${+i + 1} copied — paste it into a new Cardmarket wants list`, 'success'), () => prompt('Copy this list:', text)); });
document.addEventListener('change', e => { if (!e.target.matches?.('[data-cmbatch]') || !UI.cmSend?.rows) return;
  const n = Math.floor(+e.target.value); S.settings.cmBatch = n >= 5 && n <= 150 ? n : 50; save(); renderCmSend(); });
document.addEventListener('click', e => { const i = e.target.closest?.('[data-cmsend]')?.dataset.cmsend; if (i == null || !UI.cmSend?.rows) return;
  const text = (UI.cmSend.paste || UI.cmSend.rows).slice(+i * CM_BLOCK, (+i + 1) * CM_BLOCK).map(r2 => `${r2.q}x ${r2.text}`).join('\n');   // legacy single-block copy
  navigator.clipboard.writeText(text).then(() => toast('Copied — paste it into your Cardmarket wants list', 'success'), () => prompt('Copy this list:', text)); });

/* Alternative spellings for lines Cardmarket rejected. Cardmarket's matching rules aren't published, so these are
   reasonable guesses based on how its card text differs from TCGdex's (e.g. older printed spellings, the δ symbol). */
const CM_SPELL = { solarbeam:'Solar Beam', thundershock:'Thunder Shock', thunderpunch:'Thunder Punch', firepunch:'Fire Punch', icepunch:'Ice Punch',
  selfdestruct:'Self-Destruct', doubleslap:'Double Slap', sonicboom:'Sonic Boom', dynamicpunch:'Dynamic Punch', ancientpower:'Ancient Power',
  dragonbreath:'Dragon Breath', extremespeed:'Extreme Speed', 'faint attack':'Feint Attack', 'hi jump kick':'High Jump Kick', softboiled:'Soft-Boiled',
  vicegrip:'Vise Grip', poisonpowder:'Poison Powder', bubblebeam:'Bubble Beam', 'sand-attack':'Sand Attack', smokescreen:'Smokescreen', rockslide:'Rock Slide', 'rock slide':'Rockslide' };
function cmAlternatives(line) {
  const m = /^\s*(\d+)\s*x?\s+(.+?)\s*$/i.exec(line); if (!m) return [];
  const q = m[1], text = m[2], row = UI.cmSend?.rows?.find(r2 => r2.text.toLowerCase() === text.toLowerCase());
  const name = row ? row.name : text.split(' ')[0], moves = row ? row.moves : text.slice(name.length).trim().split(/\s{2,}/).filter(Boolean);
  const sym = s => s.replace(/[δ★☆◇]/g, ' ').replace(/\s+/g, ' ').trim();
  const spell = s => { let o = s; for (const [k, v] of Object.entries(CM_SPELL)) o = o.replace(new RegExp(`\\b${k.replace(/[-]/g, '\\-')}\\b`, 'ig'), v); return o; };
  const hyph = s => [s.replace(/-/g, ' '), s.replace(/-/g, ''), s.replace(/-(\w)/g, (x, c) => '-' + c.toUpperCase())];
  const fixes = s => [...new Set([s, sym(s), spell(sym(s)), ...hyph(spell(sym(s))), ...(/\sδ$/.test(s) ? [s + ' Delta Species'] : [])])];
  const out = new Set();
  for (const n of fixes(name)) {
    for (const mv of fixes(moves.join(' '))) out.add(`${q}x ${n}${mv ? ' ' + mv : ''}`);
    for (const one of moves) for (const mv of fixes(one)) out.add(`${q}x ${n} ${mv}`);   // each attack on its own
  }
  out.delete(`${q}x ${text}`);
  return [...out].map(s => s.replace(/\s+/g, ' ').trim()).filter((s, i, arr) => arr.indexOf(s) === i);
}

/* ---------- identical reprints ----------
   The same card reprinted in another set (e.g. Numel, EX Dragon 69 and EX Trainer Kit Latias 5) is one artwork, so one
   slot is enough: the duplicate is excluded from the collection and any copies logged on it move to the card kept.
   "Identical" = same name, artist, type, HP, abilities and attacks (with damage), and the same rarity type, so a Full Art
   and a Rainbow are never merged. A different type or different numbers (e.g. Shelgon, Dragon 41 vs Dragon Majesty 43)
   means a different card, which is kept. Card text comes from TCGdex and is remembered on the card (c.fp). */
async function cardPrint(c) {
  if (c.fp || c.custom || c.lang) return c.fp || null;
  const tid = c.src === 'tcgdex' ? c.tdId : (c.tdId || await tcgdexIdFor(c)); if (!tid) return null;
  const j = await tdJson('en', `/cards/${encodeURIComponent(tid)}`); if (!j) return null;
  const parts = { types:(j.types || []).slice().sort().join('/'), hp:String(j.hp ?? ''), abil:(j.abilities || []).map(x => normName(x?.name)).join('+'),
    atk:(j.attacks || []).map(x => `${normName(x?.name)}:${String(x?.damage ?? '').replace(/\s/g, '')}`).join('+'), art:normName(j.illustrator || c.artist) };
  c.fpParts = parts; c.fp = [normName(c.name), parts.art, parts.types, parts.hp, parts.abil, parts.atk].join('|').slice(0, 400);
  return c.fp;
}
const fpDiff = (a, b) => { const d = []; const A = a.fpParts || {}, B = b.fpParts || {};
  if (A.types !== B.types) d.push(`type ${A.types || '?'} vs ${B.types || '?'}`); if (A.hp !== B.hp) d.push(`HP ${A.hp || '?'} vs ${B.hp || '?'}`);
  if (A.abil !== B.abil) d.push('different abilities'); if (A.atk !== B.atk) d.push('different attacks or damage');
  if (!d.length && !sameTier(a, b) && !sameTier(b, a)) d.push(`different rarity (${a.rarity || '—'} vs ${b.rarity || '—'})`);
  return d; };
async function findReprints(col, onProgress) {
  const groups = new Map();
  for (const id of col.cardIds) { const c = S.cards[id]; if (!c || c.custom || c.lang || !c.artist) continue;
    const k = `${normName(c.name)}|${normName(c.artist)}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); }
  const cand = [...groups.values()].filter(g => g.length > 1 && new Set(g.map(c => c.set_id)).size > 1), all = cand.flat();
  let n = 0;
  for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(async c => { try { await cardPrint(c); } catch { /* unknown: never merged */ } onProgress?.(++n, all.length); }));
  save();
  const same = [], diff = [];
  for (const g of cand) {
    const left = g.filter(c => c.fp);
    while (left.length) {
      const c = left.shift(), twins = left.filter(o => o.fp === c.fp && o.set_id !== c.set_id && (sameTier(c, o) || sameTier(o, c)));
      if (twins.length) { twins.forEach(t => left.splice(left.indexOf(t), 1)); same.push([c, ...twins]); }
      else { const near = left.filter(o => o.set_id !== c.set_id); if (near.length) diff.push({ a:c, b:near[0], why:fpDiff(c, near[0]) }); }
    }
    g.filter(c => !c.fp).forEach(c => diff.push({ a:c, b:g.find(o => o !== c), why:['card text not available on TCGdex, so it can’t be compared'] }));
  }
  // keep the copy you own; otherwise the original (earliest release)
  const held = c => Object.values(col.copies?.[c.id] || {}).reduce((s, r2) => s + (r2?.q || 0), 0);
  return { same:same.map(g => { const keep = [...g].sort((x, y) => (held(y) - held(x)) || (x.release_date || '9999').localeCompare(y.release_date || '9999'))[0]; return { keep, drop:g.filter(c => c !== keep) }; }), diff };
}
function excludeReprint(col, dropId, keepId) {
  if (!col.cardIds.includes(dropId) || dropId === keepId) return;
  col.cardIds = col.cardIds.filter(x => x !== dropId);
  const from = col.copies?.[dropId];
  if (from) { const to = col.copies[keepId] ||= {};
    for (const [v, r2] of Object.entries(from)) { const t = to[v] ||= { q:0 }; t.q = Math.min(999, (t.q || 0) + (r2.q || 0)); for (const k of ['c', 'p', 'd', 'l']) if (r2[k] != null && t[k] == null) t[k] = r2[k]; }
    delete col.copies[dropId]; }
  if (col.targets?.[dropId]) { col.targets[keepId] ??= col.targets[dropId]; delete col.targets[dropId]; }
  (col.excluded ||= {})[dropId] = keepId; col.updated = Date.now(); syncOwned(col);
}
function reprintsHtml(col) {
  const R = UI.reprints?.colId === col.id ? UI.reprints : null, ex = Object.entries(col.excluded || {}).filter(([d]) => S.cards[d]);
  const pic = c => safeUrl(c.img_s) ? `<img src="${esc(safeUrl(c.img_s))}" alt="" loading="lazy">` : '<span class="ph"></span>';
  const lbl = c => `${esc(c.set_name)} · ${esc(c.number)}`;
  return `<section class="panel reprints"><h2>Identical reprints${ex.length ? ` <span class="muted small">· ${ex.length} excluded</span>` : ''}</h2>
    <p class="small muted" style="margin:0 0 8px">Finds the same card reprinted in another set — same name, artist, type, HP, attacks and rarity type — so you only need one. Cards that differ (e.g. a different type) are kept.</p>
    ${R?.busy ? `<p class="small muted" role="status" id="rp-prog">Comparing cards…</p>` : `<button type="button" class="btn sm" data-act="rp-scan">${ic('search', 'sm')}Check this collection</button>`}
    ${R && !R.busy ? (R.same.length ? `<h4>Identical — exclude the reprint</h4><ul class="rp-list">${R.same.map((g, i) => g.drop.map((d, k) => `<li><label class="chk" style="margin:0"><input type="checkbox" data-rp="${i}:${k}"${R.pick?.has(`${i}:${k}`) ? ' checked' : ''}><span class="rp-pair">${pic(g.keep)}<span><b>Keep</b> ${esc(g.keep.name)}<br><span class="small muted">${lbl(g.keep)}</span></span>${pic(d)}<span><b>Exclude</b> ${esc(d.name)}<br><span class="small muted">${lbl(d)}</span></span></span></label></li>`).join('')).join('')}</ul>
        <button type="button" class="btn sm primary" data-act="rp-apply"${R.pick?.size ? '' : ' disabled'}>Exclude ${R.pick?.size || 0} reprint${R.pick?.size === 1 ? '' : 's'}</button>
        <p class="small muted" style="margin:6px 0 0">Any copies you've logged on an excluded card move to the one kept. You can restore it below.</p>`
      : '<p class="small" style="margin:8px 0 0">No identical reprints found.</p>')
      + (R.diff.length ? `<details class="small" style="margin-top:8px"><summary>${R.diff.length} same-name card${R.diff.length === 1 ? '' : 's'} kept as different</summary><ul class="rp-diff">${R.diff.map(x => `<li><b>${esc(x.a.name)}</b> ${lbl(x.a)} vs ${lbl(x.b)} — ${esc(x.why.join(', '))}</li>`).join('')}</ul></details>` : '') : ''}
    ${ex.length ? `<details class="small" style="margin-top:8px"><summary>${ex.length} excluded reprint${ex.length === 1 ? '' : 's'}</summary><ul class="rp-diff">${ex.map(([d, k]) => `<li><span><b>${esc(S.cards[d].name)}</b> ${lbl(S.cards[d])}${S.cards[k] ? ` — same as ${lbl(S.cards[k])}` : ''}</span><button type="button" class="btn sm ghost" data-act="rp-restore" data-id="${esc(d)}">Restore</button></li>`).join('')}</ul></details>` : ''}
  </section>`;
}

/* ---------- custom cards → real TCGdex cards ---------- */
const LANG_PREFIX = { japanese:'ja', korean:'ko', chinese:'zh-tw' };
function customLang(c) { const w = `${c.series} ${c.set_name}`.toLowerCase().match(/\b(japanese|korean|chinese)\b/); return w ? LANG_PREFIX[w[1]] : 'en'; }
const baseName = n => String(n || '').replace(/\s*[\[(].*?[\])]\s*/g, ' ').trim();
async function findTdForCustom(c, signal) {
  const lang = customLang(c), num = normNo(c.number); if (!num) return { why:'no card number' };
  if (lang === 'en') {
    const setName = c.set_name.replace(/^pok[eé]mon\s+/i, ''), sets = await tdSetsList('en', signal);
    const st = sets.find(s => normName(s.name) === normName(setName)); if (!st) return { why:`TCGdex has no set called "${setName}" yet` };
    const idx = await tdSet('en', st.id, signal), b = idx?.m?.[num];
    if (!b) return { why:`${st.name} has no card ${c.number} on TCGdex yet` };
    if (!normName(b.name).startsWith(normName(baseName(c.name))) && !normName(baseName(c.name)).startsWith(normName(b.name))) return { why:`${st.name} ${c.number} is ${b.name} on TCGdex` };
    const j = await tdJson('en', `/cards/${encodeURIComponent(b.id)}`, signal); return j ? { card:await tdToCard(j, 'en', signal) } : { why:'card details unavailable' };
  }
  // other languages: TCGdex names are in Japanese/Korean/Chinese, so match on Pokédex number + card number
  const langs = lang === 'zh-tw' ? ['zh-tw', 'zh-cn'] : [lang];
  const dex = await dexFor(baseName(c.name).replace(/^(alolan|galarian|hisuian|paldean)\s+/i, ''), signal);
  if (dex == null) return { why:"couldn't identify the Pokémon on TCGdex (Trainer cards need adding by hand)" };
  for (const L of langs) {
    const list = (await tdJson(L, `/cards?dexId=eq:${dex}`, signal) || []).filter(b => normNo(b.localId) === num);
    if (list.length === 1) { const j = await tdJson(L, `/cards/${encodeURIComponent(list[0].id)}`, signal);
      if (j && !(j.dexId || []).includes(dex)) return { why:`TCGdex returned a different Pokémon (#${(j.dexId || [])[0]})` };
      if (j) return { card:await tdToCard(j, L, signal) }; }
    if (list.length > 1) return { why:`${list.length} ${TD_LANGS[L]} cards share that name and number (${list.map(b => tdBriefSet(b)).join(', ')})` };
  }
  return { why:`TCGdex has no ${TD_LANGS[lang]} match` + (lang === 'zh-tw' ? ' (it has very little Chinese card data)' : '') };
}
/* Swap a card id everywhere: collections (ids + copies), stock, sticker prices. The old card stays in storage for the ledger. */
function replaceCardId(oldId, card) {
  mergeCard(card); const nid = card.id; if (nid === oldId) return;
  for (const col of Object.values(S.collections)) {
    const i = col.cardIds.indexOf(oldId); if (i < 0) continue;
    if (col.cardIds.includes(nid)) col.cardIds.splice(i, 1); else col.cardIds[i] = nid;
    const from = col.copies?.[oldId];
    if (from) { const to = col.copies[nid] ||= {};
      for (const [v, r] of Object.entries(from)) { const t = to[v] ||= { q:0 }; t.q = Math.min(999, (t.q || 0) + (r.q || 0)); for (const k of ['c', 'p', 'd']) if (r[k] != null && t[k] == null) t[k] = r[k]; }
      delete col.copies[oldId]; }
    if (col.targets?.[oldId]) { col.targets[nid] ??= col.targets[oldId]; delete col.targets[oldId]; }
    col.updated = Date.now(); syncOwned(col);
  }
  for (const l of Object.values(S.stock || {})) if (l.cardId === oldId) l.cardId = nid;
  for (const k of Object.keys(S.labelPrices || {})) if (k.startsWith(oldId + '|')) { S.labelPrices[nid + k.slice(oldId.length)] ??= S.labelPrices[k]; delete S.labelPrices[k]; }
}
async function matchCustom() {
  const col = active(); if (!col) return;
  const customs = col.cardIds.map(id => S.cards[id]).filter(c => c?.custom);
  if (!customs.length) { toast('No custom cards in this collection', 'warn'); return; }
  const btn = $('[data-act=match-custom]'); if (btn) btn.disabled = true;
  const done = [], missed = []; let n = 0;
  try {
    for (const c of customs) {
      $('#prog-value').textContent = `Matching custom cards to TCGdex… ${++n} / ${customs.length}`;
      try { const r = await findTdForCustom(c); if (r.card) { replaceCardId(c.id, r.card); done.push(r.card.id); } else missed.push(`${c.name} #${c.number} (${c.set_name}): ${r.why}`); }
      catch (e) { missed.push(`${c.name} #${c.number}: ${e.message}`); }
    }
  } finally { if (btn) btn.disabled = false; }
  save(); render();
  UI.matchReport = { done:done.length, missed };
  toast(`Matched ${done.length} of ${customs.length} custom cards${missed.length ? ` · ${missed.length} left as custom — see the list above the checklist` : ''}`, done.length ? 'success' : 'warn');
}

/* ---------- custom card ---------- */
function openCustom() {
  if (!active()) { toast('Create a collection first', 'warn'); return; }
  $('#form-custom').reset(); $('#dlg-custom').showModal();
}
$('#form-custom').addEventListener('submit', e => {
  if (e.submitter?.value !== 'ok') return;
  const v = id => $('#' + id).value.trim();
  if (!v('cc-name')) { e.preventDefault(); return; }
  const set = v('cc-set') || 'Custom';
  const c = { id:'custom-' + uid(), name:v('cc-name'), number:v('cc-number'), set_id:'custom-' + slug(set), set_name:set, series:'Custom',
    release_date:v('cc-date'), artist:v('cc-artist'), rarity:v('cc-rarity'), dex:null, supertype:'', img_s:v('cc-img'), img_l:v('cc-img'), custom:true };
  S.cards[c.id] = c; const col = active(); col.cardIds.push(c.id); col.updated = Date.now();
  save(); render(); toast(`Added custom card "${c.name}"`, 'success');
});

/* ==========================================================================
   EXPORT / IMPORT
   ========================================================================== */
/* Every export and share is grouped by set, sets in release order (undated sets last), cards in number order —
   whatever sort the binder itself uses. The sort is stable, so printings of one card stay together. */
const bySet = rows => [...rows].sort((x, y) => SORTS.release(x.c, y.c));
const withPricesOpt = () => S.settings.exportPrices !== false;
function exportFilters() {
  return { set:$('#e-set').value, rarity:$('#e-rarity').value, status:$('#e-status').value, text:$('#e-text').checked ? UI.filters.text : '' };
}
function exportRows() {
  const f = exportFilters(), ids = $('#e-scope').value === 'all' ? S.order : [S.activeId], rows = [];
  for (const cid of ids) {
    const col = S.collections[cid]; if (cid !== S.activeId) syncOwned(col);
    const L = cid === S.activeId ? UI.layout : computeLayout(col);
    const part = [];
    for (const c of L.cards) if (matches(c, col, f)) part.push({ col, c, p:L.pos.get(c.id), own:!!col.owned[c.id], q:entryQty(col, c), sp:entrySpares(col, c) });
    rows.push(...bySet(part));
  }
  return rows;
}
function openExport() {
  const col = active();
  const cards = $('#e-scope').value === 'all' ? Object.values(S.cards) : (col ? UI.layout.cards : []);
  const sets = new Map(); [...cards].sort(SORTS.release).forEach(c => sets.set(c.set_id, c.set_name));
  $('#e-set').innerHTML = `<option value="all">All sets</option>` + [...sets].map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('');
  $('#e-rarity').innerHTML = `<option value="all">All rarities</option>` + [...new Set(cards.map(c => c.rarity || '—'))].sort().map(r => `<option>${esc(r)}</option>`).join('');
  if (!$('#dlg-export').open) {   // first open: prefill from on-screen filters
    $('#e-set').value = sets.has(UI.filters.set) ? UI.filters.set : 'all';
    $('#e-rarity').value = UI.filters.rarity; if (!$('#e-rarity').value) $('#e-rarity').value = 'all';
    $('#e-status').value = UI.filters.status;
    $('#e-text').checked = !!UI.filters.text;
    $('#e-text-val').textContent = UI.filters.text;
    $('#e-text').closest('label').classList.toggle('hidden', !UI.filters.text);
    $('#e-scope').disabled = !col; $('#e-go').disabled = !col;
    $('#dlg-export').showModal();
  }
  updateExportCount();
}
function updateExportCount() {
  if (!active()) { $('#e-count').textContent = 'Nothing to export yet — you can still restore a backup below.'; return; }
  const rows = exportRows(), own = rows.filter(r => r.own).length;
  $('#e-count').textContent = `${rows.length} card${rows.length === 1 ? '' : 's'} selected (${own} owned, ${rows.length - own} needed).`;
  const fmt = $('input[name=e-fmt]:checked').value;
  $('#e-copy').classList.toggle('hidden', fmt !== 'txt' && fmt !== 'link');
  $('#e-prices').checked = withPricesOpt();
  $('#e-go').innerHTML = fmt === 'link' ? `${ic('share', 'sm')}Share link` : `${ic('download', 'sm')}Download`;
  $('#e-go').disabled = !rows.length;
}
['e-set','e-rarity','e-status','e-text'].forEach(id => $('#' + id).addEventListener('change', updateExportCount));
$('#e-prices').addEventListener('change', e => { S.settings.exportPrices = e.target.checked; save(); });
$('#e-scope').addEventListener('change', openExport);
$$('input[name=e-fmt]').forEach(r => r.addEventListener('change', updateExportCount));

const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
function buildCsv(rows, prices = withPricesOpt()) {
  const PRICE_COLS = new Set(['paid_gbp_each','paid_date','price_gbp','price_native','price_currency','price_source','price_metric','price_date','fx_gbp_per_unit','fx_source','price_fetched']);
  const head = ['collection','binder_page','binder_slot','spread','side','owned','quantity','spares','printings_held','condition','paid_gbp_each','paid_date','name','variant','number','set_name','set_id','series','release_date','rarity','artist','artist_source','pokedex','card_id','price_gbp','price_native','price_currency','price_source','price_metric','price_date','fx_gbp_per_unit','fx_source','price_fetched'];
  const lines = rows.map(({ col, c, p, own, q, sp }) => { const s = p ? spreadOf(p.page, col.startRight) : {};
    const rec = col.copies?.[c.cardId] || {}, rv = c.variant ? rec[c.variant] || {} : {};
    const held = Object.entries(rec).filter(([, r]) => r?.q).map(([v, r]) => `${VARIANTS[v]}×${r.q}${r.l && r.l !== 'en' ? ` (${LANGS[r.l]})` : ''}`).join('; ');
    const conds = c.variant ? rv.c || '' : [...new Set(Object.values(rec).map(r => r?.c).filter(Boolean))].join('/');
    const paid = c.variant ? rv.p || '' : (Object.values(rec).find(r => r?.p)?.p || ''), pdate = c.variant ? rv.d || '' : (Object.values(rec).find(r => r?.d)?.d || '');
    return [col.name, p?.page, p?.slot, s.spread, s.side, own ? 'Y' : 'N', q, sp, held, conds, paid, pdate, c.name, c.variant ? VARIANTS[c.variant] : '', c.number, c.set_name, c.set_id, c.series, c.release_date, c.rarity, c.artist, artistSource(c), c.dex, c.cardId || c.id, ...priceCols(c)].filter((_, i) => prices || !PRICE_COLS.has(head[i])).map(csvCell).join(','); });
  return '\uFEFF' + [head.filter(h => prices || !PRICE_COLS.has(h)).join(','), ...lines].join('\r\n');   // BOM so Excel reads é correctly
}
function priceCols(c) {
  const pi = priceOf(c); if (!pi) return ['', '', '', '', '', '', '', '', ''];
  const r = fxRate(pi.cur);
  return [pi.gbp != null ? pi.gbp.toFixed(2) : '', pi.native.toFixed(2), pi.cur, pi.src, pi.metric, pi.date, r ? r.toFixed(6) : '',
    parseFloat(S.settings.fx?.[pi.cur]) > 0 ? 'manual' : (S.fx ? `ECB ${S.fx.date}` : ''), (pi.fetched || '').slice(0, 10)];
}
function buildText(rows, prices = withPricesOpt()) {
  const f = exportFilters(), label = f.status === 'needed' ? 'Want list' : f.status === 'owned' ? 'Owned' : f.status === 'spare' ? 'Trade list' : 'Checklist';
  let out = '', curCol = null, curSet = null;
  for (const { col, c, own, sp } of rows) {
    if (col !== curCol) { const n = rows.filter(r => r.col === col).length; out += `${out ? '\n' : ''}${col.name} — ${label} (${n})\n${'='.repeat(Math.min(60, col.name.length + label.length + 10))}\n`; curCol = col; curSet = null; }
    if (c.set_id !== curSet) { out += `\n${c.set_name}${c.release_date ? ` (${c.release_date.slice(0,4)})` : ''}\n`; curSet = c.set_id; }
    const pi = prices ? priceOf(c) : null;
    out += `  ${f.status === 'spare' ? `${sp}× ` : own ? '[x] ' : '[ ] '}${c.number ? c.number.padEnd(7) : ''} ${dispName(c)}${c.rarity ? ' · ' + c.rarity : ''}${pi ? ' · ' + fmtPrice(pi) : ''}\n`;
  }
  const v = sumValue(rows.map(r => r.c));
  if (prices && v.priced) out += `\nTotal ≈ ${GBP.format(v.gbp)} for ${v.priced} priced card(s). ${(S.settings.priceSource || CONFIG.priceSource) === 'tcgplayer' ? 'TCGplayer' : 'Cardmarket'} prices, price dates ${dateRange(v)}; converted to GBP at ${S.fx ? 'ECB rate of ' + S.fx.date : 'your rate'}.\n`;
  return out + `\nExported ${today()} from PokéBinder Studio\n`;
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href:url, download:name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const fileSafe = s => String(s).replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '').slice(0, 60) || 'export';
function exportName(ext) {
  const f = exportFilters(), base = $('#e-scope').value === 'all' ? 'All_collections' : fileSafe(active().name);
  const parts = [base, f.status !== 'all' ? f.status : '', f.set !== 'all' ? fileSafe(f.set) : '', today()].filter(Boolean);
  return parts.join('_') + '.' + ext;
}
$('#e-go').addEventListener('click', () => {
  const rows = exportRows(); if (!rows.length) return;
  const fmt = $('input[name=e-fmt]:checked').value;
  if (fmt === 'link') { shareRows(rows); return; }
  if (fmt === 'csv') download(exportName('csv'), buildCsv(rows), 'text/csv;charset=utf-8');
  else if (fmt === 'txt') download(exportName('txt'), buildText(rows), 'text/plain;charset=utf-8');
  else download(exportName('json'), JSON.stringify(rows.map(({ col, c, p, own }) => ({ collection:col.name, binder_page:p?.page ?? null, binder_slot:p?.slot ?? null, owned:own, ...(withPricesOpt() ? { ...c, price_gbp:priceOf(c)?.gbp != null ? Math.round(priceOf(c).gbp * 100) / 100 : null } : (({ price, ...rest }) => rest)(c)) })), null, 2), 'application/json');
  toast(`Exported ${rows.length} cards`, 'success');
});
$('#e-copy').addEventListener('click', async () => {
  try {
    const fmt = $('input[name=e-fmt]:checked').value;
    await navigator.clipboard.writeText(fmt === 'link' ? await buildShareUrl(exportRows(), withPricesOpt()) : buildText(exportRows()));
    toast(fmt === 'link' ? 'Link copied — paste it into a message' : 'Copied to clipboard', 'success');
  }
  catch { toast('Clipboard not available — use Download instead', 'error'); }
});
$('#e-backup').addEventListener('click', () => {
  const { setsCache, gapCache, tcgdexCache, tdIndex, tdSetCache, tdSetsList, jpAlt, dealsSaved, ...keep } = S;   // caches rebuild themselves; keep backups small
  const state = { ...keep, settings:{ ...S.settings, apiKey:'' } };   // never put the API key in a file that might be shared
  download(`PokeBinder_backup_${today()}.json`, JSON.stringify({ app:'PokeBinderStudio', exported:new Date().toISOString(), state }), 'application/json');
  S.settings.lastBackup = Date.now(); save(); toast('Backup downloaded', 'success');
});
/* Backups and share links are untrusted input: rebuild them field by field with types, lengths and keys checked. */
const ID_RE = /^[A-Za-z0-9._-]{1,60}$/;
const str = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '';
const numOr = (v, d = null) => Number.isFinite(v) ? v : d;
function sanitizeCard(k, c) {
  if (!c || typeof c !== 'object' || !ID_RE.test(k) || BAD_KEYS.has(k)) return null;
  const out = { id:k, name:str(c.name, 120) || '?', number:str(c.number, 20), set_id:str(c.set_id, 40) || 'unknown', set_name:str(c.set_name, 100) || 'Unknown set',
    series:str(c.series, 60), release_date:/^\d{4}-\d{2}-\d{2}$/.test(c.release_date) ? c.release_date : '', artist:str(c.artist, 80), rarity:str(c.rarity, 60),
    dex:numOr(c.dex), supertype:str(c.supertype, 20), img_s:safeUrl(c.img_s), img_l:safeUrl(c.img_l), custom:!!c.custom };
  if (c.artist_assigned) out.artist_assigned = true; if (c.artist_tcgdex) out.artist_tcgdex = true;
  if (typeof c.tdId === 'string' && /^[A-Za-z0-9._-]{1,50}$/.test(c.tdId)) out.tdId = c.tdId;
  if (c.lang && TD_LANGS[c.lang] && c.lang !== 'en') out.lang = c.lang;
  if (c.src === 'tcgdex') out.src = 'tcgdex';
  if (typeof c.fp === 'string' && c.fp.length <= 400) { out.fp = c.fp; if (c.fpParts && typeof c.fpParts === 'object') out.fpParts = Object.fromEntries(['types', 'hp', 'abil', 'atk', 'art'].map(k => [k, str(c.fpParts[k], 200)])); }
  if (/^\d{1,3}$/.test(c.level || '')) out.level = c.level; if (c.lvChecked) out.lvChecked = true;
  if (Number.isInteger(c.cmId) && c.cmId > 0 && c.cmId < 1e9) out.cmId = c.cmId;
  if (c.cmUrl && cleanCmUrl(c.cmUrl)) out.cmUrl = cleanCmUrl(c.cmUrl);
  if (Number.isInteger(c.tcpId) && c.tcpId > 0 && c.tcpId < 1e9) out.tcpId = c.tcpId;
  if (Number.isInteger(c.set_total) && c.set_total > 0 && c.set_total < 2000) out.set_total = c.set_total;
  if (Array.isArray(c.variants)) out.variants = c.variants.filter(v => V_ALL.includes(v));
  if (c.patIds && typeof c.patIds === 'object') { const pi = {}, n = x => Number.isInteger(+x) && +x > 0 && +x < 1e9 ? +x : null;
    for (const v of PATTERNS) { const x = c.patIds[v]; if (x && typeof x === 'object') pi[v] = { ...(n(x.cm) ? { cm:n(x.cm) } : {}), ...(n(x.tcp) ? { tcp:n(x.tcp) } : {}), own:!!x.own && !!n(x.cm), ownTcp:!!x.ownTcp && !!n(x.tcp) }; }
    if (Object.keys(pi).length) out.patIds = pi; }
  if (c.patPx && typeof c.patPx === 'object') { const px = {}, n = x => +x > 0 && +x < 1e6 ? +x : null, d = x => /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '';
    for (const v of PATTERNS) { const x = c.patPx[v]; if (x && typeof x === 'object') { const r = { trendH:n(x.trendH), avg30H:n(x.avg30H), avg7H:n(x.avg7H), lowH:n(x.lowH), updated:d(x.updated), tcp:n(x.tcp), tcpUpd:d(x.tcpUpd) }; if (r.trendH || r.avg30H || r.avg7H || r.tcp) px[v] = r; } }
    if (Object.keys(px).length) out.patPx = px; }
  if (typeof c.patSwap === 'boolean') out.patSwap = c.patSwap;
  if (+c.tdParse > 0 && +c.tdParse < 100) out.tdParse = +c.tdParse;
  if (c.pp && typeof c.pp === 'object') { const pp = {}; for (const v of V_ALL) { const x = c.pp[v]; if (x && +x.gbp > 0 && +x.gbp < 1e6) pp[v] = { gbp:Math.round(+x.gbp * 100) / 100, at:str(x.at, 10), ...(x.usd > 0 && x.usd < 1e6 ? { usd:Math.round(+x.usd * 100) / 100 } : {}) }; } if (Object.keys(pp).length) out.pp = pp; }
  if (Array.isArray(c.vHide)) out.vHide = c.vHide.filter(v => V_ALL.includes(v));
  if (c.vEv && typeof c.vEv === 'object') { out.vEv = {}; const OK = ['TCGdex', 'TCGplayer', 'Cardmarket', 'Pokémon TCG API'];
    for (const v of V_ALL) if (Array.isArray(c.vEv[v])) { const s = c.vEv[v].filter(x => OK.includes(x)); if (s.length) out.vEv[v] = s; } }
  const pr = c.price;
  if (pr && typeof pr === 'object') {
    const sp = q => q && typeof q === 'object' && q.value > 0 ? { value:+q.value, metric:str(q.metric, 60), low:numOr(q.low), avg30:numOr(q.avg30), rev:numOr(q.rev),
      updated:/^\d{4}-\d{2}-\d{2}$/.test(q.updated) ? q.updated : '', url:safeUrl(q.url),
      ...(q.vars && typeof q.vars === 'object' ? { vars:Object.fromEntries(Object.entries(q.vars).filter(([v, x]) => VARIANTS[v] && x > 0).map(([v, x]) => [v, +x])) } : {}) } : undefined;
    const cm = sp(pr.cm), tcp = sp(pr.tcp);
    if (cm && pr.cm) for (const k of ['avg7', 'avg1', 'trend', 'exLow', 'revLow', 'revAvg30', 'revAvg7']) cm[k] = numOr(pr.cm[k]) > 0 ? +pr.cm[k] : null;
    let td = null;
    if (pr.td && typeof pr.td === 'object') { td = {}; for (const k of ['trend', 'avg1', 'avg7', 'avg30', 'low', 'trendH', 'avg7H', 'avg30H', 'lowH']) td[k] = numOr(pr.td[k]) > 0 && pr.td[k] < 1e6 ? +pr.td[k] : null;
      td.updated = /^\d{4}-\d{2}-\d{2}$/.test(pr.td.updated) ? pr.td.updated : ''; td.fetched = str(pr.td.fetched, 30); }
    if (cm || tcp || td) out.price = { ...(cm ? { cm } : {}), ...(tcp ? { tcp } : {}), ...(td ? { td } : {}), fetched:str(pr.fetched, 30) || new Date().toISOString() };
  }
  return out;
}
function sanitizeState(st) {
  if (!st || typeof st !== 'object') return null;
  const cards = {}, collections = {}, order = [];
  for (const [k, c] of Object.entries(st.cards || {})) { const x = sanitizeCard(k, c); if (x) cards[k] = x; }
  for (const [id, c] of Object.entries(st.collections || {})) {
    if (!c || typeof c !== 'object' || !/^c_[a-z0-9]{1,30}$/.test(id) || c.id !== id) continue;
    const col = newCollection(str(c.name, 80) || 'Restored collection', { layout:LAYOUTS[c.layout] ? c.layout : undefined, sort:SORTS[c.sort] ? c.sort : undefined,
      setBreaks:!!c.setBreaks, startRight:c.startRight !== false, variantSlots:!!c.variantSlots, patternSlots:!!c.patternSlots });
    col.id = id; col.created = numOr(c.created, Date.now()); col.updated = numOr(c.updated, Date.now());
    col.cardIds = [...new Set((Array.isArray(c.cardIds) ? c.cardIds : []).filter(x => typeof x === 'string' && cards[x]))];
    const copies = c.copies && typeof c.copies === 'object' ? c.copies : Object.fromEntries(Object.keys(c.owned || {}).filter(x => cards[x]).map(x => [x, { any:{ q:1 } }]));   // pre-2.4 backups
    for (const [cid, rec] of Object.entries(copies)) {
      if (!cards[cid] || !rec || typeof rec !== 'object') continue;
      for (const [v, r] of Object.entries(rec)) {
        if (!VARIANTS[v] || !r || typeof r !== 'object') continue;
        const q = Math.max(0, Math.min(999, Math.floor(numOr(r.q, 0))));
        const e = { q }; if (typeof LANGS === 'object' && LANGS[r.l] && r.l !== 'en') e.l = r.l; if (CONDITIONS.includes(r.c)) e.c = r.c; if (r.p > 0 && r.p < 1e6) e.p = +r.p; if (/^\d{4}-\d{2}-\d{2}$/.test(r.d)) e.d = r.d;
        (col.copies[cid] ||= {})[v] = e;
      }
    }
    if (c.targets && typeof c.targets === 'object') { col.targets = {}; for (const [k, v] of Object.entries(c.targets)) if (cards[k] && !BAD_KEYS.has(k) && v > 0 && v < 1e6) col.targets[k] = Math.round(v * 100) / 100; }
    if (c.excluded && typeof c.excluded === 'object') { col.excluded = {}; for (const [d, k] of Object.entries(c.excluded)) if (ID_RE.test(d) && ID_RE.test(k) && !BAD_KEYS.has(d) && cards[d]) col.excluded[d] = k; }
    if (c.completeOpts && typeof c.completeOpts === 'object') col.completeOpts = { mode:['value', 'worth'].includes(c.completeOpts.mode) ? c.completeOpts.mode : 'cheap', jp:!!c.completeOpts.jp };
    if (c.deals && typeof c.deals === 'object') col.deals = { scope:c.deals.scope === 'all' ? 'all' : 'needed', dip:[5, 10, 15, 20, 30].includes(c.deals.dip) ? c.deals.dip : 10,
      min:[0, 0.5, 1, 2, 5, 10].includes(c.deals.min) ? c.deals.min : 1, jp:c.deals.jp !== false, auto:c.deals.auto !== false };
    if (c.watch && typeof c.watch === 'object' && str(c.watch.artist, 80)) col.watch = { artist:str(c.watch.artist, 80), at:numOr(c.watch.at, 0),
      seen:(Array.isArray(c.watch.seen) ? c.watch.seen : []).filter(x => typeof x === 'string' && ID_RE.test(x)).slice(0, 5000) };
    col.history = (Array.isArray(c.history) ? c.history : []).filter(h => h && /^\d{4}-\d{2}-\d{2}$/.test(h.d)).slice(-730).map(h => ({ d:h.d, v:numOr(h.v, 0), n:numOr(h.n, 0), p:numOr(h.p, 0) }));
    collections[id] = col;
  }
  for (const id of (Array.isArray(st.order) ? st.order : [])) if (collections[id] && !order.includes(id)) order.push(id);
  Object.keys(collections).forEach(id => { if (!order.includes(id)) order.push(id); });
  const labelPrices = {};
  for (const [k, v] of Object.entries(st.labelPrices || {})) if (/^[A-Za-z0-9._-]{1,60}\|[a-z]*$/.test(k) && v > 0 && v < 1e5) labelPrices[k] = Math.round(v * 100) / 100;
  const jpReject = {};
  for (const [k, v] of Object.entries(st.jpReject || {})) if (ID_RE.test(k) && !BAD_KEYS.has(k) && Array.isArray(v)) { const ok = v.filter(x => typeof x === 'string' && ID_RE.test(x)).slice(0, 50); if (ok.length) jpReject[k] = ok; }
  return { cards, collections, order, labelPrices, jpReject, ...sanitizeVendor(st, cards), activeId:collections[st.activeId] ? st.activeId : order[0] || null };
}
$('#e-restore-file').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  let incoming;
  try {
    const j = JSON.parse(await file.text());
    incoming = j.app === 'PokeBinderStudio' ? sanitizeState(j.state) : null;
    if (!incoming || (!Object.keys(incoming.collections).length && !Object.keys(incoming.stock).length && !incoming.ledger.length)) throw new Error('not a PokéBinder backup');
  } catch (err) { toast('Restore failed: ' + err.message, 'error'); return; }
  const mode = $('#e-restore-mode').value, nCols = Object.keys(incoming.collections).length;
  if (mode === 'replace') {
    if (!await confirmDlg('Replace everything?', `All current collections will be replaced with the ${nCols} in this backup. Download a backup first if unsure.`, 'Replace')) return;
    S = { ...blankState(), ...incoming, settings:{ ...S.settings } };   // keep this device's settings (incl. API key)
  } else {
    Object.assign(S.cards, incoming.cards);
    // Same collection (same id, e.g. backup from your other device) → union of cards and owned ticks.
    // Different collection → added alongside, renamed if the name clashes.
    for (const id of (incoming.order || Object.keys(incoming.collections))) {
      const c = structuredClone(incoming.collections[id]); if (!c) continue;
      const mine = S.collections[c.id];
      if (mine) {
        const have = new Set(mine.cardIds); c.cardIds.forEach(x => { if (!have.has(x)) mine.cardIds.push(x); });
        mine.copies ||= {};
        for (const [cid, rec] of Object.entries(c.copies)) { const m = mine.copies[cid] ||= {};
          for (const [v, r] of Object.entries(rec)) m[v] = { ...r, ...m[v], q:Math.max(m[v]?.q || 0, r.q || 0) }; }   // union: keep the higher count
        mine.updated = Date.now();
      } else { c.name = uniqueName(c.name); S.collections[c.id] = c; S.order.push(c.id); }
    }
    S.activeId ||= S.order[0];
    S.labelPrices = { ...incoming.labelPrices, ...S.labelPrices };
    for (const [k, v] of Object.entries(incoming.jpReject || {})) S.jpReject = { ...S.jpReject, [k]:[...new Set([...(S.jpReject?.[k] || []), ...v])] };
    mergeVendor(incoming);
  }
  initVendorState();
  await flush(); $('#dlg-export').close(); render(); toast(`Restored ${nCols} collection${nCols === 1 ? '' : 's'}`, 'success');
});

/* ==========================================================================
   PRINT
   ========================================================================== */
function openPrint() {
  if (!active()?.cardIds.length) { toast('Nothing to print yet', 'warn'); return; }
  const fa = filtersActive();
  $('#p-filters').checked = fa; $('#p-filters').disabled = !fa;
  $('#p-filter-desc').textContent = fa ? `(${describeFilters()})` : '(none set)';
  syncPrintOptions(); $('#dlg-print').showModal();
}
function describeFilters() {
  const f = UI.filters, b = [];
  if (f.set !== 'all') b.push(S.cards[active().cardIds.find(id => S.cards[id]?.set_id === f.set)]?.set_name || f.set);
  if (f.status !== 'all') b.push(f.status); if (f.rarity !== 'all') b.push(f.rarity); if (f.text) b.push(`"${f.text}"`);
  return b.join(', ');
}
function syncPrintOptions() {
  const t = $('input[name=p-type]:checked').value;
  $('#p-needed-wrap').classList.toggle('hidden', t === 'guide' || t === 'labels');
  $('#p-filters').closest('label').classList.toggle('hidden', t === 'labels');
  $('#p-go').innerHTML = t === 'labels' ? `${ic('sticker', 'sm')}Set up stickers` : `${ic('printer', 'sm')}Print`;
  $('#p-img-wrap').classList.toggle('hidden', t !== 'placeholders');
  if (t === 'placeholders' && !$('#p-needed').dataset.touched) $('#p-needed').checked = true;
}
$$('input[name=p-type]').forEach(r => r.addEventListener('change', syncPrintOptions));
$('#p-needed').addEventListener('change', e => e.target.dataset.touched = '1');
$('#p-go').addEventListener('click', async () => {
  if ($('input[name=p-type]:checked').value === 'labels') { $('#dlg-print').close(); openLabels(); return; }
  const col = active(), L = UI.layout, type = $('input[name=p-type]:checked').value;
  const useF = $('#p-filters').checked, onlyNeeded = $('#p-needed').checked && type !== 'guide';
  const keep = c => (!useF || matches(c, col)) && (!onlyNeeded || !col.owned[c.id]);
  const root = $('#print-root');
  const own = L.cards.filter(c => col.owned[c.id]).length;
  const head = (title) => `<div class="p-head"><div><h1>${esc(col.name)}</h1><div>${esc(title)}${useF ? ' · filtered: ' + esc(describeFilters()) : ''}</div></div>
    <div class="m">${L.cols * L.rows}-pocket · ${L.pages.length} pages · ${own}/${L.cards.length} owned<br>Printed ${today()}</div></div>`;

  if (type === 'guide') {
    const pages = L.pages.map((p, i) => ({ p, no:i + 1 })).filter(({ p }) => !useF || p.some(c => c && keep(c)));
    root.innerHTML = head('Binder guide') + `<div class="g-pages">${pages.map(({ p, no }) => { const sp = spreadOf(no, col.startRight);
      return `<div class="g-page"><h2>Page ${no}<span>spread ${sp.spread} · ${sp.side} · ${p.filter(c => c && col.owned[c.id]).length}/${p.filter(Boolean).length}</span></h2>
      <div class="g-grid" style="--cols:${L.cols}">${p.map((c, si) => !c ? `<div class="g-cell empty"><span class="n">${si + 1}</span></div>` :
        `<div class="g-cell${col.owned[c.id] ? ' own' : ''}"><span class="s">${col.owned[c.id] ? '✓' : ''}</span><b>${esc(dispName(c))}</b>${esc(c.number)}<br>${esc(c.set_name)}<span class="n">${si + 1}</span></div>`).join('')}</div></div>`; }).join('')}</div>
      <div class="p-foot">Slots are numbered left→right, top→bottom. Shaded = owned.</div>`;
  } else if (type === 'placeholders') {
    const list = L.cards.filter(keep), img = $('#p-img').checked, sheets = [];
    for (let i = 0; i < list.length; i += 9) sheets.push(list.slice(i, i + 9));
    root.innerHTML = sheets.map(sh => `<div class="ph-sheet">${sh.map(c => { const p = L.pos.get(c.id);
      return `<div class="ph"><span class="need">${col.owned[c.id] ? 'OWNED' : 'NEEDED'}</span><div class="t">${esc(dispName(c))}</div>
        <div class="s">${esc(c.set_name)} · <b>${esc(c.number)}</b>${c.rarity ? '<br>' + esc(c.rarity) : ''}</div>
        ${img && safeUrl(c.img_s) ? `<div class="img"><img src="${esc(safeUrl(c.img_l) || safeUrl(c.img_s))}" alt=""></div>` : `<div class="img none">?</div>`}
        <div class="b"><span>${p ? `Page ${p.page} · slot ${p.slot}` : ''}</span><span>${esc(c.release_date || '')}</span></div></div>`; }).join('')}</div>`).join('');
    if (!list.length) root.innerHTML = '<p>No cards to print.</p>';
  } else {
    const list = L.cards.filter(keep), groups = new Map();
    [...list].sort(SORTS.release).forEach(c => { if (!groups.has(c.set_id)) groups.set(c.set_id, []); groups.get(c.set_id).push(c); });
    root.innerHTML = head(onlyNeeded ? 'Want list' : 'Checklist') + `<div class="c-cols">${[...groups.values()].map(g =>
      `<div class="c-set"><h2>${esc(g[0].set_name)}<span>${g.filter(c => col.owned[c.id]).length}/${g.length}</span></h2>${g.sort((a, b) => cmpNum(a.number, b.number)).map(c => { const p = L.pos.get(c.id);
        return `<div class="c-row"><span class="c-box">${col.owned[c.id] ? '✓' : ''}</span><span class="mono">${esc(c.number)}</span><span>${esc(dispName(c))} <span class="r">${esc(c.rarity || '')}</span></span><span class="r">${p ? `p${p.page}·${p.slot}` : ''}${priceOf(c) ? ' · ' + fmtPrice(priceOf(c)) : ''}</span></div>`; }).join('')}</div>`).join('')}</div>
      ${(v => v.priced ? `<div class="p-foot">Value of listed cards ≈ ${GBP.format(v.gbp)} (${v.priced} priced). Price dates ${esc(dateRange(v))}; GBP conversion ${S.fx ? 'ECB ' + esc(S.fx.date) : 'manual rate'}.</div>` : '')(sumValue(list))}`;
  }
  $('#dlg-print').close();
  // wait for images (max 8s) so placeholders don't print blank
  const imgs = $$('img', root);
  if (imgs.length) {
    toast(`Loading ${imgs.length} images for print…`, 'info');
    await Promise.race([Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))), sleep(8000)]);
  }
  window.print();
});
window.addEventListener('afterprint', () => { $('#print-root').innerHTML = ''; });

/* ==========================================================================
   SETTINGS
   ========================================================================== */
async function openSettings() {
  $('#st-psrc').value = S.settings.priceSource || CONFIG.priceSource;
  $('#st-pfig').value = figPref();
  $('#st-theme').value = S.settings.theme || 'system';
  $('#st-where').textContent = location.origin + location.pathname.replace(/index\.html$/, '');
  $('#st-sw').textContent = navigator.serviceWorker?.controller ? 'checking…' : 'none (not installed for offline yet)';
  navigator.serviceWorker?.controller?.postMessage('version');
  $('#st-fx-eur').value = S.settings.fx?.EUR || ''; $('#st-fx-usd').value = S.settings.fx?.USD || '';
  $('#st-fx-status').textContent = S.fx ? `Auto rate: €1 = £${S.fx.eur.toFixed(4)}, $1 = £${S.fx.usd.toFixed(4)} (ECB reference rate for ${S.fx.date}, checked ${new Date(S.fx.fetchedAt).toLocaleString('en-GB')}). An override, if set, wins.` : 'No exchange rate fetched yet.';
  $('#st-key').value = S.settings.apiKey || ''; $('#st-gaps').value = gapSets().join(', '); $('#st-tcgdex').checked = S.settings.tcgdex !== false; $('#st-ver').textContent = 'v' + CONFIG.version;
  $('#dlg-settings').showModal();
  const used = Object.keys(S.cards).length, inUse = new Set(S.order.flatMap(id => S.collections[id].cardIds));
  let est = '';
  try { const e = await navigator.storage?.estimate?.(); if (e) est = ` · ~${(e.usage / 1048576).toFixed(1)} MB used`; } catch {}
  let persisted = false; try { persisted = await navigator.storage?.persisted?.(); } catch {}
  const lb = S.settings.lastBackup ? new Date(S.settings.lastBackup).toLocaleDateString('en-GB') : 'never';
  const lookups = ['tdSetCache', 'jpAlt', 'tcgdexCache', 'tdSetsList'].reduce((n, k) => n + Object.keys(S[k] || {}).length, 0);
  let imgs = ''; try { const k = await (await caches.open('pb-img-v1')).keys(); imgs = ` · ${k.length} card image(s) saved for offline`; } catch { /* no Cache API */ }
  $('#st-usage').innerHTML = `${S.order.length} collection(s) · ${used} cached card(s), ${used - [...inUse].filter(id => S.cards[id]).length} unused · ${lookups} saved lookup(s)${imgs}${est}<br>
    Storage: ${Store.db ? 'IndexedDB' : 'localStorage (fallback)'} · ${persisted ? 'protected from automatic clean-up' : 'may be cleared by the browser if space is low'} · last backup: ${lb}`;
}
$('#st-key').addEventListener('change', e => { S.settings.apiKey = e.target.value.trim(); S.setsCache = null; save(); toast('API key saved', 'success'); });
function applyTheme() { const t = S.settings.theme; if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
$('#st-theme').addEventListener('change', e => { S.settings.theme = e.target.value; save(); applyTheme(); });
$('#st-psrc').addEventListener('change', e => { S.settings.priceSource = e.target.value; save(); render(); });
$('#st-pfig').addEventListener('change', e => { if (PRICE_FIG[e.target.value]) { S.settings.priceFig = e.target.value; save(); render(); toast(`Prices now use the ${PRICE_FIG[e.target.value]}`, 'success'); } });
['EUR','USD'].forEach(cur => $('#st-fx-' + cur.toLowerCase()).addEventListener('change', e => {
  const v = parseFloat(e.target.value); S.settings.fx = { ...S.settings.fx, [cur]:v > 0 ? String(v) : '' }; save(); render();
  toast(v > 0 ? `Using your rate: £${v} per ${cur === 'EUR' ? '€' : '$'}1` : 'Back to the automatic ECB rate', 'success');
}));
$('#st-fx-refresh').addEventListener('click', async () => { await loadFx(true); openSettings(); });
$('#st-tcgdex').addEventListener('change', e => { S.settings.tcgdex = e.target.checked; save(); toast(`TCGdex artist credits ${e.target.checked ? 'on' : 'off'}`, 'success'); });
$('#st-gaps').addEventListener('change', e => { S.settings.uncreditedSets = e.target.value.trim(); S.gapCache = null; save(); $('#st-gaps').value = gapSets().join(', '); toast('Uncredited set list saved', 'success'); });
$('#st-key-show').addEventListener('click', e => { const i = $('#st-key'); i.type = i.type === 'password' ? 'text' : 'password'; e.target.textContent = i.type === 'password' ? 'Show' : 'Hide'; });
$('#st-persist').addEventListener('click', async () => {
  const ok = await navigator.storage?.persist?.().catch(() => false);
  toast(ok ? 'Browser will keep your data' : 'Browser declined — install the app or back up regularly', ok ? 'success' : 'warn'); openSettings();
});
$('#st-prune').addEventListener('click', async () => {
  const n = pruneCaches(true);
  try { await caches?.delete('pb-img-v1'); } catch { /* no Cache API */ }
  await flush(); toast(`Cleared ${n.lookups} saved lookup(s), ${n.cards} unused card(s) and the offline image cache`, 'success'); openSettings();
});
$('#st-update').addEventListener('click', () => checkForUpdate(true));
$('#st-force').addEventListener('click', forceRefresh);
$('#st-reset').addEventListener('click', async () => {
  if (!await confirmDlg('Reset everything?', 'Deletes all collections, owned ticks and cached cards on this device. This cannot be undone.', 'Delete all')) return;
  S = blankState(); await flush(); $('#dlg-settings').close(); render(); toast('All data cleared', 'info');
});


/* ==========================================================================
   SHARE LINKS — the list travels inside the URL fragment (#s=…), which browsers
   never send to a server. Nothing is uploaded; the receiver's page decodes it locally.
   ========================================================================== */
const SHARE_KIND = { needed:'want', spare:'trade' };
function rowsFor(col, status) {
  if (!col) return [];
  const f = { text:'', set:'all', rarity:'all', status };
  return UI.layout.cards.filter(c => matches(c, col, f)).map(c => ({ col, c, own:!!col.owned[c.id], q:entryQty(col, c), sp:entrySpares(col, c) }));
}
const b64u = bytes => { let b = ''; bytes.forEach(x => b += String.fromCharCode(x)); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
async function pipeBytes(bytes, stream, maxOut = Infinity) {
  const rs = new Blob([bytes]).stream().pipeThrough(stream), reader = rs.getReader(), chunks = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > maxOut) { reader.cancel(); throw new Error('share link too large'); } chunks.push(value); }
  const out = new Uint8Array(n); let o = 0; chunks.forEach(c => { out.set(c, o); o += c.length; }); return out;
}
/* Format 2 keeps links short by sending card IDs only, grouped by set — no names, set names or picture paths.
   The page that opens the link looks the details up (its own saved cards first, then the card databases).
     line 1:  kind|collection name|date
     P<set>   then  number[~variant][*qty][=pence][@lang],…   cards known to the Pokémon TCG API (id = set-number)
     T<lang>/<set>  same item list                          cards only TCGdex has (new sets, Japanese…)
     C<id>|name|number|set|variant|qty|pence                custom cards, which no database knows
   Compressed when that's shorter. Formats 0 and 1 (older links) still open. */
const KIND_CODE = { want:'w', trade:'t', list:'l', sale:'s' }, CODE_KIND = { w:'want', t:'trade', l:'list', s:'sale' };
const V_CODE = { holo:'h', reverse:'r', first:'f' }, CODE_V = { h:'holo', r:'reverse', f:'first' };
const clean = s => String(s ?? '').replace(/[|\n\r]/g, ' ').trim();
/* Format 4 (v3.4): the same content as format 2, packed as bytes instead of text — set codes become a number from a
   fixed list, card numbers are stored as the gap from the previous number, prices as whole pence. About 30% shorter.
   SHARE_SETS is frozen: only ever APPEND to it, or links already sent would decode to the wrong sets. */
const SHARE_SETS = '2011bw,2012bw,2014xy,2015xy,2016xy,2017sm,2018sm,2019sm,2021swsh,2022swsh,30th,base1,base2,base3,base4,base5,base6,basep,bog,bp,bw1,bw10,bw11,bw2,bw3,bw4,bw5,bw6,bw7,bw8,bw9,bwp,cel25,cel25c,cel25cc,col1,dc1,det1,dp1,dp2,dp3,dp4,dp5,dp6,dp7,dpp,dv1,ecard1,ecard2,ecard3,ex1,ex10,ex11,ex12,ex13,ex14,ex15,ex16,ex2,ex3,ex4,ex5,ex6,ex7,ex8,ex9,fut20,g1,gym1,gym2,hgss1,hgss2,hgss3,hgss4,hgssp,hsp,lc,mcd11,mcd12,mcd14,mcd15,mcd16,mcd17,mcd18,mcd19,mcd21,mcd22,me01,me02,me02.5,me03,me04,me05,me1,me2,me2pt5,me3,me4,me5,me55,me55c,neo1,neo2,neo3,neo4,np,pgo,pl1,pl2,pl3,pl4,pop1,pop2,pop3,pop4,pop5,pop6,pop7,pop8,pop9,rsv10pt5,ru1,si1,sm1,sm10,sm11,sm115,sm12,sm2,sm3,sm3.5,sm35,sm4,sm5,sm6,sm7,sm7.5,sm75,sm8,sm9,sma,smp,sv01,sv02,sv03,sv03.5,sv04,sv04.5,sv05,sv06,sv06.5,sv07,sv08,sv08.5,sv09,sv1,sv10,sv10.5b,sv10.5w,sv2,sv3,sv3pt5,sv4,sv4pt5,sv5,sv6,sv6pt5,sv7,sv8,sv8pt5,sv9,sve,svp,swsh1,swsh10,swsh10.5,swsh10tg,swsh11,swsh11tg,swsh12,swsh12.5,swsh12.5gg,swsh12pt5,swsh12pt5gg,swsh12tg,swsh2,swsh3,swsh3.5,swsh35,swsh4,swsh4.5,swsh4.5sv,swsh45,swsh45sv,swsh5,swsh6,swsh7,swsh8,swsh9,swsh9tg,swshp,tk-ex-latia,tk-ex-latio,tk-ex-m,tk-ex-p,tk1a,tk1b,tk2a,tk2b,xy0,xy1,xy10,xy11,xy12,xy2,xy3,xy4,xy5,xy6,xy7,xy8,xy9,xyp,zsv10pt5'.split(',');
const SHARE_SET_IX = new Map(SHARE_SETS.map((s, i) => [s, i]));
const TD_LANG_LIST = ['en', 'ja', 'ko', 'zh-tw', 'zh-cn'], DAY0 = Date.UTC(2020, 0, 1);
const LANG_LIST = ['en', 'ja', 'de', 'fr', 'it', 'es', 'pt', 'nl', 'pl', 'ko', 'zh'];   // fixed order for links (same as LANGS in vendor.js, which loads later)
/* Byte layout: head (kind + prices flag), name, date (days since 2020), card count, then per card:
     flags  bit0 new set follows · bit1 extras · bits2-3 printing · bit4 number is text (else a gap from the last number)
     [set]  only when it changes: ref = index*4 + type (0 known set, 1 other set by name, 2 known set on TCGdex, 3 TCGdex other language), then pad
     number gap or text · [extras: qty, language] · [price in pence + 1, when prices are included]
   Custom cards follow, with their names. */
function packShare({ kind, name, prices, groups, customs }) {
  const out = [], uv = n => { n = Math.max(0, Math.floor(n)); while (n > 127) { out.push((n & 127) | 128); n = Math.floor(n / 128); } out.push(n); };
  const sv = s => { const b = new TextEncoder().encode(String(s).slice(0, 120)); uv(b.length); out.push(...b); };
  uv(['want', 'trade', 'list', 'sale'].indexOf(kind) & 3 | (prices ? 4 : 0)); sv(name); uv((Date.now() - DAY0) / 864e5);
  uv(groups.reduce((n, g) => n + g.items.length, 0));
  for (const g of groups) {
    let prev = 0, first = true;
    for (const it of g.items) {
      const numeric = /^\d{1,6}$/.test(it.num) && (g.pad ? it.num.length === g.pad : !/^0\d/.test(it.num)) && +it.num >= prev;
      const pat = { pokeball:4, masterball:8 }[it.v] || 0, extra = it.qty > 1 || it.lang || pat ? 1 : 0;
      uv((first ? 1 : 0) | extra << 1 | ({ holo:1, reverse:2, first:3 }[it.v] || 0) << 2 | (numeric ? 0 : 16));
      if (first) {
        const ix = !g.td || g.lang === 'en' ? SHARE_SET_IX.get(g.set) : undefined;
        if (!g.td) { if (ix != null) uv(ix * 4); else { uv(1); sv(g.set); } }
        else if (ix != null) { uv(ix * 4 + 2); uv(g.pad); }
        else { uv(3); uv(TD_LANG_LIST.indexOf(g.lang)); sv(g.set); uv(g.pad); }
        first = false;
      }
      if (numeric) { uv(+it.num - prev); prev = +it.num; } else sv(it.num);
      if (extra) { uv((it.qty > 1 ? 1 : 0) | (it.lang ? 2 : 0) | pat); if (it.qty > 1) uv(it.qty); if (it.lang) uv(LANG_LIST.indexOf(it.lang)); }
      if (prices) uv(it.pence != null ? it.pence + 1 : 0);
    }
  }
  uv(customs.length);
  for (const x of customs) { sv(x.id); sv(x.name); sv(x.number); sv(x.set_name); uv({ holo:1, reverse:2, first:3, pokeball:4, masterball:5 }[x.v] || 0); uv(x.qty); uv(x.pence != null ? x.pence + 1 : 0); }
  return new Uint8Array(out);
}
function unpackShare(bytes) {
  let p = 0; const uv = () => { let n = 0, mul = 1; for (let i = 0; i < 5; i++) { if (p >= bytes.length) throw new Error('truncated link'); const b = bytes[p++]; n += (b & 127) * mul; if (b < 128) return n; mul *= 128; } throw new Error('bad number'); };
  const sv = () => { const n = uv(); if (n > 120 || p + n > bytes.length) throw new Error('bad text'); const s = new TextDecoder().decode(bytes.subarray(p, p + n)); p += n; return s; };
  const CV = ['', 'holo', 'reverse', 'first', 'pokeball', 'masterball'], head = uv(), kind = ['want', 'trade', 'list', 'sale'][head & 3], prices = !!(head & 4);
  const name = sv(), days = uv(), date = days < 40000 ? new Date(DAY0 + days * 864e5).toISOString().slice(0, 10) : '';
  const items = [], push = (id, extra) => { if (items.length < 1500 && ID_RE.test(id) && !BAD_KEYS.has(id)) items.push({ id, name:'', number:'', set_id:'', set_name:'', rarity:'', img:'', ...extra }); };
  const n = Math.min(uv(), 1500); let set = null, td = false, lang = 'en', pad = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const f = uv(); let v = CV[(f >> 2) & 3];
    if (f & 1) {
      const ref = uv(), type = ref & 3; prev = 0;
      if (type === 0) { set = SHARE_SETS[ref >> 2]; td = false; pad = 0; }
      else if (type === 1) { set = sv(); td = false; pad = 0; }
      else if (type === 2) { set = SHARE_SETS[ref >> 2]; td = true; lang = 'en'; pad = Math.min(uv(), 6); }
      else { td = true; lang = TD_LANG_LIST[uv()]; set = sv(); pad = Math.min(uv(), 6); }
      if (!set || !/^[A-Za-z0-9._-]{1,40}$/.test(set) || (td && !lang)) throw new Error('bad set');
    } else if (!set) throw new Error('unrecognised link');
    let num; if (f & 16) num = sv(); else { prev += uv(); num = pad ? String(prev).padStart(pad, '0') : String(prev); }
    let q = 1, l = '';
    if (f & 2) { const x = uv(); if (x & 4) v = 'pokeball'; else if (x & 8) v = 'masterball'; if (x & 1) q = Math.max(1, Math.min(999, uv())); if (x & 2) l = LANG_LIST[uv()] || ''; }
    const pc = prices ? uv() : 0;
    if (!/^[A-Za-z0-9._]{1,30}$/.test(num)) continue;
    const base = { variant:v, n:q, gbp:pc ? (pc - 1) / 100 : null, lang:LANGS[l] ? l : '', number:num.replace(/^0+(?=\d)/, '') };
    if (td) push(`${lang === 'en' ? '' : lang + '-'}${set}-${num}`, { ...base, set_id:(lang === 'en' ? '' : lang + '-') + set, set_name:set, src:'T', tdLang:lang, tdSet:set, local:num, lang:shareLang(lang) });
    else push(`${set}-${num}`, { ...base, set_id:set, set_name:set, src:'P' });
  }
  const nc = Math.min(uv(), 1500);
  for (let i = 0; i < nc; i++) { const id = sv(), nm = sv(), num = sv(), setName = sv(), v = CV[uv()] || '', q = uv(), pc = uv();
    push(id, { name:str(nm, 120) || '?', number:str(num, 20), set_id:'custom-' + str(setName, 40), set_name:str(setName, 100) || 'Custom', variant:v, n:Math.max(1, Math.min(999, q || 1)), gbp:pc ? (pc - 1) / 100 : null, lang:'', img:'-', done:true }); }
  return { kind, name:str(name, 80) || 'A collection', date, items, pending:items.some(i => !i.done) };
}
async function buildShareUrl(rows, withPrices = true, kind) {
  const f = exportFilters?.() || {};
  kind ||= SHARE_KIND[f.status] || 'list';
  const cols = [...new Set(rows.map(r => r.col.name))], groups = new Map(), customs = [];
  for (const { c, sp, price } of bySet(rows).slice(0, 1500)) {
    const id = c.cardId || c.id, g = !withPrices ? null : price != null ? price : priceOf(c)?.gbp;
    const qty = kind === 'trade' || kind === 'sale' ? sp || 1 : 1, pence = g != null ? Math.round(g * 100) : null, cut = id.lastIndexOf('-');
    const lotLang = S.cards[id]?.lang ? '' : (LANGS[c.lang] && c.lang !== 'en' ? c.lang : '');
    const tail = `${V_CODE[c.variant] ? '~' + V_CODE[c.variant] : ''}${qty > 1 ? '*' + qty : ''}${pence != null ? '=' + pence : ''}${lotLang ? '@' + lotLang : ''}`;
    const card = S.cards[id] || c, tdCut = (card.tdId || '').lastIndexOf('-');
    const tdOwn = card.src === 'tcgdex' && tdCut > 0 && id === (card.lang ? `${card.lang}-${card.tdId}` : card.tdId);
    let key, item;
    if (card.custom || cut < 1 || /[,~*=@|\n]/.test(id)) { customs.push(`C${id}|${clean(c.name)}|${clean(c.number)}|${clean(c.set_name)}|${V_CODE[c.variant] || ''}|${qty}|${pence ?? ''}`); continue; }
    if (tdOwn) { key = `T${card.lang || 'en'}/${card.tdId.slice(0, tdCut)}`; item = card.tdId.slice(tdCut + 1); }
    else { key = `P${id.slice(0, cut)}`; item = id.slice(cut + 1); }
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(item + tail);
  }
  const gl = [...groups].map(([k, items]) => { const td = k[0] === 'T', [lang, set] = td ? k.slice(1).split('/') : [null, k.slice(1)];
    const parsed = items.map(s => { const m = /^([^~*=@]+)(?:~([hrf]))?(?:\*(\d+))?(?:=(\d+))?(?:@([a-z]{2}))?$/.exec(s); return { num:m[1], v:CODE_V[m[2]] || '', qty:+(m[3] || 1), pence:m[4] != null ? +m[4] : null, lang:m[5] || '' }; });
    const pads = parsed.filter(x => /^0\d/.test(x.num)).map(x => x.num.length);
    return { td, lang, set, pad:td && pads.length ? Math.max(...pads) : 0, items:parsed }; });
  const cs = customs.map(line => { const p = line.slice(1).split('|'); return { id:p[0], name:p[1], number:p[2], set_name:p[3], v:CODE_V[p[4]] || '', qty:+p[5] || 1, pence:p[6] !== '' ? +p[6] : null }; });
  const raw = packShare({ kind, name:clean(cols.length === 1 ? cols[0] : 'Several collections'), prices:withPrices, groups:gl, customs:cs });
  let token = '4.' + b64u(raw);
  if ('CompressionStream' in window) { const z = '5.' + b64u(await pipeBytes(raw, new CompressionStream('deflate-raw'))); if (z.length < token.length) token = z; }
  return `${location.origin}${location.pathname.replace(/index\.html$/, '')}#s=${token}`;   // the site serves index.html for its folder
}
async function shareRows(rows, forceKind) {
  if (!rows.length) { toast('Nothing to share with these filters', 'warn'); return; }
  rows = bySet(rows);
  const withPrices = forceKind === 'sale' ? true : withPricesOpt();   // a for-sale list is pointless without prices
  const f = $('#dlg-export').open ? exportFilters() : null;
  const kind = forceKind || (f ? (SHARE_KIND[f.status] || 'list') : (rows.every(r => !r.own) ? 'want' : 'trade'));
  const url = await buildShareUrl(rows, withPrices, kind);
  const title = `${rows[0].col.name} — ${kind === 'want' ? 'want list' : kind === 'trade' ? 'trade list' : kind === 'sale' ? 'cards for sale' : 'card list'} (${rows.length})`;
  if (url.length > 60000) toast('That list makes a very long link — some apps may cut it off. Filter it down if it fails.', 'warn');
  try {
    if (navigator.share) { await navigator.share({ title, url }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Share link copied — paste it into a message', 'success'); }
  catch { prompt('Copy this link:', url); }
}
async function decodeShare(token) {
  if (typeof token !== 'string' || token.length > 400000 || !/^[0-5]\.[A-Za-z0-9_-]+$/.test(token)) throw new Error('invalid link');
  let bytes = unb64u(token.slice(2));
  if (token[0] === '1' || token[0] === '2' || token[0] === '5') {
    if (!('DecompressionStream' in window)) throw new Error('this browser can\'t open compressed links — try Chrome, Edge or Safari 16.4+');
    bytes = await pipeBytes(bytes, new DecompressionStream('deflate-raw'), 4e6);   // guard against decompression bombs
  }
  if (token[0] === '4' || token[0] === '5') return unpackShare(bytes);
  if (token[0] === '2' || token[0] === '3') return decodeShare2(new TextDecoder().decode(bytes));
  const j = JSON.parse(new TextDecoder().decode(bytes));
  if (!j || j.v !== 1 || !Array.isArray(j.a)) throw new Error('unrecognised link');
  const items = [];
  for (const r of j.a.slice(0, 1500)) {
    if (!Array.isArray(r) || !ID_RE.test(r[0]) || BAD_KEYS.has(r[0])) continue;
    items.push({ id:r[0], name:str(r[1], 120) || '?', number:str(r[2], 20), set_id:str(r[3], 40), set_name:str(r[4], 100), variant:VARIANTS[r[5]] ? r[5] : '',
      n:Math.max(1, Math.min(999, Math.floor(numOr(r[6], 1)))), gbp:numOr(r[7]) != null && r[7] >= 0 && r[7] < 1e6 ? r[7] : null, rarity:str(r[8], 60), lang:LANGS[r[9]] ? r[9] : '',
      img:r[10] === '-' ? '-' : typeof r[10] === 'string' && TD_IMG_RE.test(r[10]) && !r[10].includes('..') ? r[10] : '' });
  }
  return { kind:['want','trade','list','sale'].includes(j.k) ? j.k : 'list', name:str(j.n, 80) || 'A collection', date:/^\d{4}-\d{2}-\d{2}$/.test(j.d) ? j.d : '', items };
}
/* Format 2: IDs only. Everything is validated; names for non-custom cards are filled in later by resolveShare(). */
function decodeShare2(text) {
  const lines = text.split('\n'), [k, name, date] = (lines.shift() || '').split('|'), items = [];
  const ITEM = /^([A-Za-z0-9._]{1,30})(?:~([hrf]))?(?:\*(\d{1,3}))?(?:=(\d{1,8}))?(?:@([a-z]{2}))?$/;
  const push = (id, extra) => { if (items.length < 1500 && ID_RE.test(id) && !BAD_KEYS.has(id)) items.push({ id, name:'', number:'', set_id:'', set_name:'', rarity:'', img:'', ...extra }); };
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    if (L[0] === 'C') { const p = L.slice(1).split('|');
      push(p[0], { name:str(p[1], 120) || '?', number:str(p[2], 20), set_id:'custom-' + str(p[3], 40), set_name:str(p[3], 100) || 'Custom', variant:CODE_V[p[4]] || '',
        n:Math.max(1, Math.min(999, parseInt(p[5], 10) || 1)), gbp:/^\d{1,8}$/.test(p[6] || '') ? +p[6] / 100 : null, lang:'', img:'-', done:true }); continue; }
    const mP = /^P([A-Za-z0-9._-]{1,40})$/.exec(L), mT = /^T(en|ja|ko|zh-tw|zh-cn)\/([A-Za-z0-9._-]{1,40})$/.exec(L);
    if (!mP && !mT) continue;
    for (const part of (lines[++i] || '').split(',')) { const m = ITEM.exec(part); if (!m) continue;
      const base = { variant:CODE_V[m[2]] || '', n:Math.max(1, Math.min(999, +(m[3] || 1))), gbp:m[4] != null ? +m[4] / 100 : null, lang:LANGS[m[5]] ? m[5] : '', number:m[1].replace(/^0+(?=\d)/, '') };
      if (mP) push(`${mP[1]}-${m[1]}`, { ...base, set_id:mP[1], set_name:mP[1], src:'P' });
      else push(`${mT[1] === 'en' ? '' : mT[1] + '-'}${mT[2]}-${m[1]}`, { ...base, set_id:(mT[1] === 'en' ? '' : mT[1] + '-') + mT[2], set_name:mT[2], src:'T', tdLang:mT[1], tdSet:mT[2], local:m[1], lang:shareLang(mT[1]) });
    }
  }
  return { kind:CODE_KIND[k] || 'list', name:str(name, 80) || 'A collection', date:/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '', items, pending:items.some(i => !i.done) };
}
/* Fill in names, set names, release dates and pictures: this device's saved cards first, then the card databases. */
async function resolveShare(data) {
  const fill = (i, c) => { i.name = c.name; i.number = c.number || i.number; i.set_name = c.set_name || i.set_name; i.rel = c.release_date || ''; i.rarity = c.rarity || ''; i.url = safeUrl(c.img_s); i.done = true; };
  data.items.forEach(i => { if (!i.done && Object.hasOwn(S.cards, i.id)) fill(i, S.cards[i.id]); });
  // cards from the Pokémon TCG API, 60 ids per request
  const p = data.items.filter(i => !i.done && i.src === 'P');
  for (let n = 0; n < p.length; n += CONFIG.priceBatch) {
    try { const got = new Map((await apiFetchAll('(' + p.slice(n, n + CONFIG.priceBatch).map(i => `id:"${i.id}"`).join(' OR ') + ')')).map(c => [c.id, c]));
      p.slice(n, n + CONFIG.priceBatch).forEach(i => { if (got.has(i.id)) fill(i, got.get(i.id)); }); } catch { break; }
  }
  // TCGdex: one request per set covers every card in it (also the fallback for anything the old API didn't return)
  const bySetKey = new Map();
  for (const i of data.items.filter(x => !x.done)) {
    const cands = i.src === 'T' ? [[i.tdLang, i.tdSet]] : [...(Object.hasOwn(PT_TO_TD, i.set_id) ? PT_TO_TD[i.set_id] : []), i.set_id].map(s => ['en', s]);
    for (const [lang, set] of cands) { const k = `${lang}/${set}`; if (!bySetKey.has(k)) bySetKey.set(k, { lang, set, items:[] }); bySetKey.get(k).items.push(i); }
  }
  await Promise.all([...bySetKey.values()].map(async g => {
    try { const st = await tdSet(g.lang, g.set); if (!st) return;
      for (const i of g.items) { const e = st.m[normNo(i.local || i.number)]; if (i.done || !e) continue;
        fill(i, { name:e.name, number:i.number, set_name:st.name, release_date:st.rel, img_s:e.img ? e.img + '/low.webp' : (i.src === 'P' ? imgForId(i.id) : '') }); } } catch { /* offline: IDs are shown instead */ }
  }));
  data.items.forEach(i => { if (!i.done) { i.name = `Card ${i.number}`; i.unresolved = true; } });
  data.items.sort((x, y) => (x.rel || '9999').localeCompare(y.rel || '9999') || x.set_id.localeCompare(y.set_id) || cmpNum(x.number, y.number));
  data.pending = false;
}
/* Image URLs are derived from the card ID pattern, never taken from the link. */
const shareLang = l => !l || l === 'en' ? '' : l.startsWith('zh') ? 'zh' : l;
/* TCGdex images can't be rebuilt from the card id, so the link carries the asset path ("ja/SV/SV3/118"); '-' = no image. */
const shareImg = c => { const m = /^https:\/\/assets\.tcgdex\.net\/(.+)\/low\.webp$/.exec(c.img_s || ''); return m ? m[1] : c.src === 'tcgdex' || c.lang ? '-' : ''; };
const TD_IMG_RE = /^[A-Za-z0-9._-]{1,12}(\/[A-Za-z0-9._-]{1,40}){2,3}$/;
const shareImgUrl = i => i.url ? i.url : i.img === '-' ? '' : i.img ? `https://assets.tcgdex.net/${i.img}/low.webp` : imgForId(i.id);
const imgForId = id => { const m = /^([a-z0-9.]+)-([A-Za-z0-9]+)$/.exec(id); return m && !id.startsWith('custom-') ? `https://images.pokemontcg.io/${m[1]}/${m[2]}.png` : ''; };
async function openShare(token) {
  let data;
  try { data = await decodeShare(token); }
  catch (e) { toast(`Couldn't open that share link (${e.message}).`, 'error'); history.replaceState(null, '', location.pathname); render(); return; }
  UI.share = data; renderShare(data);
  if (data.pending) {
    try { await resolveShare(data); }
    catch { data.items.forEach(i => { if (!i.done) { i.name = `Card ${i.number}`; i.unresolved = true; } }); data.pending = false; }   // never leave the page stuck on "Loading…"
    if (UI.share === data) renderShare(data);
  }
}
function renderShare(data) {
  document.body.classList.add('sharing');
  ['.appbar', '#main', '.bottom-nav'].forEach(sel => $(sel).classList.add('hidden'));
  initVendorState(); S.order.forEach(cid => syncOwned(S.collections[cid]));
  const wants = data.kind === 'want', hasCols = S.order.length > 0;
  const mine = data.items.map(i => { if (i.id.startsWith('custom-')) return {};
    if (wants) { const g = shareGive(i); return { ok:!!g, tag:g ? (g.lot ? `In your stock ×${g.n}` : `You have ${g.n} spare`) : '' }; }
    const h = S.cards[i.id] ? holdingsOf(i.id) : null, need = S.collections[h ? autoDest(i.id, i.variant || primaryVariant(S.cards[i.id])) : ''];
    return { ok:hasCols && !i.unresolved, need:!!need, tag:need ? `You need this · ${need.name}` : h?.own.length ? 'You own this' : '' }; });
  const hits = mine.map((m, k) => (wants ? m.ok : m.need) ? k : -1).filter(k => k >= 0);
  if (!data.pending && UI.sharePickFor !== data) { UI.sharePickFor = data; UI.sharePick = new Set(hits); UI.shareAll = !hits.length; }   // start with the useful cards ticked, and only them showing
  const pick = data.pending ? new Set() : UI.sharePick, all = data.pending || UI.shareAll, act = hasCols && !data.pending && mine.some(m => m.ok);
  const title = data.kind === 'want' ? 'Want list' : data.kind === 'trade' ? 'Trade list' : data.kind === 'sale' ? 'Cards for sale' : 'Card list';
  const total = data.items.reduce((n, i) => n + (i.gbp || 0) * i.n, 0), priced = data.items.some(i => i.gbp != null);
  const groups = new Map(); data.items.forEach((i, k) => { i.k = k; if (!groups.has(i.set_id)) groups.set(i.set_id, []); groups.get(i.set_id).push(i); });
  const label = i => (i.name || `${i.set_id} ${i.number}`) + (i.variant && i.variant !== 'normal' ? ` (${VARIANTS[i.variant]})` : '') + (i.lang && i.lang !== 'en' ? ` · ${LANGS[i.lang]}` : '');
  UI.shareText = `${data.name} — ${title}${data.date ? ` (${data.date})` : ''}\n` + [...groups.values()].map(g => `\n${g[0].set_name}\n` + g.map(i => `  ${i.n > 1 ? i.n + '× ' : ''}${i.number.padEnd(7)} ${label(i)}${i.gbp != null ? ' · ' + GBP.format(i.gbp) : ''}`).join('\n')).join('\n') + '\n';
  $('#share-view').innerHTML = `
    <div class="share-head"><span class="small muted">${ic('link', 'sm')} Shared from PokéBinder Studio</span>
      <h2>${esc(data.name)} — ${title}</h2>
      <span class="muted">${data.items.length} card${data.items.length === 1 ? '' : 's'}${data.date ? ` · shared ${esc(data.date)}` : ''}${priced ? ` · approx. <b class="price">${GBP.format(total)}</b> at the sender's prices` : ''}</span>
      ${data.pending ? `<p class="small muted" role="status" style="margin:6px 0 0">Loading card names and pictures…</p>` : data.items.some(i => i.unresolved) ? `<p class="small muted" role="status" style="margin:6px 0 0">${data.items.filter(i => i.unresolved).length} card(s) couldn't be looked up (offline, or not in the card databases yet), so only their set and number are shown.</p>` : ''}
      <div class="row" style="margin-top:8px"><button class="btn sm" data-act="copy-share">${ic('copy', 'sm')}Copy as text</button><button class="btn sm${act ? '' : ' primary'}" data-act="close-share">${hasCols ? 'Back to my collection' : 'Start my own collection'}</button></div>
    </div>
    ${act ? `<div class="tabs share-tabs" role="tablist" aria-label="Cards shown"><button role="tab" data-act="share-filter" data-all="0" aria-selected="${!all}"${hits.length ? '' : ' disabled'}>${wants ? 'You can offer' : 'You need'} <span class="cnt">${hits.length}</span></button><button role="tab" data-act="share-filter" data-all="1" aria-selected="${all}">All cards <span class="cnt">${data.items.length}</span></button></div>` : ''}
    ${[...groups.values()].map(g => { const show = g.filter(i => all || hits.includes(i.k)); return !show.length ? '' : `<section class="share-set"><h3>${esc(g[0].set_name)}</h3>${show.map(i => { const m = mine[i.k], img = shareImgUrl(i), box = act && m.ok;
      return `<${box ? 'label' : 'div'} class="share-row${act ? ' pickable' : ''}">${act ? (box ? `<input type="checkbox" data-sharepick="${i.k}"${pick.has(i.k) ? ' checked' : ''} aria-label="${esc(label(i))}">` : '<span></span>') : ''}${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : '<span class="ph"></span>'}
        <div><b>${esc(label(i))}</b><div class="small muted">${esc(i.number)} · ${esc(i.set_name)}${i.rarity ? ' · ' + esc(i.rarity) : ''}</div>${m.tag ? `<span class="htags"><span class="htag ${wants ? 'stock' : m.need ? 'need' : 'own'}">${esc(m.tag)}</span></span>` : ''}</div>
        <div style="text-align:right">${i.n > 1 ? `<div class="small">×${i.n}</div>` : ''}${i.gbp != null ? `<div class="price">${GBP.format(i.gbp)}</div>` : ''}</div></${box ? 'label' : 'div'}>`; }).join('')}</section>`; }).join('')}
    <p class="small muted">Prices are what the sender's app showed on ${esc(data.date || 'the day they shared')} (in GBP). Fan-made tool, not affiliated with The Pokémon Company.</p>
    ${act ? '<div class="share-bar" id="share-bar"></div>' : ''}`;
  if (act) shareBar();
  $('#share-view').classList.remove('hidden');
  if (data.pending || !data.scrolled) { window.scrollTo({ top:0 }); data.scrolled = true; }
}
function shareBar() {
  const d = UI.share, el = $('#share-bar'); if (!d || !el) return;
  const p = d.items.filter(i => UI.sharePick.has(i.k)), n = p.length, sum = p.reduce((s, i) => s + (i.gbp || 0), 0);
  el.innerHTML = `<span class="small"><b>${n} ticked</b>${sum ? `<br><span class="muted">≈ ${GBP.format(sum)}</span>` : ''}</span><span class="row" style="flex-wrap:nowrap">${d.kind === 'sale' ? `<button class="btn" data-act="share-use" data-to="buy"${n ? '' : ' disabled'}>Buy</button>` : ''}<button class="btn primary" data-act="share-use" data-to="trade"${n ? '' : ' disabled'}>${ic('swap', 'sm')}${d.kind === 'want' ? 'Offer in a trade' : 'Start a trade'}</button></span>`;
}
document.addEventListener('change', e => { const k = e.target.dataset?.sharepick; if (k == null || !UI.sharePick) return; e.target.checked ? UI.sharePick.add(+k) : UI.sharePick.delete(+k); shareBar(); });
function closeShare() {
  document.body.classList.remove('sharing');
  UI.share = null; history.replaceState(null, '', location.pathname);
  $('#share-view').classList.add('hidden'); $('#share-view').innerHTML = '';
  ['.appbar', '#main', '.bottom-nav'].forEach(sel => $(sel).classList.remove('hidden'));
  render();
}

/* ==========================================================================
   PRICE STICKERS — A4 label sheets (AirPrint) or images for Bluetooth label printers.
   iPhones can't talk to Bluetooth printers from a web app, so thermal output is images
   you share into the printer's own app.
   ========================================================================== */
const LBL_DEFAULTS = { src:'stock', copies:'copy', pct:100, round:0, min:0, stall:'', logo:'', fmt:'sheet', tpl:'L7160', start:1, dx:0, dy:0, size:'50x30', w:50, h:30 };
const L = () => { if (!S.settings.labels?.fmt) S.settings.labels = { ...LBL_DEFAULTS, ...S.settings.labels }; return S.settings.labels; };   // one stable object
UI.labels = { items:[], logoImg:null };
const lblKey = it => it.lotId ? `lot:${it.lotId}` : `${it.id}|${it.v || ''}`;
function labelSource(src) {
  const col = active(); if (!col && src !== 'stock' && src !== 'give') return [];
  const out = [];
  if (src === 'stock' || src === 'changed') Object.values(S.stock).filter(l => src === 'stock' || stickerOutOfDate(l)).forEach(l => out.push({ id:l.cardId, v:l.v, n:l.q, lotId:l.id, lang:langOf(l) }));
  else if (src === 'give') S.vendor.give.forEach(t => out.push({ id:t.id, v:t.v, n:t.q }));
  else if (src === 'filter') UI.layout.cards.filter(e => matches(e, col)).forEach(e => out.push({ id:e.cardId, v:e.variant || primaryVariant(S.cards[e.cardId] || e, col), n:1 }));
  else for (const id of col.cardIds) { const c = S.cards[id]; if (!c) continue; const by = {};
    for (const sp of sparesOf(col, c)) { const v = sp.v === 'any' ? primaryVariant(c, col) : sp.v; by[v] = (by[v] || 0) + sp.n; }
    Object.entries(by).forEach(([v, n]) => out.push({ id, v, n })); }
  return out.filter(it => S.cards[it.id]);
}
function rulePrice(it) {
  const o = L(), g = priceOf(S.cards[it.id], it.v)?.gbp;
  if (g == null) return null;
  const jp = it.lang === 'ja' && !S.cards[it.id]?.lang ? bestJp(S.cards[it.id], it.v) : null;   // a Japanese copy: its Japanese print's own price
  const m = jp ? jp.pi.gbp : g * (typeof langFactor === 'function' && !S.cards[it.id]?.lang ? langFactor(it.lang) : 1);   // no language % on a card whose price is already for that language
  let x = m * (+o.pct || 100) / 100;
  const step = +o.round;
  if (step === 99) x = Math.max(0.99, Math.ceil(x) - 0.01);
  else if (step > 0) x = Math.max(step, Math.round(x / step) * step);
  if (+o.min > 0) x = Math.max(x, +o.min);
  return Math.round(x * 100) / 100;
}
const labelPrice = it => { if (it.lotId && S.stock[it.lotId]) return lotAsk(S.stock[it.lotId]); const ov = S.labelPrices?.[lblKey(it)]; return ov > 0 ? ov : rulePrice(it); };
const itemOverride = it => it.lotId ? S.stock[it.lotId]?.price : S.labelPrices?.[lblKey(it)];
function openLabels(src) {
  const o = L(); if (src) o.src = src;
  if (!active() && o.src !== 'stock') o.src = 'stock';
  $('#lb-src').value = o.src; $('#lb-copies').value = o.copies; $('#lb-pct').value = o.pct == 100 ? '' : o.pct; $('#lb-round').value = String(o.round);
  $('#lb-min').value = o.min || ''; $('#lb-stall').value = o.stall; $('#lb-start').value = o.start > 1 ? o.start : ''; $('#lb-dx').value = o.dx || ''; $('#lb-dy').value = o.dy || '';
  $('#lb-tpl').innerHTML = Object.entries(CONFIG.labelSheets).map(([k, t]) => `<option value="${k}"${k === o.tpl ? ' selected' : ''}>${esc(t.name)}</option>`).join('');
  $('#lb-size').innerHTML = Object.entries(CONFIG.thermalSizes).map(([k, t]) => `<option value="${k}"${k === o.size ? ' selected' : ''}>${esc(t)}</option>`).join('');
  $$('input[name=lb-fmt]').forEach(x => x.checked = x.value === o.fmt);
  loadLogo().then(() => { buildLabelItems(); syncLabelForm(); });
  $('#dlg-labels').showModal();
}
function buildLabelItems() {
  const o = L(), prev = new Map(UI.labels.items.map(it => [lblKey(it), it.on]));
  UI.labels.items = labelSource(o.src).map(it => ({ ...it, n:o.copies === 'one' ? 1 : it.n, on:prev.get(lblKey(it)) ?? true }));
  renderLabelRows();
}
function renderLabelRows() {
  const items = UI.labels.items;
  $('#lb-rows').innerHTML = items.length ? items.map((it, i) => { const c = S.cards[it.id], rp = rulePrice(it), ov = S.labelPrices?.[lblKey(it)], m = priceOf(c, it.v)?.gbp;
    const ovv = itemOverride(it);
    return `<label class="lb-row"><input type="checkbox" data-i="${i}"${it.on ? ' checked' : ''} aria-label="Include ${esc(c.name)}">
      <span class="t"><b>${esc(c.name)}${it.n > 1 ? ` <span class="muted">×${it.n}</span>` : ''}</b><span>${VARIANTS[it.v] && it.v !== 'normal' ? esc(VARIANTS[it.v]) + ' · ' : ''}${it.lang && it.lang !== 'en' ? esc(LANGS[it.lang]) + ' · ' : ''}${esc(c.set_name)} ${esc(c.number)}</span></span>
      <span class="small muted num" title="Market price">${m != null ? GBP.format(m) : 'no price'}</span>
      <input class="inp mono" data-p="${i}" inputmode="decimal" aria-label="Sticker price for ${esc(c.name)}" placeholder="${rp != null ? rp.toFixed(2) : 'set £'}" value="${ovv > 0 ? ovv.toFixed(2) : ''}"></label>`; }).join('')
    : `<p class="small muted" style="margin:8px">${L().src === 'stock' ? 'Your stock is empty. Add cards in Vendor → Stock, or move spares in from a collection.' : L().src === 'spare' ? 'No spares yet. Set quantities above 1 in a card’s details (the ⓘ on a pocket), or choose another source above.' : L().src === 'give' ? 'The trade calculator’s "You give" list is empty.' : 'No cards match the current filters.'}</p>`;
  updateLabelCount();
}
function selectedStickers() {
  const out = [];
  for (const it of UI.labels.items) { if (!it.on) continue; const p = labelPrice(it); for (let k = 0; k < it.n; k++) out.push({ ...it, price:p }); }
  return out;
}
function updateLabelCount() {
  const st = selectedStickers(), unpriced = st.filter(x => x.price == null).length;
  $('#lb-count').textContent = `${st.length} sticker${st.length === 1 ? '' : 's'}${unpriced ? ` · ${unpriced} without a price (type one in)` : ''}`;
  $('#lb-go').disabled = !st.length;
  clearTimeout(UI.labels.pt); UI.labels.pt = setTimeout(renderLabelPreview, 120);
}
function labelDims() {
  const o = L();
  if (o.fmt === 'sheet') { const t = CONFIG.labelSheets[o.tpl] || CONFIG.labelSheets.L7160; return { w:t.w, h:t.h }; }
  if (o.size !== 'custom') { const [w, h] = o.size.split('x').map(Number); return { w, h }; }
  return { w:Math.min(150, Math.max(15, +o.w || 50)), h:Math.min(150, Math.max(10, +o.h || 30)) };
}
function syncLabelForm() {
  const o = L(), sheet = o.fmt === 'sheet';
  $('#lb-sheet-opts').classList.toggle('hidden', !sheet); $('#lb-thermal-opts').classList.toggle('hidden', sheet);
  $('#lb-w').closest('.row').classList.toggle('hidden', o.size !== 'custom');
  $('#lb-w').value = o.w; $('#lb-h').value = o.h;
  $('#lb-logo-img').classList.toggle('hidden', !o.logo); $('#lb-logo-rm').classList.toggle('hidden', !o.logo); if (o.logo) $('#lb-logo-img').src = o.logo;
  const t = CONFIG.labelSheets[o.tpl];
  $('#lb-tip').textContent = sheet ? `${t.cols * t.rows} stickers per A4 sheet. In the print dialog choose A4 and 100% scale (not "fit"). Do a test on plain paper first and hold it against a sheet — use the nudge boxes to line it up.`
    : 'Tap Share images and choose "Save Images" to put them in Photos, then open your printer’s app (e.g. NIIMBOT or Phomemo), choose the image option and print. Match the label size in both apps.';
  $('#lb-go').innerHTML = sheet ? `${ic('printer', 'sm')}Print` : `${ic('share', 'sm')}Share images`;
  $('#lb-dl').classList.toggle('hidden', sheet);
  updateLabelCount();
}
async function loadLogo() {
  const src = L().logo; UI.labels.logoImg = null; if (!src) return;
  const img = new Image(); img.src = src; try { await img.decode(); UI.labels.logoImg = img; } catch {}
}
/* Draw one sticker. Black on white only, so it prints cleanly on thermal and laser alike. */
function drawLabel(it, wmm, hmm, ppm) {
  const W = Math.round(wmm * ppm), H = Math.round(hmm * ppm), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), c = S.cards[it.id], o = L(), F = 'system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
  const pad = Math.max(2, Math.round(Math.min(W, H) * 0.075)), inner = W - pad * 2;
  const fit = (text, weight, size, maxW, minSize) => { let fs = size; g.font = `${weight} ${fs}px ${F}`; while (g.measureText(text).width > maxW && fs > minSize) { fs -= Math.max(1, fs * 0.05); g.font = `${weight} ${fs}px ${F}`; }
    let t = text; while (g.measureText(t).width > maxW && t.length > 1) t = t.slice(0, -2) + '…'; return { t, fs }; };
  let y = pad;
  // header: logo + stall name
  const logo = UI.labels.logoImg, hasHead = logo || o.stall, headH = H * 0.19;
  if (hasHead) {
    let x = pad;
    if (logo) { const sc = Math.min(headH / logo.naturalHeight, (W * 0.4) / logo.naturalWidth); const lw = logo.naturalWidth * sc, lh = logo.naturalHeight * sc;
      g.drawImage(logo, x, y + (headH - lh) / 2, lw, lh); x += lw + pad * 0.6; }
    if (o.stall) { const f = fit(o.stall, 650, headH * 0.7, W - x - pad, headH * 0.4); g.fillText(f.t, x, y + headH * 0.5 + f.fs * 0.36); }
    y += headH + pad * 0.5;
    g.fillRect(pad, y - pad * 0.3, inner, Math.max(1, H * 0.008));
  }
  // card name
  const nameMax = hasHead ? H * 0.17 : H * 0.22;
  const nm = fit(c.name, 800, nameMax, inner, H * 0.1);
  y += nm.fs * 0.95; g.fillText(nm.t, pad, y);
  // printing tag + set / number
  const subFs = H * (hasHead ? 0.1 : 0.115); y += subFs * 1.35; let x = pad;
  if (it.v && it.v !== 'normal' && VARIANTS[it.v]) {
    g.font = `800 ${subFs * 0.85}px ${F}`; const tag = VARIANTS[it.v].toUpperCase(), tw = g.measureText(tag).width + subFs * 0.7;
    g.fillRect(x, y - subFs * 0.92, tw, subFs * 1.18); g.fillStyle = '#fff'; g.fillText(tag, x + subFs * 0.35, y - subFs * 0.06); g.fillStyle = '#000'; x += tw + subFs * 0.4;
  }
  if (it.lang && it.lang !== 'en' && LSHORT[it.lang]) {
    g.font = `800 ${subFs * 0.85}px ${F}`; const tag = LSHORT[it.lang], tw = g.measureText(tag).width + subFs * 0.7;
    g.lineWidth = Math.max(1, subFs * 0.12); g.strokeRect(x, y - subFs * 0.92, tw, subFs * 1.18); g.fillText(tag, x + subFs * 0.35, y - subFs * 0.06); x += tw + subFs * 0.4;
  }
  const code = (S.setsCache?.data || []).find(st => st.id === c.set_id)?.ptcgoCode;
  const setTxt = `${code || c.set_name} · ${c.number}${c.rarity && !code ? '' : ''}`;
  const sf = fit(setTxt, 500, subFs, W - x - pad, subFs * 0.7); g.fillText(sf.t, x, y);
  // price — big, bottom right
  const priceTxt = it.price != null ? GBP.format(it.price) : '£';
  const pf = fit(priceTxt, 850, Math.min(H - y - pad, H * 0.34), inner, H * 0.14);
  g.textAlign = 'right'; g.fillText(pf.t, W - pad, H - pad); g.textAlign = 'left';
  if (o.stall || logo) {} // header already drawn
  return cv;
}
function renderLabelPreview() {
  const st = selectedStickers(), box = $('#lb-preview'); if (!box) return;
  const { w, h } = labelDims(), seen = new Set(), pick = [];
  for (const s of st) { const k = lblKey(s); if (!seen.has(k)) { seen.add(k); pick.push(s); } if (pick.length === 3) break; }
  box.innerHTML = '';
  pick.forEach(s => { const cv = drawLabel(s, w, h, 8); const img = new Image(); img.src = cv.toDataURL('image/png'); img.style.width = Math.min(260, w * 4) + 'px'; img.alt = 'Sticker preview'; box.append(img); });
  if (!pick.length) box.innerHTML = '<span class="small muted">Tick some cards to see a preview.</span>';
  box.insertAdjacentHTML('beforeend', `<span class="small muted">${w} × ${h} mm</span>`);
}
async function printLabelSheet() {
  const o = L(), t = CONFIG.labelSheets[o.tpl], per = t.cols * t.rows, st = selectedStickers();
  if (!st.length) return;
  const ppm = 300 / 25.4, cache = new Map(), start = Math.max(1, Math.min(per, Math.floor(+o.start || 1))) - 1;
  const url = s => { const k = lblKey(s) + '|' + s.price; if (!cache.has(k)) cache.set(k, drawLabel(s, t.w, t.h, ppm).toDataURL('image/png')); return cache.get(k); };
  let html = '', slot = start, page = '';
  for (const s of st) {
    if (slot === per) { html += `<div class="lbl-page">${page}</div>`; page = ''; slot = 0; }
    const col = slot % t.cols, row = Math.floor(slot / t.cols);
    page += `<img src="${url(s)}" alt="" style="left:${(t.left + col * t.px + (+o.dx || 0)).toFixed(2)}mm;top:${(t.top + row * t.py + (+o.dy || 0)).toFixed(2)}mm;width:${t.w}mm;height:${t.h}mm">`;
    slot++;
  }
  html += `<div class="lbl-page">${page}</div>`;
  $('#print-root').innerHTML = html;
  const ps = document.createElement('style'); ps.id = 'lbl-page-style'; ps.textContent = '@page{size:A4;margin:0}'; document.head.append(ps);
  $('#dlg-labels').close();
  await Promise.all($$('#print-root img').map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  const sheets = Math.ceil((start + st.length) / per);
  toast(`Printing ${st.length} sticker${st.length === 1 ? '' : 's'} on ${sheets} sheet${sheets === 1 ? '' : 's'} — choose A4, 100% scale`, 'info');
  window.print();
  const next = (start + st.length) % per; o.start = next + 1; save();   // continue on the part-used sheet next time
}
async function thermalFiles() {
  const st = selectedStickers(), { w, h } = labelDims(), ppm = CONFIG.thermalDpi / 25.4, files = [], cache = new Map();
  let i = 0;
  for (const s of st) {
    const k = lblKey(s) + '|' + s.price;
    if (!cache.has(k)) cache.set(k, await new Promise(res => drawLabel(s, w, h, ppm).toBlob(res, 'image/png')));
    const c = S.cards[s.id], name = `${String(++i).padStart(3, '0')}_${fileSafe(c.name)}_${fileSafe(c.number)}${s.v && s.v !== 'normal' ? '_' + s.v : ''}.png`;
    files.push(new File([cache.get(k)], name, { type:'image/png' }));
  }
  return files;
}
async function shareThermal(downloadOnly) {
  const files = await thermalFiles(); if (!files.length) return;
  if (!downloadOnly && navigator.canShare?.({ files })) {
    try { await navigator.share({ files, title:'Price stickers' }); toast(`Shared ${files.length} sticker image${files.length === 1 ? '' : 's'}`, 'success'); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  for (const f of files) { download(f.name, f, 'image/png'); await sleep(250); }
  toast(`Downloaded ${files.length} sticker image${files.length === 1 ? '' : 's'}`, 'success');
}
// ---- wiring ----
const lblSet = (k, v) => { L()[k] = v; save(); };
$('#lb-src').addEventListener('change', e => { lblSet('src', e.target.value); buildLabelItems(); });
$('#lb-copies').addEventListener('change', e => { lblSet('copies', e.target.value); buildLabelItems(); });
$('#lb-pct').addEventListener('change', e => { const v = parseFloat(e.target.value); lblSet('pct', v > 0 && v <= 1000 ? v : 100); renderLabelRows(); });
$('#lb-round').addEventListener('change', e => { lblSet('round', +e.target.value || 0); renderLabelRows(); });
$('#lb-min').addEventListener('change', e => { const v = parseFloat(e.target.value.replace(/[£\s]/g, '')); lblSet('min', v > 0 && v < 1e5 ? v : 0); renderLabelRows(); });
$('#lb-stall').addEventListener('input', e => { lblSet('stall', e.target.value.slice(0, 40)); updateLabelCount(); });
['start','dx','dy'].forEach(k => $('#lb-' + k).addEventListener('change', e => { const v = parseFloat(e.target.value); lblSet(k, Number.isFinite(v) ? Math.max(-20, Math.min(k === 'start' ? 65 : 20, v)) : (k === 'start' ? 1 : 0)); }));
$('#lb-tpl').addEventListener('change', e => { if (CONFIG.labelSheets[e.target.value]) { lblSet('tpl', e.target.value); lblSet('start', 1); $('#lb-start').value = ''; syncLabelForm(); } });
$('#lb-size').addEventListener('change', e => { if (CONFIG.thermalSizes[e.target.value]) { lblSet('size', e.target.value); syncLabelForm(); } });
['w','h'].forEach(k => $('#lb-' + k).addEventListener('change', e => { const v = parseFloat(e.target.value); if (v > 0) { lblSet(k, v); updateLabelCount(); } }));
$$('input[name=lb-fmt]').forEach(x => x.addEventListener('change', () => { lblSet('fmt', x.value); syncLabelForm(); }));
$('#lb-rows').addEventListener('change', e => {
  const i = e.target.dataset.i, p = e.target.dataset.p;
  if (i != null) { UI.labels.items[+i].on = e.target.checked; updateLabelCount(); }
  if (p != null) { const it = UI.labels.items[+p], v = parseFloat(e.target.value.replace(/[£,\s]/g, '')); S.labelPrices ||= {};
    const val = v > 0 && v < 1e5 ? Math.round(v * 100) / 100 : null;
    if (it.lotId && S.stock[it.lotId]) S.stock[it.lotId].price = val;   // stock: the sticker price IS the asking price
    else if (val) S.labelPrices[lblKey(it)] = val; else delete S.labelPrices[lblKey(it)];
    save(); renderLabelRows(); }
});
$('#lb-all').addEventListener('click', () => { UI.labels.items.forEach(it => it.on = true); renderLabelRows(); });
$('#lb-none').addEventListener('click', () => { UI.labels.items.forEach(it => it.on = false); renderLabelRows(); });
$('#lb-reset').addEventListener('click', () => { const n = Object.keys(S.labelPrices || {}).length; S.labelPrices = {}; save(); renderLabelRows(); toast(n ? `Cleared ${n} price override${n === 1 ? '' : 's'}` : 'No overrides to clear', 'success'); });
$('#lb-logo').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 8e6) { toast('Choose a PNG, JPEG or WebP image under 8 MB', 'error'); return; }
  try {   // re-encode through a canvas: strips metadata and anything that isn't pixels, and keeps it small
    const bmp = await createImageBitmap(f), sc = Math.min(1, 480 / bmp.width, 200 / bmp.height);
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * sc)); cv.height = Math.max(1, Math.round(bmp.height * sc));
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
    // black & white with a contrast boost, done once here so every printer gets the same crisp logo
    const px = g.getImageData(0, 0, cv.width, cv.height), d = px.data;
    for (let i = 0; i < d.length; i += 4) { const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; const v = Math.max(0, Math.min(255, (l - 128) * 1.4 + 128)); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    g.putImageData(px, 0, 0);
    lblSet('logo', cv.toDataURL('image/png')); await loadLogo(); syncLabelForm(); toast('Logo saved', 'success');
  } catch { toast('Couldn’t read that image', 'error'); }
});
$('#lb-logo-rm').addEventListener('click', async () => { lblSet('logo', ''); await loadLogo(); syncLabelForm(); });
/* Remember what each stock sticker says, so the app can tell you when the price has since moved. */
function markPrinted() { const d = today(); for (const s of selectedStickers()) { const l = s.lotId && S.stock[s.lotId]; if (l && s.price != null) { l.printed = s.price; l.printedAt = d; } } save(); }
$('#lb-go').addEventListener('click', () => { markPrinted(); L().fmt === 'sheet' ? printLabelSheet() : shareThermal(false); });
$('#lb-dl').addEventListener('click', () => { markPrinted(); shareThermal(true); });
window.addEventListener('afterprint', () => document.getElementById('lbl-page-style')?.remove());

/* ==========================================================================
   TOASTS
   ========================================================================== */
function toast(msg, type = 'info', action) {
  const el = document.createElement('div'); el.className = `toast ${type}`; el.setAttribute('role', 'status');
  el.innerHTML = `<span>${esc(msg)}</span>`;
  if (action) { const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = action.label; b.onclick = () => { action.fn(); el.remove(); }; el.append(b); }
  $('#toasts').append(el);
  setTimeout(() => el.remove(), action ? CONFIG.undoMs : 3500);
}

/* ==========================================================================
   GLOBAL EVENT WIRING (delegated — no inline handlers, no IDs in JS strings)
   ========================================================================== */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act],[data-view],[data-close],[data-vact]'); if (!t) return;
  if (t.closest('#dlg-menu') && t.dataset.act) $('#dlg-menu').close();
  if (t.hasAttribute('data-close')) { t.closest('dialog').close(); return; }
  if (t.dataset.view) { const v = t.dataset.view; withTransition(() => { UI.view = S.settings.view = v; save(); render(); window.scrollTo({ top:0 }); }); return; }
  if (t.dataset.vact) { vendorAction(t, e); return; }
  const id = t.closest('[data-id]')?.dataset.id;
  switch (t.dataset.act) {
    case 'toggle': toggleOwned(id); break;
    case 'info': e.stopPropagation(); openInfo(id); break;
    case 'new-col': openColDialog('new'); break;
    case 'edit-col': openColDialog('edit'); break;
    case 'add-cards': if (UI.view === 'vendor') { initVendorState(); S.vendor.vtab = 'stock'; S.vendor.adding = true; vSave(); document.querySelector('form[data-find=add] input')?.focus(); } else openAdd(); break;
    case 'menu': $('#dlg-menu').showModal(); break;
    case 'goto-summary': withTransition(() => { UI.view = S.settings.view = 'sets'; setOvTab('summary'); render(); }); window.scrollTo({ top:0 }); break;
    case 'filters': UI.filtersOpen = !UI.filtersOpen; toolbarMode(); break;
    case 'open-link': $('#lk-in').value = ''; $('#lk-err').textContent = ''; $('#dlg-link').showModal(); break;
    case 'flip': flipTo(+t.dataset.d); break;
    case 'binder-mode': S.settings.binderMode = binderMode() === 'flip' ? 'scroll' : 'flip'; save(); renderView(); break;
    case 'custom-card': openCustom(); break;
    case 'export': openExport(); break;
    case 'print': openPrint(); break;
    case 'settings': openSettings(); break;
    case 'clear-filters': UI.filters = { text:'', set:'all', status:'all', rarity:'all' }; render(); break;
    case 'goto-set': UI.filters.set = t.dataset.set; UI.view = 'list'; render(); break;
    case 'refresh-prices': refreshPrices(); break;
    case 'match-custom': matchCustom(); break;
    case 'deals-scan': scanDeals(); break;
    case 'shop-worth': { const col = active(); if (col) { col.completeOpts = { ...completeOpts(col), mode:'worth' }; save(); renderView(); toast('Showing most card value for your budget', 'success'); } break; }
    case 'cal-save': saveCal(t.closest('.cal')); break;
    case 'cal-del': { const k = +t.dataset.i, snap = snapshot(); if (Array.isArray(S.settings.cmCal) && S.settings.cmCal[k]) { S.settings.cmCal.splice(k, 1); UI.calOpen = true; save(); renderView(); undoable('Check removed', snap); } break; }
    case 'ovtab': withTransition(() => { setOvTab(t.dataset.tab); renderView(); }); window.scrollTo({ top:0 }); break;
    case 'copy-buylist': {
      const L2 = UI.completeList || [], b = parseFloat(String(UI.complete?.budget || '').replace(/[£,\s]/g, ''));
      const pick = b > 0 ? L2.filter(x => UI.completeFit?.has(x)) : L2;
      const M = buyModel(), money = x => M.n ? `≈ ${GBP.format(x.buy ?? buyCost(x.gbp, M))} (guide ${GBP.format(x.gbp)})` : GBP.format(x.gbp);
      const text = pick.map(x => `1 ${dispName(x.e)} — ${x.e.set_name} ${x.e.number}${x.jp ? ` — Japanese print: ${x.c.set_name} ${x.c.number}` : ''} — ${money(x)}`).join('\n')
        + `\n\nTotal ≈ ${GBP.format(pick.reduce((n, x) => n + (M.n ? x.buy ?? buyCost(x.gbp, M) : x.gbp), 0))}${M.n ? ` on Cardmarket + ≈ ${GBP.format(M.post(pick.length))} postage` : ' at guide prices'} (${pick.length} cards)`;
      navigator.clipboard.writeText(text).then(() => toast(`Copied ${pick.length} card${pick.length === 1 ? '' : 's'}`, 'success'), () => prompt('Copy this list:', text)); break; }
    case 'watch-check': { const col = active(); t.disabled = true;
      checkWatch(col, true).then(r2 => { if (!r2) return; renderView();
        toast(r2.first ? `Now watching. TCGdex lists ${r2.total} ${col.watch.artist} cards; ${r2.missing} aren't in this collection.` : r2.fresh.length ? `${r2.fresh.length} new card(s) since the last check` : `Nothing new from ${col.watch.artist}`, r2.fresh.length ? 'success' : 'info',
          r2.fresh.length || (r2.first && r2.missing) ? { label:'Review', fn:() => reviewArtist(col.id, col.watch.artist) } : undefined); })
        .catch(e => toast(`Couldn't check TCGdex (${e.message})`, 'warn')).finally(() => { t.disabled = false; }); break; }
    case 'complete-jp': completeLookupJp(); break;
    case 'cm-send': openCmSend(); break;
    case 'tdcheck': if ($('#dlg-settings').open) $('#dlg-settings').close(); $('#tdc-status').textContent = 'Takes about 20 seconds. Nothing in your collection changes.'; $('#dlg-tdcheck').showModal(); break;
    case 'vclear': if ($('#dlg-settings').open) $('#dlg-settings').close(); openVendorClear(); break;
    case 'rp-scan': { const col = active(); UI.reprints = { colId:col.id, busy:true }; UI.reprintsOpen = true; renderView();
      findReprints(col, (k, t2) => { const el = $('#rp-prog'); if (el) el.textContent = `Comparing card text… ${k} / ${t2}`; })
        .then(res => { UI.reprints = { colId:col.id, ...res, pick:new Set(res.same.flatMap((g, i) => g.drop.map((_, k) => `${i}:${k}`))) }; })
        .catch(err => { UI.reprints = null; toast(`Couldn't compare cards (${err.message})`, 'warn'); })
        .finally(() => { if (UI.reprints) UI.reprints.busy = false; renderView(); });
      break; }
    case 'rp-apply': { const col = active(), R = UI.reprints; if (!R?.pick?.size) break; const snap = snapshot(); let n = 0;
      for (const key of R.pick) { const [i, k] = key.split(':').map(Number), g = R.same[i]; if (g?.drop[k]) { excludeReprint(col, g.drop[k].id, g.keep.id); n++; } }
      UI.reprints = null; save(); render(); undoable(`Excluded ${n} identical reprint${n === 1 ? '' : 's'}`, snap); break; }
    case 'rp-restore': { const col = active(), id = t.dataset.id; if (!col.excluded?.[id]) break; delete col.excluded[id]; if (!col.cardIds.includes(id)) col.cardIds.push(id); col.updated = Date.now(); syncOwned(col); save(); render(); toast('Restored to the collection', 'success'); break; }
    case 'cm-retry': {
      const alts = $('#cmt-rejected').value.split(/\n+/).map(s => s.trim()).filter(Boolean).slice(0, 60).map(l => ({ l, v:cmAlternatives(l) }));
      const all = [...new Set(alts.flatMap(x => x.v))].slice(0, 150); UI.cmAlt = all;
      $('#cmt-alt').innerHTML = all.length ? `<section class="cmt-block"><div class="row" style="justify-content:space-between;align-items:center"><b>Try these · ${all.length} line${all.length === 1 ? '' : 's'}</b><button type="button" class="btn sm primary" data-act="cm-alt-copy">${ic('copy', 'sm')}Copy</button></div>
        <pre class="mono small">${esc(all.join('\n'))}</pre></section>${alts.some(x => !x.v.length) ? `<p class="small muted">No alternatives for: ${esc(alts.filter(x => !x.v.length).map(x => x.l).join(', '))}. Add ${alts.filter(x => !x.v.length).length === 1 ? 'it' : 'them'} by hand with Open.</p>` : ''}`
        : '<p class="small muted">Paste one rejected line per row, e.g. “1x Cherubi Ram Solarbeam”.</p>';
      break; }
    case 'cm-alt-copy': navigator.clipboard.writeText((UI.cmAlt || []).join('\n')).then(() => toast('Copied — paste into the same wants list', 'success'), () => prompt('Copy these lines:', (UI.cmAlt || []).join('\n'))); break;
    case 'watch-review': reviewArtist(active().id, active().watch.artist); break;
    case 'deals-stop': UI.dealsAbort?.abort(); break;
    case 'deal-reject': {
      const en = t.dataset.en, jpId = t.dataset.jp, col = active(), d = S.dealsSaved?.[col.id]; S.jpReject ||= {};
      const before = d ? structuredClone(d.rows) : null;
      (S.jpReject[en] ||= []).includes(jpId) || S.jpReject[en].push(jpId);
      if (d) d.rows = d.rows.map(x => x.cardId !== en || x.jp !== jpId ? x : { ...x, jp:null, flags:x.flags.filter(f => f.k !== 'jp') }).filter(x => x.flags.length);
      save(); renderView();
      toast('Match hidden. Scan again to look for another Japanese print.', 'info', { label:'Undo', fn:() => {
        S.jpReject[en] = (S.jpReject[en] || []).filter(x => x !== jpId); if (!S.jpReject[en].length) delete S.jpReject[en];
        if (d && before) d.rows = before; save(); renderView(); } });
      break; }
    case 'deal-unreject': {
      const en = t.dataset.en, jpId = t.dataset.jp;
      S.jpReject[en] = (S.jpReject[en] || []).filter(x => x !== jpId); if (!S.jpReject[en].length) delete S.jpReject[en];
      save(); renderView(); toast('Restored. It will show again on the next scan.', 'success'); break; }
    case 'sort-value': e.stopPropagation(); UI.listSort = UI.listSort === 'value' ? 'binder' : 'value'; renderView(); break;
    case 'fix-price': { const d = $('#i-body [data-fold=fix]'); if (d) { d.open = true; d.scrollIntoView({ block:'start' }); d.querySelector('[data-ppv]')?.focus({ preventScroll:true }); } break; }
    case 'refresh-one': (async () => { const eid = UI.infoId, id = cardIdOf(eid);
      try { if (S.cards[id]?.price?.td) S.cards[id].price.td.fetched = ''; await tcgdexPrices([id]); if (!S.cards[id]?.price?.td && S.cards[id]?.src !== 'tcgdex') { const [c] = await apiFetchAll(`id:"${id}"`).catch(() => []); if (c) mergeCard(c); } save(); await loadFx(); openInfo(eid); renderProgress(); toast(S.cards[id]?.price ? 'Price updated' : 'Still no price for this card', S.cards[id]?.price ? 'success' : 'warn'); }
      catch (err) { toast('Refresh failed: ' + err.message, 'error'); } })(); break;
    case 'share-want': shareRows(rowsFor(active(), 'needed')); break;
    case 'labels': openLabels(t.dataset.src); break;
    case 'share-trade': shareStock(); break;
    case 'vexport': openVendorExport(); break;
    case 'share-filter': UI.shareAll = t.dataset.all === '1'; renderShare(UI.share); break;
    case 'share-use': useShared(t.dataset.to); break;
    case 'close-share': closeShare(); break;
    case 'copy-share': navigator.clipboard?.writeText(UI.shareText || '').then(() => toast('Copied to clipboard', 'success'), () => toast('Clipboard not available', 'error')); break;
    case 'bulk-own': case 'bulk-need': {
      const col = active(), ids = UI.layout.cards.filter(c => matches(c, col)).map(c => c.id), snap = snapshot();
      setOwned(ids, t.dataset.act === 'bulk-own'); render(); undoable(`Marked ${ids.length} as ${t.dataset.act === 'bulk-own' ? 'owned' : 'needed'}`, snap); break;
    }
  }
});
// keyboard toggle for role=button pockets
$('#view').addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.pocket .info')) { e.preventDefault(); openInfo(e.target.closest('[data-id]').dataset.id); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.pocket[data-id]')) { e.preventDefault(); toggleOwned(e.target.dataset.id); }
  if (e.key === 'i' && e.target.matches('[data-id]')) openInfo(e.target.dataset.id);
});
/* Paste a shared link: on iPhone, links open in Safari, which can't see the home-screen app's data. */
const shareToken = s => /#s=([A-Za-z0-9._~%-]+)/.exec(String(s || ''))?.[1] || '';
$('#form-link').addEventListener('submit', e => {
  e.preventDefault(); const tk = shareToken($('#lk-in').value);
  if (!tk) { $('#lk-err').textContent = 'That doesn’t look like a PokéBinder link. Copy the whole address, including the part after #.'; return; }
  $('#dlg-link').close(); openShare(tk);
});
$('#lk-paste').addEventListener('click', async () => { try { $('#lk-in').value = (await navigator.clipboard.readText()).trim(); } catch { $('#lk-err').textContent = 'Couldn’t read the clipboard. Press and hold the box and choose Paste.'; } });
$('#col-select').addEventListener('change', e => switchCollection(e.target.value));
let textT;
$('#f-text').addEventListener('input', e => { clearTimeout(textT); textT = setTimeout(() => { UI.filters.text = e.target.value.trim(); renderProgress(); renderView(); }, 180); });
['set','status','rarity'].forEach(k => $('#f-' + k).addEventListener('change', e => { UI.filters[k] = e.target.value; renderProgress(); renderView(); }));
// light-dismiss dialogs on backdrop click
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && d.id !== 'dlg-confirm') d.close(); }));

document.addEventListener('error', e => { if (e.target?.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
/* ---------- PWA ---------- */
let installEvt;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#install-btn').classList.remove('hidden'); });
$('#install-btn').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#install-btn').classList.add('hidden'); });
/* ---------- updates: check on every launch / return to the app, and say so when a new version lands ---------- */
let swReg = null, reloading = false;
const startedControlled = !!navigator.serviceWorker?.controller;   // first-ever install is not an "update"
let announced = false;
function announceUpdate() {
  if (reloading || announced) return; announced = true;
  toast('A new version of PokéBinder is ready', 'success', { label:'Reload', fn:() => { reloading = true; location.reload(); } });
}
async function checkForUpdate(manual) {
  try {
    if (!swReg) { if (manual) toast('Offline updates aren\u2019t available here (needs https)', 'warn'); return; }
    await swReg.update();
    if (swReg.waiting || swReg.installing) announceUpdate();
    else if (manual) {
      const r = await fetch('app.js', { cache:'no-store' }); const live = (await r.text()).match(/version:\s*'([\d.]+)'/)?.[1];
      if (live && live !== CONFIG.version) { toast(`Version ${live} is published — reloading…`, 'info'); reloading = true; setTimeout(() => location.reload(), 600); }
      else toast(`You're on the latest version (${CONFIG.version})`, 'success');
    }
  } catch (e) { if (manual) toast(`Couldn't check for updates (${e.message})`, 'warn'); }
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js', { updateViaCache:'none' }).then(reg => {
    swReg = reg;
    reg.addEventListener('updatefound', () => { const nw = reg.installing; nw?.addEventListener('statechange', () => { if (nw.state === 'activated' && startedControlled) announceUpdate(); }); });
  }).catch(err => console.warn('SW registration failed', err));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (startedControlled) announceUpdate(); });
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.swVersion) { const el = $('#st-sw'); if (el) el.textContent = e.data.swVersion; } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(false); });
}
/* Escape hatch: throw away the offline copy of the app (NOT your collection, which is in IndexedDB) and reload. */
async function forceRefresh() {
  if (!await confirmDlg('Reload the app from the internet?', 'Clears the offline copy of the app files and reloads the latest version. Your collections, quantities and settings are kept.', 'Reload app')) return;
  await flush();
  try { for (const k of await caches.keys()) if (k.startsWith('pb-v')) await caches.delete(k); } catch {}
  try { for (const r of await navigator.serviceWorker?.getRegistrations?.() || []) await r.unregister(); } catch {}
  reloading = true; location.replace(location.pathname + '?r=' + Date.now());
}

/* ---------- boot (after every script file has loaded) ---------- */
async function boot() {
  await Store.open();
  S = await Store.get(CONFIG.storageKey);
  if (!S) {
    S = migrateV1();
    if (S) { await flush(); setTimeout(() => toast(`Imported ${S.order.length} collection(s) from the previous version`, 'success'), 300); }
    else S = blankState();
  }
  S = { ...blankState(), ...S, settings:{ ...blankState().settings, ...S.settings } };
  // v2.4 migration: ownership ticks → copies (quantity 1, printing unspecified)
  for (const id of S.order) { const col = S.collections[id];
    if (!col.copies) { col.copies = {}; for (const cid of Object.keys(col.owned || {})) if (!cid.includes('|')) col.copies[cid] = { any:{ q:1 } }; }
    col.history ||= []; syncOwned(col); }
  try { pruneCaches(); } catch { /* never block start-up */ }
  // v3.9.5: hand swaps made in v3.9.4 pre-date automatic detection; where TCGplayer can cross-check, go back to automatic
  if (S.settings.cmCal === undefined) {   // v3.11 one-off: seed calibration with the Shopping Wizard result reported on 1 Dec 2026 (deletable in Shopping list)
    S.settings.cmCal = Object.keys(S.cards).length ? [{ at:'2026-12-01T12:00:00.000Z', n:17, est:9.96, cards:15.60, ship:12.00, fig:figPref(), note:'your 1 Dec report (Reduce Price)' }] : []; save(); }
  if (!S.settings.patMig) { let n = 0; for (const c of Object.values(S.cards)) if (c?.patSwap === true && c.patPx?.pokeball?.tcp && c.patPx?.masterball?.tcp) { delete c.patSwap; n++; }
    S.settings.patMig = 1; if (n) setTimeout(() => toast(`${n} Poké Ball / Master Ball swap${n === 1 ? '' : 's'} you set now ${n === 1 ? 'uses' : 'use'} automatic detection`, 'info'), 600); }
  initVendorState(); delete S.trade;   // v2.6: the old trade lists move into the vendor area
  if (!S.collections[S.activeId]) S.activeId = S.order[0] || null;
  UI.view = S.settings.view === 'trade' ? 'vendor' : (S.settings.view || 'binder');
  applyTheme();
  setTimeout(() => { try { showWhatsNew(); } catch { /* never block start-up */ } }, 500);
  if (location.search.includes('r=')) history.replaceState(null, '', location.pathname + location.hash);
  if (location.hash.startsWith('#s=')) await openShare(location.hash.slice(3));
  else render();
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#s=')) openShare(location.hash.slice(3)); });
  loadFx().then(() => { const col = active(); if (col && !UI.share) { recordSnapshot(col); } setTimeout(() => startupChecks().catch(() => {}), 1500); });   // non-blocking; prices render in EUR/USD until a rate is available
  // gentle backup nudge: >50 owned ticks and no backup in 30 days
  const ticks = S.order.reduce((n, id) => n + Object.keys(S.collections[id].owned).length, 0);
  if (ticks > 50 && (!S.settings.lastBackup || Date.now() - S.settings.lastBackup > 30 * 864e5))
    setTimeout(() => toast('Your collection only lives in this browser — download a backup', 'warn', { label:'Back up', fn:openExport }), 1500);
}
document.addEventListener('DOMContentLoaded', boot);
