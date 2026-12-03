# ListingLift: marketplace listing optimiser (fictional startup + live demo)

**Live demo:** https://yashsarkar1806-creator.github.io/listinglift-marketplace-lab/?demo=1 · [Startup brief](BRIEF.md)

ListingLift is a **fictional startup concept** for D2C brands selling on **Amazon.in, Flipkart and Amazon.com.au**. Upload a catalogue export and it gives you:

- a **listing quality score** (0–100) per SKU across title, keyword coverage, attributes, images & video, bullets, A+/description, review count and rating
- **search-term gaps**: the phrases most peer listings use in their titles that yours lacks, with optional **on-device AI semantic matching** (Hugging Face `all-MiniLM-L6-v2` via transformers.js) so "chopping boards" counts as covering "cutting board"
- a **price-position check**: index vs the peer median, percentile, discount off MRP, and flags such as *premium price without premium proof*
- a **prioritised fix list** ranked by illustrative revenue upside ÷ effort, with CSV export and a **suggested title** draft

It also includes a landing page with a hero, how-it-works, INR/AUD pricing, and a client-side waitlist form with GA4-style `dataLayer` events (add `?debug=1` to see them live).

![ListingLift demo screenshot](screenshot.png)

## Skills this shows
- **Product marketing and positioning**: problem framing, personas, positioning statement, message pillars, pricing and packaging in INR and AUD ([BRIEF.md](BRIEF.md))
- **Go-to-market**: a PLG free-audit hook, content/SEO and partnership plan, 90-day launch targets, and a north-star metric plus funnel KPIs
- **Marketplace and e-commerce growth**: the levers that move listing conversion (titles, keywords, attributes, images, A+ content, reviews, price position) and how to prioritise them
- **Analytics thinking**: peer-relative benchmarks, an explicit uplift model with stated assumptions, and price elasticity scenarios, all labelled as illustrative
- **Applied AI**: semantic keyword matching with a real open model running in the browser, with a pure-JS lexical fallback
- **Measurement**: a `dataLayer` event plan (CTA clicks, demo load, CSV upload, listing views, AI toggle, fix export, pricing currency, waitlist start/error/submit with a lead score and no PII)

## Try it
1. Open the [live demo](https://yashsarkar1806-creator.github.io/listinglift-marketplace-lab/?demo=1). The sample catalogue loads automatically.
2. Click a row to see the score breakdown, gap chips, price strip, fix list and suggested title.
3. Tick **Semantic match (AI)** to download the model once (~23 MB) and re-check gaps by meaning.
4. Upload your own CSVs using the [listings template](data/listings-template.csv) and the [competitor template](data/competitors-template.csv). Files are read in the browser and never uploaded.

## How it works
| Part | What it checks (rules of thumb, configurable in `lib/listinglift.js`) |
|---|---|
| Title (15) | length vs marketplace band, primary keyword in the first 80 chars, starts with the brand, no promo words or ALL CAPS |
| Keyword coverage (20) | your target keywords and competitor gap terms found in the title, bullets and description |
| Attributes (15) | filled ÷ required attributes (drives filter visibility) |
| Images & video (12) | image count vs ideal, video present |
| Bullets (10) | count and 40–250 character length |
| A+ / description (8) | enhanced content, description of 300+ characters |
| Reviews (10) | log scale vs the peer median |
| Rating (10) | 3.5★ → 0, 4.5★ → full marks |

**Upside model (illustrative):** each part's gap × an assumed maximum relative conversion uplift, combined multiplicatively and capped at 35%, applied to 30-day units × price. Price tests use assumed elasticities (−1.5 for cutting a premium price, −0.6 for raising towards the peer median). Use it to rank fixes, not as a forecast.

## Run locally and test
```bash
npm test            # node --test: 20 unit tests for parsing, gaps, scoring, pricing, fixes, titles
npm start           # python3 -m http.server 8080, then open http://localhost:8080/?debug=1
```
No build step and no dependencies. The core logic is in `lib/listinglift.js` (UMD: the browser and Node use the same code). The UI is `app.js`.

## Data note
**All data is synthetic.** "Sutra Living" and every competitor brand (Vellora, Jalto, Mizuka…) are fictional, and the competitor listings are generated with a seeded random generator (`lib/demo-data.js`). No real marketplace data, sellers or results are used. Thresholds are rules of thumb, not official Amazon or Flipkart guidelines. Amazon and Flipkart are trademarks of their owners, with no affiliation.

## Credits
- Model: [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) (Apache-2.0, ONNX port of [sentence-transformers/all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2)), run with [transformers.js](https://github.com/huggingface/transformers.js)

Built by Yash Sarkar as a marketing portfolio project. MIT licensed.
