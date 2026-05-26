# Avast — Complaint Citation Map (authoring aid, C2)

Source: `level-generation/complaints/Complaint-Avast.pdf` (FTC, In the Matter of
Avast Limited / Avast Software s.r.o. / Jumpshot, Inc., 2024). Every fact in the
level traces to a paragraph below (C1 — single source of truth).

## Parties / background
- ¶1–4: Avast Ltd (UK parent), Avast Software s.r.o. (Czech), Jumpshot (Delaware
  subsidiary). Operated as a common enterprise.
- ¶5: 2014–present, distributed software promoted with privacy claims
  ("block[] annoying tracking cookies…", "protect your privacy by preventing …
  web services from tracking your online activity"); from 2014–Jan 2020 sold the
  browsing information they purported to protect, often without notice; claimed
  sharing was "anonymous and aggregate" when in fact non-aggregate, re-identifiable.

## Collection of browsing information
- ¶7–10: Since 2014, collected browsing info via browser extensions (Avast Online
  Security, AVG Online Security), the Avast Secure Browser, Avast Free Antivirus
  (desktop), and Avast Mobile Software. Collected URLs visited, background-resource
  URLs, search queries, third-party cookie values.

## Representations (marketing) — Count 2
- ¶12: Chrome Web Store listing; could install with no disclosure of collection/sale.
- ¶13: Extension info page — "Blocks annoying tracking cookies that collect data on
  your browsing activities." (screenshot)
- ¶14: Mobile info page — "Get alerted when you install spyware and adware apps that
  violate your privacy by sending your personal data to their servers." (screenshot)
- ¶15: Desktop download page — "Shield your privacy. Stop anyone and everyone from
  getting to your computer." / "Reclaim your browser." (until Feb 2017) (screenshot)
- ¶16: Avast Secure Browser download page — "Anti-Tracking. Protects your privacy by
  preventing websites, advertising companies, and other web services from tracking
  your online activity." (screenshot → public/assets/avast-anti-tracking.png)
- ¶17: Premium versions told it would "remove ads"; still sold browsing info.

## Sale and use of browsing information
- ¶18–19: Jumpshot rebranded as analytics company (2014); 2014–Jan 2020 sold Avast
  browsing data to consulting firms, investment cos., ad cos., brands, SEO firms,
  data brokers.
- ¶20: Algorithm meant to strip identifiers before transfer "was not sufficient to
  anonymize"; Jumpshot sold in non-aggregate form.
- ¶21: Data feeds had each webpage visited, precise timestamp, device/browser, city,
  state, country; most carried a unique persistent device identifier ("Jumpshot
  GUID") letting buyers trace individuals across domains over time.
- ¶22: Data-feed products (All Clicks, Search Plus Click, Insights, Transaction,
  Marketplace, Cookie Feed).
- ¶23–26: Custom feeds — LiveRamp ("world-wide license," all clicks, timestamps,
  persistent IDs, cookie values; targeting); Lotame ("match, combine, append, model");
  Omnicom (All Clicks Feed for 50% of users across all domains; map GUIDs to Neustar
  IDs; ~$2M/yr).
- ¶27: Some contracts (LiveRamp) did not prohibit re-identifying users; prohibitions
  limited; Jumpshot failed to audit.
- ¶28: Sold to more than 100 customers since 2014; tens of millions in gross revenue.
- ¶29: After FTC CID, announced Jan 30, 2020 it would shut down Jumpshot.
- ¶30: Jumpshot never deleted any data; by Jan 2020 held >8 petabytes back to 2014.

## Representations (disclosures / anonymization) — Count 3
- ¶31–32: Many instances failed to disclose sale to third parties; details first
  given only in Avast forums (2015) and even those misrepresented.
- ¶33: CTO forum post (5/30/2015) — "only … aggregated data … on a per-domain and
  keyword basis … only thing Avast makes available to Jumpshot." (false)
- ¶34: Pop-up notice only for desktop product; at least one version claimed data
  "is fully de-identified and aggregated."
- ¶35: Mobile data-sharing setting (default ON) — "We may share anonymized
  information with third parties." (screenshot → avast-data-sharing-setting.png)
- ¶36: Pre-Oct-2018 privacy policy did not disclose sale via Jumpshot.
- ¶37: Oct 2018 policy — "We pseudonymize and anonymize the Clickstream Data …"
- ¶38: 2019 "Trend Analytics" policy — "all that Jumpshot gets is an aggregated,
  de-identified data set of online trends." (screenshot → avast-trend-analytics.png)
- ¶39: Removed "Trend Analytics" language Dec 2019 after Google banned the extensions.

## Consumer harm
- ¶40: Most consumers wouldn't know they were surveilled or that data was sold to
  >100 third parties and stored indefinitely.
- ¶41: Re-identifiable browsing data is sensitive — sample of 100 entries showed a
  breast-cancer symptoms paper, a presidential candidacy announcement, a tax CLE,
  a Fort Meade job >$100k, a FAFSA link, Google Maps directions, a Spanish-language
  children's video, a French dating site with a member ID, cosplay erotica. Reveals
  health, religion, politics, location, financial status.
- ¶42: Combined with persistent identifiers + coarse location → reidentifiable.
- ¶43: In 2019 when asked to opt in, fewer than 50% of consumers did.

## Counts (¶44–51)
- **Count 1 — Unfair Collection, Retention, and Sale (¶44–45).** §5(n) UNFAIRNESS:
  substantial injury, not reasonably avoidable, not outweighed. → EXCLUDED per C18a
  (evaluative balancing, not objectively specifiable). Confirm exclusion with user.
- **Count 2 — Deceptive Failure to Disclose Tracking (¶46–48).** §5(a). Represented
  the software would stop collection/sale of browsing info; failed to disclose it
  collected and sold that info. → VIOLATION_FAILURE_TO_DISCLOSE_PRACTICES.
- **Count 3 — Misrepresentations re Aggregation and Anonymization (¶49–50).** §5(a).
  Represented data shared only in aggregate/anonymous form; in fact non-aggregate,
  non-anonymous. → VIOLATION_MISREPRESENTATION_OF_PRACTICES.

## Evidence → paragraph map (modeled pieces)
- PM-1 MARKETING_ANTI_TRACKING_CLAIMS ← ¶13, ¶16 (anti-tracking marketing).
- PD-1 CLAIM_ANONYMIZED_AGGREGATE ← ¶35, ¶38 (anonymized/aggregated claim).
- BD-1 BROWSING_DATA_COLLECTED_AND_SOLD ← ¶7–10, ¶18–19, ¶28.
- BD-2 DATA_SOLD_REIDENTIFIABLE ← ¶20–21 (non-aggregate, persistent GUID).
- BD-3 DATA_RETAINED_INDEFINITELY ← ¶30 (distractor; relates to excluded Count 1).
- BD-4 BROWSING_DATA_SENSITIVE ← ¶41 (distractor; sensitivity / Count 1 harm).
