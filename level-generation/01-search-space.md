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
  node or a split node), not duplicated or assumed across siblings.
- **C6 — Single start.** Exactly one `startNode`, and it introduces the
  company / product / situation in neutral, descriptive terms.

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

- **C11 — No logical ambiguity.** Each violation's
  `acceptableFieldEvidenceSets` must enumerate the evidence combinations
  that a fair grader would accept, and no other combination in the case
  should be a plausible alternative answer. Read the case as a skeptical
  student: if a student could argue "but X + Y also proves this violation,"
  either add that combination to the acceptable set, or revise the evidence
  so the alternative is clearly not on point.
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

## Size and Shape

- **C17 — Evidence cap.** At most **15** total evidence entries in the
  case. Aim lower when the complaint supports it; 15 is a hard ceiling, not
  a target.
- **C18 — Violation count follows the complaint.** The number of
  violations is determined by what the FTC complaint actually charges. Do
  not invent extra violations to pad the level, and do not merge distinct
  charges to simplify it.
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
- **C23 — Asset references must resolve.** Any `imageSrc` referenced in a
  node must point to a file that exists (or is explicitly listed as a
  to-be-added asset in the iteration's report). Do not invent image paths.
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

## Output of This Step

A single `<case-id>.json` file in `src/game/data/cases/`, conforming to the
existing schema, plus an iteration report listing each constraint above as
PASS / FAIL with a one-line justification. The user reviews both before
declaring the level done.
