/* ListingLift core logic: CSV parsing, listing quality score, search-term gaps vs competitors,
   price position, prioritised fix list with ILLUSTRATIVE conversion upside, and title suggestions.
   Works in the browser (window.ListingLift) and in Node (module.exports). No dependencies.
   NOTE: rule-of-thumb thresholds and uplift factors are illustrative assumptions for a portfolio demo,
   not official marketplace guidelines or measured results. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ListingLift = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- Marketplace rules of thumb (illustrative) ----------
  const MARKETPLACES = {
    amazon_in: { label: 'Amazon.in', currency: 'INR', titleIdeal: [80, 150], titleMax: 200, bullets: 5, images: 7 },
    flipkart: { label: 'Flipkart', currency: 'INR', titleIdeal: [60, 120], titleMax: 150, bullets: 5, images: 6 },
    amazon_au: { label: 'Amazon.com.au', currency: 'AUD', titleIdeal: [80, 150], titleMax: 200, bullets: 5, images: 7 },
    other: { label: 'Other marketplace', currency: 'INR', titleIdeal: [60, 150], titleMax: 200, bullets: 5, images: 6 }
  };

  // Weights sum to 100. maxLift = assumed relative conversion uplift if the component goes from 0 to perfect.
  // effort: 1 = minutes in Seller Central, 2 = needs content/creative, 3 = needs weeks (reviews, product fixes).
  const COMPONENTS = {
    title: { label: 'Title', weight: 15, maxLift: 0.06, effort: 1 },
    keywords: { label: 'Keyword coverage', weight: 20, maxLift: 0.10, effort: 1 },
    attributes: { label: 'Attributes', weight: 15, maxLift: 0.05, effort: 1 },
    images: { label: 'Images & video', weight: 12, maxLift: 0.08, effort: 2 },
    bullets: { label: 'Bullet points', weight: 10, maxLift: 0.04, effort: 1 },
    content: { label: 'A+ / description', weight: 8, maxLift: 0.06, effort: 2 },
    reviews: { label: 'Review count', weight: 10, maxLift: 0.08, effort: 3 },
    rating: { label: 'Star rating', weight: 10, maxLift: 0.05, effort: 3 }
  };
  const MAX_COMBINED_LIFT = 0.35;
  const DEFAULT_CVR = 0.06;
  // Illustrative price elasticities: cutting a premium price is assumed elastic (-1.5); raising an under-priced
  // listing towards the peer median is assumed inelastic (-0.6) because shoppers anchor on the peer reference price.
  const ELASTICITY_CUT = -1.5, ELASTICITY_RAISE_TO_PEER = -0.6;

  const STOPWORDS = new Set(('a an and are as at be by for from in into is it its of on or the to with your you our this that ' +
    'pack set pcs pc piece pieces x new item product products made best quality premium sale offer combo ' +
    'buy online india australia men women unisex use ideal perfect great high').split(' '));
  const VARIANT = new Set(('litre liter ml cm mm inch size small medium large xl xxl queen king single gram kg g l').split(' '));
  const GENERIC_UNI = new Set(('free friendly proof resistant control wall size cold hot easy extra non').split(' '));
  const ACRONYMS = new Set(['bpa', 'tpe', 'led', 'usb', 'uv', 'spf', 'tc', 'pvc']);
  const PROMO_WORDS = ['best', 'sale', 'offer', 'cheapest', 'free shipping', 'free delivery', 'free gift', 'discount', '#1', 'no.1', 'guaranteed', 'limited time'];

  // ---------- CSV ----------
  function parseCSV(text) {
    const rows = [];
    let row = [], field = '', inQuotes = false;
    const s = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (inQuotes) {
        if (c === '"') {
          if (s[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
        } else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && s[i + 1] === '\n') i++;
        row.push(field); field = '';
        if (row.some(v => v.trim() !== '')) rows.push(row);
        row = [];
      } else field += c;
    }
    row.push(field);
    if (row.some(v => v.trim() !== '')) rows.push(row);
    return rows;
  }

  function csvEscape(v) {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(rows) { return rows.map(r => r.map(csvEscape).join(',')).join('\n') + '\n'; }

  function toNumber(v) {
    if (typeof v === 'number') return v;
    let s = String(v == null ? '' : v).trim().toLowerCase().replace(/[₹$,\s]|a\$|aud|inr|rs\.?/g, '');
    if (!s) return NaN;
    let mult = 1;
    if (/k$/.test(s)) { mult = 1000; s = s.slice(0, -1); }
    const n = parseFloat(s);
    return Number.isFinite(n) ? n * mult : NaN;
  }
  function toBool(v) { return /^(1|y|yes|true|t)$/i.test(String(v == null ? '' : v).trim()); }
  function splitList(v, sep) {
    return String(v == null ? '' : v).split(sep || /\s*[|;\n]\s*/).map(x => x.trim()).filter(Boolean);
  }

  const ALIASES = {
    sku: ['sku', 'asin', 'fsn', 'listing id', 'product id', 'id'],
    brand: ['brand', 'brand name'],
    marketplace: ['marketplace', 'channel', 'store'],
    category: ['category', 'product type', 'browse node'],
    title: ['title', 'product title', 'item name', 'name'],
    bullets: ['bullets', 'bullet points', 'key features', 'features'],
    description: ['description', 'product description'],
    images: ['images', 'image count', 'images count', 'number of images'],
    video: ['video', 'has video', 'has_video'],
    aplus: ['aplus', 'a+', 'a+ content', 'enhanced content'],
    attrsFilled: ['attributes_filled', 'attributes filled', 'attrs filled'],
    attrsRequired: ['attributes_required', 'attributes required', 'attrs required'],
    reviews: ['reviews', 'review count', 'ratings count', 'number of ratings'],
    rating: ['rating', 'star rating', 'avg rating', 'average rating'],
    price: ['price', 'selling price', 'sale price'],
    mrp: ['mrp', 'list price', 'rrp'],
    sessions: ['sessions_30d', 'sessions', 'page views', 'glance views'],
    units: ['units_30d', 'units', 'units ordered', 'orders'],
    keywords: ['target_keywords', 'target keywords', 'keywords', 'search terms']
  };
  function norm(h) { return String(h || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' '); }
  function detectColumns(headers) {
    const map = {};
    const H = headers.map(norm);
    for (const key of Object.keys(ALIASES)) {
      const al = ALIASES[key].map(norm);
      const idx = H.findIndex(h => al.includes(h));
      if (idx >= 0 && !Object.values(map).includes(idx)) map[key] = idx;
    }
    return map;
  }

  function normMarketplace(v) {
    const s = String(v || '').toLowerCase().replace(/[^a-z]/g, '');
    if (/flipkart/.test(s)) return 'flipkart';
    if (/amazonau|amazoncomau|au$/.test(s)) return 'amazon_au';
    if (/amazon/.test(s)) return 'amazon_in';
    return s ? 'other' : 'amazon_in';
  }

  function rowsToRecords(text, kind) {
    const rows = parseCSV(text);
    const warnings = [];
    if (rows.length < 2) return { records: [], warnings: ['CSV needs a header row and at least one data row.'] };
    const map = detectColumns(rows[0]);
    if (map.title == null) return { records: [], warnings: ['No "title" column found. Download the template to see the expected columns.'] };
    const get = (r, k) => (map[k] == null ? '' : (r[map[k]] == null ? '' : r[map[k]]));
    const records = [];
    rows.slice(1).forEach((r, i) => {
      const title = String(get(r, 'title')).trim();
      if (!title) { warnings.push('Row ' + (i + 2) + ' skipped: empty title.'); return; }
      const num = k => { const n = toNumber(get(r, k)); return Number.isFinite(n) ? n : null; };
      const rec = {
        sku: String(get(r, 'sku')).trim() || (kind === 'competitor' ? 'C' : 'SKU') + '-' + (i + 1),
        brand: String(get(r, 'brand')).trim(),
        marketplace: normMarketplace(get(r, 'marketplace')),
        category: String(get(r, 'category')).trim() || 'Uncategorised',
        title,
        bullets: splitList(get(r, 'bullets'), /\s*[|\n]\s*/),
        description: String(get(r, 'description')).trim(),
        images: num('images'),
        video: toBool(get(r, 'video')),
        aplus: toBool(get(r, 'aplus')),
        attrsFilled: num('attrsFilled'),
        attrsRequired: num('attrsRequired'),
        reviews: num('reviews'),
        rating: num('rating'),
        price: num('price'),
        mrp: num('mrp'),
        sessions: num('sessions'),
        units: num('units'),
        keywords: splitList(get(r, 'keywords'))
      };
      records.push(rec);
    });
    if (kind !== 'competitor' && map.price == null) warnings.push('No price column: price position and revenue upside will be skipped.');
    return { records, warnings, columns: map };
  }
  const parseListings = text => rowsToRecords(text, 'own');
  const parseCompetitors = text => rowsToRecords(text, 'competitor');

  // ---------- Text helpers ----------
  function tokenize(text) {
    return String(text || '').toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9.]+/)
      .map(t => t.replace(/^\.+|\.+$/g, '')).filter(t => t && t.length > 1 && !/^\d+$/.test(t));
  }
  function stem(t) {
    if (t.length > 4 && /ies$/.test(t)) return t.slice(0, -3) + 'y';
    if (t.length > 4 && /(ches|shes|xes|sses)$/.test(t)) return t.slice(0, -2);
    if (t.length > 3 && /s$/.test(t) && !/ss$/.test(t)) return t.slice(0, -1);
    return t;
  }
  function brandTokens(brands) {
    const s = new Set();
    (brands || []).forEach(b => tokenize(b).forEach(t => s.add(stem(t))));
    return s;
  }
  /* Unigrams + bigrams. Bigrams never cross punctuation or numbers; stopwords are skipped
     ("hot and cold" -> "hot cold", "with 2 pillow covers" -> "pillow cover"). */
  function terms(text, exclude) {
    const set = new Set();
    String(text || '').split(/[,|;:!?()\[\]\/–—]+|\s-\s|\.(?:\s|$)/).forEach(seg => {
      let prev = null;
      String(seg).toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9.%]+/).forEach(raw => {
        const w = raw.replace(/^\.+|\.+$/g, '');
        if (!w) return;
        if (/\d/.test(w) || VARIANT.has(w)) { prev = null; return; }  // sizes and variants live in attributes, not search terms
        const t = stem(w);
        if (w.length < 2 || STOPWORDS.has(w) || STOPWORDS.has(t)) return;
        if (exclude && exclude.has(t)) { prev = null; return; }
        set.add(t);
        if (prev) set.add(prev + ' ' + t);
        prev = t;
      });
    });
    return set;
  }
  function listingText(l) { return [l.title, (l.bullets || []).join(' '), l.description || ''].join(' '); }
  function phraseKey(p) { return tokenize(p).map(stem).join(' '); }
  function keyTokens(phrase) { return tokenize(phrase).map(stem).filter(t => !STOPWORDS.has(t)); }
  /* Marketplace search indexes tokens, so a keyword counts as covered when all its meaningful tokens appear. */
  function containsTokens(text, phrase) {
    const k = keyTokens(phrase);
    if (!k.length) return false;
    const have = new Set(tokenize(text).map(stem));
    return k.every(t => have.has(t));
  }
  function containsPhrase(text, phrase) {
    const key = phraseKey(phrase);
    if (!key) return false;
    return (' ' + tokenize(text).map(stem).join(' ') + ' ').includes(' ' + key + ' ');
  }

  function median(arr) {
    const a = arr.filter(Number.isFinite).slice().sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const round = (x, d) => { const p = Math.pow(10, d == null ? 2 : d); return Math.round(x * p) / p; };

  function peers(listing, competitors) {
    const same = (competitors || []).filter(c => c.marketplace === listing.marketplace && c.category.toLowerCase() === listing.category.toLowerCase());
    if (same.length) return same;
    return (competitors || []).filter(c => c.category.toLowerCase() === listing.category.toLowerCase());
  }

  // ---------- Search-term gaps ----------
  /* Search terms that >= minShare of peer competitors use, checked against own title/bullets/description.
     opts.source: 'titles' (default: what competitors put in titles, where search weight is highest) or 'all' (titles + bullets).
     Overlapping bigrams with similar share are merged into phrases ("insulated water" + "water bottle" -> "insulated water bottle").
     opts.semantic: optional Map(term -> { match, sim }) of terms judged covered by an embedding model. */
  function findTermGaps(listing, comps, opts) {
    opts = opts || {};
    const minShare = opts.minShare == null ? 0.34 : opts.minShare;
    const limit = opts.limit || 12;
    if (!comps || comps.length < 2) return [];
    const exclude = brandTokens(comps.map(c => c.brand).concat([listing.brand]));
    const docText = c => (opts.source === 'all' ? listingText(c) : c.title);
    const df = new Map();
    comps.forEach(c => terms(docText(c), exclude).forEach(t => df.set(t, (df.get(t) || 0) + 1)));
    const own = terms(listingText(listing), exclude);
    let cands = [...df.entries()].map(([term, n]) => ({ term, share: n / comps.length }))
      .filter(x => x.share >= minShare && (x.term.includes(' ') || (x.term.length > 2 && !GENERIC_UNI.has(x.term))));
    const bigrams = cands.filter(c => c.term.includes(' '));
    // Drop a unigram when a bigram containing it is about as common.
    cands = cands.filter(c => {
      if (c.term.includes(' ')) return true;
      const holders = bigrams.filter(b => b.term.split(' ').includes(c.term));
      return !(holders.some(b => b.share >= c.share * 0.8) || holders.reduce((x, b) => x + b.share, 0) >= c.share * 0.8);
    });
    cands.sort((a, b) => b.share - a.share || a.term.localeCompare(b.term));
    // Merge chains of overlapping bigrams with similar share into longer phrases.
    let merged = true;
    while (merged) {
      merged = false;
      outer: for (let i = 0; i < cands.length; i++) {
        for (let j = 0; j < cands.length; j++) {
          if (i === j) continue;
          const a = cands[i].term.split(' '), b = cands[j].term.split(' ');
          if (a.length < 2 || b.length !== 2 || a[a.length - 1] !== b[0] || Math.abs(cands[i].share - cands[j].share) > 0.15) continue;
          cands[i] = { term: a.concat(b[1]).join(' '), share: Math.min(cands[i].share, cands[j].share), parts: (cands[i].parts || [cands[i].term]).concat(cands[j].term) };
          cands.splice(j, 1); merged = true; break outer;
        }
      }
    }
    cands.sort((a, b) => b.share - a.share || a.term.localeCompare(b.term));
    const out = cands.slice(0, limit).map(c => {
      const toks = c.term.split(' ');
      const pairs = toks.slice(1).map((t, i) => toks[i] + ' ' + t);
      let matchType = null, match = null, sim = null;
      if (toks.length === 1 ? own.has(c.term) : pairs.every(p => own.has(p))) matchType = 'exact';
      else if (toks.every(t => own.has(t))) matchType = 'partial';
      else if (opts.semantic && opts.semantic.has(c.term)) {
        const s = opts.semantic.get(c.term); matchType = 'semantic'; match = s.match; sim = round(s.sim, 3);
      }
      return { term: c.term, share: round(c.share, 2), covered: matchType !== null, matchType, match, sim };
    });
    return out;
  }

  function cosine(a, b) {
    let d = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
    return na && nb ? d / Math.sqrt(na * nb) : 0;
  }
  function ownPhrases(listing) {
    const chunks = [listing.title].concat(listing.bullets || [])
      .flatMap(s => String(s).split(/\s*[,|\-–:;()]\s*/)).map(s => s.trim()).filter(s => s.length > 2);
    return [...new Set(chunks)].slice(0, 40);
  }
  /* embed(texts) -> Promise<number[][]>. Returns Map(term -> {match, sim}) for terms whose best own phrase is >= threshold. */
  async function semanticMatches(gapTerms, phrases, embed, threshold) {
    threshold = threshold == null ? 0.65 : threshold;
    const out = new Map();
    if (!gapTerms.length || !phrases.length) return out;
    const vecs = await embed(gapTerms.concat(phrases));
    const tv = vecs.slice(0, gapTerms.length), pv = vecs.slice(gapTerms.length);
    const plen = phrases.map(p => keyTokens(p).length);
    gapTerms.forEach((t, i) => {
      // A one-word phrase ("Bamboo") must not "cover" a multi-word term ("bamboo cutting board").
      const need = Math.min(2, keyTokens(t).length);
      let best = -1, bj = -1;
      pv.forEach((v, j) => { if (plen[j] < need) return; const s = cosine(tv[i], v); if (s > best) { best = s; bj = j; } });
      if (best >= threshold) out.set(t, { match: phrases[bj], sim: best });
    });
    return out;
  }

  // ---------- Price position ----------
  function pricePosition(listing, comps) {
    const prices = (comps || []).map(c => c.price).filter(Number.isFinite);
    if (!Number.isFinite(listing.price) || prices.length < 2) return null;
    const med = median(prices);
    const index = listing.price / med;
    const below = prices.filter(p => p < listing.price).length;
    const percentile = Math.round((below / prices.length) * 100);
    const band = index > 1.15 ? 'premium' : index < 0.9 ? 'value' : 'parity';
    const medRating = median(comps.map(c => c.rating));
    const medReviews = median(comps.map(c => c.reviews));
    const weakProof = (Number.isFinite(listing.rating) && medRating != null && listing.rating < medRating) ||
      (Number.isFinite(listing.reviews) && medReviews != null && listing.reviews < medReviews * 0.5);
    let flag = null, testPrice = null;
    if (band === 'premium' && weakProof) { flag = 'Premium price without premium proof (rating/reviews below peers)'; testPrice = round(med * 1.1, 0); }
    else if (index < 0.8 && !weakProof) { flag = 'Priced well below peers: room to test a higher price'; testPrice = round(med * 0.9, 0); }
    const discount = Number.isFinite(listing.mrp) && listing.mrp > 0 ? round(1 - listing.price / listing.mrp, 3) : null;
    return { median: med, min: Math.min(...prices), max: Math.max(...prices), prices, index: round(index, 2), percentile, band, flag, testPrice, discount };
  }

  // ---------- Scoring ----------
  function rulesFor(mp) { return MARKETPLACES[mp] || MARKETPLACES.other; }

  function scoreTitle(l, rules) {
    const len = l.title.length;
    const [lo, hi] = rules.titleIdeal;
    let lenScore;
    if (len > rules.titleMax) lenScore = 0;
    else if (len >= lo && len <= hi) lenScore = 1;
    else if (len < lo) lenScore = clamp01(len / lo);
    else lenScore = clamp01(1 - (len - hi) / (rules.titleMax - hi + 1));
    const primary = (l.keywords || [])[0];
    const early = primary ? containsTokens(l.title.slice(0, 80), primary) : true;
    const brandOk = l.brand ? l.title.toLowerCase().startsWith(l.brand.toLowerCase()) : true;
    const low = l.title.toLowerCase();
    const promo = PROMO_WORDS.filter(w => new RegExp('(^|[^a-z0-9#])' + w.replace(/[.#]/g, m => '\\' + m) + '($|[^a-z0-9])').test(low));
    const caps = (l.title.match(/\b[A-Z]{4,}\b/g) || []).filter(w => !/^(BPA|LED|USB|UV|XL|XXL|SPF)$/.test(w));
    const clean = promo.length === 0 && caps.length === 0;
    const score = 0.5 * lenScore + 0.2 * (early ? 1 : 0) + 0.15 * (brandOk ? 1 : 0) + 0.15 * (clean ? 1 : 0);
    return { score, len, lenScore, early, brandOk, promo, caps, primary };
  }

  function scoreListing(l, comps, opts) {
    opts = opts || {};
    const rules = rulesFor(l.marketplace);
    const gaps = opts.gaps || findTermGaps(l, comps, opts);
    const text = listingText(l);
    const t = scoreTitle(l, rules);
    const kwList = l.keywords || [];
    const kwCovered = kwList.filter(k => containsTokens(text, k));
    const kwMissing = kwList.filter(k => !containsTokens(text, k));
    const targetCov = kwList.length ? kwCovered.length / kwList.length : null;
    const gapWeight = gaps.reduce((s, g) => s + g.share, 0);
    const compCov = gaps.length ? gaps.reduce((s, g) => s + (g.covered ? g.share : 0), 0) / gapWeight : null;
    const kwScore = targetCov == null && compCov == null ? 0.5 : targetCov == null ? compCov : compCov == null ? targetCov : 0.5 * targetCov + 0.5 * compCov;

    const attrScore = Number.isFinite(l.attrsRequired) && l.attrsRequired > 0 ? clamp01((l.attrsFilled || 0) / l.attrsRequired) : 0.5;
    const imgs = Number.isFinite(l.images) ? l.images : 0;
    const imgScore = 0.85 * clamp01(imgs / rules.images) + 0.15 * (l.video ? 1 : 0);
    const bl = l.bullets || [];
    const goodLen = bl.filter(b => b.length >= 40 && b.length <= 250).length;
    const bulletScore = 0.6 * clamp01(bl.length / rules.bullets) + 0.4 * (bl.length ? goodLen / Math.max(bl.length, rules.bullets) : 0);
    const descLen = (l.description || '').length;
    const contentScore = 0.7 * (l.aplus ? 1 : 0) + 0.3 * clamp01(descLen / 300);
    const medReviews = median((comps || []).map(c => c.reviews));
    const refReviews = Math.max(50, medReviews == null ? 200 : medReviews);
    const rv = Number.isFinite(l.reviews) ? l.reviews : 0;
    const reviewScore = clamp01(Math.log10(rv + 1) / Math.log10(refReviews + 1));
    const r = Number.isFinite(l.rating) ? l.rating : 0;
    const ratingScore = clamp01((r - 3.5) / 1.0);

    const parts = {
      title: { score: t.score, detail: t },
      keywords: { score: kwScore, detail: { targetCov, compCov, kwCovered, kwMissing } },
      attributes: { score: attrScore, detail: { filled: l.attrsFilled, required: l.attrsRequired } },
      images: { score: imgScore, detail: { images: imgs, ideal: rules.images, video: !!l.video } },
      bullets: { score: bulletScore, detail: { count: bl.length, ideal: rules.bullets, goodLen } },
      content: { score: contentScore, detail: { aplus: !!l.aplus, descLen } },
      reviews: { score: reviewScore, detail: { reviews: rv, peerMedian: medReviews } },
      rating: { score: ratingScore, detail: { rating: r, peerMedian: median((comps || []).map(c => c.rating)) } }
    };
    let total = 0;
    for (const k of Object.keys(COMPONENTS)) {
      parts[k].score = round(parts[k].score, 3);
      parts[k].points = round(parts[k].score * COMPONENTS[k].weight, 1);
      total += parts[k].score * COMPONENTS[k].weight;
    }
    const score = Math.round(total);
    return { score, grade: grade(score), parts, gaps, rules };
  }
  function grade(s) { return s >= 85 ? 'A' : s >= 70 ? 'B' : s >= 55 ? 'C' : 'D'; }

  // ---------- Fix list ----------
  function baseline(l) {
    const price = Number.isFinite(l.price) ? l.price : 0;
    let units = Number.isFinite(l.units) ? l.units : null;
    const sessions = Number.isFinite(l.sessions) ? l.sessions : null;
    let assumed = false;
    if (units == null) { units = (sessions == null ? 300 : sessions) * DEFAULT_CVR; assumed = true; }
    const cvr = sessions ? units / sessions : DEFAULT_CVR;
    return { price, units, sessions, cvr, assumed };
  }

  function fixText(k, p, l, gaps, rules) {
    const d = p.detail;
    switch (k) {
      case 'title': {
        const bits = [];
        if (d.len > rules.titleMax) bits.push('Cut title from ' + d.len + ' to under ' + rules.titleMax + ' chars');
        else if (d.lenScore < 1) bits.push('Title is ' + d.len + ' chars (aim for ' + rules.titleIdeal[0] + '–' + rules.titleIdeal[1] + ')');
        if (!d.early && d.primary) bits.push('put "' + d.primary + '" in the first 80 chars');
        if (!d.brandOk) bits.push('lead with the brand name');
        if (d.promo.length) bits.push('remove promo words (' + d.promo.join(', ') + ')');
        if (d.caps.length) bits.push('drop ALL-CAPS words (' + d.caps.slice(0, 3).join(', ') + ')');
        return bits.join('; ') || 'Tighten title structure';
      }
      case 'keywords': {
        const miss = d.kwMissing.slice(0, 3).map(x => '"' + x + '"');
        const missKeys = new Set(d.kwMissing.map(phraseKey));
        const g = gaps.filter(x => !x.covered && !missKeys.has(x.term)).slice(0, 4).map(x => '"' + x.term + '"');
        const bits = [];
        if (miss.length) bits.push('Target keywords missing: ' + miss.join(', '));
        if (g.length) bits.push('competitor terms you lack: ' + g.join(', '));
        const txt = bits.join('; ') || 'Work more search terms into bullets';
        return txt.charAt(0).toUpperCase() + txt.slice(1);
      }
      case 'attributes': return 'Fill ' + Math.max(0, (d.required || 0) - (d.filled || 0)) + ' missing attributes (' + (d.filled || 0) + '/' + (d.required || '?') + ') so the listing shows in filters';
      case 'images': {
        const need = Math.max(0, d.ideal - d.images);
        return (need ? 'Add ' + need + ' image' + (need > 1 ? 's' : '') + ' (' + d.images + '/' + d.ideal + '): lifestyle, size/scale, infographic' : 'Image count is fine') + (d.video ? '' : '; add a short product video');
      }
      case 'bullets': return 'Write ' + d.ideal + ' benefit-led bullets of 40–250 chars (now ' + d.count + ', ' + d.goodLen + ' in range)';
      case 'content': return (d.aplus ? '' : 'Publish A+ / enhanced content; ') + (d.descLen < 300 ? 'expand description to 300+ chars (now ' + d.descLen + ')' : 'refresh description');
      case 'reviews': return 'Grow reviews (' + d.reviews + ' vs peer median ' + (d.peerMedian == null ? '?' : Math.round(d.peerMedian)) + ') with post-purchase follow-ups and marketplace-approved review programmes';
      case 'rating': return 'Lift rating (' + d.rating + '★ vs peer ' + (d.peerMedian == null ? '?' : d.peerMedian) + '★): mine 1–3★ reviews for product/packaging fixes';
      default: return '';
    }
  }

  function buildFixes(l, scored, price) {
    const b = baseline(l);
    const fixes = [];
    for (const k of Object.keys(COMPONENTS)) {
      const c = COMPONENTS[k];
      const gap = 1 - scored.parts[k].score;
      if (gap < 0.1) continue;
      const lift = c.maxLift * gap;
      const units = b.units * lift;
      fixes.push({
        sku: l.sku, component: k, label: c.label, effort: c.effort, gap: round(gap, 2),
        lift: round(lift, 4), units: round(units, 1), revenue: Math.round(units * b.price),
        action: fixText(k, scored.parts[k], l, scored.gaps, scored.rules)
      });
    }
    if (price && price.flag && price.testPrice) {
      const change = price.testPrice / l.price - 1;
      const newUnits = b.units * Math.max(0, 1 + (change > 0 ? ELASTICITY_RAISE_TO_PEER : ELASTICITY_CUT) * change);
      const rev = Math.round(newUnits * price.testPrice - b.units * l.price);
      if (rev > 0) fixes.push({
        sku: l.sku, component: 'price', label: 'Price position', effort: 1, gap: null,
        lift: round(newUnits / b.units - 1, 4), units: round(newUnits - b.units, 1), revenue: rev,
        action: 'Test price ' + price.testPrice + ' (peer median ' + Math.round(price.median) + '): ' + price.flag.toLowerCase()
      });
    }
    fixes.forEach(f => { f.priority = round(Math.max(0, f.revenue) / f.effort, 1); });
    fixes.sort((a, b2) => b2.priority - a.priority || a.effort - b2.effort);
    const nonPrice = fixes.filter(f => f.component !== 'price');
    const combined = Math.min(MAX_COMBINED_LIFT, 1 - nonPrice.reduce((p, f) => p * (1 - f.lift), 1));
    return { fixes, combinedLift: round(combined, 4), upsideUnits: round(b.units * combined, 1), upsideRevenue: Math.round(b.units * combined * b.price), baseline: b };
  }

  // ---------- Title suggestion ----------
  function titleCase(s) { return s.split(' ').map(w => ACRONYMS.has(w.toLowerCase()) ? w.toUpperCase() : w.replace(/^[a-z]/, m => m.toUpperCase())).join(' '); }
  function suggestTitle(l, gaps, rules) {
    rules = rules || rulesFor(l.marketplace);
    let t = l.title.replace(/\s+/g, ' ').trim();
    PROMO_WORDS.forEach(w => { t = t.replace(new RegExp('(^|\\s)' + w.replace(/[.#]/g, m => '\\' + m) + '(?=\\s|$|,)', 'ig'), ' '); });
    t = t.replace(/\b[A-Z]{4,}\b/g, w => /^(BPA|LED|USB|SPF)$/.test(w) ? w : titleCase(w.toLowerCase()));
    t = t.replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
    if (l.brand && !t.toLowerCase().startsWith(l.brand.toLowerCase())) t = l.brand + ' ' + t;
    const primary = (l.keywords || [])[0];
    if (primary && !containsTokens(t.slice(0, 80), primary)) {
      const brandPart = l.brand && t.toLowerCase().startsWith(l.brand.toLowerCase()) ? l.brand : '';
      t = (brandPart ? brandPart + ' ' : '') + titleCase(primary) + ' – ' + t.slice(brandPart.length).trim();
    }
    const adds = (gaps || []).filter(g => !g.covered).map(g => g.term).filter(term => !containsTokens(t, term));
    for (const term of adds) {
      const cand = t + (t.includes(' | ') ? ', ' : ' | ') + titleCase(term);
      if (cand.length > rules.titleIdeal[1]) break;
      t = cand;
    }
    if (t.length > rules.titleIdeal[1]) {
      const cut = t.slice(0, rules.titleIdeal[1] + 1);
      t = cut.slice(0, Math.max(cut.lastIndexOf(' '), rules.titleIdeal[0]));
      let prev;
      do { prev = t; t = t.replace(/[\s,|–-]+$/, '').replace(/\s+(for|with|and|of|the|to|in|&)$/i, ''); } while (t !== prev);
    }
    return t;
  }

  // ---------- Portfolio analysis ----------
  function analyse(listings, competitors, opts) {
    opts = opts || {};
    const results = (listings || []).map(l => {
      const comps = peers(l, competitors);
      const gaps = findTermGaps(l, comps, { minShare: opts.minShare, source: opts.source, semantic: opts.semantic && opts.semantic.get(l.sku) });
      const scored = scoreListing(l, comps, { gaps });
      const price = pricePosition(l, comps);
      const fx = buildFixes(l, scored, price);
      return {
        listing: l, peers: comps.length, score: scored.score, grade: scored.grade, parts: scored.parts, gaps, price,
        fixes: fx.fixes, combinedLift: fx.combinedLift, upsideUnits: fx.upsideUnits, upsideRevenue: fx.upsideRevenue,
        baseline: fx.baseline, currency: rulesFor(l.marketplace).currency, suggestedTitle: suggestTitle(l, gaps, scored.rules)
      };
    });
    const grades = { A: 0, B: 0, C: 0, D: 0 };
    results.forEach(r => grades[r.grade]++);
    const upsideByCurrency = {};
    results.forEach(r => { upsideByCurrency[r.currency] = (upsideByCurrency[r.currency] || 0) + r.upsideRevenue; });
    const allFixes = results.flatMap(r => r.fixes.map(f => Object.assign({ currency: r.currency, marketplace: r.listing.marketplace }, f)));
    const fxRate = opts.audToInr || 55; // illustrative, only used to rank mixed-currency fixes
    allFixes.sort((a, b) => (b.priority * (b.currency === 'AUD' ? fxRate : 1)) - (a.priority * (a.currency === 'AUD' ? fxRate : 1)));
    const avg = results.length ? Math.round(results.reduce((s, r) => s + r.score, 0) / results.length) : 0;
    const gapCount = results.reduce((s, r) => s + r.gaps.filter(g => !g.covered).length, 0);
    return { results, summary: { skus: results.length, avgScore: avg, grades, upsideByCurrency, gapCount, quickWins: allFixes.filter(f => f.effort === 1).length }, fixes: allFixes };
  }

  function fixesToCSV(fixes) {
    return toCSV([['sku', 'marketplace', 'area', 'action', 'effort', 'illustrative_cvr_lift', 'illustrative_monthly_units', 'illustrative_monthly_revenue', 'currency', 'priority']]
      .concat(fixes.map(f => [f.sku, f.marketplace || '', f.label, f.action, f.effort, f.lift, f.units, f.revenue, f.currency || '', f.priority])));
  }

  const LISTING_HEADERS = ['sku', 'brand', 'marketplace', 'category', 'title', 'bullets', 'description', 'images', 'video', 'aplus', 'attributes_filled', 'attributes_required', 'reviews', 'rating', 'price', 'mrp', 'sessions_30d', 'units_30d', 'target_keywords'];
  const COMPETITOR_HEADERS = ['marketplace', 'category', 'brand', 'title', 'bullets', 'price', 'rating', 'reviews', 'images'];

  return {
    MARKETPLACES, COMPONENTS, MAX_COMBINED_LIFT, ELASTICITY_CUT, ELASTICITY_RAISE_TO_PEER, DEFAULT_CVR, LISTING_HEADERS, COMPETITOR_HEADERS,
    parseCSV, toCSV, toNumber, toBool, splitList, detectColumns, normMarketplace, parseListings, parseCompetitors,
    tokenize, stem, terms, keyTokens, containsTokens, containsPhrase, median, cosine, ownPhrases, peers,
    findTermGaps, semanticMatches, pricePosition, scoreTitle, scoreListing, grade, buildFixes, suggestTitle, analyse, fixesToCSV
  };
});
