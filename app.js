/* ListingLift UI. Core logic lives in lib/listinglift.js (tested in Node). */
(function () {
  'use strict';
  const L = window.ListingLift, D = window.ListingLiftDemo;
  const $ = id => document.getElementById(id);
  const TJS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1';
  const MODEL_ID = 'Xenova/all-MiniLM-L6-v2';
  const params = new URLSearchParams(location.search);
  const DEBUG = params.get('debug') === '1';

  const state = { own: [], comps: [], analysis: null, selected: null, semantic: null, extractor: null, currency: 'INR' };

  // ---------- helpers ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (v, cur) => (cur === 'AUD' ? 'A$' : '₹') + Math.round(v || 0).toLocaleString(cur === 'AUD' ? 'en-AU' : 'en-IN');
  const pct = v => (v * 100).toFixed(v < 0.1 ? 1 : 0) + '%';
  const liftLabel = f => (f.lift >= 0 ? '+' : '') + pct(f.lift) + (f.component === 'price' ? ' units' : ' CVR');
  const mpLabel = mp => (L.MARKETPLACES[mp] || L.MARKETPLACES.other).label;

  function track(event, data) {
    const payload = Object.assign({ event }, data || {});
    window.dataLayer.push(payload);
    if (DEBUG) {
      const li = document.createElement('li');
      li.textContent = new Date().toLocaleTimeString() + '  ' + JSON.stringify(payload);
      $('debugList').prepend(li);
    }
  }
  if (DEBUG) $('debug').hidden = false;
  track('page_view_ll', { page: 'landing', utm_source: params.get('utm_source') || '(direct)', utm_campaign: params.get('utm_campaign') || '' });

  document.querySelectorAll('[data-cta]').forEach(a => a.addEventListener('click', () => track('cta_click', { cta: a.dataset.cta })));

  // ---------- analysis ----------
  function opts() { return { minShare: +$('minShare').value, source: $('source').value, semantic: state.semantic }; }

  function run() {
    if (!state.own.length) return;
    state.analysis = analyseWithSource(opts());
    $('results').hidden = false;
    renderKpis(); renderList(); renderFixes();
    const sel = state.analysis.results.find(r => r.listing.sku === state.selected) || state.analysis.results.slice().sort((a, b) => a.score - b.score)[0];
    select(sel.listing.sku, false);
  }
  function analyseWithSource(o) { return L.analyse(state.own, state.comps, o); }

  // ---------- render ----------
  function renderKpis() {
    const s = state.analysis.summary;
    const up = Object.entries(s.upsideByCurrency).map(([c, v]) => money(v, c)).join(' + ') || '–';
    $('kpis').innerHTML = [
      ['SKUs audited', s.skus],
      ['Average score', s.avgScore + '/100'],
      ['Grades', ['A', 'B', 'C', 'D'].map(g => '<span class="grade ' + g + '">' + g + ' ' + s.grades[g] + '</span>').join(' ')],
      ['Search-term gaps', s.gapCount],
      ['Quick wins (effort 1)', s.quickWins],
      ['Illustrative upside / month', up]
    ].map(([k, v]) => '<div class="kpi"><span>' + k + '</span><b>' + v + '</b></div>').join('');
  }

  function renderList() {
    const tb = $('listTable').querySelector('tbody');
    tb.innerHTML = state.analysis.results.slice().sort((a, b) => a.score - b.score).map(r => {
      const p = r.price;
      return '<tr data-sku="' + esc(r.listing.sku) + '" tabindex="0"' + (r.listing.sku === state.selected ? ' class="sel"' : '') + '>' +
        '<td><b>' + esc(r.listing.sku) + '</b><br><small>' + esc(r.listing.category) + '</small></td>' +
        '<td>' + esc(mpLabel(r.listing.marketplace)) + '</td>' +
        '<td><span class="grade ' + r.grade + '">' + r.grade + ' · ' + r.score + '</span><div class="mini"><i style="width:' + r.score + '%"></i></div></td>' +
        '<td>' + (p ? '<span class="band ' + p.band + '">' + p.band + ' ' + p.index.toFixed(2) + '×</span>' : '–') + '</td>' +
        '<td>' + r.gaps.filter(g => !g.covered).length + '</td>' +
        '<td>' + money(r.upsideRevenue, r.currency) + ' <small>(+' + pct(r.combinedLift) + ')</small></td></tr>';
    }).join('');
    tb.querySelectorAll('tr').forEach(tr => {
      tr.addEventListener('click', () => select(tr.dataset.sku, true));
      tr.addEventListener('keydown', e => { if (e.key === 'Enter') select(tr.dataset.sku, true); });
    });
  }

  function priceStrip(p, own, cur) {
    const lo = Math.min(p.min, own) * 0.95, hi = Math.max(p.max, own) * 1.05, W = 320;
    const x = v => 10 + (v - lo) / (hi - lo) * (W - 20);
    return '<svg viewBox="0 0 ' + W + ' 54" class="strip" role="img" aria-label="Price position vs peers">' +
      '<line x1="10" y1="26" x2="' + (W - 10) + '" y2="26" stroke="#cbd5e1"/>' +
      p.prices.map(v => '<circle cx="' + x(v).toFixed(1) + '" cy="26" r="5" fill="#94a3b8"><title>' + money(v, cur) + '</title></circle>').join('') +
      '<line x1="' + x(p.median).toFixed(1) + '" y1="12" x2="' + x(p.median).toFixed(1) + '" y2="40" stroke="#64748b" stroke-dasharray="3 2"/>' +
      '<text x="' + Math.min(W - 45, Math.max(45, x(p.median))).toFixed(1) + '" y="52" text-anchor="middle" font-size="10" fill="#64748b">median ' + money(p.median, cur) + '</text>' +
      '<circle cx="' + x(own).toFixed(1) + '" cy="26" r="7" fill="#f97316"><title>You: ' + money(own, cur) + '</title></circle>' +
      '<text x="' + Math.min(W - 40, Math.max(40, x(own))).toFixed(1) + '" y="9" text-anchor="middle" font-size="10" fill="#c2410c">you ' + money(own, cur) + '</text></svg>';
  }

  function select(sku, user) {
    state.selected = sku;
    const r = state.analysis.results.find(x => x.listing.sku === sku);
    if (!r) return;
    $('listTable').querySelectorAll('tr').forEach(tr => tr.classList.toggle('sel', tr.dataset.sku === sku));
    const l = r.listing, cur = r.currency;
    const parts = Object.entries(L.COMPONENTS).map(([k, c]) => {
      const p = r.parts[k];
      return '<div class="part"><span>' + c.label + '</span><div class="mini"><i style="width:' + Math.round(p.score * 100) + '%"></i></div><b>' + p.points + '/' + c.weight + '</b></div>';
    }).join('');
    const chips = r.gaps.map(g => {
      const cls = !g.covered ? 'gap' : g.matchType === 'semantic' ? 'sem' : 'ok';
      const tip = g.matchType === 'semantic' ? 'Semantic match with "' + g.match + '" (' + g.sim + ')' : g.covered ? (g.matchType === 'partial' ? 'All words present, not as a phrase' : 'Covered') : 'Missing';
      return '<span class="chip ' + cls + '" title="' + esc(tip) + '">' + esc(g.term) + ' <small>' + Math.round(g.share * 100) + '%</small></span>';
    }).join('') || '<p class="note">Need at least 2 peer listings in this category to find gaps.</p>';
    const p = r.price;
    const priceHtml = p ? priceStrip(p, l.price, cur) + '<p><span class="band ' + p.band + '">' + p.band + '</span> Index ' + p.index.toFixed(2) + '× peer median, pricier than ' + p.percentile + '% of peers' +
      (p.discount != null ? ' · ' + Math.round(p.discount * 100) + '% off MRP' : '') + '.' + (p.flag ? '<br><b>⚠ ' + esc(p.flag) + '.</b>' : '') + '</p>' : '<p class="note">Add a price and at least 2 peer prices.</p>';
    const fixes = r.fixes.map(f => '<li><b>' + esc(f.label) + '</b> <small class="eff e' + f.effort + '">effort ' + f.effort + '</small><br>' + esc(f.action) + '<br><small>Illustrative: ' + liftLabel(f) + ' · ' + money(f.revenue, cur) + '/mo</small></li>').join('') || '<li>No fixes above threshold. This listing is in good shape.</li>';
    $('detail').innerHTML =
      '<h3>' + esc(l.sku) + ' <span class="grade ' + r.grade + '">' + r.grade + ' · ' + r.score + '</span></h3>' +
      '<p class="muted">' + esc(mpLabel(l.marketplace)) + ' · ' + esc(l.category) + ' · ' + r.peers + ' peer listings' + (r.baseline.assumed ? ' · units assumed at ' + pct(L.DEFAULT_CVR) + ' CVR' : '') + '</p>' +
      '<p class="cur-title">“' + esc(l.title) + '” <small>(' + l.title.length + ' chars)</small></p>' +
      '<h4>Score breakdown</h4><div class="parts">' + parts + '</div>' +
      '<h4>Search terms peers use <small><span class="chip gap">missing</span><span class="chip ok">covered</span><span class="chip sem">AI match</span> % = share of peers</small></h4><div class="chips">' + chips + '</div>' +
      '<h4>Price position</h4>' + priceHtml +
      '<h4>Fix list <small>(illustrative upside, ' + money(r.upsideRevenue, cur) + '/mo combined)</small></h4><ol class="fixes">' + fixes + '</ol>' +
      '<h4>Suggested title <small>(' + r.suggestedTitle.length + ' chars, draft to edit)</small></h4><p class="suggest" id="sugg">' + esc(r.suggestedTitle) + '</p><button class="btn small ghost" id="copyTitle">Copy title</button>';
    $('copyTitle').addEventListener('click', () => {
      (navigator.clipboard ? navigator.clipboard.writeText(r.suggestedTitle) : Promise.reject()).then(() => { $('copyTitle').textContent = 'Copied'; }, () => { $('copyTitle').textContent = 'Select the text to copy'; });
      track('title_copy', { sku: l.sku });
    });
    if (user) track('listing_view', { sku: l.sku, score: r.score, grade: r.grade, marketplace: l.marketplace });
  }

  function renderFixes() {
    const quick = $('quickOnly').checked;
    const list = state.analysis.fixes.filter(f => !quick || f.effort === 1).slice(0, 20);
    $('fixTable').querySelector('tbody').innerHTML = list.map((f, i) =>
      '<tr><td>' + (i + 1) + '</td><td>' + esc(f.sku) + '</td><td>' + esc(f.label) + '</td><td>' + esc(f.action) + '</td><td><span class="eff e' + f.effort + '">' + f.effort + '</span></td><td>' + liftLabel(f) + '</td><td>' + money(f.revenue, f.currency) + '</td></tr>').join('');
  }

  // ---------- data loading ----------
  function showWarnings(w) { $('warnings').innerHTML = w.map(x => '<p>' + esc(x) + '</p>').join(''); }

  $('loadDemo').addEventListener('click', () => {
    state.own = L.parseListings(L.toCSV(D.listingsCSV())).records;
    state.comps = D.competitors();
    state.semantic = null; state.selected = null; $('aiToggle').checked = false; $('aiStatus').textContent = '';
    showWarnings([]);
    run();
    track('demo_load', { skus: state.own.length, competitors: state.comps.length });
  });

  function readFile(input, cb) {
    const f = input.files && input.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => cb(String(rd.result), f);
    rd.readAsText(f);
  }
  $('ownFile').addEventListener('change', e => readFile(e.target, (text, f) => {
    const r = L.parseListings(text);
    const w = r.warnings.slice();
    if (r.records.length) { state.own = r.records; state.semantic = null; state.selected = null; }
    if (!state.comps.length) { state.comps = D.competitors(); w.push('No competitor CSV yet: using the synthetic sample competitors. Category names must match for peer comparison.'); }
    const unmatched = state.own.filter(l => !L.peers(l, state.comps).length).length;
    if (unmatched) w.push(unmatched + ' listing(s) have no competitors in the same category, so gaps and price checks are skipped for them.');
    showWarnings(w); run();
    track('csv_upload', { kind: 'listings', rows: r.records.length, warnings: r.warnings.length, size_kb: Math.round(f.size / 1024) });
  }));
  $('compFile').addEventListener('change', e => readFile(e.target, (text, f) => {
    const r = L.parseCompetitors(text);
    if (r.records.length) { state.comps = r.records; state.semantic = null; }
    showWarnings(r.warnings.concat(state.own.length ? [] : ['Competitors loaded. Now upload your own listings or load the sample.']));
    run();
    track('csv_upload', { kind: 'competitors', rows: r.records.length, warnings: r.warnings.length, size_kb: Math.round(f.size / 1024) });
  }));

  $('minShare').addEventListener('input', () => { $('shareOut').textContent = Math.round($('minShare').value * 100) + '%'; });
  $('minShare').addEventListener('change', () => { if (state.semantic) recomputeSemantic(); else run(); track('setting_change', { setting: 'min_share', value: +$('minShare').value }); });
  $('source').addEventListener('change', () => { if (state.semantic) recomputeSemantic(); else run(); track('setting_change', { setting: 'gap_source', value: $('source').value }); });
  $('simThreshold').addEventListener('input', () => { $('simOut').textContent = (+$('simThreshold').value).toFixed(2); });
  $('simThreshold').addEventListener('change', () => { if (state.semantic) recomputeSemantic(); });
  $('quickOnly').addEventListener('change', () => { if (state.analysis) renderFixes(); });
  $('exportFixes').addEventListener('click', () => {
    if (!state.analysis) return;
    const blob = new Blob([L.fixesToCSV(state.analysis.fixes)], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'listinglift-fix-list.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    track('fix_export', { rows: state.analysis.fixes.length });
  });

  // ---------- optional AI semantic match ----------
  async function getExtractor() {
    if (state.extractor) return state.extractor;
    $('aiStatus').textContent = 'Loading transformers.js and ' + MODEL_ID + ' (first time only, ~23 MB)…';
    const tjs = await import(TJS_URL);
    state.extractor = await tjs.pipeline('feature-extraction', MODEL_ID, { dtype: 'q8' });
    return state.extractor;
  }
  async function embed(texts) {
    const ex = await getExtractor();
    const out = await ex(texts, { pooling: 'mean', normalize: true });
    return out.tolist();
  }
  async function recomputeSemantic() {
    if (!state.own.length) { $('aiStatus').textContent = 'Load listings first.'; $('aiToggle').checked = false; return; }
    const t0 = performance.now();
    try {
      state.semantic = null;
      const base = analyseWithSource(opts());
      const thr = +$('simThreshold').value;
      const map = new Map();
      let n = 0;
      for (const r of base.results) {
        const missing = r.gaps.filter(g => !g.covered).map(g => g.term);
        $('aiStatus').textContent = 'Matching ' + r.listing.sku + '…';
        map.set(r.listing.sku, await L.semanticMatches(missing, L.ownPhrases(r.listing), embed, thr));
        n += map.get(r.listing.sku).size;
      }
      state.semantic = map;
      run();
      $('aiStatus').textContent = 'AI semantic match on: ' + n + ' gap term(s) re-labelled as covered by a close meaning (threshold ' + thr.toFixed(2) + '). Hover amber chips to see the match.';
      track('ai_semantic_run', { model: MODEL_ID, matches: n, threshold: thr, ms: Math.round(performance.now() - t0) });
    } catch (err) {
      state.semantic = null; $('aiToggle').checked = false; run();
      $('aiStatus').textContent = 'Could not load the AI model (' + (err && err.message ? err.message : err) + '). Using exact/lexical matching instead. Everything else still works.';
      track('ai_semantic_error', { message: String(err && err.message || err).slice(0, 80) });
    }
  }
  $('aiToggle').addEventListener('change', () => {
    track('ai_toggle', { on: $('aiToggle').checked });
    if ($('aiToggle').checked) recomputeSemantic();
    else { state.semantic = null; $('aiStatus').textContent = 'Lexical matching (no AI).'; run(); }
  });

  // ---------- pricing ----------
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
    state.currency = b.dataset.cur;
    document.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.price').forEach(p => { p.textContent = state.currency === 'AUD' ? p.dataset.aud : p.dataset.inr; });
    track('pricing_currency', { currency: state.currency });
  }));
  document.querySelectorAll('[data-plan]').forEach(a => a.addEventListener('click', () => {
    $('wlForm').plan.value = a.dataset.plan;
    track('plan_select', { plan: a.dataset.plan, currency: state.currency });
  }));

  // ---------- waitlist ----------
  const wl = $('wlForm');
  let started = false;
  wl.addEventListener('input', () => { if (!started) { started = true; track('waitlist_start'); } });
  wl.addEventListener('submit', e => {
    e.preventDefault();
    const f = wl.elements, errs = [];
    if (!f.name.value.trim()) errs.push('name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) errs.push('email');
    if (!f.marketplace.value) errs.push('marketplace');
    if (!f.skus.value) errs.push('skus');
    ['name', 'email', 'marketplace', 'skus'].forEach(k => f[k].setAttribute('aria-invalid', errs.includes(k) ? 'true' : 'false'));
    if (errs.length) {
      $('wlMsg').textContent = 'Please check: ' + errs.join(', ') + '.';
      track('waitlist_error', { fields: errs.join(',') });
      return;
    }
    const domain = f.email.value.split('@')[1].toLowerCase();
    const freeMail = /^(gmail|yahoo|outlook|hotmail|icloud|rediffmail)\./.test(domain);
    const skuScore = { '1–10': 1, '11–50': 2, '51–250': 3, '250+': 4 }[f.skus.value] || 0;
    const leadScore = skuScore * 20 + (f.marketplace.value === 'multi' ? 15 : 5) + (freeMail ? 0 : 10) + (f.role.value === 'Agency' ? 10 : 0);
    const entry = { name: f.name.value.trim(), email: f.email.value.trim(), marketplace: f.marketplace.value, skus: f.skus.value, role: f.role.value, plan: f.plan.value, at: new Date().toISOString() };
    try { const all = JSON.parse(localStorage.getItem('ll_waitlist') || '[]'); all.push(entry); localStorage.setItem('ll_waitlist', JSON.stringify(all)); } catch (_) { /* storage may be blocked */ }
    // No PII in the dataLayer: only segment fields.
    track('waitlist_submit', { marketplace: entry.marketplace, sku_band: entry.skus, role: entry.role, plan: entry.plan || '(none)', business_email: !freeMail, lead_score: leadScore });
    wl.reset();
    $('wlMsg').textContent = 'Thanks, ' + entry.name + '! You are on the (demo) list. Nothing was sent anywhere.';
  });

  if (params.get('demo') === '1' || DEBUG) $('loadDemo').click();
})();
