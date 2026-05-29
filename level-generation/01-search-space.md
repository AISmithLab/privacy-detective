# Step 2 — Search Space Generation

## Goal

Once a case is approved (see `00-workflow.md`), generate its **progressive
search space**: the graph of investigation nodes, the evidence on those nodes,
and the violations the player must report. Match the shape and conventions of
existing levels in `src/game/data/cases/` (`amazon.json`, `alexa.json`,
`easyhealthcare.json`).

## Process & Iteration Artifacts

This is an iterative refinement loop, not a one-shot generation. **Loop
autonomously — do not stop for review between iterations.** Surface the result
only once every constraint passes.

1. Draft (or update) the case JSON.
2. Self-evaluate against every constraint here; list which fail and why.
3. If any fail, fix and return to (2).
4. When all pass, present the case with the final constraint-check report.
5. Apply the user's feedback and resume from (1). Only the user can declare a
   level done — passing all constraints is necessary but not sufficient.

Preserve every iteration under `level-generation/iterations/<case-id>/`, never
overwriting:

- `vN.json` — the Nth draft.
- `vN.report.md` — constraint-by-constraint judgement (PASS/FAIL + one-line
  justification each) of `vN.json`, prescribing the changes that produce
  `v(N+1)`.

Conventions:

- Versions are integers from `1`, monotonically increasing, no gaps, never
  reused.
- A version's `.json` and `.report.md` must agree: the report judges the same
  version's JSON and drives the next.
- The hand-off version is the first whose report is all-PASS; copy its JSON to
  `src/game/data/cases/<case-id>.json`.
- Post-hand-off changes resume at the next version number — never restart at
  `v1` or edit prior versions in place.

## Source Discipline

- **C1 — Single source of truth.** Every fact (node descriptions, evidence
  text, violation feedback) must come from the FTC complaint for the approved
  case. Do not supplement with press, Wikipedia, the company's site, or any
  other source. If the complaint doesn't say it, the level doesn't say it.
- **C2 — Complaint citation (authoring aid).** While drafting, keep a side note
  (not in the shipped JSON) mapping each evidence piece to its complaint
  paragraph/section, to ease review and later edits.

## Graph Structure

- **C3 — Acyclic.** The node graph is a DAG rooted at `startNode`; no cycles.
- **C4 — Fully reachable.** Every node in `nodes` must be reachable from
  `startNode` via `options[].leadsTo`. No orphans.
- **C5 — Order-independent comprehension.** A player must follow the story
  regardless of branch order. No node's description may rely on having read a
  non-ancestor node first. Shared context belongs in an ancestor (start or
  split node), framing the *topic* — not telling the player which evidence
  pairs into a violation (see C5a).
- **C5a — Organize by investigative source, not by violation.** Lay out the
  graph around *where evidence is found* (a product surface, document, UI flow,
  event), not around the violation each piece proves. Forbidden: a branch that
  *is* one violation, its children that violation's own fields, introduced by a
  node telling the player to pair them ("compare this promise with how the
  company behaved") — that hands over the association for free and removes the
  core challenge. Context/split nodes frame the *topic* neutrally and must not
  signal which pieces combine; the pairing is the player's inference at report
  time, from the evidence's content. Prefer scattering a violation's evidence
  across branches. (Parallel look-alike branches may each hold a full set *only*
  when the organizing axis is the situation, not the charge, and the look-alikes
  force a real choice — e.g. Twitter grouped by collection situation: 2FA /
  recovery / re-auth.) Structural complement to C5: put shared context in a
  neutral topic ancestor, never under a "compare these two" parent. *Check:*
  must the player infer which pieces go together, or have they been told?
  *Caveat:* source layout removes signposting but doesn't by itself guarantee
  difficulty — supplying confusable, plausible-but-wrong per-field alternatives
  is a separate concern.
- **C5b — No unintroduced definite references.** A description must not refer to
  an entity with a definite article ("the child", "the parent", "the photo")
  unless it was introduced by the start node, by an ancestor on *every* path to
  this node, or within this node itself. When a fact only holds under a condition
  revealed elsewhere, state it conditionally ("if a user's birthdate showed they
  were under 13, …") rather than asserting the condition as already known. (A
  consent node reachable directly from the start can't open with "the child's
  sign-up data" — say "the sign-up information" and gate the child case on the
  birthdate.) A specialization of C5: order-independent comprehension fails the
  moment a node presumes an entity a player may not have met yet.
- **C6 — Single start.** Exactly one `startNode`, introducing the
  company/product/situation in neutral, descriptive terms. Its id is the Dewey
  root `"1"` (C24).
- **C6a — Start = neutral background, no foreshadowing.** The start node gives
  only plain background (company, product, business model) enough to motivate
  the top-level options, and stops. It must not set up the practice under
  investigation or imply "something is wrong": keep out the case-defining data,
  suspicious framing, and incriminating figures — those surface only as the
  player investigates. (Amazon's start sells Prime's benefits without hinting at
  the cancellation dark pattern.) Move such details into the branch where the
  player would find them.

## Evidence

- **C7 — Evidence is a faithful brief of the description.** A node's evidence
  string is a shorter restatement of its `description`. It may emphasize an
  angle but must not add facts the description lacks or omit facts that change
  meaning.
- **C8 — Evidence length.** One sentence, target ~15 words, hard cap ~20. If it
  won't fit, the description is carrying too many distinct facts — split the
  node.
- **C9 — Evidence integrity; distractors allowed.** Every referenced evidence ID
  must exist in the top-level `evidence` map, and every map entry must attach to
  ≥1 node (no dangling definitions). Evidence need not be used by any violation
  — unused evidence is expected (real complaints carry non-probative
  background). Distractors still come from the complaint (C1), not invented.
- **C9a — Enough distractors that answers aren't guessable by elimination.** If
  nearly every evidence piece is a correct answer, the case is solved by reporting
  all of it. Include enough complaint-sourced distractors that the probative
  pieces don't stand out — as a rule of thumb, distractors should be a meaningful
  share of the evidence, roughly comparable to the number of answer pieces (where
  in the tree they sit doesn't matter). Distractors must still satisfy C11 (fill
  no violation field) and C1 (complaint-sourced).
- **C10 — One node, one evidence (at most).** A node carries at most one
  evidence piece. Pure branching (split) nodes carry none.
- **C10a — Leaves usually carry evidence.** Most leaf nodes should carry
  evidence so a branch "pays off." The reverse isn't required — evidence may sit
  on non-leaf nodes too.

## Violations and Grading

- **C11 — One on-point answer per field.** For every field of every violation,
  exactly one evidence piece in the case may be a defensible answer. The failure
  mode is a **type collision**: a field selects evidence by semantic role (e.g.
  `collected_information` = "personal info collected from a child"), and several
  pieces play that role (separate email, phone, photo facts), making them
  interchangeable — a sign the evidence was modeled finer than any violation
  distinguishes. Enumerating them as separate acceptable sets does *not* fix it
  (that's the C11a multiplication). Fix in **evidence design**: **consolidate**
  same-role facts into one piece pitched at the charge's granularity (one
  "personal info collected at sign-up" piece, not one per item); or
  **differentiate** a piece that must stay separate so it's unmistakably
  off-point for the wrong slots (make its role/timing/subject explicit — a photo
  collected only *after* parental approval is not "collected before consent").
  Test as a skeptical student: if a *different* piece could defensibly fill a
  field, revise. (Two genuinely distinct practices each proving the violation is
  C11a, not a collision.)
- **C11a — Acceptable sets track distinct practices.** Provide multiple
  `acceptableFieldEvidenceSets` only when each set is a genuinely distinct
  practice the complaint charges (typically in a different paragraph). Do not
  make a set per fact supporting the *same* practice: several facts backing one
  charge (a phone number *and* an email collected in the same sign-up before
  consent) = one practice → one set; pick a single fact per field via C11b.
  ("Failure to obtain verifiable parental consent" is one practice → one set,
  not one per data field.)
- **C11b — Prefer the most concrete fact.** When the complaint gives both a
  vague characterization and a specific instance of the same point, model and
  grade on the concrete one — more informative, easier to evaluate. (Prefer "the
  direct notice never told parents the company would collect images containing
  the child's likeness" over "the notice failed to describe its collection
  practices and pointed parents to its online notice.")
- **C11c — Cover every essential legal element, coherently.** A violation's
  fields must enumerate *all* essential legal elements, not just the headline
  failure, and the case must supply a fact for each (every defined field is
  mandatory — C25). E.g. COPPA children's-data charges require (1) children
  use/are targeted by the service, (2) the operator *handles* their personal
  info (collects/uses/discloses), and (3) the specific failure (deficient
  notice, over-retention). Model the data element as its own field; don't assume
  the child-user-base fact implies it.

  **Scope each field to its full legal role; never split one role into
  practice-specific fields.** A parental-notice charge (§312.4) covers data
  *collected, used, or disclosed*, so its data field is "a children's-data
  practice the notice failed to disclose" — a collection fact *or* a sharing
  fact must be able to fill it, not "collection" alone. Don't carve it into
  per-practice fields: complaints differ in which practices they involve, and
  mandatory fields (C25) would leave unfillable slots. (A retention charge,
  §312.10, is narrower — only the *collected* data kept — so its field is scoped
  to collection. Field scope follows legal role.) One general field admits
  several candidates in a case; that's the C11 collision, resolved by evidence
  design. **Within a set the facts must cohere** — refer to the same underlying
  data/practice, so the set reads as one argument: if one field names collected
  data and another names what a notice omitted, both concern the *same* data
  (don't pair "collected email/name/birthdate" with "the notice didn't mention
  the child's photo" — pair photo with photo). Distinct sub-charges on different
  data become separate sets (C11a), each internally coherent.
- **C11d — One shared practice → one evidence piece.** When the *same* practice
  is shared across violations (one data repurposing several disclosures failed
  to mention; one act charged under two theories), model it as a single
  consolidated piece used by all. Don't mint a general copy *plus* per-violation
  copies — they're interchangeable in the slot (the C11 collision). Let
  violations differ by their *other* field. (Twitter repurposed
  security-collected phone/email for ads *once*; that one piece is the
  `undisclosed_practice` for all three per-prompt counts *and* the
  `actual_practice` for the Privacy Shield misrepresentation — the counts differ
  by prompt/claim, not by an ad-use variant.)
- **C12 — Distinct violations are distinguishable.** Two violations must not be
  satisfiable by exactly the same evidence set unless the complaint genuinely
  charges both on the same facts. When they share evidence,
  `correctReportFeedback` must make the legal distinction clear (e.g. FTC Act §5
  vs. ROSCA §4).
- **C13 — `correctReportFeedback` traces the reasoning.** Each feedback string
  (a) restates the relevant facts from the cited evidence and (b) names the
  statute/rule violated. Introduce no facts absent from the referenced evidence.

## Language and Audience

- **C14 — Audience: CS undergrads (~sophomore).** Write so a second-year CS
  student follows without legal training. Plain language over legalese.
- **C15 — Glossary for terms of art.** If a legal/domain term a CS sophomore
  wouldn't know must appear (e.g. "negative option feature," "ROSCA," "dark
  pattern," "PHI"), define it in the top-level `glossary`. Don't inline-define in
  node text.
- **C16 — Tone.** Third-person, descriptive, neutral. Narrate what the company
  did; never address the player or break the fourth wall.
- **C16a — Natural, fluent phrasing.** Every player-facing string (node
  `description`s, option `text`, evidence titles) must read as fluent English.
  Avoid awkward embedded clauses and noun piles; an option label should be a
  clean action phrase. Read it aloud; if it's stilted, rewrite. ("Check who
  Microsoft knows is creating Xbox accounts" → "Check who is creating Xbox
  accounts.") **Don't stack constructions in one sentence:** avoid combining an
  em-dash/parenthetical aside with a trailing relative clause (and a quotation) in
  a single sentence — split it. A clause that needs three commas or two dashes to
  parse is a sign to break it up. ("Twitter urged users to turn on two-factor
  authentication — which it labeled "login verification" — a feature that texts a
  login code to the phone number the user provides." → three short sentences.)
- **C16b — Neutral facts; the player assembles the contrast.** Descriptions and
  evidence titles state each fact on its own terms. They must not spell out the
  contradiction that *is* the violation, nor label conduct with "contrary to…",
  "in violation of…", "even though…", "incompatible with…", or "which was
  misleading." Each side of a violation lives in its own neutral node (claim in
  one, contradicting practice in another); the player connects them. Such
  reasoning belongs only in `correctReportFeedback` (C13), shown after the
  report. (Generalizes C22 to all investigation text. Say "Twitter used the data
  it collected for security to target advertising," not "…, contrary to its
  promise not to process data incompatibly.")
- **C16c — Drop incidental dates and quantities.** When a date/range merely marks
  *when* a practice occurred and the violation doesn't turn on it, omit it and
  state the practice in neutral past tense ("Xbox required children to provide a
  phone number"). **Keep** load-bearing timing: relative sequence that *is* the
  violation or a C11 disambiguator (data collected *before* a parent is
  involved; a photo uploaded *after* approval); a change over time that is the
  charged conduct; or a charged duration (prefer "indefinitely"/"for years" over
  dates). The same rule governs counts/quantities: **keep** a figure that measures
  a charged legal element or the evidence for one — the size of the protected
  child population (~218,000 under-13 users) establishing that children used the
  service, or a charged duration ("indefinitely"); **drop** a figure that merely
  sizes a practice whose illegality doesn't depend on magnitude (the ~10 million
  retained sign-ups). *Test: would the violation analysis change if the number
  changed or disappeared? If no, drop it.* Note in the report which dates and
  figures were dropped and kept.
- **C16d — Omissions: lead with what was disclosed, name the gap once.** An
  omission lives in an *absence*, so the missing item must be named or the player
  can't spot it. Lead the description with what the notice actually did ("directed
  parents to the general Privacy Statement"); then name the undisclosed item once,
  as a flat closing fact ("It did not mention that Xbox would collect a photo that
  can show the child's likeness") — never the headline, never with "failed
  to"/"even though," and never tied to the collected practice or legal duty (that
  inference stays the player's, plus C13). The **evidence** mirrors this shape and
  must name the item, to fill the omission slot unambiguously (C11) — a
  deliberate, omission-only relaxation of **C7**.

## Size and Shape

- **C17 — Evidence cap.** At most **15** evidence entries; aim lower when
  possible. 15 is a ceiling, not a target.
- **C18 — Violation count follows the complaint.** The number of violations is
  what the complaint charges. Don't invent extras to pad or merge distinct
  charges to simplify.
- **C18a — Only objectively specifiable counts.** Model only counts whose legal
  elements are determinate — mappable to concrete evidence (a specific claim,
  practice, disclosure). Exclude counts turning on subjective balancing,
  especially most **unfairness** charges (§5(n)), whose elements ("substantial
  injury," "not reasonably avoidable," "not outweighed by benefits") are
  evaluative, not point-to-able. Deception charges (§5(a)) are normally fine.
  Refines C18: the count follows the charges *that survive this filter*. **List
  any excluded count in the report with its reason and confirm the exclusion
  with the user before hand-off.**
- **C18b — Omit unnecessary prior-enforcement context.** Don't include prior FTC
  orders, consent decrees, or enforcement history unless it's an essential
  element of a modeled violation (the charge *is* an order violation surviving
  C18a). If removing it doesn't impair understanding, leave it out entirely —
  node, branch, option, and evidence. Such facts read as backstory the player
  can't act on and over-tempt (their theme mirrors a real violation). (Drop a
  "review the 2011 FTC order" branch when the modeled violations are the
  underlying deception.)
- **C19 — Node count tracks evidence.** Total nodes ≈ evidence count + a handful
  of split/context nodes. Flag if the ratio drifts far from that.
- **C20 — Branching factor.** Any node with options offers **2–4**. Merge a
  1-option node into its parent/child; split a 5+-option node.

## Conventions (Match Existing Cases)

- **C21 — IDs and naming.**
  - Node IDs: Dewey decimal (C24).
  - Option IDs: `q-<something>` (e.g. `q-customer-support`).
  - Evidence keys: `SCREAMING_SNAKE_CASE` (e.g. `AUTO_RENEWAL_WITHOUT_CONSENT`).
  - Evidence `key` field: short category prefix + number (`C-2`, `CF-1`),
    numbered in document order.
  - Evidence `category` field: a short, ALL-CAPS topical label with no leading
    article; its initials form the `key` prefix above. **Prefer data-lifecycle
    stage** over any other topic, naming the stages to fit the case. Never group by
    violation role: a count's claim and practice must share a category, never split
    into "promised" vs. "actual" (leaks the claim↔practice pairing; C5a/C16b).
    Single-piece stages are fine; omit empty ones; a category may hold an answer
    and distractors together.
  - Violation IDs: `VIOLATION_<UPPER_SNAKE>`.
- **C22 — No spoilers in option labels.** Option `text` describes what the player
  is *about to investigate*, not the conclusion ("See how Prime members can
  cancel," not "See Amazon's deceptive cancellation process").
- **C22a — Options are natural questions from where the player stands.** An
  option's `text` must read as a question the player would naturally ask given
  only the current node and its ancestors — not a reference to a fact, name, or
  specific not yet encountered. Branches are explored in any order (C5), so each
  option must make sense from its parent's context alone. Put specifics inside
  the destination node, not the label. (From a start that hasn't mentioned phone
  numbers: "Look at the personal information Twitter asks users for," not "See
  where Twitter asks for a phone number for two-factor authentication.") Pair
  with C6a: if the start withholds a specific, the options out of it must not
  reintroduce it.
- **C22b — Option order tracks the description.** When a node's description
  mentions several things its options drill into, list the options in the order
  those things appear in the description, so each reads as asking for more detail
  on something just mentioned ("see what details are required" before "review the
  checkboxes," matching a description that names details then checkboxes). Players
  may still explore branches in any order (C5), so this is a readability aid, not
  a dependency. *Caveat:* a diagram renderer (e.g. Mermaid in `review.html`) may
  lay sibling choices out in its own order — verify option order against the JSON
  or the running game, not the diagram.
- **C23 — Asset references must resolve.** Any `imageSrc` must point to an
  existing file (or one listed as a to-be-added asset in the report). Don't
  invent paths.
- **C23a — Use screenshots where they aid understanding.** When the complaint
  reproduces UI shown to users (prompts, dialogs, consent flows, policy text)
  and seeing it helps grasp *how* info was presented, attach it via `imageSrc`.
  Extract from the complaint PDF (`pdfimages`/`pdftoppm`) into `public/assets/`
  rather than asking the user. Keep sourced from the complaint (C1),
  illustrating the node's text. Most useful for dark-pattern, disclosure, and
  consent cases.
- **C23b — Policy nodes are for verbatim quotes only.** Use `type:"policy"` only
  for *exact wording* quoted from a source (privacy policy, ToS, FTC order,
  framework principle, help article, on-screen string) — the card signals "the
  real words." Paraphrase/summary uses a normal `description` node. Don't dress a
  paraphrase as a quote.
- **C24 — Dewey-numbered node IDs.** Encode each node's tree position:
  - Start node is `"1"`.
  - Top-level children are `"1.1"`, `"1.2"`, … in `options[]` order.
  - Each level extends the parent with `.<n>` (`"1.2.1"`).
  - Sibling numbers run from `1` with no gaps, matching `options[]` order.
  - On a DAG join (multiple parents), assign the node its lowest-numbered parent
    path and reference it by that single ID everywhere; note the reuse in the
    report.
  - **Root is `"1"`, not `"start"`.** The three legacy cases (`amazon`, `alexa`,
    `easyhealthcare`) use `"start"`, predating this convention; "match existing
    cases" does not extend to that id. The runtime honors whatever `startNode`
    declares (regression test `tests/game/screens/InvestigationScreen.test.ts`).
- **C25 — Violation types bind to the shared catalog.** A case's
  `violations[].violationId` and every field key in `acceptableFieldEvidenceSets`
  must be defined in `src/game/data/violations.json` — a `violationDefinitions`
  entry *and* a matching `feedbackTemplates` entry (`tests/game/data/*.test.ts`
  enforce this). The runtime accepts a set only when it fills *every* field the
  type defines, so all defined fields are mandatory. First map the complaint's
  charges onto existing types. If none fits, add a new one — but since
  `violations.json` is shared (a field change can break another level),
  **confirm with the user first**, and:
  - Name the type and fields with the precise legal term of art
    (`VIOLATION_FAILURE_TO_OBTAIN_VERIFIABLE_PARENTAL_CONSENT` / field "Verifiable
    Parental Consent", not "parental consent").
  - Add the `feedbackTemplates` entry whose `near_match.byField` keys equal the
    normalized field labels (`label.toLowerCase().replace(/ /g, '_')`).
  - Cases auto-register via `import.meta.glob('../data/cases/*.json')`; no index
    edit needed.
- **C25a — Be conservative about new violation types.** Map each charge onto
  whichever existing type fits (case-dependent; no universal set). Add a new type
  only as a last resort, when none fits without distortion — not to mirror a
  caption or statute. Justify any new type in the report and confirm with the
  user (C25).

## Output of This Step

A single `<case-id>.json` in `src/game/data/cases/`, conforming to the existing
schema.
