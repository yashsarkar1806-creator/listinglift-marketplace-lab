/* SYNTHETIC demo catalogue for a FICTIONAL DTC seller, "Sutra Living", on Amazon.in, Flipkart and Amazon.com.au.
   Every listing, competitor, price, review count and traffic number is made up (competitors are generated with a
   seeded random generator). Brand names are fictional. This is NOT real marketplace data. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ListingLiftDemo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const COMP_BRANDS = ['Vellora', 'Jalto', 'Mizuka', 'Orvane', 'Quillo', 'Tarvik', 'Nuvessa', 'Brindle & Oak', 'Kestro', 'Amaris Home'];

  // core: phrases most competitors use; extra: phrases some use. price ranges per currency.
  const CATEGORIES = {
    'Insulated water bottle': {
      noun: 'Insulated Water Bottle',
      core: ['stainless steel', 'leak proof', 'BPA free', 'hot and cold', 'double wall'],
      extra: ['vacuum insulated', 'gym', 'office', 'school', '24 hours cold', 'sweat free', 'wide mouth', 'kids'],
      benefits: ['keeps water cold through long commutes', 'tea stays hot on the go', 'fits car cup holders', 'easy grip lid'],
      size: ['750 ml', '1 litre', '1L', '500 ml'], INR: [599, 1299], AUD: [24, 49]
    },
    'Cold-pressed hair oil': {
      noun: 'Hair Oil',
      core: ['cold pressed', 'hair growth', 'coconut oil', 'hair fall control', 'natural'],
      extra: ['onion', 'bhringraj', 'paraben free', 'dandruff', 'men and women', 'ayurvedic', 'scalp care'],
      benefits: ['nourishes the scalp', 'non sticky texture', 'suits all hair types', 'gentle for weekly champi'],
      size: ['200 ml', '100 ml', '300 ml'], INR: [249, 699], AUD: [14, 32]
    },
    'Bamboo cutting board': {
      noun: 'Bamboo Cutting Board',
      core: ['chopping board', 'juice groove', 'organic bamboo', 'kitchen', 'knife friendly'],
      extra: ['with handle', 'large', 'set of 3', 'eco friendly', 'anti slip', 'serving board', 'easy to clean'],
      benefits: ['gentle on knife edges', 'catches meat juices', 'doubles as a serving platter', 'hand wash and oil monthly'],
      size: ['Large 45 x 30 cm', 'Medium 38 x 25 cm', 'Set of 3'], INR: [499, 1499], AUD: [22, 59]
    },
    'Yoga mat': {
      noun: 'Yoga Mat',
      core: ['non slip', 'extra thick', 'carry strap', 'exercise mat', 'TPE'],
      extra: ['eco friendly', 'home workout', 'pilates', 'alignment lines', 'gym', '6mm', 'sweat resistant'],
      benefits: ['cushions knees and wrists', 'grips in sweaty sessions', 'rolls up for travel', 'easy wipe clean'],
      size: ['6mm', '8mm', '4mm'], INR: [499, 1599], AUD: [29, 79]
    },
    'Cotton bedsheet': {
      noun: 'Cotton Bedsheet',
      core: ['100% cotton', 'double bed', 'with 2 pillow covers', 'king size', 'breathable'],
      extra: ['300 TC', 'floral', 'fade resistant', 'soft', 'queen size', 'hotel quality', 'printed'],
      benefits: ['stays cool on humid nights', 'colours hold wash after wash', 'smooth hotel feel', 'fits mattresses up to 8 inches'],
      size: ['King', 'Double', 'Queen'], INR: [699, 1999], AUD: [39, 99]
    }
  };

  function pick(rnd, arr) { return arr[Math.floor(rnd() * arr.length)]; }
  function sample(rnd, arr, n) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, n);
  }
  function cap(s) { return s.replace(/\b[a-z]/g, m => m.toUpperCase()); }

  function competitors(seed) {
    const rnd = mulberry32(seed == null ? 31203 : seed);
    const combos = [
      ['amazon_in', 'Insulated water bottle'], ['flipkart', 'Insulated water bottle'], ['amazon_au', 'Insulated water bottle'],
      ['amazon_in', 'Cold-pressed hair oil'], ['flipkart', 'Cold-pressed hair oil'],
      ['amazon_au', 'Bamboo cutting board'], ['amazon_in', 'Bamboo cutting board'],
      ['amazon_in', 'Yoga mat'], ['amazon_au', 'Yoga mat'], ['flipkart', 'Cotton bedsheet']
    ];
    const out = [];
    combos.forEach(([mp, cat]) => {
      const c = CATEGORIES[cat];
      const cur = mp === 'amazon_au' ? 'AUD' : 'INR';
      sample(rnd, COMP_BRANDS, 7).forEach(brand => {
        const core = c.core.filter(() => rnd() < 0.78);
        const extra = sample(rnd, c.extra, 2 + Math.floor(rnd() * 2));
        const phrases = sample(rnd, core.concat(extra), core.length + extra.length);
        const title = brand + ' ' + c.noun + ' ' + pick(rnd, c.size) + ', ' + phrases.slice(0, 4).map(cap).join(', ');
        const bullets = phrases.map(p => cap(p) + ' – ' + pick(rnd, c.benefits));
        const [lo, hi] = c[cur];
        const price = Math.round(lo + rnd() * (hi - lo));
        out.push({
          marketplace: mp, category: cat, brand, title, bullets,
          price: cur === 'INR' ? Math.round(price / 10) * 10 - 1 : price,
          rating: Math.round((3.8 + rnd() * 0.8) * 10) / 10,
          reviews: Math.round(Math.exp(4 + rnd() * 4)),
          images: 5 + Math.floor(rnd() * 4)
        });
      });
    });
    return out;
  }

  // Own listings: hand-written with deliberately varied quality so the audit has something to find.
  const LISTINGS = [
    { sku: 'SL-BTL-750-IN', brand: 'Sutra Living', marketplace: 'amazon_in', category: 'Insulated water bottle',
      title: 'Sutra Living Steel Bottle 750ml BEST SALE', bullets: ['Keeps drinks cold', 'Steel body', 'Nice colours'],
      description: 'Steel bottle for daily use.', images: 3, video: false, aplus: false, attrsFilled: 7, attrsRequired: 14,
      reviews: 38, rating: 4.1, price: 1099, mrp: 1499, sessions: 4200, units: 168, keywords: ['insulated water bottle', 'steel water bottle 750 ml', 'leak proof bottle'] },
    { sku: 'SL-BTL-1L-FK', brand: 'Sutra Living', marketplace: 'flipkart', category: 'Insulated water bottle',
      title: 'Sutra Living 1L Insulated Water Bottle, Stainless Steel, Leak Proof, Hot and Cold 24 Hours',
      bullets: ['Double wall vacuum insulation keeps water cold for 24 hours and tea hot for 12 hours', 'Food-grade 304 stainless steel, BPA free lid and silicone seal', 'Leak proof cap tested for bags, gym kits and office desks', 'Powder-coated sweat free finish that does not leave rings on tables', 'One-year warranty on insulation with easy replacement'],
      description: 'A 1 litre insulated steel bottle built for hot Indian summers and long commutes. Double wall vacuum insulation, a leak proof lid and a sweat free powder-coated body make it an everyday carry for work, school and the gym. Hand-wash recommended to protect the finish.',
      images: 6, video: true, aplus: true, attrsFilled: 12, attrsRequired: 13, reviews: 640, rating: 4.4, price: 899, mrp: 1299, sessions: 6100, units: 390, keywords: ['1l insulated water bottle', 'steel bottle hot and cold'] },
    { sku: 'SL-BTL-750-AU', brand: 'Sutra Living', marketplace: 'amazon_au', category: 'Insulated water bottle',
      title: 'Sutra Living Insulated Water Bottle 750 ml – Stainless Steel, Double Wall, Leak Proof',
      bullets: ['Thermal flask build: vacuum-sealed double-layer steel keeps drinks icy for 24 hours', 'BPA free lid', 'No condensation on the outside, so bags and desks stay dry', 'Fits most car cup holders', 'Dishwasher-safe lid only'],
      description: 'Double wall stainless steel bottle for school, work and the gym.', images: 5, video: false, aplus: false,
      attrsFilled: 10, attrsRequired: 12, reviews: 21, rating: 4.6, price: 54, mrp: 59, sessions: 1300, units: 52, keywords: ['insulated water bottle', 'drink bottle 750ml'] },
    { sku: 'SL-OIL-200-IN', brand: 'Sutra Living', marketplace: 'amazon_in', category: 'Cold-pressed hair oil',
      title: 'Sutra Living Cold Pressed Coconut Hair Oil 200 ml with Bhringraj for Hair Fall Control, Natural, Paraben Free',
      bullets: ['Cold pressed virgin coconut oil blended with bhringraj and curry leaf for nourished roots', 'Helps reduce hair fall from breakage when used twice a week', 'Paraben free, mineral-oil free and suitable for men and women', 'Light, non-sticky texture that washes out with one shampoo', 'Glass bottle with a dropper for mess-free scalp application'],
      description: 'Small-batch cold pressed coconut oil infused with bhringraj and curry leaf. Massage into the scalp, leave for an hour or overnight, then wash. Patch test before first use. Results vary by person.',
      images: 7, video: true, aplus: true, attrsFilled: 15, attrsRequired: 15, reviews: 2150, rating: 4.3, price: 449, mrp: 599, sessions: 9800, units: 880, keywords: ['cold pressed hair oil', 'hair oil for hair fall'] },
    { sku: 'SL-OIL-100-FK', brand: 'Sutra Living', marketplace: 'flipkart', category: 'Cold-pressed hair oil',
      title: 'Hair Oil 100ml', bullets: ['Natural oil', 'Helps hair grow thicker', 'For all hair types'], description: '', images: 2, video: false, aplus: false,
      attrsFilled: 5, attrsRequired: 12, reviews: 9, rating: 3.9, price: 299, mrp: 349, sessions: 2400, units: 41, keywords: ['cold pressed hair oil', 'coconut hair oil'] },
    { sku: 'SL-BRD-L-AU', brand: 'Sutra Living', marketplace: 'amazon_au', category: 'Bamboo cutting board',
      title: 'Sutra Living Large Bamboo Cutting Board with Juice Groove', bullets: ['Organic bamboo', 'Deep juice groove for roasts', 'Knife friendly surface', 'Side handle for hanging', 'Oil monthly for best results'],
      description: 'A large chopping board made from organic bamboo with a juice groove and an easy-grip side handle. Hand wash only. Oil the board monthly with food-safe mineral oil to keep it looking new.',
      images: 6, video: false, aplus: true, attrsFilled: 11, attrsRequired: 12, reviews: 310, rating: 4.5, price: 39, mrp: 49, sessions: 2100, units: 147, keywords: ['bamboo cutting board', 'chopping board large'] },
    { sku: 'SL-BRD-S3-IN', brand: 'Sutra Living', marketplace: 'amazon_in', category: 'Bamboo cutting board',
      title: 'Set of 3 Boards', bullets: ['Bamboo chopping boards in 3 sizes', 'Bamboo'], description: 'Bamboo boards.', images: 4, video: false, aplus: false,
      attrsFilled: 6, attrsRequired: 11, reviews: 64, rating: 4.0, price: 1899, mrp: 2499, sessions: 3100, units: 62, keywords: ['bamboo chopping board set', 'cutting board for kitchen'] },
    { sku: 'SL-MAT-6-IN', brand: 'Sutra Living', marketplace: 'amazon_in', category: 'Yoga mat',
      title: 'Sutra Living Yoga Mat 6mm, Non Slip TPE Exercise Mat with Carry Strap and Alignment Lines for Home Workout',
      bullets: ['6mm TPE cushioning protects knees and wrists on hard floors', 'Dual-texture non slip grip that holds in sweaty sessions', 'Alignment lines help beginners set up poses correctly', 'Lightweight with a carry strap for classes and travel', 'Free from PVC and latex; wipe clean with a damp cloth'],
      description: 'A 6mm TPE yoga and exercise mat designed for home workouts, yoga and pilates. Dual-texture non slip surface, alignment lines and a carry strap. Wipe clean after use and store rolled.',
      images: 8, video: true, aplus: true, attrsFilled: 13, attrsRequired: 13, reviews: 1180, rating: 4.4, price: 999, mrp: 1499, sessions: 7400, units: 520, keywords: ['yoga mat', 'non slip exercise mat'] },
    { sku: 'SL-MAT-8-AU', brand: 'Sutra Living', marketplace: 'amazon_au', category: 'Yoga mat',
      title: 'Sutra Living Premium Yoga Mat 8mm EXTRA THICK Non Slip Exercise Mat Eco Friendly TPE with Carry Strap Alignment Lines Pilates Home Gym Workout Mat for Men Women Beginners Advanced All Levels Travel Large Wide Long',
      bullets: ['Extra thick 8mm cushioning', 'Non slip both sides', 'Eco friendly TPE', 'Carry strap included'],
      description: 'Thick yoga mat for all levels.', images: 6, video: false, aplus: false, attrsFilled: 9, attrsRequired: 12,
      reviews: 47, rating: 4.2, price: 89, mrp: 99, sessions: 1800, units: 45, keywords: ['thick yoga mat', 'exercise mat non slip'] },
    { sku: 'SL-SHT-K-FK', brand: 'Sutra Living', marketplace: 'flipkart', category: 'Cotton bedsheet',
      title: 'Sutra Living 100% Cotton King Size Bedsheet with 2 Pillow Covers, 300 TC, Breathable',
      bullets: ['100% cotton percale weave that stays cool through humid nights', '300 thread count for a smooth, hotel-style feel', 'Includes one king bedsheet and two matching pillow covers', 'Fade resistant reactive dyes tested over 50 washes'],
      description: 'Breathable 300 TC cotton percale bedsheet set for king size beds. Machine wash cold with similar colours; tumble dry low.',
      images: 5, video: false, aplus: false, attrsFilled: 11, attrsRequired: 13, reviews: 205, rating: 4.2, price: 1499, mrp: 2299, sessions: 3600, units: 150, keywords: ['cotton bedsheet king size', 'bedsheet with pillow covers'] }
  ];

  function listings() { return LISTINGS.map(l => Object.assign({}, l, { bullets: l.bullets.slice(), keywords: l.keywords.slice() })); }

  function listingsCSV(L) {
    L = L || listings();
    const rows = [['sku', 'brand', 'marketplace', 'category', 'title', 'bullets', 'description', 'images', 'video', 'aplus', 'attributes_filled', 'attributes_required', 'reviews', 'rating', 'price', 'mrp', 'sessions_30d', 'units_30d', 'target_keywords']];
    L.forEach(l => rows.push([l.sku, l.brand, l.marketplace, l.category, l.title, l.bullets.join(' | '), l.description, l.images, l.video ? 'yes' : 'no', l.aplus ? 'yes' : 'no', l.attrsFilled, l.attrsRequired, l.reviews, l.rating, l.price, l.mrp, l.sessions, l.units, l.keywords.join(' | ')]));
    return rows;
  }
  function competitorsCSV(C) {
    C = C || competitors();
    const rows = [['marketplace', 'category', 'brand', 'title', 'bullets', 'price', 'rating', 'reviews', 'images']];
    C.forEach(c => rows.push([c.marketplace, c.category, c.brand, c.title, c.bullets.join(' | '), c.price, c.rating, c.reviews, c.images]));
    return rows;
  }

  return { CATEGORIES, COMP_BRANDS, listings, competitors, listingsCSV, competitorsCSV };
});
