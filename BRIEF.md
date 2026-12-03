# ListingLift: startup brief (fictional)

> A fictional startup concept written as a marketing portfolio piece. All figures are assumptions or synthetic. "Sutra Living" and the competitor brands in the demo are made up.

## One-liner
ListingLift tells D2C brands which marketplace listings are losing sales, and what to fix first. It scores every listing, finds the search terms competitors use that you don't, checks your price against peers and ranks fixes by estimated upside per hour of effort.

## Problem
- For many Indian and Australian D2C brands, Amazon and Flipkart bring in a large share of revenue, yet the catalogue is usually run by one or two people who are also juggling ads, inventory and their own website.
- Listings decay quietly. Competitors add images and A+ content, new search terms trend, a price creeps above the pack, required attributes change, and a listing drops out of filtered results.
- Existing tools are mostly built for Amazon US private-label sellers, priced in USD and focused on keyword volume. They don't answer the question a brand marketer actually asks: *"Which 10 changes this week will move the most sales?"*
- Agencies run audits by hand in spreadsheets. It's slow, it's inconsistent, and it's out of date within a month.

## Target customer
**Primary: D2C brand marketplace managers and founders** in India (Amazon.in, Flipkart) and Australia (Amazon.com.au), running 20–500 live SKUs in home, beauty and personal care, kitchen, fitness and apparel. These are brands doing roughly ₹50 lakh–₹50 crore (A$100k–A$10m) a year across channels.

**Secondary: marketplace agencies** managing 5–30 brands, who need repeatable audits and white-label reports.

**Personas**
| Persona | Job to be done | What they value |
|---|---|---|
| Ritika, e-commerce manager at a 60-SKU Bengaluru beauty brand | "Show my founder where we're leaking sales and what I'm doing about it" | Prioritised list, exportable, defensible numbers |
| Sam, co-founder of a 25-SKU Melbourne kitchenware brand | "I have 2 hours a week for Amazon. Tell me what to do." | Quick wins, plain English |
| Arjun, agency lead with 12 brands | "Audit a new client in a day, not a week" | Multi-brand, white-label, bulk CSV |

## Positioning
**For** D2C brand teams who sell on Amazon and Flipkart, **ListingLift is** a listing optimiser that **turns a catalogue export into a ranked to-do list with estimated sales upside**. **Unlike** keyword-volume tools built for US private-label sellers, it **scores the whole listing against your actual peers, prices in INR and AUD, and ranks every fix by upside ÷ effort**.

**Message pillars**
1. *Know what to fix first.* Every fix has an effort level and an illustrative upside.
2. *See your shelf like a shopper.* Quality score, search-term gaps and price position against real peer listings.
3. *Private by default.* Audits run in the browser. Your catalogue CSV isn't uploaded.

**Proof points to build in pilots:** before/after conversion on fixed vs untouched SKUs (holdout), time to complete an audit, and fix-list adoption rate.

## Go-to-market
**Motion: product-led, with a free audit as the hook.**
1. **Free 10-SKU audit** (no login, runs in the browser). It's the lead magnet and the activation moment: *first "aha" = seeing your own worst listing and its top fix.*
2. **Content and SEO**: "Amazon.in title length guide", "Flipkart listing checklist", category teardown posts ("We audited 50 yoga mat listings"), and a monthly "Marketplace Shelf Report" for India and Australia.
3. **Communities and partnerships**: D2C founder communities and Slack/WhatsApp groups in India, and Australian e-commerce meetups. Partner with marketplace agencies (rev-share and white-label) and with 3PLs and accounting tools that sellers already use.
4. **LinkedIn founder-led content**: before/after listing teardowns (anonymised, with permission).
5. **Sales-assist above 250 SKUs**: a 30-minute audit walkthrough that converts to Pro.

**Launch sequence (first 90 days)**
| Weeks | Focus | Goal |
|---|---|---|
| 1–4 | Waitlist + 20 design-partner brands (free Growth plan for feedback + case study) | 20 partners, 2,000 SKUs audited |
| 5–8 | Public free audit, 4 category teardown posts, agency pilot (3 agencies) | 600 free audits, 8% free → paid intent |
| 9–12 | Paid launch, annual-plan offer, first holdout case study | 60 paying accounts, MRR ₹2.5 lakh |

## Pricing (concept)
| Plan | India | Australia | For |
|---|---|---|---|
| Starter | Free | Free | Up to 10 SKUs, one-off audit, CSV export |
| Growth | ₹2,499/mo | A$59/mo | Up to 250 SKUs, 3 marketplaces, weekly competitor refresh, semantic match, alerts |
| Pro / Agency | ₹7,999/mo | A$189/mo | Up to 2,000 SKUs, multi-brand, daily refresh, price alerts, white-label PDF, seats |

Annual plans get two months free. Prices exclude GST. **Rationale:** Growth is priced under a day of freelance catalogue work per month. If a single fixed SKU recovers ₹3,000–5,000 a month in sales, the plan pays for itself. AUD pricing follows local SaaS price points rather than a straight FX conversion.

## Key metrics
| Stage | Metric | Early target |
|---|---|---|
| Acquisition | Free audits started / week; waitlist sign-ups by marketplace | 150 / week by month 3 |
| Activation | % of audits that open a listing detail and export or copy a fix (the "aha") | ≥ 45% |
| Conversion | Free → paid within 30 days | 6–8% |
| Engagement | Fixes marked done per account per month; weekly active accounts | ≥ 12 fixes/month |
| Outcome | Conversion lift on fixed vs holdout SKUs (pilot measurement) | Positive and significant in ≥ 60% of pilots |
| Retention | Logo churn per month; net revenue retention | < 4% / > 105% |
| Unit economics | CAC payback (blended) | < 6 months |

**North-star metric:** *fixes shipped per active account per month.* It ties directly to the customer's outcome, and it drives retention.

## How the demo model works (and why it is illustrative)
- **Quality score (0–100)** across eight weighted parts: title 15, keyword coverage 20, attributes 15, images & video 12, bullets 10, A+/description 8, review count 10, rating 10. Marketplace thresholds (title length bands, image counts) are rules of thumb, not official guidelines.
- **Search-term gaps**: terms (merged into phrases) used by at least a set share of peer listings in the same marketplace and category, checked against your title, bullets and description. Optional semantic matching with `all-MiniLM-L6-v2` marks a gap as covered when your copy says the same thing in different words (e.g. "chopping boards" vs "cutting board").
- **Price position**: index vs the peer median, percentile, discount off MRP, plus flags for *premium price without premium proof* and *priced well below peers*.
- **Upside**: each part's gap × an assumed maximum relative conversion uplift (e.g. images 8%, keywords 10%), combined multiplicatively and capped at 35%, applied to 30-day units × price. Price tests use assumed elasticities. **These numbers are for ranking fixes. They are not forecasts.** A real product would calibrate them against holdout tests.

## Risks and mitigations
| Risk | Mitigation |
|---|---|
| Marketplaces change rules or restrict data access | Use only seller-owned exports and public listing data; keep rules configurable per marketplace |
| Upside estimates seen as over-promising | Label them as illustrative; publish the method; offer holdout measurement in pilots |
| Commodity feature: big seller tools add "listing score" | Win on India/AU focus, INR/AUD pricing, peer-relative scoring and the effort-ranked fix workflow; agency white-label |
| Small brands churn after a one-off fix | Weekly competitor refresh, score-drop alerts and new-SKU audits create a recurring job |
| Keyword stuffing hurts brand voice | Suggested titles are drafts with a length cap; flag promo words and ALL CAPS; human edits final copy |
| Data quality in uploaded CSVs | Column auto-detection, row-level warnings, downloadable templates |
