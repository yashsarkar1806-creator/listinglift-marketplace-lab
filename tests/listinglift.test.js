const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../lib/listinglift.js');
const D = require('../lib/demo-data.js');

const demo = () => ({
  own: L.parseListings(L.toCSV(D.listingsCSV())).records,
  comps: L.parseCompetitors(L.toCSV(D.competitorsCSV())).records
});
const comp = (title, extra) => Object.assign({ marketplace: 'amazon_in', category: 'Bottle', brand: 'Zeta', title, bullets: [], price: 500, rating: 4.3, reviews: 400, images: 6 }, extra);
const base = extra => Object.assign({
  sku: 'T1', brand: 'Acme', marketplace: 'amazon_in', category: 'Bottle', title: 'Acme Insulated Water Bottle, Stainless Steel, Leak Proof, Double Wall Vacuum Flask for Office and Gym',
  bullets: ['Double wall vacuum insulation keeps water cold for 24 hours', 'Food-grade stainless steel with a BPA free lid', 'Leak proof cap that is safe to throw in a gym bag', 'Sweat free powder coat that leaves no rings on desks', 'One-year warranty on the insulation'],
  description: 'x'.repeat(320), images: 7, video: true, aplus: true, attrsFilled: 12, attrsRequired: 12, reviews: 500, rating: 4.6,
  price: 500, mrp: 700, sessions: 1000, units: 80, keywords: ['insulated water bottle']
}, extra);

test('parseCSV handles quotes, escaped quotes, CRLF and blank lines', () => {
  assert.deepEqual(L.parseCSV('title,price\r\n"Bottle, 1L",599\r\n\r\n"say ""hi""",5\n'), [['title', 'price'], ['Bottle, 1L', '599'], ['say "hi"', '5']]);
});

test('toNumber copes with ₹, A$, commas and k suffix', () => {
  assert.equal(L.toNumber('₹1,299'), 1299);
  assert.equal(L.toNumber('A$54.50'), 54.5);
  assert.equal(L.toNumber('2.1k'), 2100);
  assert.ok(Number.isNaN(L.toNumber('')));
});

test('detectColumns maps marketplace-export style headers', () => {
  const m = L.detectColumns(['ASIN', 'Item Name', 'Selling Price', 'Number of Ratings', 'Star Rating', 'Glance Views', 'Units Ordered', 'Key Features']);
  assert.deepEqual(m, { sku: 0, title: 1, price: 2, reviews: 3, rating: 4, sessions: 5, units: 6, bullets: 7 });
});

test('normMarketplace recognises Amazon.in, Amazon AU and Flipkart', () => {
  assert.equal(L.normMarketplace('Amazon.in'), 'amazon_in');
  assert.equal(L.normMarketplace('amazon_au'), 'amazon_au');
  assert.equal(L.normMarketplace('Amazon.com.au'), 'amazon_au');
  assert.equal(L.normMarketplace('FLIPKART'), 'flipkart');
});

test('parseListings round-trips the synthetic catalogue and warns on bad input', () => {
  const r = L.parseListings(L.toCSV(D.listingsCSV()));
  assert.equal(r.records.length, 10);
  assert.equal(r.warnings.length, 0);
  assert.equal(r.records[1].bullets.length, 5);
  assert.equal(r.records[1].video, true);
  assert.deepEqual(L.parseListings('sku,price\nA,10\n').records, []);
  assert.match(L.parseListings('sku,price\nA,10\n').warnings[0], /title/);
  const skipped = L.parseListings('title,price\n,10\nGood title,20\n');
  assert.equal(skipped.records.length, 1);
  assert.match(skipped.warnings[0], /Row 2/);
});

test('terms builds bigrams that skip stopwords but never cross punctuation, numbers or sizes', () => {
  const t = L.terms('Hot and Cold, 750 ml Steel Bottle | Leak Proof');
  assert.ok(t.has('hot cold'));
  assert.ok(t.has('steel bottle'));
  assert.ok(t.has('leak proof'));
  assert.ok(!t.has('cold steel'));
  assert.ok(!t.has('bottle leak'));
  assert.ok(![...t].some(x => /\d|\bml\b/.test(x)));
});

test('stem and token containment treat plurals and word order sensibly', () => {
  assert.equal(L.stem('covers'), 'cover');
  assert.equal(L.stem('berries'), 'berry');
  assert.equal(L.stem('glass'), 'glass');
  assert.ok(L.containsTokens('Cold Pressed Coconut Hair Oil', 'cold pressed hair oil'));
  assert.ok(!L.containsTokens('Hair Oil 100ml', 'cold pressed hair oil'));
});

test('findTermGaps ranks shared competitor terms, merges phrases and excludes brand names', () => {
  const comps = [
    comp('Zeta Insulated Water Bottle, Leak Proof, Gym', { brand: 'Zeta' }),
    comp('Orbit Insulated Water Bottle, Leak Proof, Office', { brand: 'Orbit' }),
    comp('Kanto Insulated Water Bottle, Double Wall', { brand: 'Kanto' }),
    comp('Lumo Steel Flask, Leak Proof', { brand: 'Lumo' })
  ];
  const gaps = L.findTermGaps(base({ title: 'Acme Steel Bottle', bullets: [], description: '' }), comps, { minShare: 0.5 });
  const terms = gaps.map(g => g.term);
  assert.equal(terms[0], 'insulated water bottle');
  assert.ok(terms.includes('leak proof'));
  assert.ok(!terms.some(t => /zeta|orbit|kanto|lumo/.test(t)));
  assert.ok(gaps.every(g => !g.covered));
  const covered = L.findTermGaps(base(), comps, { minShare: 0.5 });
  assert.ok(covered.find(g => g.term === 'insulated water bottle').covered);
  assert.deepEqual(L.findTermGaps(base(), comps.slice(0, 1)), []);
});

test('findTermGaps applies semantic matches only to terms not already covered', () => {
  const comps = [comp('A Vacuum Flask'), comp('B Vacuum Flask'), comp('C Vacuum Flask')];
  const sem = new Map([['vacuum flask', { match: 'Insulated Bottle', sim: 0.81234 }]]);
  const g = L.findTermGaps(base({ title: 'Acme Insulated Bottle', bullets: [], description: '' }), comps, { semantic: sem });
  assert.equal(g[0].matchType, 'semantic');
  assert.equal(g[0].sim, 0.812);
  assert.equal(g[0].covered, true);
});

test('semanticMatches uses the embedding function and the threshold', async () => {
  const fake = { 'vacuum flask': [1, 0], 'gym bottle': [0, 1], 'Insulated Bottle': [0.9, 0.1], 'Kids': [0.5, -0.5], 'Flask': [1, 0] };
  const m = await L.semanticMatches(['vacuum flask', 'gym bottle'], ['Insulated Bottle', 'Kids', 'Flask'], async texts => texts.map(t => fake[t]), 0.8);
  assert.ok(m.has('vacuum flask'));
  assert.equal(m.get('vacuum flask').match, 'Insulated Bottle');
  assert.ok(!m.has('gym bottle'));
  assert.ok(Math.abs(L.cosine([1, 0], [0, 1])) < 1e-9);
});

test('scoreTitle flags length, promo words, ALL CAPS and missing brand', () => {
  const rules = L.MARKETPLACES.amazon_in;
  const bad = L.scoreTitle(base({ title: 'Steel Bottle BEST SALE' }), rules);
  assert.ok(bad.lenScore < 0.5);
  assert.deepEqual(bad.promo, ['best', 'sale']);
  assert.deepEqual(bad.caps, ['BEST', 'SALE']);
  assert.equal(bad.brandOk, false);
  assert.equal(bad.early, false);
  const good = L.scoreTitle(base(), rules);
  assert.equal(good.score, 1);
  const tooLong = L.scoreTitle(base({ title: 'Acme ' + 'insulated water bottle '.repeat(10) }), rules);
  assert.equal(tooLong.lenScore, 0);
});

test('scoreListing: a complete listing outscores a thin one and stays within 0–100', () => {
  const comps = [comp('Zeta Insulated Water Bottle'), comp('Orbit Insulated Water Bottle', { brand: 'Orbit' })];
  const good = L.scoreListing(base(), comps);
  const thin = L.scoreListing(base({ title: 'Bottle', bullets: ['Steel'], description: '', images: 1, video: false, aplus: false, attrsFilled: 2, reviews: 3, rating: 3.6 }), comps);
  assert.ok(good.score >= 90, 'good ' + good.score);
  assert.ok(thin.score < 35, 'thin ' + thin.score);
  assert.equal(good.grade, 'A');
  assert.equal(thin.grade, 'D');
  const w = Object.values(L.COMPONENTS).reduce((s, c) => s + c.weight, 0);
  assert.equal(w, 100);
  const pts = Object.values(good.parts).reduce((s, p) => s + p.points, 0);
  assert.ok(Math.abs(pts - good.score) <= 1);
});

test('pricePosition gives index, percentile, band and a premium-without-proof flag', () => {
  const comps = [400, 450, 500, 550, 600].map(p => comp('X', { price: p, rating: 4.4, reviews: 800 }));
  const prem = L.pricePosition(base({ price: 700, rating: 4.0, reviews: 30 }), comps);
  assert.equal(prem.median, 500);
  assert.equal(prem.index, 1.4);
  assert.equal(prem.percentile, 100);
  assert.equal(prem.band, 'premium');
  assert.match(prem.flag, /Premium price without premium proof/);
  assert.equal(prem.testPrice, 550);
  const cheap = L.pricePosition(base({ price: 350 }), comps);
  assert.equal(cheap.band, 'value');
  assert.match(cheap.flag, /below peers/);
  assert.equal(L.pricePosition(base({ price: null }), comps), null);
  assert.equal(L.pricePosition(base({ price: 700, mrp: 1000 }), comps).discount, 0.3);
});

test('buildFixes: priority = revenue / effort, combined lift is capped and price test is positive', () => {
  const thin = base({ title: 'Bottle', bullets: [], description: '', images: 0, video: false, aplus: false, attrsFilled: 0, reviews: 0, rating: 3, units: 100, price: 1000 });
  const sc = L.scoreListing(thin, []);
  const fx = L.buildFixes(thin, sc, null);
  assert.ok(fx.fixes.length >= 7);
  assert.ok(fx.combinedLift <= L.MAX_COMBINED_LIFT);
  fx.fixes.forEach(f => assert.equal(f.priority, Math.round(f.revenue / f.effort * 10) / 10));
  for (let i = 1; i < fx.fixes.length; i++) assert.ok(fx.fixes[i - 1].priority >= fx.fixes[i].priority);
  const img = fx.fixes.find(f => f.component === 'images');
  assert.equal(img.revenue, Math.round(100 * 0.08 * 1 * 1000));
  const comps = [400, 450, 500, 550, 600].map(p => comp('X', { price: p, rating: 4.4, reviews: 800 }));
  const l = base({ price: 350 });
  const pf = L.buildFixes(l, L.scoreListing(l, comps), L.pricePosition(l, comps)).fixes.find(f => f.component === 'price');
  assert.ok(pf && pf.revenue > 0);
});

test('buildFixes assumes a default conversion rate when units are missing', () => {
  const l = base({ units: null, sessions: 500, images: 2 });
  const fx = L.buildFixes(l, L.scoreListing(l, []), null);
  assert.equal(fx.baseline.assumed, true);
  assert.equal(fx.baseline.units, 30);
});

test('suggestTitle leads with brand + primary keyword, strips promo/caps and respects the ideal length', () => {
  const l = base({ title: 'Steel Bottle 750ml BEST SALE', keywords: ['insulated water bottle'] });
  const t = L.suggestTitle(l, [{ term: 'leak proof', covered: false }, { term: 'double wall', covered: false }, { term: 'steel', covered: true }]);
  assert.match(t, /^Acme Insulated Water Bottle – Steel Bottle 750ml/);
  assert.ok(!/best|sale/i.test(t));
  assert.match(t, /Leak Proof/);
  const long = L.suggestTitle(base({ title: 'Acme Insulated Water Bottle ' + 'with extra words for travel and '.repeat(8) }), []);
  assert.ok(long.length <= L.MARKETPLACES.amazon_in.titleIdeal[1], long.length);
  assert.ok(!/\s(for|and|with)$/i.test(long));
});

test('analyse on the synthetic catalogue: every SKU scored, weak SKUs rank below strong ones', () => {
  const { own, comps } = demo();
  const a = L.analyse(own, comps);
  assert.equal(a.summary.skus, 10);
  assert.equal(Object.values(a.summary.grades).reduce((s, x) => s + x, 0), 10);
  const by = sku => a.results.find(r => r.listing.sku === sku);
  assert.ok(by('SL-OIL-100-FK').score < by('SL-OIL-200-IN').score);
  assert.ok(by('SL-BTL-750-IN').score < by('SL-BTL-1L-FK').score);
  assert.ok(by('SL-BTL-750-IN').gaps.some(g => g.term === 'insulated water bottle' && !g.covered));
  assert.ok(a.results.every(r => r.peers === 7 && r.score >= 0 && r.score <= 100));
  assert.ok(a.summary.upsideByCurrency.INR > 0 && a.summary.upsideByCurrency.AUD > 0);
  assert.equal(by('SL-BRD-S3-IN').price.band, 'premium');
  assert.ok(a.fixes.length > 20);
});

test('fixesToCSV escapes commas and quotes and keeps a header row', () => {
  const csv = L.fixesToCSV([{ sku: 'A', marketplace: 'amazon_in', label: 'Title', action: 'Add "leak proof", "BPA free"', effort: 1, lift: 0.02, units: 3, revenue: 900, currency: 'INR', priority: 900 }]);
  const rows = L.parseCSV(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[1][3], 'Add "leak proof", "BPA free"');
});

test('demo data is deterministic and labelled synthetic', () => {
  assert.deepEqual(D.competitors(), D.competitors());
  assert.notDeepEqual(D.competitors(1), D.competitors(2));
  const src = require('fs').readFileSync(require('path').join(__dirname, '../lib/demo-data.js'), 'utf8');
  assert.match(src, /SYNTHETIC/);
  assert.ok(D.listings().every(l => l.brand === 'Sutra Living'));
});

test('analyse honours gap source and semantic options per SKU', () => {
  const { own, comps } = demo();
  const t = L.analyse(own, comps, { source: 'titles' });
  const all = L.analyse(own, comps, { source: 'all' });
  const sku = 'SL-BTL-750-IN';
  const gt = t.results.find(r => r.listing.sku === sku).gaps.map(g => g.term);
  const ga = all.results.find(r => r.listing.sku === sku).gaps.map(g => g.term);
  assert.notDeepEqual(gt, ga);
  const sem = new Map([[sku, new Map([['double wall', { match: 'Steel Bottle', sim: 0.9 }]])]]);
  const s = L.analyse(own, comps, { semantic: sem });
  const g = s.results.find(r => r.listing.sku === sku).gaps.find(x => x.term === 'double wall');
  assert.equal(g.matchType, 'semantic');
  assert.ok(s.results.find(r => r.listing.sku === sku).score >= t.results.find(r => r.listing.sku === sku).score);
});
