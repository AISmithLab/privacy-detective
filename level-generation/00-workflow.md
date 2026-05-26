# Game Level Generation Workflow

A closed-loop workflow for turning privacy-related FTC enforcement cases into
playable game levels under `src/game/data/cases/`.

This directory holds the instructions that drive the workflow. Each step of the
pipeline lives in its own numbered `.md` file (e.g. `01-case-selection.md`,
`02-...md`, ...) so the workflow can be followed end to end.

## Pipeline Overview

1. **Case selection** — pick a privacy-related FTC enforcement case to adapt.
2. **(later steps)** — case research, level scripting, JSON authoring, review.

Only step 1 is defined for now. Additional steps will be added as the workflow
matures.

---

## Step 1 — Case Selection

### Goal

Propose a single FTC privacy enforcement case to adapt into a new level, and
get human approval before doing any further work.

### Source

The FTC's privacy and security enforcement case index:
<https://www.ftc.gov/legal-library/browse/cases-proceedings/recent-privacy-security-actions>

### Selection Criteria

When choosing a case, prioritize, roughly in this order:

1. **Well-known incidents** — cases that the general public is likely to have
   heard about, or that received significant press coverage.
2. **Well-known brand names** — household-name companies or widely used
   products / services.
3. **Recency** — prefer more recent cases (current year first, then prior
   years), all else being equal.

Avoid:

- Cases that duplicate the privacy themes already covered by existing levels
  in `src/game/data/cases/` (currently: Amazon, Alexa, Avast, BetterHelp,
  Easy Healthcare, Microsoft, Twitter, Vitagene). Pick a case that introduces
  a meaningfully different brand or privacy theme.
- Cases that are not primarily about consumer privacy (e.g. pure antitrust,
  pure advertising substantiation with no privacy angle).
- Cases that are *solely* about data security, not privacy. The FTC's index
  mixes **privacy and security** actions; skip the security-only matters
  (e.g. an "unreasonable security practices" or breach case with no
  collection, use, sharing, or disclosure-deception angle). A case must have
  a genuine consumer-privacy story, not just a failure to protect data.
- Cases that don't yield at least **two objectively-specifiable violations** —
  i.e. counts whose elements are determinate enough to prove from the
  complaint's facts. When counting, exclude unfairness / balancing counts
  (these are not objectively specifiable). A case resting on a single such
  violation won't make a playable level.

### Output of This Step (Proposal)

Do **not** start implementing the level. Instead, post a short proposal that
contains:

- **Case name** — the FTC's name for the matter (e.g. "In the Matter of
  Acme, Inc.").
- **Respondent / brand** — the company or product most users will recognize.
- **FTC case page URL** — direct link to the case page on `ftc.gov`.
- **Year** — year the action was announced or settled.
- **One-paragraph summary** — what the company did wrong, in plain language.
- **Why this case** — one or two sentences mapping the case to the selection
  criteria above (well-known? recent? distinct from existing levels?).

Then **stop and ask for approval** before moving on to any later step.

### Approval Gate

Wait for an explicit "approved" / "go ahead" / equivalent from the user before
doing further research or generating any level content. If the user rejects
the proposal, propose a different case using the same criteria.
