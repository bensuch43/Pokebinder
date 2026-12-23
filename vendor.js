'use strict';
/* ==========================================================================
   VENDOR — stock for sale, selling, buying from customers, trades and a ledger.
   Lives alongside (not inside) your binder collections.

   Data model (persisted in S with everything else):
   S.stock  : { [lotId]: Lot }
              Lot = { id, cardId, v, c, q, cost, price, added, src }
              One lot per card + printing + condition. cost = average cost per copy in GBP (null = unknown).
              price = your asking price (null = use the selling rule from the price-sticker settings).
   S.ledger : [ Txn ] (append-only; mistakes are voided, never deleted, so totals stay auditable)
              Txn = { id, t:'sale'|'buy'|'trade', at, method, lines:[Line], total, note, void }
              Line = { cardId, v, c, q, unit, cost, dir }   sale: unit = price each, cost = cost each (profit)
                                                            buy: unit = paid each; trade: dir 'out' | 'in'
   S.vendor : work in progress (basket, buy list, trade lists, current tab, buy rule) — survives a reload at the venue.
   ========================================================================== */
const METHODS = { cash:'Cash', card:'Card', other:'Other' };
/* Print language matters when selling, not for the binder side (a card's artwork is the same in every language). */
const LANGS = { en:'English', ja:'Japanese', de:'German', fr:'French', it:'Italian', es:'Spanish', pt:'Portuguese', nl:'Dutch', pl:'Polish', ko:'Korean', zh:'Chinese' };
const LSHORT = { en:'EN', ja:'JP', de:'DE', fr:'FR', it:'IT', es:'ES', pt:'PT', nl:'NL', pl:'PL', ko:'KR', zh:'CN' };
/* A card added from a Japanese/Korean/Chinese search IS that language: its lots always carry it, and its price is already
   for that language, so the language % below is never applied on top. */
const cardLang = id => { const l = S.cards[id]?.lang; return !l ? null : l.startsWith('zh') ? 'zh' : LANGS[l] ? l : null; };
const langOf = x => cardLang(x?.cardId) || (LANGS[x?.lang] ? x.lang : 'en');
/* Market prices come from English-language listings; this is your % for other languages (default 100 = same). */
const langFactor = lang => { const p = +S.vendor?.langAdj?.[lang]; return lang && lang !== 'en' && p > 0 ? p / 100 : 1; };
const VTABS = { check:'Check', stock:'Stock', sell:'Sell', buy:'Buy', trade:'Trade', ledger:'Ledger' };
const round2 = n => Math.round(n * 100) / 100;
const vNum = v => { const n = parseFloat(String(v ?? '').replace(/[£,\s]/g, '')); return Number.isFinite(n) ? n : null; };
UI.vfind = { add:[], buy:[], get:[], check:[] }; UI.pcV = {};

function initVendorState() {
  S.stock ||= {}; S.ledger ||= [];
  S.vendor = { basket:[], buy:[], give:[], get:[], langAdj:{}, defLang:'en', vtab:'stock', buyPct:60, buyRound:0.1, method:'cash', buyMethod:'cash', total:null, range:'today', sort:'name', adding:false, staleDays:90, drift:15, ...S.vendor };
}
function vendorCardIds() {
  const ids = new Set(Object.values(S.stock || {}).map(l => l.cardId));
  (S.ledger || []).forEach(t => t.lines.forEach(l => ids.add(l.cardId)));
  const V = S.vendor || {};
  [...(V.buy || []), ...(V.get || [])].forEach(l => ids.add(l.cardId));
  return ids;
}

/* ---------- stock primitives ---------- */
const findLot = (cardId, v, c, lang = 'en') => Object.values(S.stock).find(l => l.cardId === cardId && l.v === v && (l.c || '') === (c || '') && langOf(l) === (LANGS[lang] ? lang : 'en'));
function addToStock(cardId, v, c, q, cost, src, lang = 'en') {
  v = VARIANTS[v] && v !== 'any' ? v : 'normal'; c = CONDITIONS.includes(c) ? c : ''; lang = cardLang(cardId) || (LANGS[lang] ? lang : 'en');
  let l = findLot(cardId, v, c, lang);
  if (l) {
    // weighted average cost; if either side's cost is unknown, keep the known one (approximation, documented)
    if (cost != null && l.cost != null) l.cost = round2((l.cost * l.q + cost * q) / (l.q + q));
    else if (l.cost == null && cost != null) l.cost = cost;
    l.q += q;
  } else { l = { id:'l_' + uid(), cardId, v, c, lang, q, cost:cost ?? null, price:null, added:today(), src }; S.stock[l.id] = l; }
  return l;
}
function takeFromStock(lotId, q) { const l = S.stock[lotId]; if (!l) return 0; const n = Math.min(l.q, q); l.q -= n; if (l.q <= 0) delete S.stock[lotId]; return n; }
const mktFor = (cardId, v, lang) => {
  if (lang === 'ja' && !cardLang(cardId)) { const j = bestJp(S.cards[cardId], v); if (j) return round2(j.pi.gbp); }   // Japanese copy: its Japanese print's Cardmarket price
  const g = priceOf(S.cards[cardId], v)?.gbp; return g != null ? round2(g * (cardLang(cardId) ? 1 : langFactor(lang))) : null; };
const mktBadge = (cardId, v) => { const pi = priceOf(S.cards[cardId], v); return pi ? priceDot(pi) + trendTag(pi) : ''; };
const lotMarket = l => mktFor(l.cardId, l.v, langOf(l));
/* Versions offered on the vendor screens: what exists for the card, plus Poké Ball / Master Ball on Scarlet & Violet-era
   cards — at a table you need to log a pattern you haven't seen before without a trip to the binder. */
const vendorVariants = c => { const vs = variantsOf(c);
  // TCGdex now lists patterns: trust it when it has printing data for the card; otherwise offer both on Scarlet & Violet-era cards
  const known = Object.values(c?.vEv || {}).some(s => Array.isArray(s) && s.includes('TCGdex'));
  // patterns come in pairs in these sets: if TCGdex lists one, offer the other too so a table trade isn't blocked by a gap in its data
  if ((!known && patternEra(c)) || PATTERNS.some(p => vs.includes(p))) PATTERNS.forEach(p => { if (!vs.includes(p)) vs.push(p); });
  return vs; };
const lotAsk = l => l.price > 0 ? l.price : rulePrice({ id:l.cardId, v:l.v, lang:langOf(l) });
function buyOffer(cardId, v, lang) {
  const m = mktFor(cardId, v, lang); if (m == null) return null;
  const V = S.vendor, x = m * (+V.buyPct || 60) / 100, step = +V.buyRound;
  return round2(step > 0 ? Math.floor(x / step + 1e-9) * step : x);   // offers round DOWN (epsilon avoids 4.8 → 4.7 float error)
}
function lotLabel(l, withCond = true) {
  const c = S.cards[l.cardId] || {};
  return `${esc(c.name || l.cardId)}${l.v && l.v !== 'normal' ? ` <span class="vtag">${VSHORT[l.v] || esc(VARIANTS[l.v])}</span>` : ''}${langOf(l) !== 'en' ? ` <span class="vtag" style="background:var(--info);color:#fff">${LSHORT[langOf(l)]}</span>` : ''}${withCond && l.c ? ` <span class="vtag" style="background:var(--surface-2);color:var(--text-2)">${esc(l.c)}</span>` : ''}`;
}
const cardSub = id => { const c = S.cards[id] || {}; return `${esc(c.set_name || '')} · ${esc(c.number || '')}`; };
const thumb = id => { const u = safeUrl(S.cards[id]?.img_s); return u ? `<img src="${esc(u)}" alt="" loading="lazy">` : '<span class="ph"></span>'; };

/* Card search for the vendor screens: printed code, or name across the Pokémon TCG API plus TCGdex for newer sets.
   If the old API is down, TCGdex answers on its own. Throws only when both are unreachable. */
async function vendorSearch(term) {
  if (/^([A-Za-z]{2,5}|PR-[A-Za-z]{2,4})[\s-]*[A-Za-z]{0,4}\d{1,4}/.test(term) || /^[A-Za-z]{1,3}\d[A-Za-z0-9.]{0,5}[\s-]+\d{1,4}/.test(term)) return (await codeSearch(term)).results;
  let pt = [], ptOk = true;
  try { pt = await apiFetchAll(buildQuery('name', term), null, null, 40); } catch { ptOk = false; }
  let td = [];
  try { td = (await tdSearch('name', term, 'en', null, null, b => !ptOk || !ptHasTdSet(tdBriefSet(b)))).cards; } catch (e) { if (!ptOk) throw e; }
  const seen = new Set(pt.map(c => c.id));
  return [...pt, ...td.filter(c => !seen.has(c.id))].sort(SORTS.release).reverse();   // newest first: what's on the table is usually recent
}

/* ---------- what you already hold: collections (needed / owned / spares) and stock ----------
   Shown on every vendor search, so at a table you can see straight away whether a customer's card fills a gap. */
function holdingsOf(id) {
  const c = S.cards[id], h = { need:[], own:[], spare:0, stock:0 };
  if (c) for (const cid of S.order) { const col = S.collections[cid]; if (!col?.cardIds?.includes(id)) continue;
    const vs = col.variantSlots ? variantsOf(c, col) : null, miss = vs ? vs.filter(x => !col.owned[`${id}|${x}`]) : col.owned[id] ? [] : [null];
    if (miss.length) h.need.push({ name:col.name, vs:vs && miss.length < vs.length ? miss : null }); else h.own.push(col.name);
    h.spare += spareCount(col, c); }
  h.stock = Object.values(S.stock || {}).filter(l => l.cardId === id).reduce((n, l) => n + l.q, 0);
  return h;
}
/* Where an incoming card goes. A collection with an empty pocket for that printing comes first; you can change it per
   line. One copy fills the pocket, any extra copies go to stock. */
const lineCols = id => S.order.map(cid => S.collections[cid]).filter(col => col?.cardIds?.includes(id));
function autoDest(id, v) {
  const c = S.cards[id]; if (!c) return '';
  return lineCols(id).find(col => col.variantSlots ? variantsOf(c, col).includes(v) && !col.owned[`${id}|${v}`] : !col.owned[id])?.id || '';
}
const destOf = it => it.to === undefined ? autoDest(it.cardId, it.v) : S.collections[it.to]?.cardIds.includes(it.cardId) ? it.to : '';
function destSelect(key, i, it) {
  const cols = lineCols(it.cardId); if (!cols.length) return '';
  const d = destOf(it);
  return `<label class="dest small">Goes to <select class="inp" data-vin="${key}" data-i="${i}" aria-label="Where this card goes"><option value="">Stock</option>${cols.map(col => `<option value="${esc(col.id)}"${d === col.id ? ' selected' : ''}>${esc(col.name)}</option>`).join('')}</select>${d && it.q > 1 ? `<span class="muted">1 copy, ${it.q - 1} to stock</span>` : ''}</label>`;
}
/* One line of plain words for an incoming card; the selects are behind it. */
function lineOpts(kind, i, it, selects) {
  const k = `${kind}${i}`, d = destOf(it), sum = [VARIANTS[it.v], kind === 'buy' ? it.c : '', langOf(it) !== 'en' ? LANGS[langOf(it)] : ''].filter(Boolean).join(' · ');
  return `<details class="line-more small" data-line="${k}"${UI.lineOpen?.has(k) ? ' open' : ''}><summary>${esc(sum)}${lineCols(it.cardId).length ? ` → <b>${esc(d ? S.collections[d].name : 'Stock')}</b>` : ''} <u>Change</u></summary><div class="row">${selects}</div>${destSelect(kind + 'to', i, it)}</details>`;
}
/* Put incoming copies away; returns the ledger lines (a line that went to a collection carries its id, so voiding can reverse it). */
function receive(it, cost, src, extra) {
  const col = S.collections[destOf(it)], lang = langOf(it), base = { cardId:it.cardId, v:it.v, c:it.c, lang, cost, ...extra }, out = [];
  let q = it.q;
  if (col) {
    const r = ((col.copies ||= {})[it.cardId] ||= {})[it.v] ||= { q:0 }; r.q = (r.q || 0) + 1; q--;
    if (it.c && !r.c) r.c = it.c; if (cost > 0 && !r.p) { r.p = cost; r.d = today(); } if (lang !== 'en' && !cardLang(it.cardId) && !r.l) r.l = lang;
    syncOwned(col); col.updated = Date.now(); out.push({ ...base, q:1, col:col.id });
  }
  if (q > 0) { addToStock(it.cardId, it.v, it.c, q, cost, src, lang); out.push({ ...base, q }); }
  return out;
}
const receivedMsg = lines => { const n = lines.filter(l => l.col).length, cols = [...new Set(lines.filter(l => l.col).map(l => S.collections[l.col]?.name))], st = lines.filter(l => !l.col && l.dir !== 'out').reduce((s, l) => s + l.q, 0);
  return [n ? `${n} into ${cols.map(x => `“${x}”`).join(', ')}` : '', st ? `${st} into stock` : ''].filter(Boolean).join(', '); };
const holdRank = id => { const h = holdingsOf(id); return h.need.length ? 0 : h.stock ? 1 : h.own.length ? 2 : 3; };
function holdTags(id) {
  const h = holdingsOf(id), t = h.need.map(n => `<span class="htag need">Needed · ${esc(n.name)}${n.vs ? ` (${n.vs.map(x => VARIANTS[x]).join(', ')})` : ''}</span>`);
  if (h.own.length) t.push(`<span class="htag own">Owned${h.own.length > 1 ? ` in ${h.own.length} collections` : ` · ${esc(h.own[0])}`}${h.spare ? ` · ${h.spare} spare` : ''}</span>`);
  if (h.stock) t.push(`<span class="htag stock">In stock ×${h.stock}</span>`);
  return t.length ? `<span class="htags">${t.join('')}</span>` : '';
}
/* Cards already in your collections or stock that match a search: instant, and works offline. */
function localVendorMatches(term) {
  const ids = new Set(Object.values(S.stock || {}).map(l => l.cardId)); S.order.forEach(cid => (S.collections[cid]?.cardIds || []).forEach(id => ids.add(id)));
  let codeIds = new Set(); try { codeIds = new Set(parseCodes(term).items.flatMap(i => i.ids)); } catch { /* not a code */ }
  const f = term.toLowerCase().split(/\s+/).filter(Boolean);
  return [...ids].map(id => S.cards[id]).filter(c => c && (codeIds.has(c.id) || f.every(t => `${c.name} ${c.set_name} ${c.set_id} ${c.number}`.toLowerCase().includes(t))));
}
const byHolding = list => list.map((c, i) => ({ c, i, r:holdRank(c.id) })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.c);
/* Spare copies in your collections that match the Sell / Trade search box, so they can be sold without a separate move. */
function spareMatches(ctx) {
  const f = (UI.vfilter?.[ctx] || '').toLowerCase().split(/\s+/).filter(Boolean); if (!f.length) return [];
  const out = [];
  for (const cid of S.order) { const col = S.collections[cid]; if (!col) continue;
    for (const id of col.cardIds) { const c = S.cards[id]; if (!c || c.custom || !f.every(t => `${c.name} ${c.set_name} ${c.set_id} ${c.number}`.toLowerCase().includes(t))) continue;
      for (const sp of sparesOf(col, c)) { const rec = col.copies[id][sp.v] || {}; out.push({ col, id, sv:sp.v, v:sp.v === 'any' ? primaryVariant(c, col) : sp.v, n:sp.n, c:rec.c || '', l:rec.l || 'en' }); } } }
  return out.slice(0, 40);
}
function spareRowsHtml(ctx) {
  const sp = spareMatches(ctx); if (!sp.length) return '';
  return `<p class="picker-h">Spares in your collections</p>${sp.map(p => { const m = mktFor(p.id, p.v, p.l), ask = rulePrice({ id:p.id, v:p.v, lang:p.l });
    return `<div class="titem lotrow">${thumb(p.id)}<span class="t"><b>${lotLabel({ cardId:p.id, v:p.v, lang:p.l, c:p.c })}</b><span>${cardSub(p.id)} · ${p.n} spare in “${esc(p.col.name)}”</span></span>
      <span style="display:grid;justify-items:end"><b class="price">${ask != null ? GBP.format(ask) : '—'}</b><span class="small muted">mkt ${m != null ? GBP.format(m) : '—'}</span></span>
      <button class="btn sm" data-vact="spare-to" data-ctx="${ctx}" data-col="${esc(p.col.id)}" data-card="${esc(p.id)}" data-sv="${esc(p.sv)}">${ic('plus', 'sm')}${ctx === 'sell' ? 'Sell' : 'Add'}</button></div>`; }).join('')}`;
}

/* "Price wrong?" for ordinary printings: the same correction box as card details, folded away until needed. */
const fixHtml = (id, v) => `<details class="fixp small"${manualOf(S.cards[id], v) ? ' open' : ''}><summary>${manualOf(S.cards[id], v) ? 'Price corrected by you' : 'Price wrong?'}</summary>${patternValueHtml(id, v, true)}</details>`;

/* ---------- price check: one screen for "what's this worth / what would you pay" ---------- */
function checkHtml() {
  const V = S.vendor, res = UI.vfind.check || [], dl = V.defLang && LANGS[V.defLang] ? V.defLang : 'en';
  const card = c => { const id = c.id, cc = S.cards[id] || c, vs = vendorVariants(cc), v = vs.includes(UI.pcV[id]) ? UI.pcV[id] : vs[0];
    const m = mktFor(id, v, dl), sell = rulePrice({ id, v, lang:dl }), offer = buyOffer(id, v, dl), lots = Object.values(S.stock).filter(l => l.cardId === id && l.v === v), have = lots.reduce((n, l) => n + l.q, 0);
    const img = safeUrl(cc.img_l || cc.img_s);
    return `<article class="pc-card">
      ${img ? `<img src="${esc(img)}" alt="${esc(cc.name)}" loading="lazy">` : '<span class="ph"></span>'}
      <div class="pc-body"><h3>${esc(cc.name)}</h3><p class="small muted">${esc(cc.set_name)} · ${esc(cc.number)}${cc.rarity ? ' · ' + esc(cc.rarity) : ''}${dl !== 'en' && !cardLang(id) ? ` · priced for ${esc(LANGS[dl])}` : ''}</p>${holdTags(id)}
        ${vs.length > 1 ? `<div class="pc-vs" role="group" aria-label="Printing">${vs.map(x => `<button type="button" class="chipbtn" data-vact="pcv" data-card="${esc(id)}" data-v="${x}" aria-pressed="${x === v}">${esc(VARIANTS[x])}</button>`).join('')}</div>` : ''}
        <dl class="pc-nums"><div><dt>Market</dt><dd class="pwrap">${mktBadge(id, v)}${m != null ? GBP.format(m) : '—'}</dd></div><div><dt>You sell at</dt><dd>${sell != null ? GBP.format(sell) : '—'}</dd></div><div><dt>You'd pay</dt><dd>${offer != null ? GBP.format(offer) : '—'}</dd></div><div><dt>In stock</dt><dd>${have || '0'}</dd></div></dl>
        ${!S.cards[id] ? '' : isPattern(v) ? patternValueHtml(id, v, true) : fixHtml(id, v)}
        <div class="pc-act">
          <button class="btn primary" data-vact="pc-sell" data-card="${esc(id)}" data-v="${v}"${have ? '' : ' disabled'}>${ic('plus', 'sm')}Sell</button>
          <button class="btn" data-vact="pc-buy" data-card="${esc(id)}" data-v="${v}">${ic('plus', 'sm')}Buy</button>
          <button class="btn" data-vact="pc-get" data-card="${esc(id)}" data-v="${v}">${ic('plus', 'sm')}Trade in</button>
          <a class="btn ghost" href="${esc(cardmarketUrl(cc))}" target="_blank" rel="noopener noreferrer">${cc.cmId ? 'Cardmarket' : 'Find'}</a>${isPattern(v) ? '' : `<a class="btn ghost" href="${esc(pricechartingUrl(cc, v))}" target="_blank" rel="noopener noreferrer">PriceCharting</a>`}</div></div></article>`; };
  return `<section class="panel pc">
    <h2 style="margin:0 0 4px">Price check</h2><p class="small muted" style="margin:0 0 10px">Type the code printed at the bottom of the card (e.g. <code>PBL 42</code>) or a name. Selling price uses your sticker rule; the offer uses your buying %.</p>
    ${finderHtml('check', 'Printed code or card name')}
    <div class="pc-list">${res.length ? res.map(card).join('') : ''}</div>
    ${res.length ? `<div class="row" style="justify-content:flex-end"><button class="btn sm ghost" data-vact="pc-clear">Clear</button></div>` : ''}</section>`;
}

/* ---------- stock that needs attention: unsold for a while, prices moved, stickers out of date ---------- */
const daysSince = d => d ? (Date.now() - Date.parse(d)) / 864e5 : Infinity;
const moved = (a, b) => a > 0 && b > 0 && Math.abs(a - b) / b * 100 >= (+S.vendor.drift || 15);
function stickerOutOfDate(l) { const ask = lotAsk(l); return l.printed > 0 && ask != null && moved(ask, l.printed); }
function attentionLists() {
  const V = S.vendor, lots = Object.values(S.stock);
  return { stale:lots.filter(l => daysSince(l.lastSold || l.added) >= (+V.staleDays || 90)),
    drift:lots.filter(l => l.price > 0 && moved(l.price, rulePrice({ id:l.cardId, v:l.v, lang:langOf(l) }))),
    sticker:lots.filter(stickerOutOfDate) };
}
function attentionHtml() {
  const V = S.vendor, A = attentionLists(), n = A.stale.length + A.drift.length + A.sticker.length;
  if (!Object.keys(S.stock).length) return '';
  const row = (l, extra) => `<li><button class="t" data-vact="lot" data-lot="${l.id}"><b>${lotLabel(l)}</b><span class="small muted">${cardSub(l.cardId)} · ×${l.q}</span></button><span class="small">${extra}</span></li>`;
  return `<details class="attn"${V.attnOpen ? ' open' : ''}><summary><b>Needs attention</b> ${n ? `<span class="badge-n">${n}</span>` : '<span class="muted small">— all good</span>'}
      <span class="small muted">${A.stale.length} unsold ${V.staleDays}+ days · ${A.drift.length} price${A.drift.length === 1 ? '' : 's'} moved · ${A.sticker.length} sticker${A.sticker.length === 1 ? '' : 's'} out of date</span></summary>
    <div class="row attn-cfg"><label class="small">Unsold after <input class="inp sm" data-vin="staleDays" inputmode="numeric" value="${V.staleDays}" style="width:70px"> days</label>
      <label class="small">Price moved by <input class="inp sm" data-vin="drift" inputmode="numeric" value="${V.drift}" style="width:60px">%</label></div>
    ${A.drift.length ? `<h4>Your fixed price is ${V.drift}%+ away from your rule</h4><ul class="attn-list">${A.drift.slice(0, 100).map(l => { const rp = rulePrice({ id:l.cardId, v:l.v, lang:langOf(l) });
      return row(l, `${GBP.format(l.price)} → rule ${GBP.format(rp)} <button class="btn sm" data-vact="follow-rule" data-lot="${l.id}">Use rule</button>`); }).join('')}</ul>
      <button class="btn sm" data-vact="follow-rule-all">Put all ${A.drift.length} on the rule</button>` : ''}
    ${A.stale.length ? `<h4>Not sold in ${V.staleDays}+ days</h4><ul class="attn-list">${A.stale.slice(0, 100).map(l => row(l, `${lotAsk(l) != null ? GBP.format(lotAsk(l)) : '—'} · ${Math.floor(daysSince(l.lastSold || l.added))} days <button class="btn sm" data-vact="markdown" data-lot="${l.id}">−10%</button>`)).join('')}</ul>
      <button class="btn sm" data-vact="markdown-all">Mark all ${A.stale.length} down 10%</button>` : ''}
    ${A.sticker.length ? `<h4>Sticker price no longer matches</h4><ul class="attn-list">${A.sticker.slice(0, 100).map(l => row(l, `sticker ${GBP.format(l.printed)} → now ${GBP.format(lotAsk(l))}`)).join('')}</ul>
      <button class="btn sm primary" data-act="labels" data-src="changed">${ic('sticker', 'sm')}Reprint these ${A.sticker.length}</button>` : ''}
    ${n ? '' : '<p class="small muted" style="margin:6px 0 0">Nothing to do. Stock is checked against your sticker rule and the last price you printed.</p>'}</details>`;
}

/* ---------- clear vendor data (collections untouched) ---------- */
function openVendorClear() {
  initVendorState();
  const V = S.vendor, lots = Object.keys(S.stock).length, copies = Object.values(S.stock).reduce((n, l) => n + l.q, 0), txns = S.ledger.length;
  const open = V.basket.length + V.buy.length + V.give.length + V.get.length;
  const opt = (k, label, sub, on, n) => `<label class="chk"><input type="checkbox" data-vc="${k}"${on && n ? ' checked' : ''}${n ? '' : ' disabled'}><span>${label}<small class="muted">${sub}</small></span></label>`;
  $('#vc-body').innerHTML = `<p class="small" style="margin:0 0 8px">Your collections, binders and the cards in them are <b>not</b> affected.</p>
    ${opt('stock', `Stock for sale <b>(${lots} card${lots === 1 ? '' : 's'}, ${copies} cop${copies === 1 ? 'y' : 'ies'})</b>`, 'Removes everything from Stock. Nothing is recorded as sold.', true, lots)}
    ${opt('ledger', `Sales &amp; purchases ledger <b>(${txns} entr${txns === 1 ? 'y' : 'ies'})</b>`, 'Deletes the history behind takings and profit. Download the ledger CSV first if you need it for your records.', false, txns)}
    ${opt('open', `Open sale, purchase and trade lists <b>(${open} line${open === 1 ? '' : 's'})</b>`, 'Clears anything part-way through on the Sell, Buy and Trade tabs.', true, open)}
    ${opt('settings', 'Vendor settings', 'Resets buying %, rounding, language price adjustments and the stale-stock thresholds to their defaults. Your sticker rule is kept.', false, 1)}
    <p class="small muted" style="margin:8px 0 0">You can undo straight after clearing.</p>`;
  vcUpdate(); $('#dlg-vclear').showModal();
}
function vcUpdate() { $('#vc-go').disabled = !$$('[data-vc]:checked').length; }
function doVendorClear() {
  const pick = new Set($$('[data-vc]:checked').map(x => x.dataset.vc)); if (!pick.size) return;
  const snap = snapshot(), V = S.vendor, done = [];
  if (pick.has('stock')) { S.stock = {}; V.basket = []; V.give = []; done.push('stock'); }
  if (pick.has('ledger')) { S.ledger = []; done.push('ledger'); }
  if (pick.has('open')) { V.basket = []; V.buy = []; V.give = []; V.get = []; V.total = null; done.push('open lists'); }
  if (pick.has('settings')) { const keep = { vtab:V.vtab, basket:V.basket, buy:V.buy, give:V.give, get:V.get, total:V.total, range:V.range, sort:V.sort };
    S.vendor = keep; initVendorState(); done.push('vendor settings'); }
  $('#dlg-vclear').close(); save(); render();
  undoable(`Cleared ${done.join(', ')}`, snap);
}
document.addEventListener('change', e => { if (e.target.dataset?.vc) vcUpdate(); });
$('#vc-go').addEventListener('click', doVendorClear);

/* ---------- prices: online first, fall back to what's saved ---------- */
async function freshen(ids) {
  const want = [...new Set(ids)].filter(id => { const c = S.cards[id]; return c && !c.custom; });
  if (!want.length || navigator.onLine === false) return false;
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 8000);
  try { return (await tcgdexPrices(want, null, ac.signal)) > 0; }   // skips cards checked in the last hour
  catch { return false; } finally { clearTimeout(timer); save(); }
}
function priceAge(id) {
  const f = Date.parse(S.cards[id]?.price?.fetched || 0);
  if (!f) return '<span class="small muted">no price</span>';
  return Date.now() - f < 15 * 6e4 ? '<span class="small up">live</span>' : `<span class="small muted" title="Offline or not refreshed — last fetched price">saved ${new Date(f).toLocaleDateString('en-GB', { day:'numeric', month:'short' })}</span>`;
}

/* ---------- ledger ---------- */
function ledgerIn(range) {
  const now = new Date(), t0 = today();
  const from = range === 'today' ? t0 : range === '7d' ? new Date(now - 6 * 864e5).toISOString().slice(0, 10) : range === 'month' ? t0.slice(0, 8) + '01' : '';
  return S.ledger.filter(t => !from || t.at.slice(0, 10) >= from);
}
function ledgerTotals(list) {
  const r = { sales:0, salesN:0, cogs:0, profit:0, unknownCost:0, bought:0, buyN:0, trades:0, by:{ cash:0, card:0, other:0 }, paidBy:{ cash:0, card:0, other:0 } };
  for (const t of list) {
    if (t.void) continue;
    if (t.t === 'sale') { r.sales += t.total; r.salesN++; r.by[t.method] = (r.by[t.method] || 0) + t.total;
      for (const l of t.lines) { if (l.cost != null) { r.cogs += l.cost * l.q; r.profit += (l.unit - l.cost) * l.q; } else r.unknownCost += l.q; } }
    else if (t.t === 'buy') { r.bought += t.total; r.buyN++; r.paidBy[t.method] = (r.paidBy[t.method] || 0) + t.total; }
    else if (t.t === 'trade') r.trades++;
  }
  return r;
}
function record(t, method, lines, total, note = '') {
  const txn = { id:'t_' + uid(), t, at:new Date().toISOString(), method, lines, total:round2(total), note, void:false };
  S.ledger.push(txn); return txn;
}
function voidTxn(id, snap) {
  const t = S.ledger.find(x => x.id === id); if (!t || t.void) return;
  let short = 0;
  for (const l of t.lines) {
    const back = t.t === 'sale' || (t.t === 'trade' && l.dir === 'out');
    if (back) addToStock(l.cardId, l.v, l.c, l.q, l.cost ?? null, 'void', langOf(l));
    else if (l.col) { const col = S.collections[l.col], r = col?.copies?.[l.cardId]?.[l.v], n = Math.min(r?.q || 0, l.q); if (n) { r.q -= n; syncOwned(col); col.updated = Date.now(); } short += l.q - n; }
    else { const lot = findLot(l.cardId, l.v || 'normal', l.c || '', langOf(l)); const n = lot ? takeFromStock(lot.id, l.q) : 0; short += l.q - n; }
  }
  t.void = true; t.voidAt = new Date().toISOString(); save(); renderVendor();
  const msg = `${t.t === 'sale' ? 'Sale' : t.t === 'buy' ? 'Purchase' : 'Trade'} voided — stock put back${short ? ` (${short} card${short === 1 ? '' : 's'} already gone)` : ''}`;
  if (snap) { undoable(msg, snap); return; }
  toast(msg, short ? 'warn' : 'success');
}

/* ==========================================================================
   RENDER
   ========================================================================== */
function renderVendor() { $('#view').innerHTML = vendorHtml(); }
function vendorHtml() {
  const V = S.vendor;
  const tabs = Object.entries(VTABS).map(([k, n]) => `<button role="tab" data-vact="tab" data-tab="${k}" aria-selected="${V.vtab === k}">${n}${(n2 => n2 ? ` <span class="cnt">${n2}</span>` : '')(k === 'sell' ? V.basket.reduce((a, b) => a + b.q, 0) : k === 'buy' ? V.buy.length : k === 'trade' ? V.give.length + V.get.length : 0)}</button>`).join('');
  const body = { check:checkHtml, stock:stockHtml, sell:sellHtml, buy:buyHtml, trade:vtradeHtml, ledger:ledgerHtml }[V.vtab] || stockHtml;
  return `<div class="ov">
    <div class="tabs ovtabs" role="tablist" aria-label="Vendor">${tabs}</div>
    ${navigator.onLine === false ? '<p class="small warn-note" style="margin:0">Offline: using saved prices.</p>' : ''}
    ${body()}</div>`;
}
function finderHtml(ctx, placeholder) {
  const res = ctx === 'check' ? [] : UI.vfind[ctx] || [];
  return `<form class="row v-find" data-find="${ctx}" style="flex-wrap:nowrap"><div class="search" style="flex:1"><svg class="i"><use href="#i-search"/></svg><input class="inp" name="q" placeholder="${esc(placeholder)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="${esc(placeholder)}"></div><button class="btn">Find</button></form>
    ${res.length ? `<div class="picker">${res.map(c => `<button class="titem" style="text-align:left" data-vact="pick" data-ctx="${ctx}" data-card="${esc(c.id)}">${thumb(c.id)}<span class="t"><b>${esc(c.name)}</b><span>${esc(c.set_name)} · ${esc(c.number)}${c.rarity ? ' · ' + esc(c.rarity) : ''}</span>${holdTags(c.id)}</span><span class="price small">${priceHtml(priceOf(c))}</span>${ic('plus')}</button>`).join('')}</div>` : ''}`;
}
function stockFilterHtml(ctx) {
  return `<div class="search"><svg class="i"><use href="#i-search"/></svg><input class="inp" data-vfilter="${ctx}" value="${esc(UI.vfilter?.[ctx] || '')}" placeholder="${ctx === 'stock' ? 'Search your stock — name, set or number' : 'Search stock and collection spares'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Search your stock"></div>`;
}
function filteredLots(ctx) {
  const f = (UI.vfilter?.[ctx] || '').toLowerCase().split(/\s+/).filter(Boolean);
  const lots = Object.values(S.stock).filter(l => { const c = S.cards[l.cardId]; if (!c) return false; const hay = `${c.name} ${c.set_name} ${c.set_id} ${c.number} ${VARIANTS[l.v]} ${l.c} ${LANGS[langOf(l)]} ${LSHORT[langOf(l)]}`.toLowerCase(); return f.every(t => hay.includes(t)); });
  const sort = S.vendor.sort;
  return lots.sort(sort === 'value' ? (a, b) => (lotAsk(b) || 0) - (lotAsk(a) || 0) : sort === 'new' ? (a, b) => (b.added || '').localeCompare(a.added || '') : (a, b) => (S.cards[a.cardId]?.name || '').localeCompare(S.cards[b.cardId]?.name || '') || SORTS.release(S.cards[a.cardId], S.cards[b.cardId]));
}
function lotRows(ctx, lots) {
  if (!lots.length) return `<p class="small muted" style="margin:8px 0">${Object.keys(S.stock).length ? (ctx === 'stock' ? 'Nothing in stock matches that search.' : 'Not in stock.') : 'No stock yet. Add cards, buy from a customer, or move spares in from a collection.'}</p>`;
  return lots.slice(0, 300).map(l => { const ask = lotAsk(l), m = lotMarket(l);
    return `<div class="titem lotrow">${thumb(l.cardId)}
      <button class="t" style="background:none;border:0;padding:0;text-align:left" data-vact="${ctx === 'stock' ? 'lot' : ctx === 'sell' ? 'basket-add' : 'give-add'}" data-lot="${l.id}"><b>${lotLabel(l)}</b><span>${cardSub(l.cardId)} · ×${l.q}${l.cost != null ? ` · cost ${GBP.format(l.cost)}` : ''}</span></button>
      <span style="display:grid;justify-items:end"><b class="price">${ask != null ? GBP.format(ask) : '—'}</b><span class="small muted pwrap">${mktBadge(l.cardId, l.v)}mkt ${m != null ? GBP.format(m) : '—'}</span></span>
      ${ctx === 'stock' ? `<button class="btn sm" data-vact="basket-add" data-lot="${l.id}" aria-label="Sell">${ic('plus', 'sm')}Sell</button>` : `<button class="btn sm" data-vact="${ctx === 'sell' ? 'basket-add' : 'give-add'}" data-lot="${l.id}">${ic('plus', 'sm')}Add</button>`}</div>`; }).join('');
}
function stockHtml() {
  const V = S.vendor, col = active(), lots = Object.values(S.stock);
  const copies = lots.reduce((n, l) => n + l.q, 0), mkt = lots.reduce((n, l) => n + (lotMarket(l) || 0) * l.q, 0);
  const cost = lots.reduce((n, l) => n + (l.cost || 0) * l.q, 0), ask = lots.reduce((n, l) => n + (lotAsk(l) || 0) * l.q, 0);
  const T = ledgerTotals(ledgerIn('today'));
  const spares = col ? col.cardIds.reduce((n, id) => n + (S.cards[id] ? spareCount(col, S.cards[id]) : 0), 0) : 0;
  return `<section class="panel">
    <h2>Stock for sale</h2><p class="muted small" style="margin:2px 0 10px">${lots.length ? `${copies} cop${copies === 1 ? 'y' : 'ies'} · asking <b class="price">${GBP.format(ask)}</b> · market ${GBP.format(mkt)} · cost ${GBP.format(cost)}${T.salesN ? `<br>Today: ${T.salesN} sale${T.salesN === 1 ? '' : 's'}, ${GBP.format(T.sales)} taken` : ''}` : 'Cards you’re selling, kept separate from your binders.'}</p>
      <div class="row">
        <button class="btn sm primary" data-vact="toggle-add" aria-expanded="${!!V.adding}">${ic(V.adding ? 'x' : 'plus', 'sm')}${V.adding ? 'Close' : 'Add stock'}</button>
        <button class="btn sm" data-vact="stock-refresh"${Object.keys(S.stock).length ? '' : ' disabled'}>${ic('refresh', 'sm')}Refresh prices</button></div>
      <details class="shop-opts small" style="margin:10px 0 0" data-stockmore${UI.stockMore ? ' open' : ''}><summary><span><b>More</b> · ${spares ? `move ${spares} spare${spares === 1 ? '' : 's'}, ` : ''}stickers, share, export</span></summary><div class="row">
        ${spares ? `<button class="btn sm" data-vact="move-spares">${ic('layers', 'sm')}Move ${spares} spare${spares === 1 ? '' : 's'} here</button>` : ''}
        <button class="btn sm" data-act="labels">${ic('sticker', 'sm')}Price stickers</button>
        <button class="btn sm" data-act="share-trade"${Object.keys(S.stock).length ? '' : ' disabled'}>${ic('share', 'sm')}Share</button>
        <button class="btn sm" data-act="vexport"${Object.keys(S.stock).length ? '' : ' disabled'}>${ic('download', 'sm')}Export…</button>
        <button class="btn sm ghost" data-act="vclear">Clear vendor data…</button></div></details>
    ${V.adding ? `<div style="margin-top:12px;padding:12px;border:1px dashed var(--line-2);border-radius:var(--r)"><b class="small">Add cards to stock</b> <span class="small muted">— search by name or printed code, then set quantity, condition and cost.</span><div style="margin-top:8px">${finderHtml('add', 'Card name or code, e.g. PBL 42')}</div></div>` : ''}
    ${langPanelHtml()}
    ${attentionHtml()}
    <div class="row" style="margin-top:12px;flex-wrap:nowrap"><div style="flex:1">${stockFilterHtml('stock')}</div>
      <select class="inp" data-vin="sort" style="width:auto" aria-label="Sort stock"><option value="name"${V.sort === 'name' ? ' selected' : ''}>Name</option><option value="value"${V.sort === 'value' ? ' selected' : ''}>Price ↓</option><option value="new"${V.sort === 'new' ? ' selected' : ''}>Newest</option></select></div>
    <div class="tlist" id="v-list-stock">${lotRows('stock', filteredLots('stock'))}</div></section>`;
}
function langSelect(key, i, val) {
  return `<select class="inp" data-vin="${key}" data-i="${i}" style="min-height:34px;font-size:13px;padding:0 26px 0 8px;width:auto" aria-label="Language">${Object.entries(LANGS).map(([k, n]) => `<option value="${k}"${k === val ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
}
function langPanelHtml() {
  const V = S.vendor, adj = V.langAdj || {}, set = Object.keys(adj).length;
  return `<details style="margin-top:12px"><summary class="small" style="cursor:pointer;min-height:32px">Languages &amp; pricing${set ? ` · ${Object.entries(adj).map(([k, p]) => `${LSHORT[k]} ${p}%`).join(', ')}` : ''}</summary>
    <div style="padding:10px 0 0;display:grid;gap:10px">
      <p class="small muted" style="margin:0">Market prices come from English-language listings, and as far as I know Cardmarket's price guide isn't split by language. Set what each language is worth as a % of that, e.g. 80 = 80%. Blank = same as English. Used for stock value, asking prices, buy offers and trades.</p>
      <div class="row"><label class="f" for="v-deflang" style="margin:0">New cards default to</label>${langSelect('deflang', 0, V.defLang || 'en').replace('data-i="0"', 'id="v-deflang"')}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">${Object.entries(LANGS).filter(([k]) => k !== 'en').map(([k, n]) => `<label class="row small" style="flex-wrap:nowrap;justify-content:space-between;gap:6px">${n}<input class="inp mono" data-vin="ladj" data-lang="${k}" inputmode="decimal" placeholder="100" value="${adj[k] ? esc(adj[k]) : ''}" style="width:72px;min-height:36px;font-size:15px" aria-label="${n} as % of market"></label>`).join('')}</div>
    </div></details>`;
}
function basketTotals() {
  const B = S.vendor.basket, sub = round2(B.reduce((n, b) => n + (b.unit ?? 0) * b.q, 0));
  const total = S.vendor.total != null ? S.vendor.total : sub;
  const cost = B.reduce((n, b) => { const l = S.stock[b.lotId]; return n + (l?.cost != null ? l.cost * b.q : 0); }, 0);
  const unknown = B.filter(b => S.stock[b.lotId]?.cost == null).reduce((n, b) => n + b.q, 0);
  return { sub, total, profit:round2(total - cost), unknown };
}
function methodPicker(key) {
  return `<div class="tabs" role="radiogroup" aria-label="Payment method">${Object.entries(METHODS).map(([k, n]) => `<button type="button" role="radio" data-vact="method" data-key="${key}" data-m="${k}" aria-selected="${S.vendor[key] === k}" aria-checked="${S.vendor[key] === k}">${n}</button>`).join('')}</div>`;
}
function sellHtml() {
  const V = S.vendor, B = V.basket, t = basketTotals();
  return `<div class="trade${B.length ? ' sale-first' : ''}">
    <section class="panel"><h2>Find in stock</h2><p class="muted">Tap a card to add it to the sale.</p>${stockFilterHtml('sell')}<div class="tlist" id="v-list-sell">${lotRows('sell', filteredLots('sell').filter(l => (B.find(b => b.lotId === l.id)?.q || 0) < l.q))}${spareRowsHtml('sell')}</div></section>
    <section class="panel"><h2>Sale</h2>
      ${B.length ? `<div class="tlist">${B.map((b, i) => { const l = S.stock[b.lotId]; if (!l) return '';
        return `<div class="titem line">${thumb(l.cardId)}<div class="t"><b>${lotLabel(l)}</b><span>${cardSub(l.cardId)} · ${l.q} in stock</span></div>
          <div class="stepper"><button type="button" data-vact="bq" data-i="${i}" data-d="-1" aria-label="One fewer">${ic('minus', 'sm')}</button><output>${b.q}</output><button type="button" data-vact="bq" data-i="${i}" data-d="1" aria-label="One more">${ic('plus', 'sm')}</button></div>
          <div style="display:grid;justify-items:end;gap:4px"><input class="inp mono" data-vin="bunit" data-i="${i}" inputmode="decimal" value="${b.unit != null ? b.unit.toFixed(2) : ''}" placeholder="£ each" style="width:84px;min-height:36px;font-size:15px" aria-label="Price each"><button class="btn sm ghost icon" data-vact="brm" data-i="${i}" aria-label="Remove">${ic('x', 'sm')}</button></div></div>`; }).join('')}</div>
      <div class="ttotal"><span>Subtotal</span><span class="price">${GBP.format(t.sub)}</span></div>
      <div class="row" style="justify-content:space-between;margin-top:8px"><label class="f" for="v-total" style="margin:0">Total charged <small class="muted">(e.g. a bundle deal)</small></label><input id="v-total" class="inp mono" data-vin="total" inputmode="decimal" value="${V.total != null ? V.total.toFixed(2) : ''}" placeholder="${t.sub.toFixed(2)}" style="width:110px"></div>
      <div class="row" style="justify-content:space-between;margin-top:10px">${methodPicker('method')}<span class="small ${t.profit >= 0 ? 'up' : 'down'}">profit ${t.profit >= 0 ? '+' : '−'}${GBP.format(Math.abs(t.profit))}${t.unknown ? ` <span class="muted">(${t.unknown} no cost)</span>` : ''}</span></div>
      <div class="verdict" style="margin-top:12px;font-size:20px">${GBP.format(t.total)}</div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-vact="bclear">Clear</button><button class="btn primary" data-vact="sell"${B.some(b => b.unit == null) ? ' disabled title="Every card needs a price"' : ''}>${ic('check', 'sm')}Complete sale</button></div>`
      : `<p class="small muted">Nothing in this sale yet.</p>`}
    </section></div>`;
}
function buyHtml() {
  const V = S.vendor, L = V.buy;
  const total = round2(L.reduce((n, b) => n + (b.unit ?? buyOffer(b.cardId, b.v, langOf(b)) ?? 0) * b.q, 0)), mkt = L.reduce((n, b) => n + (mktFor(b.cardId, b.v, langOf(b)) || 0) * b.q, 0);
  return `<div class="trade">
    <section class="panel"><h2>Buy from a customer</h2><p class="muted">Search what they're selling. Cards you need or already hold are marked and listed first.</p>
      ${finderHtml('buy', 'Card name or code, e.g. PBL 42')}
      <details class="shop-opts small" style="margin:10px 0 0"${UI.buyOpts ? ' open' : ''} data-buyopts><summary><span><b>Offer</b> · ${esc(V.buyPct)}% of market, rounded down to ${({ 0:'the penny', 0.05:'5p', 0.1:'10p', 0.5:'50p', 1:'£1' })[+V.buyRound] || '10p'}</span></summary>
      <div class="grid2"><div><label class="f" for="v-bpct">Offer % of market</label><input id="v-bpct" class="inp mono" data-vin="buyPct" inputmode="decimal" value="${esc(V.buyPct)}"></div>
        <div><label class="f" for="v-bround">Round offers down to</label><select id="v-bround" class="inp" data-vin="buyRound">${[['0', 'No rounding'], ['0.05', '5p'], ['0.1', '10p'], ['0.5', '50p'], ['1', '£1']].map(([v, n]) => `<option value="${v}"${+V.buyRound === +v ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div></details></section>
    <section class="panel"><h2>Offer</h2>
      ${L.length ? `<div class="tlist">${L.map((b, i) => { const c = S.cards[b.cardId] || {}, off = buyOffer(b.cardId, b.v, langOf(b)), m = mktFor(b.cardId, b.v, langOf(b));
        return `<div class="titem line">${thumb(b.cardId)}<div class="t"><b>${esc(c.name)}</b><span class="pwrap">${cardSub(b.cardId)} · ${mktBadge(b.cardId, b.v)}mkt ${m != null ? GBP.format(m) : '—'} ${priceAge(b.cardId)}</span>${holdTags(b.cardId)}
            ${lineOpts('buy', i, b, `<select class="inp" data-vin="buyv" data-i="${i}" style="min-height:34px;font-size:13px;padding:0 26px 0 8px" aria-label="Printing">${vendorVariants(c).map(v => `<option value="${v}"${v === b.v ? ' selected' : ''}>${VARIANTS[v]}</option>`).join('')}</select>
              <select class="inp" data-vin="buyc" data-i="${i}" style="min-height:34px;font-size:13px;padding:0 26px 0 8px;width:auto" aria-label="Condition">${CONDITIONS.map(k => `<option${k === b.c ? ' selected' : ''}>${k}</option>`).join('')}</select>
              ${langSelect('buyl', i, langOf(b))}`)}${isPattern(b.v) ? patternValueHtml(b.cardId, b.v, true) : ''}</div>
          <div style="display:grid;justify-items:end;gap:4px"><div class="stepper"><button type="button" data-vact="yq" data-i="${i}" data-d="-1" aria-label="One fewer">${ic('minus', 'sm')}</button><output>${b.q}</output><button type="button" data-vact="yq" data-i="${i}" data-d="1" aria-label="One more">${ic('plus', 'sm')}</button></div>
            <input class="inp mono" data-vin="bu" data-i="${i}" inputmode="decimal" value="${b.unit != null ? b.unit.toFixed(2) : ''}" placeholder="${off != null ? off.toFixed(2) : '£ each'}" style="width:84px;min-height:36px;font-size:15px" aria-label="Offer each">
            <button class="btn sm ghost icon" data-vact="yrm" data-i="${i}" aria-label="Remove">${ic('x', 'sm')}</button></div></div>`; }).join('')}</div>
      <div class="ttotal"><span>Market value</span><span class="price">${GBP.format(mkt)}</span></div>
      <div class="row" style="justify-content:space-between;margin-top:10px">${methodPicker('buyMethod')}<span class="small muted">${mkt ? `${Math.round(total / mkt * 100)}% of market` : ''}</span></div>
      <div class="verdict" style="margin-top:12px;font-size:20px">Offer ${GBP.format(total)}</div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-vact="yclear">Clear</button><button class="btn primary" data-vact="buy"${L.some(b => (b.unit ?? buyOffer(b.cardId, b.v, langOf(b))) == null) ? ' disabled title="Every card needs an offer"' : ''}>${ic('check', 'sm')}Complete purchase</button></div>`
      : `<p class="small muted">No cards in this offer yet.</p>`}
    </section></div>`;
}
function vtradeHtml() {
  const V = S.vendor;
  const gv = V.give.reduce((n, g) => { const l = S.stock[g.lotId]; return n + ((l && lotMarket(l)) || 0) * g.q; }, 0);
  const rv = V.get.reduce((n, g) => n + (mktFor(g.cardId, g.v, langOf(g)) || 0) * g.q, 0), diff = rv - gv;
  const line = (side, it, i) => { const isGive = side === 'give', l = isGive ? S.stock[it.lotId] : null, id = isGive ? l?.cardId : it.cardId; if (!id) return '';
    const val = isGive ? lotMarket(l) : mktFor(id, it.v, langOf(it));
    return `<div class="titem line">${thumb(id)}<div class="t"><b>${isGive ? lotLabel(l) : esc(S.cards[id]?.name)}</b><span>${cardSub(id)}${isGive ? ` · ${l.q} in stock` : ''}</span>${isGive ? '' : `${lineOpts('get', i, it, `<select class="inp" data-vin="getv" data-i="${i}" style="min-height:34px;font-size:13px;padding:0 26px 0 8px" aria-label="Printing">${vendorVariants(S.cards[id] || {}).map(x => `<option value="${x}"${x === it.v ? ' selected' : ''}>${VARIANTS[x]}</option>`).join('')}</select>${langSelect('getl', i, langOf(it))}`)}${isPattern(it.v) ? patternValueHtml(id, it.v, true) : ''}`}</div>
      <div class="stepper"><button type="button" data-vact="tq" data-side="${side}" data-i="${i}" data-d="-1" aria-label="One fewer">${ic('minus', 'sm')}</button><output>${it.q}</output><button type="button" data-vact="tq" data-side="${side}" data-i="${i}" data-d="1" aria-label="One more">${ic('plus', 'sm')}</button></div>
      <div style="display:grid;justify-items:end;gap:2px"><span class="price">${val != null ? GBP.format(val * it.q) : '—'}</span><button class="btn sm ghost icon" data-vact="trm" data-side="${side}" data-i="${i}" aria-label="Remove">${ic('x', 'sm')}</button></div></div>`; };
  return `<section class="panel"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2>Trade</h2><button class="btn sm" data-act="open-link">${ic('link', 'sm')}From a shared link</button></div>
    <p class="muted small" style="margin:4px 0 12px">Compared at ${(S.settings.priceSource || CONFIG.priceSource) === 'tcgplayer' ? 'TCGplayer' : 'Cardmarket'} prices.</p>
    <div class="trade">
      <div><b>You give (from stock)</b><div class="tlist">${V.give.map((g, i) => line('give', g, i)).join('') || '<p class="small muted" style="margin:6px 0">Nothing yet. Search your stock or spares.</p>'}</div>
        <div class="ttotal"><span>Total</span><span class="price">${GBP.format(gv)}</span></div><div style="margin-top:8px">${stockFilterHtml('give')}</div><div class="tlist" id="v-list-give" style="max-height:260px;overflow:auto">${UI.vfilter?.give ? lotRows('give', filteredLots('give')) + spareRowsHtml('give') : ''}</div></div>
      <div><b>You get</b><div class="tlist">${V.get.map((g, i) => line('get', g, i)).join('') || '<p class="small muted" style="margin:6px 0">Nothing yet. Search their cards, or open their shared list.</p>'}</div>
        <div class="ttotal"><span>Total</span><span class="price">${GBP.format(rv)}</span></div><div style="margin-top:8px">${finderHtml('get', 'Card name or code, e.g. PBL 42')}</div></div>
    </div>
    ${V.give.length || V.get.length ? `<div class="verdict ${Math.abs(diff) < 0.5 ? '' : diff > 0 ? 'up' : 'down'}" style="margin-top:14px">${Math.abs(diff) < 0.5 ? 'About even' : diff > 0 ? `You come out ${GBP.format(diff)} ahead` : `You give ${GBP.format(-diff)} more than you get`}</div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-vact="tclear">Clear</button><button class="btn primary" data-vact="trade"${V.give.length && V.get.length ? '' : ' disabled'}>${ic('check', 'sm')}Apply trade</button></div>` : ''}
  </section>`;
}
function ledgerHtml() {
  const V = S.vendor, list = ledgerIn(V.range), T = ledgerTotals(list);
  const ranges = { today:'Today', '7d':'Last 7 days', month:'This month', all:'All time' };
  const margin = T.sales ? Math.round(T.profit / Math.max(0.01, T.sales - (T.unknownCost ? 0 : 0)) * 100) : 0;
  return `<section class="panel">
    <div class="row" style="justify-content:space-between"><h2>Sales &amp; purchases</h2>
      <div class="row"><select class="inp" data-vin="range" style="width:auto" aria-label="Period">${Object.entries(ranges).map(([k, n]) => `<option value="${k}"${V.range === k ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <button class="btn sm" data-vact="ledger-csv"${list.length ? '' : ' disabled'}>${ic('download', 'sm')}CSV</button></div></div>
    <div class="stats" style="margin-top:12px">
      <div class="stat"><span class="k">Takings</span><span class="v">${GBP.format(T.sales)}</span><span class="s">cash ${GBP.format(T.by.cash)} · card ${GBP.format(T.by.card)}${T.by.other ? ` · other ${GBP.format(T.by.other)}` : ''}</span></div>
      <div class="stat"><span class="k">Profit</span><span class="v ${T.profit >= 0 ? 'up' : 'down'}">${T.salesN ? (T.profit >= 0 ? '+' : '−') + GBP.format(Math.abs(T.profit)) : '—'}</span><span class="s">${T.salesN ? `${margin}% margin · cost of cards ${GBP.format(T.cogs)}` : 'no sales'}${T.unknownCost ? ` · ${T.unknownCost} sold with no cost` : ''}</span></div>
      <div class="stat"><span class="k">Bought</span><span class="v">${GBP.format(T.bought)}</span><span class="s">${T.buyN} purchase${T.buyN === 1 ? '' : 's'} · cash ${GBP.format(T.paidBy.cash)}</span></div>
      <div class="stat"><span class="k">Cash change</span><span class="v">${(T.by.cash - T.paidBy.cash >= 0 ? '+' : '−') + GBP.format(Math.abs(T.by.cash - T.paidBy.cash))}</span><span class="s">cash taken − cash paid out</span></div>
    </div>
    <div class="tlist" style="margin-top:12px">${list.length ? [...list].reverse().map(t => { const d = new Date(t.at), items = t.lines.reduce((n, l) => n + l.q, 0);
      const prof = t.t === 'sale' ? t.lines.reduce((n, l) => n + (l.cost != null ? (l.unit - l.cost) * l.q : 0), 0) : null;
      const names = t.lines.map(l => `${l.dir === 'out' ? '−' : l.dir === 'in' ? '+' : ''}${l.q > 1 ? l.q + '× ' : ''}${esc(S.cards[l.cardId]?.name || l.cardId)}${l.v && l.v !== 'normal' ? ' (' + esc(VARIANTS[l.v] || l.v) + ')' : ''}${langOf(l) !== 'en' ? ' [' + LSHORT[langOf(l)] + ']' : ''}`).join(', ');
      return `<div class="titem" style="grid-template-columns:1fr auto auto;${t.void ? 'opacity:.5' : ''}"><div class="t"><b>${t.t === 'sale' ? 'Sale' : t.t === 'buy' ? 'Bought' : 'Trade'} · ${d.toLocaleDateString('en-GB', { day:'numeric', month:'short' })} ${d.toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })}${t.t !== 'trade' ? ' · ' + esc(METHODS[t.method] || t.method) : ''}${t.void ? ' · VOID' : ''}</b><span style="white-space:normal">${items} card${items === 1 ? '' : 's'}: ${names}</span></div>
        <span style="display:grid;justify-items:end"><b class="price"${t.void ? ' style="text-decoration:line-through"' : ''}>${t.t === 'buy' ? '−' : ''}${GBP.format(t.total)}</b>${prof != null ? `<span class="small ${prof >= 0 ? 'up' : 'down'}">${prof >= 0 ? '+' : '−'}${GBP.format(Math.abs(prof))}</span>` : ''}</span>
        ${t.void ? '<span></span>' : `<button class="btn sm ghost" data-vact="void" data-id="${esc(t.id)}">Void</button>`}</div>`; }).join('') : '<p class="small muted">Nothing recorded in this period.</p>'}</div>
  </section>`;
}

/* ==========================================================================
   ACTIONS
   ========================================================================== */
function vSave(full = true) { save(); if (full) renderVendor(); }
async function vendorAction(t, e) {
  const V = S.vendor, a = t.dataset.vact, i = +t.dataset.i;
  switch (a) {
    case 'tab': { const tab = VTABS[t.dataset.tab] ? t.dataset.tab : 'stock'; withTransition(() => { V.vtab = tab; vSave(); }); break; }
    case 'toggle-add': V.adding = !V.adding; vSave(); break;
    case 'lot': openLot(t.dataset.lot); break;
    case 'basket-add': {
      const l = S.stock[t.dataset.lot]; if (!l) return;
      const b = V.basket.find(x => x.lotId === l.id);
      if (b) { if (b.q < l.q) b.q++; else { toast('That’s all the copies in stock', 'warn'); return; } }
      else V.basket.push({ lotId:l.id, q:1, unit:lotAsk(l) });
      V.total = null; vSave();
      if (V.vtab !== 'sell') toast(`Added to sale (${V.basket.reduce((n, x) => n + x.q, 0)})`, 'success', { label:'Go to sale', fn:() => { V.vtab = 'sell'; vSave(); } });
      if (await freshen([l.cardId])) { const bb = V.basket.find(x => x.lotId === l.id); if (bb && l.price == null) bb.unit = lotAsk(l); renderVendor(); }
      break; }
    case 'bq': { const b = V.basket[i], l = S.stock[b?.lotId]; if (!b || !l) return; b.q = Math.max(1, Math.min(l.q, b.q + Number(t.dataset.d))); V.total = null; vSave(); break; }
    case 'brm': V.basket.splice(i, 1); V.total = null; vSave(); break;
    case 'bclear': V.basket = []; V.total = null; vSave(); break;
    case 'method': if (METHODS[t.dataset.m]) { V[t.dataset.key === 'buyMethod' ? 'buyMethod' : 'method'] = t.dataset.m; vSave(); } break;
    case 'sell': completeSale(); break;
    case 'pick': await pickCard(t.dataset.ctx, t.dataset.card); break;
    case 'yq': { const b = V.buy[i]; if (!b) return; b.q = Math.max(1, Math.min(999, b.q + Number(t.dataset.d))); vSave(); break; }
    case 'yrm': V.buy.splice(i, 1); vSave(); break;
    case 'yclear': V.buy = []; vSave(); break;
    case 'buy': completeBuy(); break;
    case 'give-add': { const l = S.stock[t.dataset.lot]; if (!l) return; const g = V.give.find(x => x.lotId === l.id); if (g) g.q = Math.min(l.q, g.q + 1); else V.give.push({ lotId:l.id, q:1 }); vSave(); break; }
    case 'tq': { const arr = V[t.dataset.side], it = arr?.[i]; if (!it) return; const max = t.dataset.side === 'give' ? (S.stock[it.lotId]?.q || 1) : 999; it.q = Math.max(1, Math.min(max, it.q + Number(t.dataset.d))); vSave(); break; }
    case 'trm': V[t.dataset.side]?.splice(i, 1); vSave(); break;
    case 'tclear': V.give = []; V.get = []; vSave(); break;
    case 'trade': completeTrade(); break;
    case 'void': voidTxn(t.dataset.id, snapshot()); break;   // straight away, with Undo
    case 'move-spares': moveSpares(); break;
    case 'spare-to': {   // one spare copy: collection → stock → this sale / trade
      const col = S.collections[t.dataset.col], id = t.dataset.card, snap = snapshot(), l = spareToStock(col, id, t.dataset.sv);
      if (!l) { toast('That spare is no longer there', 'warn'); renderVendor(); return; }
      if (t.dataset.ctx === 'give') { const g = V.give.find(x => x.lotId === l.id); if (g) g.q = Math.min(l.q, g.q + 1); else V.give.push({ lotId:l.id, q:1 }); }
      else { const b = V.basket.find(x => x.lotId === l.id); if (b) b.q = Math.min(l.q, b.q + 1); else V.basket.push({ lotId:l.id, q:1, unit:lotAsk(l) }); V.total = null; }
      vSave(); undoable(`Moved 1 spare from “${col.name}” into stock and added it to the ${t.dataset.ctx === 'give' ? 'trade' : 'sale'}`, snap);
      if (await freshen([id])) { const bb = V.basket.find(x => x.lotId === l.id); if (bb && l.price == null) bb.unit = lotAsk(l); renderVendor(); }
      break; }
    case 'stock-refresh': refreshStockPrices(); break;
    case 'pcv': UI.pcV[t.dataset.card] = t.dataset.v; renderVendor(); break;
    case 'pc-clear': UI.vfind.check = []; renderVendor(); document.querySelector('form[data-find="check"] input')?.focus(); break;
    case 'pc-sell': { const lot = Object.values(S.stock).filter(l => l.cardId === t.dataset.card && l.v === t.dataset.v).sort((x, y) => (lotAsk(y) || 0) - (lotAsk(x) || 0))[0];
      if (lot) vendorAction({ dataset:{ vact:'basket-add', lot:lot.id } }); break; }
    case 'pc-buy': case 'pc-get': {
      const id = t.dataset.card, vv = t.dataset.v, dl = V.defLang && LANGS[V.defLang] ? V.defLang : 'en', list = a === 'pc-buy' ? V.buy : V.get;
      const ex = list.find(b => b.cardId === id && b.v === vv && langOf(b) === dl);
      if (ex) ex.q++; else list.push(a === 'pc-buy' ? { cardId:id, v:vv, c:'NM', lang:dl, q:1, unit:null } : { cardId:id, v:vv, c:'NM', lang:dl, q:1 });
      vSave(false); toast(a === 'pc-buy' ? `Added to purchase (${V.buy.reduce((n, b) => n + b.q, 0)})` : `Added to trade-in (${V.get.reduce((n, b) => n + b.q, 0)})`, 'success',
        { label:a === 'pc-buy' ? 'Go to Buy' : 'Go to Trade', fn:() => { V.vtab = a === 'pc-buy' ? 'buy' : 'trade'; vSave(); } }); break; }
    case 'follow-rule': { const l = S.stock[t.dataset.lot]; if (l) { const snap = snapshot(); l.price = null; vSave(); undoable('Now following your sticker rule', snap); } break; }
    case 'follow-rule-all': { const snap = snapshot(), L2 = attentionLists().drift; L2.forEach(l => { l.price = null; }); vSave(); undoable(`${L2.length} lot(s) now follow your sticker rule`, snap); break; }
    case 'markdown': case 'markdown-all': { const snap = snapshot(), L2 = a === 'markdown' ? [S.stock[t.dataset.lot]].filter(Boolean) : attentionLists().stale;
      L2.forEach(l => { const p = lotAsk(l); if (p > 0) { l.price = round2(Math.max(0.01, p * 0.9)); l.lastSold = today(); } }); vSave();   // marking down restarts the clock
      undoable(`Marked ${L2.length} lot(s) down 10%`, snap); break; }
    case 'stock-csv': download(`PokeBinder_stock_${today()}.csv`, stockCsv(), 'text/csv;charset=utf-8'); break;
    case 'ledger-csv': download(`PokeBinder_ledger_${V.range}_${today()}.csv`, ledgerCsv(ledgerIn(V.range)), 'text/csv;charset=utf-8'); break;
  }
}
function spareToStock(col, id, sv) {
  const c = S.cards[id], rec = col?.copies?.[id]?.[sv]; if (!c || !rec || !sparesOf(col, c).some(s => s.v === sv)) return null;
  rec.q -= 1; const l = addToStock(id, sv === 'any' ? primaryVariant(c, col) : sv, rec.c, 1, rec.p ?? null, 'spares', rec.l || 'en');
  syncOwned(col); col.updated = Date.now(); return l;
}
/* ---------- a friend's or vendor's shared list → Trade / Buy ----------
   Their list: the cards you ticked go to "You get" (or Buy, at their asking price). A want list: your matching stock,
   or a spare from a collection, goes to "You give". Opening their two links one after the other fills both sides. */
const shareGive = i => {   // what you could hand over for a card on someone's want list
  const lots = Object.values(S.stock || {}).filter(l => l.cardId === i.id && (!i.variant || l.v === i.variant)).filter(l => (S.vendor?.give?.find(g => g.lotId === l.id)?.q || 0) < l.q);
  if (lots.length) return { lot:lots[0], n:lots.reduce((n, l) => n + l.q, 0) };
  const c = S.cards[i.id]; if (!c) return null;
  for (const col of S.order.map(x => S.collections[x])) { if (!col.cardIds.includes(i.id)) continue;
    const sp = sparesOf(col, c).find(s => !i.variant || (s.v === 'any' ? primaryVariant(c, col) : s.v) === i.variant); if (sp) return { col, sv:sp.v, n:sp.n }; }
  return null;
};
async function shareCardId(i) {   // make sure the card exists on this device; returns its id here
  if (S.cards[i.id]) return i.id;
  if (i.src === 'P') { try { const [c] = await apiFetchAll(`id:"${i.id}"`); if (c) { mergeCard(c); return c.id; } } catch { /* try TCGdex */ } }
  const sets = i.src === 'T' ? [[i.tdLang, i.tdSet]] : [...(Object.hasOwn(PT_TO_TD, i.set_id) ? PT_TO_TD[i.set_id] : []), i.set_id].map(s => ['en', s]);
  for (const [lang, set] of sets) { try { const b = (await tdSet(lang, set))?.m?.[normNo(i.local || i.number)], j = b && await tdJson(lang, `/cards/${encodeURIComponent(b.id)}`); if (j) { const c = await tdToCard(j, lang); mergeCard(c); return c.id; } } catch { /* offline */ } }
  return null;
}
async function useShared(to) {
  const data = UI.share, picks = data ? data.items.filter((_, k) => UI.sharePick?.has(k)) : []; if (!picks.length) return;
  initVendorState(); const V = S.vendor, snap = snapshot(), btns = $$('#share-view [data-act=share-use]'); btns.forEach(b => b.disabled = true);
  let done = 0, failed = 0; const ids = [];
  if (data.kind === 'want') {
    for (const i of picks) { const g = shareGive(i), l = g?.lot || (g ? spareToStock(g.col, i.id, g.sv) : null); if (!l) { failed++; continue; }
      const ex = V.give.find(x => x.lotId === l.id); if (ex) ex.q = Math.min(l.q, ex.q + 1); else V.give.push({ lotId:l.id, q:1 }); ids.push(l.cardId); done++; }
  } else {
    const got = []; for (let k = 0; k < picks.length; k += 6) got.push(...await Promise.all(picks.slice(k, k + 6).map(shareCardId)));
    picks.forEach((i, k) => { const id = got[k]; if (!id) { failed++; return; }
      const vv = i.variant || primaryVariant(S.cards[id]), lang = LANGS[i.lang] ? i.lang : 'en', list = to === 'buy' ? V.buy : V.get;
      if (!list.some(x => x.cardId === id && x.v === vv && langOf(x) === (cardLang(id) || lang))) list.push({ cardId:id, v:vv, c:'NM', lang, q:1, ...(to === 'buy' ? { unit:i.gbp > 0 ? i.gbp : null } : {}) });
      ids.push(id); done++; });
  }
  btns.forEach(b => b.disabled = false);
  if (!done) { toast('Couldn’t load those cards. Check your connection and try again.', 'warn'); return; }
  V.vtab = to === 'buy' ? 'buy' : 'trade'; UI.view = S.settings.view = 'vendor'; save(); closeShare(); window.scrollTo({ top:0 });
  undoable(`${done} card${done === 1 ? '' : 's'} added to ${to === 'buy' ? 'Buy' : data.kind === 'want' ? 'You give' : 'You get'}${failed ? ` · ${failed} couldn't be added` : ''}`, snap);
  if (await freshen(ids) && UI.view === 'vendor') renderVendor();
}
async function pickCard(ctx, id) {
  const c = (UI.vfind[ctx] || []).find(x => x.id === id) || S.cards[id]; if (!c) return;
  mergeCard(c); const V = S.vendor, v = primaryVariant(S.cards[id]);
  if (ctx === 'add') { UI.vfind.add = []; openLot(null, id); return; }
  const dl = V.defLang && LANGS[V.defLang] ? V.defLang : 'en';
  if (ctx === 'buy') { const ex = V.buy.find(b => b.cardId === id && b.v === v && langOf(b) === dl); if (ex) ex.q++; else V.buy.push({ cardId:id, v, c:'NM', lang:dl, q:1, unit:null }); UI.vfind.buy = []; }
  if (ctx === 'get') { const ex = V.get.find(b => b.cardId === id && b.v === v && langOf(b) === dl); if (ex) ex.q++; else V.get.push({ cardId:id, v, c:'NM', lang:dl, q:1 }); UI.vfind.get = []; }
  vSave();
  if (await freshen([id])) renderVendor();
}
function completeSale() {
  const V = S.vendor, t = basketTotals(); if (!V.basket.length) return;
  const snap = snapshot();
  const scale = t.sub > 0 ? t.total / t.sub : 1;   // a bundle price is spread across the lines so per-card profit stays meaningful
  const lines = [];
  for (const b of V.basket) { const l = S.stock[b.lotId]; if (!l) continue; l.lastSold = today(); const n = takeFromStock(l.id, b.q); if (!n) continue;
    lines.push({ cardId:l.cardId, v:l.v, c:l.c, lang:langOf(l), q:n, unit:round2((b.unit || 0) * scale), cost:l.cost ?? null }); }
  if (!lines.length) { toast('Those cards are no longer in stock', 'error'); return; }
  record('sale', V.method, lines, t.total); V.basket = []; V.total = null; vSave();
  undoable(`Sold for ${GBP.format(t.total)} (${METHODS[V.method]})`, snap);
}
function completeBuy() {
  const V = S.vendor; if (!V.buy.length) return;
  const snap = snapshot(), lines = [];
  for (const b of V.buy) { const lang = langOf(b), unit = b.unit ?? buyOffer(b.cardId, b.v, lang); if (unit == null) continue;
    lines.push(...receive(b, unit, 'buy', { unit })); }
  const total = lines.reduce((n, l) => n + l.unit * l.q, 0);
  record('buy', V.buyMethod, lines, total); V.buy = []; vSave();
  undoable(`Bought for ${GBP.format(total)}: ${receivedMsg(lines)}`, snap);
}
function completeTrade() {
  const V = S.vendor; if (!V.give.length || !V.get.length) return;
  const snap = snapshot(), lines = [];
  let basis = 0;   // what the cards you gave cost you (market value where cost unknown) becomes the cost of what you got
  for (const g of V.give) { const l = S.stock[g.lotId]; if (!l) continue; const n = takeFromStock(l.id, g.q); if (!n) continue;
    basis += (l.cost ?? lotMarket(l) ?? 0) * n; lines.push({ cardId:l.cardId, v:l.v, c:l.c, lang:langOf(l), q:n, unit:lotMarket(l) ?? 0, cost:l.cost ?? null, dir:'out' }); }
  const getVal = V.get.reduce((n, g) => n + (mktFor(g.cardId, g.v, langOf(g)) || 0) * g.q, 0);
  for (const g of V.get) { const m = mktFor(g.cardId, g.v, langOf(g)) || 0, unitCost = getVal > 0 ? round2(basis * (m / getVal)) : round2(basis / V.get.reduce((n, x) => n + x.q, 0));
    lines.push(...receive(g, unitCost, 'trade', { unit:m, dir:'in' })); }
  record('trade', 'other', lines, getVal); V.give = []; V.get = []; vSave();
  undoable(`Trade done: ${receivedMsg(lines)}`, snap);
}
/* Spares → stock. A picker, not all-or-nothing: every spare is listed with its own quantity
   (defaults to all), so you can keep some back for trading or a second binder. */
function moveSpares() {
  const col = active(); if (!col) return;
  const plan = [];
  for (const id of col.cardIds) { const c = S.cards[id]; if (!c) continue;
    for (const sp of sparesOf(col, c)) { const rec = col.copies[id][sp.v] || {};
      plan.push({ id, sv:sp.v, v:sp.v === 'any' ? primaryVariant(c, col) : sp.v, max:sp.n, n:sp.n, c:rec.c || '', l:rec.l || 'en' }); } }
  if (!plan.length) return;
  plan.sort((x, y) => (mktFor(y.id, y.v, y.l) || 0) - (mktFor(x.id, x.v, x.l) || 0));
  UI.spares = { colId:col.id, plan };
  $('#sp-sub').textContent = `From “${col.name}”. The copy in each binder pocket stays; condition, language and the price you paid come with the spare.`;
  renderSpares(); $('#dlg-spares').showModal();
}
function renderSpares() {
  const P = UI.spares?.plan || [], n = P.reduce((a, p) => a + p.n, 0), val = P.reduce((a, p) => a + (mktFor(p.id, p.v, p.l) || 0) * p.n, 0);
  $('#sp-body').innerHTML = `<div class="row" style="justify-content:space-between"><span class="small muted">${P.length} card${P.length === 1 ? '' : 's'} with spares · sorted by value</span>
      <span class="row"><button class="btn sm ghost" data-sp="all">All</button><button class="btn sm ghost" data-sp="none">None</button></span></div>
    <div class="tlist">${P.map((p, i) => { const m = mktFor(p.id, p.v, p.l);
      return `<div class="titem line">${thumb(p.id)}<span class="t"><b>${lotLabel({ cardId:p.id, v:p.v, lang:p.l, c:p.c })}</b><span>${cardSub(p.id)} · ${p.max} spare${p.max === 1 ? '' : 's'}</span></span>
        <div class="stepper"><button type="button" data-sp="q" data-i="${i}" data-d="-1" aria-label="One fewer"${p.n ? '' : ' disabled'}>${ic('minus', 'sm')}</button><output>${p.n}</output><button type="button" data-sp="q" data-i="${i}" data-d="1" aria-label="One more"${p.n < p.max ? '' : ' disabled'}>${ic('plus', 'sm')}</button></div>
        <span class="small" style="text-align:right">${m != null ? `${GBP.format(m)}<br><span class="muted">each</span>` : '<span class="muted">no price</span>'}</span></div>`; }).join('')}</div>`;
  $('#sp-go').disabled = !n;
  $('#sp-go').textContent = n ? `Move ${n} to stock${val ? ` (${GBP.format(val)})` : ''}` : 'Move to stock';
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-sp]'); if (!t || !UI.spares) return;
  const P = UI.spares.plan, k = t.dataset.sp;
  if (k === 'all') P.forEach(p => p.n = p.max);
  else if (k === 'none') P.forEach(p => p.n = 0);
  else if (k === 'q') { const p = P[+t.dataset.i]; if (p) p.n = Math.max(0, Math.min(p.max, p.n + +t.dataset.d)); }
  renderSpares();
});
$('#sp-go').addEventListener('click', () => {
  const col = S.collections[UI.spares?.colId]; if (!col) return;
  const pick = UI.spares.plan.filter(p => p.n > 0), n = pick.reduce((a, p) => a + p.n, 0); if (!n) return;
  const snap = snapshot();
  for (const p of pick) { const rec = col.copies[p.id]?.[p.sv]; if (!rec) continue;
    const take = Math.min(p.n, rec.q || 0); if (take <= 0) continue;   // binder changed underneath us: never go negative
    rec.q -= take; addToStock(p.id, p.v, rec.c, take, rec.p ?? null, 'spares', rec.l || 'en'); }
  $('#dlg-spares').close(); UI.spares = null;
  syncOwned(col); col.updated = Date.now(); S.vendor.vtab = 'stock'; vSave();
  undoable(`Moved ${n} spare${n === 1 ? '' : 's'} into stock`, snap);
});

/* Refresh every stock card's Cardmarket price (TCGdex), then re-run Needs attention.
   Lots that follow the sticker rule re-price themselves; hand-set prices are left alone. */
async function refreshStockPrices() {
  const ids = [...new Set(Object.values(S.stock).map(l => l.cardId))].filter(id => S.cards[id] && !S.cards[id].custom);
  if (!ids.length) { toast('No stock cards to price', 'warn'); return; }
  if (navigator.onLine === false) { toast('Offline — using saved prices', 'warn'); return; }
  const btn = $('[data-vact=stock-refresh]'); if (btn) { btn.disabled = true; btn.textContent = 'Refreshing…'; }
  const before = attentionLists(); let done = 0;
  try {
    ids.forEach(id => { if (S.cards[id].price?.td) S.cards[id].price.td.fetched = ''; });   // force, like the binder refresh
    const got = await tcgdexPrices(ids, (n, t) => { done = n; const b = $('[data-vact=stock-refresh]'); if (b) b.textContent = `Refreshing ${n} / ${t}`; });
    const jaIds = Object.values(S.stock).filter(l => langOf(l) === 'ja' && !cardLang(l.cardId)).map(l => l.cardId);
    if (jaIds.length) await refreshJpFor(jaIds, (n, t) => { const b = $('[data-vact=stock-refresh]'); if (b) b.textContent = `Japanese prints ${n} / ${t}`; });
    save(); renderVendor();
    const A = attentionLists(), moved = A.drift.length, stick = A.sticker.length;
    const unpriced = ids.filter(id => !S.cards[id].price?.td).length;
    toast(`Prices refreshed for ${got} of ${ids.length} stock card${ids.length === 1 ? '' : 's'}` +
      (tdFailed ? ` · ${tdFailed} couldn't be checked (TCGdex busy or offline) — try again in a minute` : unpriced ? ` · ${unpriced} have no Cardmarket price` : '') +
      (moved || stick ? ` · Needs attention: ${moved} price${moved === 1 ? '' : 's'} moved, ${stick} sticker${stick === 1 ? '' : 's'} out of date` : ''),
      tdFailed ? 'warn' : 'success', (moved + stick) > (before.drift.length + before.sticker.length) ? { label:'Show', fn:() => { S.vendor.attnOpen = true; vSave(); } } : undefined);
  } catch (e) { renderVendor(); toast(`Price refresh stopped after ${done} cards: ${e.message}`, 'error'); }
}

/* ---------- lot editor ---------- */
function openLot(lotId, newCardId) {
  const l = lotId ? S.stock[lotId] : null, id = l ? l.cardId : newCardId, c = S.cards[id]; if (!c) return;
  UI.lot = { lotId, cardId:id };
  $('#lot-title').textContent = c.name;
  $('#lot-sub').innerHTML = `${cardSub(id)}${c.rarity ? ' · ' + esc(c.rarity) : ''}`;
  $('#lot-img').innerHTML = thumb(id);
  $('#lot-v').innerHTML = vendorVariants(c).map(v => `<option value="${v}"${v === (l?.v || primaryVariant(c)) ? ' selected' : ''}>${VARIANTS[v]}</option>`).join('');
  $('#lot-c').value = l?.c || 'NM'; $('#lot-q').value = l?.q || 1;
  $('#lot-l').innerHTML = Object.entries(LANGS).map(([k, n]) => `<option value="${k}"${k === (cardLang(id) || (l ? langOf(l) : (S.vendor.defLang || 'en'))) ? ' selected' : ''}>${n}</option>`).join('');
  $('#lot-l').disabled = !!cardLang(id);   // fixed for cards that are themselves Japanese/Korean/Chinese
  $('#lot-cost').value = l?.cost != null ? l.cost.toFixed(2) : ''; $('#lot-price').value = l?.price != null ? l.price.toFixed(2) : '';
  $('#lot-del').classList.toggle('hidden', !l); $('#lot-save').textContent = l ? 'Save' : 'Add to stock';
  lotMarketNote(); $('#dlg-lot').showModal();
  freshen([id]).then(ok => { if (ok) lotMarketNote(); });
}
function lotMarketNote() {
  const id = UI.lot?.cardId, v = $('#lot-v').value, lang = $('#lot-l').value || 'en', m = mktFor(id, v, lang), rp = rulePrice({ id, v, lang });
  $('#lot-market').innerHTML = `Market ${m != null ? GBP.format(m) : '—'}${cardLang(id) ? ` (${LANGS[cardLang(id)]} card — priced as ${LANGS[cardLang(id)]} already)` : lang !== 'en' && langFactor(lang) !== 1 ? ` (${Math.round(langFactor(lang) * 100)}% for ${LANGS[lang]})` : ''} ${priceAge(id)} · selling rule gives ${rp != null ? GBP.format(rp) : '—'}`;
  $('#lot-price').placeholder = rp != null ? rp.toFixed(2) : '£';
  $('#lot-ppv').innerHTML = isPattern(v) ? patternValueHtml(id, v, true) : fixHtml(id, v);
}
$('#lot-v').addEventListener('change', lotMarketNote);
$('#lot-l').addEventListener('change', () => { lotMarketNote(); if ($('#lot-l').value === 'ja' && UI.lot?.cardId) refreshJpFor([UI.lot.cardId]).then(() => { if ($('#dlg-lot').open) lotMarketNote(); }); });
$('#lot-save').addEventListener('click', () => {
  const { lotId, cardId } = UI.lot, v = $('#lot-v').value, c = CONDITIONS.includes($('#lot-c').value) ? $('#lot-c').value : '', lang = LANGS[$('#lot-l').value] ? $('#lot-l').value : 'en';
  const q = Math.max(0, Math.min(9999, Math.floor(vNum($('#lot-q').value) ?? 1))), cost = vNum($('#lot-cost').value), price = vNum($('#lot-price').value);
  const costV = cost != null && cost >= 0 && cost < 1e5 ? round2(cost) : null, priceV = price > 0 && price < 1e5 ? round2(price) : null;
  if (lotId) {
    const l = S.stock[lotId]; if (!l) return;
    if (!q) delete S.stock[lotId];
    else { const other = findLot(cardId, v, c, lang);
      if (other && other.id !== l.id) { delete S.stock[l.id]; addToStock(cardId, v, c, q, costV, l.src, lang); if (priceV) other.price = priceV; }   // edited into an existing lot: merge
      else Object.assign(l, { v, c, lang, q, cost:costV, price:priceV }); }
  } else if (q) { const l = addToStock(cardId, v, c, q, costV, 'manual', lang); if (priceV) l.price = priceV; }
  $('#dlg-lot').close(); vSave(); toast(lotId ? 'Stock updated' : `Added ${q} to stock`, 'success');
});
$('#lot-del').addEventListener('click', async () => {
  const { lotId } = UI.lot; if (!lotId) return;
  const snap = snapshot(); delete S.stock[lotId]; $('#dlg-lot').close(); vSave(); undoable('Removed from stock', snap);
});
$('#lot-sell').addEventListener('click', () => { const { lotId } = UI.lot; $('#dlg-lot').close(); if (lotId) vendorAction({ dataset:{ vact:'basket-add', lot:lotId } }); });

/* ---------- inputs ---------- */
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset?.vin || UI.view !== 'vendor') return;
  const V = S.vendor, i = +el.dataset.i, k = el.dataset.vin;
  if (k === 'sort' && ['name', 'value', 'new'].includes(el.value)) V.sort = el.value;
  else if (k === 'range' && ['today', '7d', 'month', 'all'].includes(el.value)) V.range = el.value;
  else if (k === 'staleDays') { const n = Math.floor(vNum(el.value)); V.staleDays = n >= 7 && n <= 3650 ? n : 90; V.attnOpen = true; }
  else if (k === 'drift') { const n = vNum(el.value); V.drift = n >= 1 && n <= 500 ? n : 15; V.attnOpen = true; }
  else if (k === 'bunit') { const n = vNum(el.value); if (V.basket[i]) V.basket[i].unit = n > 0 && n < 1e5 ? round2(n) : null; V.total = null; }
  else if (k === 'total') { const n = vNum(el.value); V.total = n >= 0 && n < 1e6 && el.value.trim() !== '' ? round2(n) : null; }
  else if (k === 'buyPct') { const n = vNum(el.value); V.buyPct = n > 0 && n <= 200 ? n : 60; }
  else if (k === 'buyRound') V.buyRound = [0, 0.05, 0.1, 0.5, 1].includes(+el.value) ? +el.value : 0.1;
  else if (k === 'bu') { const n = vNum(el.value); if (V.buy[i]) V.buy[i].unit = n >= 0 && n < 1e5 && el.value.trim() !== '' ? round2(n) : null; }
  else if (k === 'buyv') { if (V.buy[i] && VARIANTS[el.value]) V.buy[i].v = el.value; }
  else if (k === 'getto' || k === 'buyto') { const it = (k === 'getto' ? V.get : V.buy)[i]; if (it) it.to = S.collections[el.value] ? el.value : ''; }
  else if (k === 'getv') { if (V.get[i] && VARIANTS[el.value]) V.get[i].v = el.value; }
  else if (k === 'buyc') { if (V.buy[i] && CONDITIONS.includes(el.value)) V.buy[i].c = el.value; }
  else if (k === 'buyl') { if (V.buy[i] && LANGS[el.value]) { V.buy[i].lang = el.value; if (el.value === 'ja') { const id = V.buy[i].cardId; refreshJpFor([id]).then(() => renderVendor()); } } }
  else if (k === 'getl') { if (V.get[i] && LANGS[el.value]) { V.get[i].lang = el.value; if (el.value === 'ja') { const id = V.get[i].cardId; refreshJpFor([id]).then(() => renderVendor()); } } }
  else if (k === 'deflang') { if (LANGS[el.value]) V.defLang = el.value; }
  else if (k === 'ladj') { const n = vNum(el.value), lg = el.dataset.lang; if (LANGS[lg] && lg !== 'en') { (V.langAdj ||= {}); if (n > 0 && n <= 500) V.langAdj[lg] = n; else delete V.langAdj[lg]; } }
  else return;
  vSave();
});
document.addEventListener('toggle', e => { if (e.target.classList?.contains('attn')) S.vendor.attnOpen = e.target.open; else if (e.target.matches?.('[data-buyopts]')) UI.buyOpts = e.target.open; else if (e.target.matches?.('[data-stockmore]')) UI.stockMore = e.target.open; else if (e.target.dataset?.line && e.target.isConnected) { UI.lineOpen ||= new Set(); e.target.open ? UI.lineOpen.add(e.target.dataset.line) : UI.lineOpen.delete(e.target.dataset.line); } }, true);
let vfT;
document.addEventListener('input', e => {
  const ctx = e.target.dataset?.vfilter; if (!ctx) return;
  clearTimeout(vfT); vfT = setTimeout(() => {   // update just the list so the search box keeps focus
    (UI.vfilter ||= {})[ctx] = e.target.value.trim();
    const box = $('#v-list-' + ctx); if (!box) return;
    let lots = filteredLots(ctx);
    if (ctx === 'sell') lots = lots.filter(l => (S.vendor.basket.find(b => b.lotId === l.id)?.q || 0) < l.q);
    box.innerHTML = ctx === 'give' && !UI.vfilter.give ? '' : lotRows(ctx, lots) + (ctx === 'sell' || ctx === 'give' ? spareRowsHtml(ctx) : '');
  }, 120);
});
document.addEventListener('submit', async e => {
  const ctx = e.target.dataset?.find; if (!ctx) return;
  e.preventDefault();
  const term = e.target.q.value.trim(); if (!term) return;
  const btn = e.target.querySelector('button'); btn.disabled = true;
  try {
    const local = localVendorMatches(term);
    if (local.length && ctx !== 'check') { UI.vfind[ctx] = byHolding(local).slice(0, 40); renderVendor(); document.querySelector(`form[data-find="${ctx}"] input`).value = term; }   // yours first, straight away
    const got = await vendorSearch(term), seen = new Set(local.map(c => c.id));
    UI.vfind[ctx] = byHolding([...local, ...got.filter(c => !seen.has(c.id))]).slice(0, ctx === 'check' ? 12 : 40);
    if (!UI.vfind[ctx].length) toast('No cards found', 'warn');
  } catch {
    const t = term.toLowerCase(), local = localVendorMatches(term), seen = new Set(local.map(c => c.id));
    UI.vfind[ctx] = byHolding([...local, ...Object.values(S.cards).filter(c => !seen.has(c.id) && c.name.toLowerCase().includes(t))]).slice(0, 40);
    toast(`Offline — showing ${UI.vfind[ctx].length} card(s) saved on this device`, 'warn');
  } finally { btn.disabled = false; }
  if (ctx === 'check') { UI.vfind.check.forEach(mergeCard); UI.vfind.check = UI.vfind.check.map(c => S.cards[c.id] || c);
    renderVendor(); freshen(UI.vfind.check.map(c => c.id)).then(ok => { if (ok && S.vendor.vtab === 'check') renderVendor(); }); }
  renderVendor();
  const box = document.querySelector(`form[data-find="${ctx}"] input`); if (box) { box.value = term; box.focus(); }
});
window.addEventListener('online', () => { if (UI.view === 'vendor') renderVendor(); });
window.addEventListener('offline', () => { if (UI.view === 'vendor') renderVendor(); });

/* ---------- sharing & exports ---------- */
function shareStock() {
  const lots = Object.values(S.stock); if (!lots.length) { toast('Your stock is empty', 'warn'); return; }
  const name = L().stall || 'For sale';
  shareRows(lots.map(l => ({ col:{ name }, c:{ ...S.cards[l.cardId], cardId:l.cardId, variant:l.v === 'normal' ? '' : l.v, lang:langOf(l) }, sp:l.q, own:true, price:lotAsk(l) })), 'sale');
}
function stockCsv(lots = Object.values(S.stock), o = {}) {
  const prices = o.prices !== false, cost = o.cost !== false;   // cost = what you paid; never part of a shared list
  const cols = [['card_id'], ['name'], ['printing'], ['condition'], ['language'], ['set_name'], ['set_id'], ['number'], ['rarity'], ['quantity'], ['cost_each_gbp', 'c'], ['asking_each_gbp', 'p'], ['market_each_gbp', 'p'], ['price_date', 'p'], ['added'], ['source']]
    .filter(([, k]) => k === 'c' ? cost : k === 'p' ? prices : true).map(([h]) => h);
  const rows = lots.map(l => { const c = S.cards[l.cardId] || {}, pi = priceOf(c, l.v), r = { card_id:l.cardId, name:c.name, printing:VARIANTS[l.v], condition:l.c, language:LANGS[langOf(l)], set_name:c.set_name, set_id:c.set_id, number:c.number, rarity:c.rarity, quantity:l.q,
      cost_each_gbp:l.cost ?? '', asking_each_gbp:lotAsk(l) ?? '', market_each_gbp:pi?.gbp != null ? pi.gbp.toFixed(2) : '', price_date:pi?.date || '', added:l.added, source:l.src };
    return cols.map(h => csvCell(r[h])).join(','); });
  return '\uFEFF' + [cols.join(','), ...rows].join('\r\n');
}
/* Stock as a pasteable list, grouped by set (oldest first), e.g. "  2× 151  Charizard ex · Holo · NM · £12.00" */
function stockText(lots, prices = true) {
  const name = L().stall || 'For sale', copies = lots.reduce((n, l) => n + l.q, 0);
  let out = `${name} — cards for sale (${lots.length} listing${lots.length === 1 ? '' : 's'}, ${copies} card${copies === 1 ? '' : 's'})\n${'='.repeat(Math.min(60, name.length + 30))}\n`, cur = null, total = 0;
  for (const l of lots) { const c = S.cards[l.cardId] || {};
    if (c.set_id !== cur) { out += `\n${c.set_name}${c.release_date ? ` (${c.release_date.slice(0, 4)})` : ''}\n`; cur = c.set_id; }
    const ask = lotAsk(l); if (ask != null) total += ask * l.q;
    out += `  ${l.q}× ${(c.number || '').padEnd(7)} ${c.name || l.cardId}${l.v && l.v !== 'normal' ? ` (${VARIANTS[l.v]})` : ''}${langOf(l) !== 'en' ? ` [${LSHORT[langOf(l)]}]` : ''}${l.c ? ' · ' + l.c : ''}${prices && ask != null ? ' · ' + GBP.format(ask) + (l.q > 1 ? ' each' : '') : ''}\n`; }
  if (prices && total) out += `\nAll listed: ${GBP.format(total)} at asking price.\n`;
  return out + `\nExported ${today()} from PokéBinder Studio\n`;
}

/* ---------- stock export: pick expansions, then CSV / text / share link ---------- */
function openVendorExport() {
  const lots = Object.values(S.stock).filter(l => S.cards[l.cardId]); if (!lots.length) { toast('Your stock is empty', 'warn'); return; }
  const sets = new Map();
  for (const l of lots) { const c = S.cards[l.cardId], e = sets.get(c.set_id) || { name:c.set_name, rel:c.release_date || '9999', lots:0, qty:0 }; e.lots++; e.qty += l.q; sets.set(c.set_id, e); }
  const list = [...sets].sort((a, b) => a[1].rel.localeCompare(b[1].rel) || a[1].name.localeCompare(b[1].name));
  $('#vx-sets').innerHTML = list.map(([id, e]) => `<label class="chk"><input type="checkbox" data-vx="${esc(id)}" checked><span>${esc(e.name)}<small class="muted">${e.rel < '9999' ? e.rel.slice(0, 4) + ' · ' : ''}${e.lots} listing${e.lots === 1 ? '' : 's'}, ${e.qty} card${e.qty === 1 ? '' : 's'}</small></span></label>`).join('');
  vxUpdate(); $('#dlg-vexport').showModal();
}
const vxLots = () => { const on = new Set($$('[data-vx]:checked').map(x => x.dataset.vx));
  return Object.values(S.stock).filter(l => S.cards[l.cardId] && on.has(S.cards[l.cardId].set_id)).sort((a, b) => SORTS.release(S.cards[a.cardId], S.cards[b.cardId])); };
function vxUpdate() {
  const lots = vxLots(), fmt = $('input[name=vx-fmt]:checked').value, n = lots.reduce((s, l) => s + l.q, 0), all = $$('[data-vx]').length, on = $$('[data-vx]:checked').length;
  $('#vx-count').textContent = `${on} of ${all} expansion${all === 1 ? '' : 's'}: ${lots.length} listing${lots.length === 1 ? '' : 's'}, ${n} card${n === 1 ? '' : 's'}.`;
  $('#vx-copy').classList.toggle('hidden', fmt === 'csv'); $('#vx-opts-csv').classList.toggle('hidden', fmt !== 'csv'); $('#vx-opts-txt').classList.toggle('hidden', fmt !== 'txt');
  $('#vx-go').innerHTML = fmt === 'link' ? `${ic('share', 'sm')}Share link` : `${ic('download', 'sm')}Download`; $('#vx-go').disabled = $('#vx-copy').disabled = !lots.length;
}
const vxFile = ext => { const on = $$('[data-vx]:checked'), one = on.length === 1 ? S.cards[Object.values(S.stock).find(l => S.cards[l.cardId]?.set_id === on[0].dataset.vx)?.cardId]?.set_name : '';
  return `PokeBinder_stock_${one ? fileSafe(one) + '_' : on.length < $$('[data-vx]').length ? on.length + 'sets_' : ''}${today()}.${ext}`; };
const vxShare = lots => shareRows(lots.map(l => ({ col:{ name:L().stall || 'For sale' }, c:{ ...S.cards[l.cardId], cardId:l.cardId, variant:l.v === 'normal' ? '' : l.v, lang:langOf(l) }, sp:l.q, own:true, price:lotAsk(l) })), 'sale');
document.addEventListener('change', e => { if (e.target.dataset?.vx !== undefined || e.target.name === 'vx-fmt') vxUpdate(); });
$('#vx-all').addEventListener('click', () => { $$('[data-vx]').forEach(x => x.checked = true); vxUpdate(); });
$('#vx-none').addEventListener('click', () => { $$('[data-vx]').forEach(x => x.checked = false); vxUpdate(); });
$('#vx-go').addEventListener('click', () => {
  const lots = vxLots(); if (!lots.length) return; const fmt = $('input[name=vx-fmt]:checked').value;
  if (fmt === 'link') return vxShare(lots);
  if (fmt === 'csv') download(vxFile('csv'), stockCsv(lots, { cost:$('#vx-cost').checked, prices:$('#vx-prices-csv').checked }), 'text/csv;charset=utf-8');
  else download(vxFile('txt'), stockText(lots, $('#vx-prices-txt').checked), 'text/plain;charset=utf-8');
  toast(`Exported ${lots.length} listing${lots.length === 1 ? '' : 's'}`, 'success');
});
$('#vx-copy').addEventListener('click', async () => {
  const lots = vxLots(), fmt = $('input[name=vx-fmt]:checked').value; if (!lots.length) return;
  try { await navigator.clipboard.writeText(fmt === 'link' ? await buildShareUrl(lots.map(l => ({ col:{ name:L().stall || 'For sale' }, c:{ ...S.cards[l.cardId], cardId:l.cardId, variant:l.v === 'normal' ? '' : l.v, lang:langOf(l) }, sp:l.q, own:true, price:lotAsk(l) })), true, 'sale') : stockText(lots, $('#vx-prices-txt').checked));
    toast(fmt === 'link' ? 'Link copied — paste it into a message' : 'Copied to clipboard', 'success'); }
  catch { toast('Clipboard not available — use Download instead', 'error'); }
});
function ledgerCsv(list) {
  const head = ['date','time','type','payment','status','card_id','name','printing','condition','language','set_name','number','direction','quantity','unit_gbp','cost_each_gbp','line_total_gbp','line_profit_gbp','transaction_total_gbp','transaction_id'];
  const rows = [];
  for (const t of list) { const d = new Date(t.at);
    for (const l of t.lines) { const c = S.cards[l.cardId] || {};
      rows.push([t.at.slice(0, 10), d.toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' }), t.t, t.t === 'trade' ? '' : METHODS[t.method] || t.method, t.void ? 'void' : 'ok', l.cardId, c.name, VARIANTS[l.v] || '', l.c || '', LANGS[langOf(l)], c.set_name, c.number,
        l.dir || (t.t === 'sale' ? 'out' : 'in'), l.q, l.unit?.toFixed(2), l.cost != null ? l.cost.toFixed(2) : '', (l.unit * l.q).toFixed(2), t.t === 'sale' && l.cost != null ? ((l.unit - l.cost) * l.q).toFixed(2) : '', t.total.toFixed(2), t.id].map(csvCell).join(',')); } }
  return '﻿' + [head.join(','), ...rows].join('\r\n');
}

/* ---------- backups: validate and merge ---------- */
function sanitizeVendor(st, cards) {
  const stock = {}, ledger = [], num = (v, lo, hi) => Number.isFinite(v) && v >= lo && v < hi ? round2(v) : null;
  for (const [k, l] of Object.entries(st?.stock || {})) {
    if (!/^l_[a-z0-9]{1,30}$/.test(k) || !l || l.id !== k || !cards[l.cardId]) continue;
    const q = Math.floor(numOr(l.q, 0)); if (q < 1 || q > 9999) continue;
    stock[k] = { id:k, cardId:l.cardId, v:VARIANTS[l.v] && l.v !== 'any' ? l.v : 'normal', c:CONDITIONS.includes(l.c) ? l.c : '', lang:LANGS[l.lang] ? l.lang : 'en', q, cost:num(l.cost, 0, 1e5), price:num(l.price, 0.01, 1e5),
      ...(num(l.printed, 0.01, 1e5) ? { printed:num(l.printed, 0.01, 1e5) } : {}), ...(/^\d{4}-\d{2}-\d{2}$/.test(l.printedAt) ? { printedAt:l.printedAt } : {}), ...(/^\d{4}-\d{2}-\d{2}$/.test(l.lastSold) ? { lastSold:l.lastSold } : {}),
      added:/^\d{4}-\d{2}-\d{2}$/.test(l.added) ? l.added : today(), src:['spares', 'buy', 'manual', 'trade', 'void'].includes(l.src) ? l.src : 'manual' };
  }
  for (const t of (Array.isArray(st?.ledger) ? st.ledger : []).slice(-20000)) {
    if (!t || !/^t_[a-z0-9]{1,30}$/.test(t.id) || !['sale', 'buy', 'trade'].includes(t.t) || isNaN(Date.parse(t.at))) continue;
    const lines = (Array.isArray(t.lines) ? t.lines : []).filter(l => l && cards[l.cardId]).slice(0, 500).map(l => ({ cardId:l.cardId, v:VARIANTS[l.v] ? l.v : 'normal', c:CONDITIONS.includes(l.c) ? l.c : '', lang:LANGS[l.lang] ? l.lang : 'en',
      q:Math.max(1, Math.min(9999, Math.floor(numOr(l.q, 1)))), unit:num(l.unit, 0, 1e5) ?? 0, cost:num(l.cost, 0, 1e5), ...(l.dir === 'in' || l.dir === 'out' ? { dir:l.dir } : {}), ...(/^c_[a-z0-9]{1,40}$/.test(l.col) ? { col:l.col } : {}) }));
    if (!lines.length) continue;
    ledger.push({ id:t.id, t:t.t, at:new Date(t.at).toISOString(), method:METHODS[t.method] ? t.method : 'other', lines, total:num(t.total, 0, 1e7) ?? 0, note:str(t.note, 200), void:!!t.void });
  }
  return { stock, ledger };
}
function mergeVendor(inc) {
  for (const l of Object.values(inc.stock || {})) if (!S.stock[l.id]) S.stock[l.id] = l;
  const have = new Set(S.ledger.map(t => t.id));
  for (const t of inc.ledger || []) if (!have.has(t.id)) S.ledger.push(t);
  S.ledger.sort((a, b) => a.at.localeCompare(b.at));
}
