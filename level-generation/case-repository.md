# Case Repository

A working list of candidate FTC privacy enforcement cases to adapt into game
levels, produced by following the case-selection criteria in `00-workflow.md`.

Each entry uses the proposal template from that workflow: case name,
respondent/brand, FTC case page (or press release) URL, year, one-paragraph
summary, and why this case fits the selection criteria. These are
**proposals** — none of them are approved yet. Pick one and confirm before
moving to `01-search-space.md`.

Existing levels in `src/game/data/cases/` cover:

- **Amazon Prime** — dark patterns in subscription signup/cancellation
  (ROSCA).
- **Alexa** — children's privacy, voice recording retention (COPPA).
- **Easy Healthcare / Premom** — health-app data sharing with third-party
  SDKs.

The cases below were chosen to introduce meaningfully different brands or
privacy themes. Where a theme partially overlaps with an existing level, the
overlap is flagged in the "Why this case" line so it is visible at selection
time.

---

## 1. Epic Games (Fortnite)

- **Case name:** United States v. Epic Games, Inc.; In the Matter of Epic
  Games, Inc.
- **Respondent / brand:** Epic Games — Fortnite.
- **FTC case pages:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/1923203-epic-games-matter>
  (COPPA / privacy);
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/2223087-epic-games-inc-us-v>
  (dark patterns / unauthorized charges).
- **Year:** 2022 (announced) / 2023 (finalized).
- **Summary:** Epic Games collected personal information from Fortnite
  players under 13 without notifying parents or obtaining parental consent,
  and enabled voice and text chat by default for children and teens,
  exposing them to harassment. In a parallel matter, Epic was charged with
  using dark patterns to trick players into making unwanted in-game
  purchases and charging accounts without authorization. Epic agreed to
  pay $520 million total — a $275 million COPPA civil penalty (the largest
  ever for a Rule violation) plus $245 million in refunds for the billing
  practices.
- **Why this case:** Massively recognizable brand among the target
  audience, recent, and combines two distinct privacy/consumer-protection
  threads (COPPA + dark patterns) — interesting search-space material.
  Overlaps thematically with Alexa (COPPA) and Amazon (dark patterns), but
  the gaming context and chat-by-default angle are new.

- Note: deferred. counts are not directly connected to the facts described previously.

## 2. Microsoft (Xbox)

- **Case name:** United States v. Microsoft Corporation.
- **Respondent / brand:** Microsoft — Xbox.
- **FTC case page:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/1923258-microsoft-corporation-us-v>
- **Year:** 2023.
- **Summary:** When children signed up for Xbox accounts, Microsoft
  collected personal information — including phone numbers and profile
  pictures — *before* asking the child to involve a parent, and then
  retained that information (sometimes for years) even when the parent
  never completed the consent process. Microsoft also failed to disclose
  to parents the full set of data it had collected. Microsoft paid a
  $20 million civil penalty for violating COPPA's notice, consent, and
  data-retention requirements.
- **Why this case:** Household-name brand and platform. Different vertical
  from Alexa (console accounts vs. voice assistant) and a clean,
  step-by-step COPPA violation that maps well to an investigation tree.
  Thematic overlap with Alexa on COPPA — flag for the user.

## 3. Twitter

- **Case name:** United States v. Twitter, Inc.
- **Respondent / brand:** Twitter (now X).
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2022/05/ftc-charges-twitter-deceptively-using-account-security-data-sell-targeted-ads>
- **Year:** 2022.
- **Summary:** From 2013 through 2019, Twitter asked users for phone
  numbers and email addresses on the stated grounds of account security —
  enabling two-factor authentication and password recovery — and then used
  that same contact data to let advertisers target those users. Over
  140 million users handed over information under the security framing.
  Twitter paid a $150 million civil penalty and accepted 20 years of FTC
  oversight of its privacy and information-security program.
- **Why this case:** Iconic brand, clean "bait-and-switch" narrative that
  is easy for a CS undergrad to follow, and a privacy theme (purpose
  limitation / repurposing security data for ads) that does not duplicate
  any existing level.

## 4. BetterHelp

- **Case name:** In the Matter of BetterHelp, Inc.
- **Respondent / brand:** BetterHelp — online mental-health counseling.
- **FTC case page:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/2023169-betterhelp-inc-matter>
- **Year:** 2023.
- **Summary:** BetterHelp promised users that the sensitive information
  collected in its intake questionnaire — including answers about mental
  health — would be kept private, then shared that data, along with email
  addresses and IP addresses, with Facebook, Snapchat, Criteo, and
  Pinterest for advertising targeting. The FTC ordered BetterHelp to pay
  $7.8 million in consumer refunds and banned it from sharing health data
  with third parties for advertising.
- **Why this case:** Well-known telehealth brand, very recent, and
  highlights the same pixel/SDK tracking pattern that landed Premom in
  trouble — but in mental health rather than fertility. Thematic overlap
  with Easy Healthcare; flag for the user.

## 5. Amazon (Ring)

- **Case name:** United States v. Ring LLC.
- **Respondent / brand:** Amazon — Ring smart doorbells/cameras.
- **FTC case page:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/2023113-ring-llc>
- **Year:** 2023.
- **Summary:** Ring let employees and Ukraine-based contractors view,
  download, and share customers' home-camera footage with essentially no
  access controls. One employee allegedly viewed thousands of videos from
  at least 81 female users from cameras labeled for intimate spaces. Ring
  also failed to implement basic protections (e.g. multi-factor
  authentication, rate-limiting) against credential-stuffing attacks,
  which let attackers hijack customer cameras to harass families. Ring
  paid $5.8 million and accepted 20 years of security-program oversight.
- **Why this case:** Recognizable consumer-IoT brand, vivid
  insider-threat plus external-attacker story, and an angle (employee
  access controls + auth hygiene on home devices) that does not duplicate
  any existing level.

## 6. Rite Aid

- **Case name:** United States v. Rite Aid Corporation.
- **Respondent / brand:** Rite Aid pharmacies.
- **FTC press release:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/2023190-rite-aid-corporation-ftc-v>
- **Year:** 2023.
- **Summary:** From 2012 to 2020, Rite Aid ran facial-recognition
  software in hundreds of stores — many in predominantly minority
  neighborhoods — to flag suspected shoplifters. The system produced
  thousands of false positives. Employees acting on those alerts followed
  customers around stores, searched them, ordered them to leave, and
  called the police on people who had done nothing wrong. Rite Aid was
  banned from using facial recognition for five years and required to
  build an algorithmic-fairness monitoring program before any future use.
- **Why this case:** Recent, well-publicized, and the first major
  FTC action centered on biometric AI and algorithmic discrimination —
  a privacy theme entirely absent from existing levels.

- Note: skipped. mainly focus on unfair practices.

## 7. Avast

- **Case name:** In the Matter of Avast Limited.
- **Respondent / brand:** Avast — antivirus and browser-extension
  vendor (with subsidiary Jumpshot).
- **FTC case page:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/2023033-avast>
- **Year:** 2024.
- **Summary:** Avast marketed its antivirus software and browser
  extensions as privacy tools that would *block* third-party web tracking.
  In practice, Avast collected detailed browsing histories from its own
  users and sold them, through its Jumpshot subsidiary, to more than
  100 third parties — including data revealing users' religion, health
  concerns, political leanings, and visits to child-directed content.
  Avast paid $16.5 million and was banned from selling browsing data for
  advertising.
- **Why this case:** Strong "the privacy product was the privacy
  problem" hook. The deceptive-claim + downstream-resale pattern is
  distinct from all existing levels.

## 8. 1Health.io (Vitagene)

- **Case name:** In the Matter of 1Health.io / Vitagene.
- **Respondent / brand:** 1Health.io (formerly Vitagene) — direct-to-
  consumer DNA / genetic testing.
- **FTC case page:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/1923170-1healthiovitagene-matter>
- **Year:** 2023.
- **Summary:** 1Health.io / Vitagene stored unencrypted health and
  genetic information in publicly accessible cloud storage buckets,
  exposing the DNA data of more than 2,600 consumers despite at least
  three prior warnings. The company promised users they could delete
  their data and have their DNA samples destroyed, but did not deliver
  on those promises. It also retroactively rewrote its privacy policy
  in 2020 to allow data sharing with supermarket chains and supplement
  manufacturers, without notifying or asking existing customers. The
  FTC's first dedicated action on genetic privacy and security.
- **Why this case:** Genetic data is a uniquely sensitive category that
  is not covered by any existing level, and the case combines several
  distinct privacy failures (storage security, deletion promises,
  retroactive policy change) that branch naturally into an
  investigation tree.

## 9. Drizly

- **Case name:** In the Matter of Drizly, LLC and James Cory Rellas.
- **Respondent / brand:** Drizly — Uber-owned on-demand alcohol
  delivery; CEO James Cory Rellas named individually.
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2022/10/ftc-takes-action-against-drizly-its-ceo-james-cory-rellas-security-failures-exposed-data-25-million>
- **Year:** 2022.
- **Summary:** Drizly publicly promised "appropriate" security for the
  personal information it collected, but in practice ran without basic
  controls: no information-security program, no multi-factor
  authentication on critical infrastructure, and shared/reused
  credentials. A reused seven-character password let an attacker into
  the CEO's GitHub account, then into Drizly's AWS environment, and
  ultimately to the data of 2.5 million customers. The FTC's order
  binds the *CEO personally* for ten years — even if he leaves Drizly,
  he must implement an information-security program at any future
  company over a certain size where he holds senior responsibility.
- **Why this case:** Recognizable consumer brand, a clean
  security-hygiene story that a CS undergrad can map directly onto
  real-world engineering decisions, and the unusual personal-liability
  angle gives the level a distinctive narrative beat. No overlap with
  existing levels.

## 10. X-Mode Social / Outlogic

- **Case name:** In the Matter of X-Mode Social, Inc. and Outlogic, LLC.
- **Respondent / brand:** X-Mode Social (rebranded Outlogic) — mobile
  location-data broker.
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2024/01/ftc-order-prohibits-data-broker-x-mode-social-outlogic-sharing-or-selling-sensitive-location-data>
- **Year:** 2024.
- **Summary:** X-Mode Social bought raw, precise GPS location data from
  app developers — often without users understanding it was happening —
  and resold it to advertisers, government contractors, and private
  buyers. The data was granular enough to identify individual visits to
  reproductive-health clinics, places of worship, domestic-violence
  shelters, and addiction-treatment facilities, with no contractual
  limits preventing buyers from re-identifying users or tracing them to
  sensitive locations. The FTC's first action banning a data broker from
  sharing or selling sensitive location data, with consent and deletion
  obligations going forward.
- **Why this case:** The data-broker layer behind mobile apps is
  invisible to most users and absent from every existing level, so the
  investigation has high educational payoff. Recent, prominent, and
  introduces sensitive-inference and re-identification themes that the
  current levels don't touch.

## 11. Meta / Facebook (Cambridge Analytica)

- **Case name:** United States v. Facebook, Inc. (2019 modified order;
  the FTC's 2012 order was the predicate).
- **Respondent / brand:** Facebook (now Meta).
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2019/07/ftc-imposes-5-billion-penalty-sweeping-new-privacy-restrictions-facebook>
- **Year:** 2019.
- **Summary:** Facebook let third-party app developers — including the
  personality-quiz app behind Cambridge Analytica — harvest the personal
  data not only of users who installed the apps but of those users'
  friends, who never consented. Facebook also misrepresented how much
  control users had over their data: it used phone numbers collected for
  two-factor authentication to target ads, and misled users about its
  facial-recognition settings. The FTC found this violated Facebook's
  2012 privacy order and imposed a record $5 billion penalty plus sweeping
  new privacy-governance requirements and executive accountability.
- **Why this case:** The most recognizable privacy scandal of the decade
  and the largest privacy penalty in FTC history. The platform /
  third-party-app data-harvesting angle is new; the "2FA data repurposed
  for ads" thread lightly echoes Twitter — flag for the user.

## 12. Equifax

- **Case name:** In the Matter of Equifax Inc. (global FTC / CFPB / states
  settlement).
- **Respondent / brand:** Equifax — consumer credit bureau.
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2019/07/equifax-pay-575-million-part-settlement-ftc-cfpb-states-related-2017-data-breach>
- **Year:** 2019 (settlement; 2017 breach).
- **Summary:** Equifax failed to patch a known critical vulnerability for
  months and lacked basic network segmentation and monitoring, leading to
  a 2017 breach that exposed the Social Security numbers, birth dates, and
  other data of roughly 147 million people. Because Equifax is a credit
  bureau, most of those people were not even its customers and had no way
  to opt out of having their data collected in the first place. Equifax
  agreed to pay at least $575 million (up to $700 million) and submit to
  long-term security-program oversight.
- **Why this case:** One of the largest and most widely reported breaches
  in history, with a distinctive angle — consumers harmed by a company
  they never chose to do business with. The security-failure theme
  overlaps Drizly (flag), but the credit-bureau context, the sheer scale,
  and the clean "unpatched vulnerability" engineering story are new.

## 13. Zoom

- **Case name:** In the Matter of Zoom Video Communications, Inc.
- **Respondent / brand:** Zoom.
- **FTC case page:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/192-3167-zoom-video-communications-inc-matter>
- **Year:** 2020.
- **Summary:** Zoom marketed "end-to-end, 256-bit encryption" for
  meetings, but in reality held the cryptographic keys itself (on servers
  including some in China), so it could access meeting content, and it
  delivered a weaker level of encryption than advertised. Zoom also
  quietly installed a web server on users' Macs that bypassed browser
  security safeguards and persisted even after the app was deleted. The
  FTC required a comprehensive security program with 20 years of
  oversight (no monetary penalty in the order).
- **Why this case:** A pandemic-era household name with a crisp, technical
  deception — claimed end-to-end encryption that wasn't — that a CS
  undergrad can reason about directly. The encryption-misrepresentation
  theme is distinct from every existing level.

## 14. Uber

- **Case name:** In the Matter of Uber Technologies, Inc. (expanded 2018
  order).
- **Respondent / brand:** Uber.
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2018/10/federal-trade-commission-gives-final-approval-settlement-uber>
- **Year:** 2018.
- **Summary:** After a 2014 breach, Uber promised tighter security but then
  suffered a far larger 2016 breach exposing data on about 57 million
  riders and drivers. Rather than disclose it, Uber paid the attackers
  $100,000 through its bug-bounty program to stay quiet and concealed the
  breach for more than a year — even while under active FTC investigation.
  Uber had also let employees abuse a "God View" tool to track riders.
  Uber accepted 20 years of privacy-program audits and (separately) paid
  $148 million to the states.
- **Why this case:** Recognizable brand and a vivid, ethically charged
  story — paying off attackers and hiding a breach — that introduces a
  "cover-up / breach-disclosure" theme absent from existing levels. The
  bug-bounty-as-hush-money beat is memorable and discussion-worthy.

## 15. Vizio

- **Case name:** FTC and New Jersey v. Vizio, Inc.
- **Respondent / brand:** Vizio — internet-connected "smart" TVs.
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2017/02/vizio-pay-22-million-ftc-state-new-jersey-settle-charges-it-collected-viewing-histories-11-million>
- **Year:** 2017.
- **Summary:** Vizio used automated content recognition built into
  11 million smart TVs to capture second-by-second viewing data, then
  appended demographic details (age, sex, income, education, marital
  status, home value) and sold it to third parties for cross-device ad
  targeting — all without telling consumers or obtaining consent. Vizio
  paid $2.2 million and was required to get affirmative consent for the
  tracking and to delete the data collected earlier.
- **Why this case:** The "your television watches you back" hook is
  concrete and surprising, and always-on ACR tracking of viewing habits
  is a privacy theme no existing level covers. Recognizable
  consumer-electronics brand.

## 16. GoodRx

- **Case name:** United States v. GoodRx Holdings, Inc.
- **Respondent / brand:** GoodRx — prescription-discount and telehealth
  platform.
- **FTC case page:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/2023090-goodrx-holdings-inc>
- **Year:** 2023.
- **Summary:** GoodRx promised to keep users' health information private
  and HIPAA-compliant, then for years used tracking pixels and SDKs to
  send sensitive data — including the specific medications people looked
  up and their health conditions — to Facebook, Google, and others for
  advertising, and used it to target ads back to those users. It never
  notified consumers of the disclosures. In the FTC's first-ever Health
  Breach Notification Rule action, GoodRx paid a $1.5 million penalty and
  was banned from sharing health data for advertising.
- **Why this case:** Well-known consumer health brand and the landmark
  first HBNR enforcement action. The pixel/SDK leak pattern overlaps Easy
  Healthcare and BetterHelp — flag for the user — but the prescription-
  drug context and the novel HBNR legal theory add something new.

## 17. Everalbum (Ever / Paravision)

- **Case name:** In the Matter of Everalbum, Inc.
- **Respondent / brand:** Everalbum — the "Ever" photo-storage app (later
  the facial-recognition vendor Paravision).
- **FTC case page:**
  <https://www.ftc.gov/legal-library/browse/cases-proceedings/192-3172-everalbum-inc-matter>
- **Year:** 2021.
- **Summary:** Everalbum's "Ever" app turned on facial recognition by
  default for nearly all users (excluding only a few U.S. states and the
  EU), despite telling users the feature stayed off until they activated
  it, and provided no way to disable it. The company then used those user
  photos to build facial-recognition technology it sold to enterprise and
  government clients. It also kept the photos of users who had deactivated
  their accounts instead of deleting them. The FTC required deletion of
  the ill-gotten data and — notably — the algorithms trained on it.
- **Why this case:** A consumer-facing facial-recognition story with a
  memorable remedy (the FTC's first order to destroy the trained models,
  "algorithmic disgorgement"). The biometric theme overlaps Rite Aid —
  flag — but the deceptive-default and "AI trained on your photos" angles
  are distinct.

## 18. TikTok / Musical.ly

- **Case name:** United States v. Musical.ly (now TikTok).
- **Respondent / brand:** Musical.ly / TikTok.
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2019/02/video-social-networking-app-musically-agrees-settle-ftc-allegations-it-violated-childrens-privacy>
- **Year:** 2019.
- **Summary:** The app now known as TikTok knowingly collected personal
  information from children under 13 — names, email addresses, and profile
  data, with profiles public by default — without notifying parents or
  obtaining consent, and failed to delete underage users' data on parental
  request. At the time the largest COPPA penalty ever, $5.7 million, plus a
  requirement to take down videos made by children under 13.
- **Why this case:** One of the most recognizable apps among the target
  audience and a clean COPPA fact pattern. The COPPA theme overlaps Alexa
  and the Microsoft Xbox / Epic candidates — flag — but the social-video
  and public-profile-for-kids context is distinct.

## 19. Cerebral

- **Case name:** United States v. Cerebral, Inc.
- **Respondent / brand:** Cerebral — online mental-health and prescription
  service.
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2024/04/proposed-ftc-order-will-prohibit-telehealth-firm-cerebral-using-or-disclosing-sensitive-data>
- **Year:** 2024.
- **Summary:** Cerebral disclosed the sensitive health data of about
  3.2 million users — names, medical and prescription histories, insurance
  details, and more — to TikTok, Meta, Google, LinkedIn, and Snapchat via
  tracking tools, contrary to its privacy promises. It also buried adverse
  cancellation terms in a hard-to-cancel "non-cancellation" policy and
  mailed unsecured postcards that exposed diagnoses. Cerebral paid over
  $7 million and was, for the first time, barred from using health data
  for most advertising.
- **Why this case:** Recent, recognizable telehealth brand. The
  health-data-for-ads theme overlaps BetterHelp and GoodRx — flag — but it
  bundles a deceptive-cancellation dark pattern (echoing Amazon Prime) and
  a physical-mail disclosure failure into a richer multi-thread fact
  pattern.

## 20. Chegg

- **Case name:** In the Matter of Chegg, Inc.
- **Respondent / brand:** Chegg — education-technology / study-help service.
- **FTC press release:**
  <https://www.ftc.gov/news-events/news/press-releases/2022/10/ftc-brings-action-against-ed-tech-provider-chegg-careless-security-exposed-personal-data-millions>
- **Year:** 2022.
- **Summary:** Chegg suffered four separate data breaches between 2017 and
  2020, all stemming from the same sloppy practices: data stored without
  encryption, a single login shared across employees and contractors for a
  cloud database, no multi-factor authentication, phishing-prone staff with
  no security training, and no written security policy until 2021. The
  breaches exposed data on about 40 million customers — including, for
  some, religion, sexual orientation, disabilities, and parents' financial
  information collected for scholarships. The FTC required data-collection
  limits and a comprehensive security program.
- **Why this case:** A brand the CS-undergrad audience knows firsthand, and
  a textbook security-hygiene story (shared credentials, no MFA, no
  encryption) that maps directly onto real engineering choices. The
  security theme overlaps Drizly — flag — but the repeat-offender,
  four-breaches pattern and the sensitive scholarship data make it
  distinct.

---

## Selection Notes

Strongest "introduces something new" picks, in rough order, if you want a
recommendation:

1. **Rite Aid** — algorithmic / facial-recognition fairness; entirely new
   theme.
2. **X-Mode Social / Outlogic** — data broker layer; entirely new theme.
3. **Avast** — "privacy tool sold the data"; entirely new theme.
4. **1Health.io / Vitagene** — genetic data + retroactive policy change;
   entirely new theme.
5. **Drizly** — security hygiene + personal CEO liability; entirely new
   theme.

Cases that are great but partially overlap with existing levels:

- **Epic Games**, **Microsoft Xbox** — both add to the COPPA theme
  already in Alexa.
- **BetterHelp** — adds to the health-data-sharing theme already in Easy
  Healthcare.
- **Ring** — Amazon-owned, so a second Amazon-family brand after Amazon
  Prime and Alexa.

Once you pick one, drop a note approving it and I'll move on to
`01-search-space.md`.
