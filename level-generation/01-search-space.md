# Step 2 — Search Space Generation

## Goal

Once a case has been approved (see `00-workflow.md`), generate the **progressive
search space** for that case: the graph of investigation nodes, the evidence
attached to those nodes, and the violations that the player must report. The
shape and conventions should match the existing levels in
`src/game/data/cases/` (see `amazon.json`, `alexa.json`, `easyhealthcare.json`).

## Process: Closed-Loop Iteration

Treat this as an iterative refinement loop, **not** a one-shot generation.
Critically, **do not stop after each iteration to ask for review** — keep
looping autonomously until every constraint in this document passes. Only
then surface the result to the user.

1. Draft (or update) the case JSON.
2. **Self-evaluate** the draft against every constraint in this document.
3. List which constraints are not yet met and why.
4. If any constraint fails, update the draft and go to (2). Do not pause for
   user input between iterations.
5. Once every constraint passes, present the case to the user along with the
   final constraint-check report.
6. Apply the user's feedback (new constraints, edits, rejections) and resume
   from (1). Only the user can declare the level done — passing all
   constraints in this file is necessary but not sufficient.

The final hand-off must include the constraint-check results so the user can
see what was verified.

## Iteration Artifacts (Edit History)

Every iteration of the case must be preserved, paired with the
constraint-check report that produced the next iteration. Do **not**
overwrite earlier versions — keep the full chain so the user can audit the
reasoning.

Layout, under `level-generation/iterations/<case-id>/`:

- `v1.json` — first draft of the case.
- `v1.report.md` — constraint-by-constraint judgement of `v1.json`
  (PASS / FAIL, one-line justification per constraint, and the diff
  intent driving `v2`).
- `v2.json` — second draft, produced by applying the fixes from
  `v1.report.md`.
- `v2.report.md` — judgement of `v2.json`.
- ... and so on, with no gaps in the version numbers.

Conventions:

- Version numbers are integers starting at `1`, monotonically increasing,
  with no gaps. Never reuse a version number.
- A version's `.json` and `.report.md` files must agree: the report
  always judges the JSON of the **same** version number, and prescribes
  the changes that produce the **next** version.
- The final hand-off version is the one whose report shows every
  constraint PASS. That version's JSON is then copied to
  `src/game/data/cases/<case-id>.json` for the runtime to load.
- If the user requests changes after hand-off, resume the loop with the
  next available version number — do not restart at `v1` or edit prior
  versions in place.

## Source Discipline

- **C1 — Single source of truth.** Every fact in the case (node descriptions,
  evidence text, violation feedback) must be drawn from the FTC complaint
  document for the approved case. Do **not** supplement with press coverage,
  Wikipedia, the company's website, or other web sources, even if they seem
  to corroborate the complaint. If the complaint does not say it, the level
  does not say it.
- **C2 — Complaint citation (authoring aid).** While drafting, keep a side
  note (not in the shipped JSON) mapping each piece of evidence to the
  paragraph or section of the complaint it came from. This makes review and
  later edits easier.

## Graph Structure

- **C3 — Acyclic.** The node graph must contain no cycles. Treat it as a
  directed acyclic graph rooted at `startNode`.
- **C4 — Fully reachable.** Every node defined in `nodes` must be reachable
  from `startNode` by following `options[].leadsTo`. No orphan nodes.
- **C5 — Order-independent comprehension.** A player must be able to follow
  the story regardless of the order in which they explore the branches. No
  node's description may rely on the player having read another non-ancestor
  node first. Shared context belongs in an ancestor (typically the start
  node or a split node), not duplicated or assumed across siblings. (See C5a:
  that shared context must frame the *topic*, not tell the player which evidence
  pieces pair into a violation.)
- **C5a — Organize by investigative source, not by violation.** Lay out the
  node graph around *where evidence is found* — a product surface, a document, a
  UI flow, a real-world event (e.g. "the marketing website," "the 2019 breach
  investigation," "how data was handled internally") — **not** around the
  violation each piece proves. The anti-pattern this forbids: a branch that *is*
  one violation, whose children are that violation's own fields, introduced by a
  node that tells the player to pair them (e.g. "compare this promise with how
  the company actually behaved"). That hands the player the association for free
  and removes the core challenge — finding the pieces and working out which go
  together.
  - **No matchmaker nodes.** A context / split node frames the *topic* of its
    branch in neutral terms; it must not signal which evidence pieces combine
    into a violation. The pairing is the player's inference, made at report time
    from the *content* of the evidence — not read off the tree's shape or a
    node's text.
  - **Prefer scattering a violation's evidence across different branches**, so
    the player assembles it from separate parts of the investigation rather than
    from two adjacent leaves. (Soft preference, not absolute: parallel,
    look-alike branches may each hold a full set — Twitter groups by *collection
    situation* (2FA / recovery / re-auth), each holding a prompt plus its
    non-disclosure among confusable siblings. What keeps that fair is that the
    organizing axis is the *situation, not the charge*, and the look-alikes
    force a real choice.)
  - **Relationship to C5.** This is the structural complement to C5: satisfy
    order-independence by making each node self-contained and putting shared
    context in a neutral *topic* ancestor — **not** by co-locating a violation's
    halves under a "compare these two" parent. Co-location plus matchmaker
    framing is the lazy way to pass C5, and it trivializes the level.
  - **Check.** Read the finished tree and ask: *has the player been told which
    pieces go together, or must they infer it from the evidence's meaning?* If
    one parent's children are exactly the fields of a single violation, or a
    node's text pairs them, restructure into source-based branches.
  - **Caveat (scope).** Organizing by source removes the *signposting*, but on
    its own it does not guarantee difficulty: if a case's violations are mutually
    orthogonal (each promise obviously matches one and only one finding by
    topic), the player can still pair by keyword. Making the *discrimination*
    itself hard — supplying confusable, plausible-but-wrong alternatives per
    field — is a separate concern not covered by this rule.
- **C6 — Single start.** Exactly one `startNode`, and it introduces the
  company / product / situation in neutral, descriptive terms. Its node id is
  the Dewey root `"1"` (see C24).
- **C6a — Start node = neutral background, no foreshadowing.** The start node
  gives only plain background on the company, product, and business model —
  enough to motivate the top-level options — and stops there. It must **not**
  set up the specific practice under investigation or create any sense that
  "something is wrong": keep out the particular data the case turns on, the
  suspicious framing, incriminating figures, and anything else that primes the
  violation. Those surface only once the player starts investigating. (Amazon's
  start describes Prime's benefits without hinting at the cancellation dark
  pattern; it does not say "Prime auto-renews" or "users give Amazon their card.")
  Move such details into the branch where the player would naturally find them.

## Evidence

- **C7 — Evidence is a faithful brief of the description.** The evidence
  string attached to a node must be a shorter restatement of that node's
  `description`. It may **emphasize** a particular angle (e.g. surface the
  policy violation), but it must not add facts the description does not
  contain, nor omit facts that change the meaning.
- **C8 — Evidence length.** At most one sentence, target ~15 words. Hard cap
  ~20 words. If you cannot fit it, the node's description is probably trying
  to carry too many distinct facts — split the node.
- **C9 — Evidence integrity; distractors allowed.** Every evidence ID
  referenced from a node must exist in the top-level `evidence` map, and
  every entry in that map must be attached to at least one node (no
  dangling evidence definitions). However, an evidence piece does **not**
  need to be referenced by any violation — unused evidence is allowed and
  expected, since real complaints contain background facts that don't
  themselves prove a violation. Distractors should still be drawn from the
  complaint (see C1), not invented.
- **C10 — One node, one evidence (at most).** A node carries at most one
  piece of evidence. Nodes that exist purely to branch the investigation
  (split nodes) carry none.
- **C10a — Leaves usually carry evidence.** Most leaf nodes (nodes with
  no outgoing options) should carry an evidence piece, so that following
  a branch to its end "pays off." The reverse is not required: evidence
  may also appear on non-leaf nodes.

## Violations and Grading

- **C11 — No logical ambiguity (one on-point answer per field).** For every
  field of every violation, **exactly one** evidence piece in the whole case
  may be a defensible answer. The deep failure mode is a **type collision**: a
  field selects evidence by its semantic *role* (e.g. `collected_information` =
  "personal information collected from a child"), and the case contains several
  pieces that all play that role (separate email/name/birthdate, phone-number,
  and photo facts), so they are interchangeable in the slot and there is no
  unique correct answer. A type collision is a sign the evidence was modeled at
  a **finer granularity than any violation distinguishes**. Enumerating the
  interchangeable pieces as separate acceptable sets does **not** fix it — that
  is the multiplication C11a forbids for a single practice. Fix it in the
  **evidence design**, one of two ways:
  - **Consolidate** facts that play the same role in the same charge into a
    single evidence piece, pitched at the granularity the charge actually
    distinguishes (e.g. one "personal information collected from the child at
    sign-up" piece instead of one piece per data item).
  - **Differentiate** a piece that must stay separate (a distinct investigation
    payoff, or a genuinely distinct role) so it is unmistakably off-point for
    the slots it should not fill — make its distinguishing role, timing, or
    subject explicit in the node/evidence text (e.g. a photo collected only
    *after* a parent approves is not "collected before consent").
  Read the case as a skeptical student: if they could defensibly drop a
  *different* evidence piece into a field and call it correct, the case is
  ambiguous — revise the evidence until each field has a single on-point
  answer. (Two genuinely *distinct practices* each proving the violation is
  C11a's multiple-sets case, not a collision.)
- **C11a — Acceptable sets track distinct practices.** Provide multiple
  `acceptableFieldEvidenceSets` for a single violation only when each set
  corresponds to a **genuinely distinct practice** the complaint charges —
  typically one described in a different paragraph or subsection. Do **not**
  create a separate set for each fact that supports the *same* practice. If
  several facts back one charge (e.g. a phone number *and* an email/birthdate
  collected in the same sign-up, both before consent), that is **one**
  practice → **one** set; choose a single fact per field via C11b. Example:
  "failure to obtain verifiable parental consent" is one practice (collecting
  personal information during sign-up before involving a parent), so it gets
  one set — not one per data field collected.
- **C11b — Prefer the most concrete, informative fact.** When the complaint
  offers both a vague characterization and a specific, concrete instance of
  the same point, model and grade on the concrete one — it is more informative
  for the player and easier to evaluate. This decides which evidence to author
  and which to put in a violation slot when C11a leaves a choice. Example:
  prefer "the direct notice never told parents the company would collect
  images that could contain the child's likeness" over "the direct notice
  failed to describe the company's collection and use practices and instead
  pointed parents to its online notice."
- **C11c — Cover every essential legal element, coherently.** A violation's
  fields must enumerate **all** essential legal elements of the charge, not just
  the headline failure, and the case must supply a fact for each (the runtime
  treats every defined field as mandatory — see C25). For COPPA children's-data
  violations the elements include both (1) that children use or are targeted by
  the service **and** (2) that the operator **handles** those children's
  personal information — collects, uses, *or* discloses it, in addition to (3)
  the specific failure (deficient notice, over-retention, etc.). Model that
  data element as its own field; do not assume it is implied by the
  child-user-base fact.

  **Scope each field to its full legal role; never split one role into
  practice-specific fields.** Pitch a field at the statute's actual reach: a
  parental-notice charge (§312.4) covers how children's data is **collected,
  used, *or* disclosed**, so its data field is "a children's-data practice the
  notice failed to disclose" — a collection fact *or* a third-party-sharing
  fact (e.g. default disclosure to outside developers) must be able to fill it,
  not "collection" alone. Do **not** carve it into separate per-practice fields
  (one for collection, one for disclosure, one for use): complaints differ in
  which practices they involve, and because every defined field is mandatory
  (C25), per-practice fields leave unfillable slots. (A retention charge,
  §312.10, is narrower — it concerns the *collected* data that is kept — so its
  field is scoped to collection; the field's scope follows its legal role.) One
  general field will admit several candidate facts in a given case; that is the
  C11 type collision, resolved by evidence design — consolidate same-role facts,
  and let genuinely distinct practices become separate acceptable sets (C11a).
  **Within a single acceptable set the chosen facts must cohere** — they must
  refer to the same underlying data or practice, so the set reads as one
  argument rather than a bag of unrelated facts. When one field names data
  collected and another names what a notice (or other failure) left out, both
  must concern the *same* data: the notice omitted *that* collection. Do not,
  e.g., pair "collected email, name, and birthdate" with "the notice didn't
  mention collecting the child's photo" — instead pair the photo collection
  with the photo omission. If the complaint's distinct sub-charges concern
  different data, split them into separate sets (per C11a), each internally
  coherent.
- **C11d — One shared practice → one evidence piece.** When the *same* practice
  is the element shared across several violations — one repurposing of data that
  multiple different disclosures each failed to mention, or one act charged under
  two theories — model it as a **single, consolidated** evidence piece used by
  all of them. Do **not** mint a general copy *and* per-violation/per-pathway
  copies of that practice: they play the same role in the same slot, so they
  become interchangeable (the general one fits every specific slot, and vice
  versa) — the C11 collision, in the practice slot. Let the violations differ by
  their *other* field (the specific disclosure, the specific claim), not by
  granular variants of the shared practice. Example: Twitter repurposed the
  security-collected phone numbers and emails for ads **once**; that single
  piece is the `undisclosed_practice` for all three per-prompt failure-to-disclose
  counts *and* the `actual_practice` for the Privacy Shield misrepresentation —
  the counts differ by their prompt/claim, not by an ad-use variant.
- **C12 — Distinct violations are distinguishable.** Two different
  violations must not be satisfiable by exactly the same evidence set
  unless the FTC complaint genuinely charges both on the same facts. When
  they share evidence, the `correctReportFeedback` must make the legal
  distinction clear (e.g. FTC Act §5 vs. ROSCA §4).
- **C13 — `correctReportFeedback` traces the reasoning.** Each feedback
  string should (a) restate the relevant facts from the cited evidence and
  (b) name the statute or rule violated. Do not introduce facts that are
  not in any of the referenced evidence pieces.

## Language and Audience

- **C14 — Audience: CS undergrads (~sophomore).** Write at a level a
  second-year CS student can follow without legal training. Prefer plain
  language to legalese.
- **C15 — Glossary for terms of art.** If a legal or domain term that a
  typical CS sophomore would not know must appear (e.g. "negative option
  feature," "ROSCA," "dark pattern," "PHI"), add a short definition to the
  case's top-level `glossary` object. Don't inline-define in node text.
- **C16 — Tone.** Third-person, descriptive, neutral. The level narrates
  what the company did; it does not address the player or break the fourth
  wall.
- **C16a — Natural, fluent phrasing.** Every player-facing string — node
  `description`s, option `text`, and evidence titles — must read as natural,
  fluent English a person would actually write. Avoid awkward embedded clauses
  and noun-pile constructions; an option label should be a clean action phrase
  naming what the player is about to investigate. Read each string aloud; if it
  sounds stilted, rewrite it. Example: "Check who Microsoft knows is creating
  Xbox accounts" → "Check who is creating Xbox accounts."
- **C16b — Neutral facts; the player assembles the contrast.** Node
  `description`s and evidence titles state each fact on its own terms. They must
  **not** spell out the contradiction or connection that *is* the violation —
  the claim-vs-actual-practice mismatch, the representation-vs-omission gap — nor
  label conduct with phrases like "contrary to …", "in violation of …", "even
  though …", "incompatible with …", or "which was misleading." Discovering that
  linkage by pairing evidence into a report is the player's whole task; stating
  it in the investigation text gives away the answer. Each side of a violation
  lives in its **own** node/evidence piece, described neutrally (the claim in one,
  the contradicting practice in another); the player connects them. Such
  reasoning belongs only in `correctReportFeedback` (C13), which is shown *after*
  the report. (Generalizes C22 from option labels to all investigation text.)
  Example: a node showing the data Twitter used for ads should say "Twitter used
  the data it collected for security to target advertising," **not** "…, contrary
  to its promise not to process data incompatibly."
- **C16c — Drop incidental dates and timestamps.** When a calendar date or range
  (e.g. "until at least August 2021," "before 2019") merely marks *when* a practice
  occurred and the violation does not turn on it, omit it from all player-facing
  text and state the practice plainly, in neutral past tense ("Xbox required
  children to provide a phone number"). Dropping an incidental date adds nothing
  (C1) and changes no meaning (C7). **Keep** timing that is load-bearing:
  relative sequence that *is* the violation or a C11 disambiguator (data collected
  *before* a parent is involved; a photo uploaded *after* approval); a change over
  time that is the charged conduct; or a charged duration (prefer the qualitative
  term — "indefinitely," "for years" — over the dates). Note in the iteration
  report which dates were dropped and which were kept.

## Size and Shape

- **C17 — Evidence cap.** At most **15** total evidence entries in the
  case. Aim lower when the complaint supports it; 15 is a hard ceiling, not
  a target.
- **C18 — Violation count follows the complaint.** The number of
  violations is determined by what the FTC complaint actually charges. Do
  not invent extra violations to pad the level, and do not merge distinct
  charges to simplify it.
- **C18a — Only objectively specifiable counts.** Model only the counts
  whose legal elements are determinate and objectively specifiable from the
  complaint's facts — i.e., elements a grader can map to concrete evidence
  (a specific claim, a specific practice, a specific disclosure). Exclude
  counts that turn on subjective, contextual balancing rather than discrete
  evidentiary elements. In particular, exclude most **unfairness** charges
  (FTC Act §5(n)), whose elements — "substantial injury to consumers," "not
  reasonably avoidable by consumers," "not outweighed by countervailing
  benefits" — are evaluative judgments, not facts the player can point to in
  the evidence. Deception charges (§5(a): a representation or omission that
  is misleading and material) are normally fine. This refines C18: the
  violation count follows the complaint's charges *that survive this filter*.
  **When excluding any count, list it in the iteration report with the
  reason, and confirm the exclusion with the user before hand-off.**
- **C18b — Omit unnecessary prior-enforcement context.** Do not include a
  company's prior FTC orders, consent decrees, or past enforcement history
  unless that prior action is an **essential element of a modeled violation**
  (e.g. the charge is *itself* an order violation that survives C18a and is
  actually modeled). If removing the background does not impair the player's
  understanding of the conduct under investigation, leave it out **entirely** —
  node, branch, option, *and* evidence — not merely as a distractor. Prior-
  enforcement facts read as regulatory backstory the player cannot act on and
  tend to over-tempt (their theme often mirrors a real violation); prefer the
  leaner level. Example: drop a "review the company's 2011 FTC order" branch when
  the modeled violations are the underlying deception, not the order breach.
- **C19 — Node count tracks evidence.** Total node count should scale
  with the evidence count, since most evidence lives on its own node plus
  some split / context nodes. As a rough guide, expect roughly evidence
  count + a handful of split / context nodes; flag if the ratio drifts far
  outside that.
- **C20 — Branching factor.** Any node with options should offer
  **2–4** options. A node with 1 option should be merged into its parent
  or child; a node with 5+ options should be split.

## Conventions (Match Existing Cases)

- **C21 — IDs and naming.**
  - Node IDs: Dewey decimal numbering (see C24).
  - Option IDs: `q-<something>` (e.g. `q-customer-support`).
  - Evidence keys: `SCREAMING_SNAKE_CASE` (e.g. `AUTO_RENEWAL_WITHOUT_CONSENT`).
  - Evidence `key` field: short category prefix + number (e.g. `C-2`,
    `CF-1`), one per category, numbered in document order.
  - Violation IDs: `VIOLATION_<UPPER_SNAKE>` (e.g.
    `VIOLATION_FAILURE_TO_DISCLOSE_PRACTICES`).
- **C22 — No spoilers in option labels.** Option `text` should describe
  what the player is *about to investigate*, not the conclusion they will
  reach (e.g. "See how Prime members can cancel their subscriptions," not
  "See Amazon's deceptive cancellation process").
- **C22a — Options are natural questions from where the player stands.** An
  option's `text` must read as a question or step the player would naturally
  think to ask given **only** what the current node and its ancestors have
  established — not an abrupt reference to a fact, name, or specific the player
  has not encountered yet. Because branches are explored in any order (C5), each
  option must make sense from its parent's context alone, and must not presuppose
  the player visited some other branch. Put specifics *inside* the destination
  node, not in the label that leads there. Example: from a start node that has
  not mentioned phone numbers, the first option should be "Look at the personal
  information Twitter asks users for," **not** "See where Twitter asks for a phone
  number for two-factor authentication" (which names data and a feature the
  player hasn't met). Pair this with C6a: if the start withholds a specific, the
  options leading out of it must not silently reintroduce it.

- **C23 — Asset references must resolve.** Any `imageSrc` referenced in a
  node must point to a file that exists (or is explicitly listed as a
  to-be-added asset in the iteration's report). Do not invent image paths.
- **C23a — Use screenshots where they aid understanding.** When the complaint
  reproduces UI shown to users (prompts, dialogs, consent flows, policy text) and
  seeing it helps the reader grasp *how* information was presented, attach it via
  `imageSrc`. Extract such images directly from the complaint PDF (e.g.
  `pdfimages`/`pdftoppm`) into `public/assets/` rather than asking the user to
  curate them. Keep them sourced from the complaint (C1) and illustrating the
  node's text rather than carrying facts it omits. Most useful for dark-pattern,
  disclosure, and consent cases.
- **C23b — Policy nodes are for verbatim quotes only.** Use a `type:"policy"`
  node only when it presents the **exact wording** quoted from a source document
  — a privacy policy, terms of service, FTC order, framework principle,
  help-page article, or an exact on-screen string. The policy card signals "these
  are the company's (or regulator's) real words." If the node merely paraphrases
  or summarizes what a document says, use a normal `description` node instead.
  Don't dress a paraphrase up as a quote.
- **C24 — Dewey-numbered node IDs.** Use Dewey decimal numbering to encode
  each node's position in the investigation tree:
  - The start node is `"1"`.
  - Its top-level children are `"1.1"`, `"1.2"`, `"1.3"`, ... in the order
    they appear in `options[]`.
  - Each subsequent level extends the parent's number with another `.<n>`
    (e.g. `"1.2.1"`, `"1.2.2"`).
  - Sibling numbers run from `1` upward with no gaps and match `options[]`
    order on the parent.
  - When a node has multiple parents (a DAG join), assign it the Dewey
    number of its **lowest-numbered** parent path, and reference it by that
    single ID from every parent. Note any such reuse in the iteration
    report so the join is visible at review time.
  - **Root id is `"1"`, not `"start"`.** The three original cases (`amazon`,
    `alexa`, `easyhealthcare`) use a literal `"start"` root id that predates
    this convention; the "match existing cases" guidance in the Goal does
    **not** extend to that legacy id. New cases use the Dewey root `"1"`. The
    runtime honors whatever `startNode` declares (it does not assume
    `"start"`), so `"1"` works end to end — see the regression test
    `tests/game/screens/InvestigationScreen.test.ts`.
- **C25 — Violation types bind to the shared catalog.** A case's
  `violations[].violationId` and every field key in its
  `acceptableFieldEvidenceSets` must be defined in the shared catalog
  `src/game/data/violations.json` — a `violationDefinitions` entry **and** a
  matching `feedbackTemplates` entry (`tests/game/data/*.test.ts` enforce
  this). The runtime accepts an evidence set only when it fills **every** field
  the type defines, so all defined fields are effectively mandatory for every
  case using the type. First map the complaint's charges onto existing catalog
  types. If a charge has no matching type, add a new one — but because
  `violations.json` is shared by every case (adding or changing a field can
  break another level's acceptable sets), **confirm the change with the user
  first**, and:
  - Name the type and its fields with the precise **legal term of art**, not a
    paraphrase (e.g. `VIOLATION_FAILURE_TO_OBTAIN_VERIFIABLE_PARENTAL_CONSENT` /
    field "Verifiable Parental Consent", not "parental consent").
  - Add the matching `feedbackTemplates` entry whose `near_match.byField` keys
    exactly equal the normalized field labels
    (`label.toLowerCase().replace(/ /g, '_')`).
  - Cases auto-register via `import.meta.glob('../data/cases/*.json')`; no index
    edit is needed.
- **C25a — Be conservative about new violation types.** Map each charge onto
  whichever existing `violations.json` type fits; which one applies is
  case-dependent (no universal set). Add a new type only as a last resort, when no
  existing type fits without distortion — not just to mirror a count's caption or
  statute. Justify any new type in the report and confirm with the user before
  adding it (C25).

## Output of This Step

A single `<case-id>.json` file in `src/game/data/cases/`, conforming to the
existing schema.
