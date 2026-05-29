import { describe, it, expect, beforeEach, vi } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { InvestigationScreenReporting } from '@/game/screens/InvestigationScreenReporting'
import { ViolationType, InvestigationDataLoader } from '@/game/services/InvestigationDataLoader'
import { parseIntoSentences } from '@/game/utils/TextUtils'

/**
 * Behavioral + structural guard for the shipped VIZIO case.
 *
 * Drives the real `vizio.json` and real `violations.json` through the actual
 * reporting grader to lock in the C11/C12 design of the two deception counts:
 *   - Count II  → VIOLATION_FAILURE_TO_DISCLOSE_PRACTICES
 *                 {deficient_disclosure: SI description, undisclosed_practice: viewing-data collect+sell}
 *   - Count III → VIOLATION_MISREPRESENTATION_OF_PRACTICES
 *                 {claim: SI description, actual_practice: no offers delivered}
 * The SI description is the shared hinge (C11d). The two counts differ only by
 * their second field, and must not be interchangeable. Also guards C9a — the
 * level must keep enough complaint-sourced distractors that the probative pieces
 * don't stand out.
 */
const __dirname = path.dirname(new URL(import.meta.url).pathname)
const dataDir = path.join(__dirname, '../../../src/game/data')
const caseData = JSON.parse(fs.readFileSync(path.join(dataDir, 'cases/vizio.json'), 'utf-8'))
const violationsData = JSON.parse(fs.readFileSync(path.join(dataDir, 'violations.json'), 'utf-8'))

function buildViolations(): ViolationType[] {
    return caseData.violations.map((cv: any) => {
        const def = violationsData.violationDefinitions[cv.violationId]
        return {
            id: cv.violationId,
            title: def.title,
            description: def.description,
            fields: def.fields,
            acceptableFieldEvidenceSets: cv.acceptableFieldEvidenceSets || [],
        } as ViolationType
    })
}

const FAILURE_TO_DISCLOSE = 'VIOLATION_FAILURE_TO_DISCLOSE_PRACTICES'
const MISREPRESENTATION = 'VIOLATION_MISREPRESENTATION_OF_PRACTICES'

describe('VIZIO case — reporting grader over real data', () => {
    let reporting: InvestigationScreenReporting
    const violations = buildViolations()

    const discloseSet = caseData.violations.find((v: any) => v.violationId === FAILURE_TO_DISCLOSE)
        .acceptableFieldEvidenceSets[0]
    const misrepSet = caseData.violations.find((v: any) => v.violationId === MISREPRESENTATION)
        .acceptableFieldEvidenceSets[0]

    beforeEach(() => {
        const mockDataLoader = {
            getFeedbackTemplates: vi.fn(() => violationsData.feedbackTemplates),
            getViolationDefinition: vi.fn((id: string) => violationsData.violationDefinitions[id]),
        }
        vi.spyOn(InvestigationDataLoader, 'getInstance').mockReturnValue(mockDataLoader as any)

        reporting = new InvestigationScreenReporting(
            document.createElement('div'),
            () => [],
            () => violations,
            () => 'CATEGORY',
            (t: string) => t,
            () => {},
            () => {},
            () => {},
        )
    })

    function submit(violationId: string, field0: string, field1: string) {
        ;(reporting as any).state.foundViolationInstances = new Set()
        ;(reporting as any).state.selectedViolationId = violationId
        ;(reporting as any).state.selectedEvidenceByField = new Map([
            [0, field0],
            [1, field1],
        ])
        return reporting.submitReport()
    }

    it('models exactly the two deception counts', () => {
        expect(caseData.violations).toHaveLength(2)
        const ids = caseData.violations.map((v: any) => v.violationId).sort()
        expect(ids).toEqual([FAILURE_TO_DISCLOSE, MISREPRESENTATION].sort())
        expect(reporting.getTotalViolations()).toBe(2)
    })

    it('accepts the correct failure-to-disclose set', () => {
        const result = submit(FAILURE_TO_DISCLOSE, discloseSet.deficient_disclosure, discloseSet.undisclosed_practice)
        expect(result.success).toBe(true)
    })

    it('accepts the correct misrepresentation set', () => {
        const result = submit(MISREPRESENTATION, misrepSet.claim, misrepSet.actual_practice)
        expect(result.success).toBe(true)
    })

    it('rejects swapping the two counts second fields (no type collision)', () => {
        // SI description + "no offers" is NOT a failure-to-disclose match.
        const r1 = submit(FAILURE_TO_DISCLOSE, discloseSet.deficient_disclosure, misrepSet.actual_practice)
        expect(r1.success).toBe(false)
        // SI description + "viewing data collected/sold" is NOT a misrepresentation match.
        const r2 = submit(MISREPRESENTATION, misrepSet.claim, discloseSet.undisclosed_practice)
        expect(r2.success).toBe(false)
    })

    it('rejects each distractor in the second slot of each count', () => {
        const distractors = [
            'THIRD_PARTY_REID_PROHIBITION',
            'VIEWING_HISTORY_LEGAL_PROTECTION',
            'OWNERS_LEARNED_FROM_NEWS',
            // C23a pop-up notices (Exhibits A/B): on-screen-notice distractors tied to the
            // excluded Count I notice/consent theory — must not satisfy either deception count.
            'INITIAL_POPUP_NOTICE',
            'LATER_POPUP_NOTICE',
        ]
        for (const d of distractors) {
            expect(submit(FAILURE_TO_DISCLOSE, discloseSet.deficient_disclosure, d).success, `${d} must not satisfy failure-to-disclose`).toBe(false)
            expect(submit(MISREPRESENTATION, misrepSet.claim, d).success, `${d} must not satisfy misrepresentation`).toBe(false)
        }
    })
})

describe('VIZIO case — C9a distractors and C5a structure', () => {
    const nodes: Record<string, any> = caseData.nodes

    function gradedEvidence(): Set<string> {
        const graded = new Set<string>()
        for (const v of caseData.violations) {
            for (const set of v.acceptableFieldEvidenceSets) {
                for (const [k, val] of Object.entries(set)) {
                    if (k !== 'topic' && k !== 'correctReportFeedback') graded.add(val as string)
                }
            }
        }
        return graded
    }

    it('carries a meaningful share of unused distractors (C9a)', () => {
        const graded = gradedEvidence()
        const allEvidence = Object.keys(caseData.evidence)
        const distractors = allEvidence.filter(k => !graded.has(k))
        // every distractor must still attach to a node (no dangling definitions, C9)
        for (const d of distractors) {
            const attached = Object.values(nodes).some((n: any) => n.evidence === d)
            expect(attached, `distractor ${d} should attach to a node`).toBe(true)
        }
        // ~3 answer pieces (PO-1, VD-1, PO-2); distractors should be roughly comparable.
        expect(distractors.length).toBeGreaterThanOrEqual(3)
        expect(distractors.length / allEvidence.length).toBeGreaterThanOrEqual(0.4)
    })

    it('scatters each count\'s two halves across different branches (C5a)', () => {
        function nodeOf(evidenceId: string): string | undefined {
            return Object.keys(nodes).find(id => nodes[id].evidence === evidenceId)
        }
        // failure-to-disclose: SI description (1.1) vs viewing-data (1.2.x) — different branches
        expect(nodeOf('SMART_INTERACTIVITY_DESCRIPTION')!.startsWith('1.1')).toBe(true)
        expect(nodeOf('VIEWING_DATA_COLLECTED_AND_SOLD')!.startsWith('1.2')).toBe(true)
        // misrepresentation: SI description (1.1) vs no-offers (1.3.x) — different branches
        expect(nodeOf('NO_PROGRAM_OFFERS_PROVIDED')!.startsWith('1.3')).toBe(true)
    })

    it('never co-locates a count\'s two halves under one split (no matchmaker, C5a)', () => {
        const splitIds = Object.keys(nodes).filter(id => (nodes[id].options || []).length > 0)
        const pairs = [
            ['SMART_INTERACTIVITY_DESCRIPTION', 'VIEWING_DATA_COLLECTED_AND_SOLD'],
            ['SMART_INTERACTIVITY_DESCRIPTION', 'NO_PROGRAM_OFFERS_PROVIDED'],
        ]
        for (const splitId of splitIds) {
            const exposed = new Set<string>()
            for (const opt of nodes[splitId].options || []) {
                const child = nodes[opt.leadsTo]
                if (child?.evidence) exposed.add(child.evidence)
            }
            for (const [a, b] of pairs) {
                expect(exposed.has(a) && exposed.has(b), `split ${splitId} co-locates a count's two halves (${a} + ${b})`).toBe(false)
            }
        }
    })
})

describe('VIZIO case — on-screen notice screenshots (C23a)', () => {
    const nodes: Record<string, any> = caseData.nodes
    const publicAssets = path.join(__dirname, '../../../public/assets')

    // The two Exhibit A/B pop-up screenshots, attached to their distractor nodes.
    const noticeNodes = [
        { id: '1.4.1', evidence: 'INITIAL_POPUP_NOTICE', imageSrc: 'assets/vizio-privacy-policy-popup.png' },
        { id: '1.4.2', evidence: 'LATER_POPUP_NOTICE', imageSrc: 'assets/vizio-viewing-data-notice.png' },
    ]

    for (const n of noticeNodes) {
        describe(`node ${n.id}`, () => {
            const node = nodes[n.id]

            it('exists, carries its notice evidence, and is a description node (imageSrc renders)', () => {
                expect(node, `node ${n.id} should exist`).toBeTruthy()
                expect(node.evidence).toBe(n.evidence)
                // imageSrc renders only on regular description nodes, never on type:"policy".
                expect(node.type).toBeUndefined()
                expect(node.imageSrc).toBe(n.imageSrc)
            })

            it('points at a screenshot file that exists in public/assets (C23)', () => {
                const file = path.join(publicAssets, path.basename(n.imageSrc))
                expect(fs.existsSync(file), `${n.imageSrc} must exist in public/assets`).toBe(true)
            })

            it('gates the image to its verbatim-quote sentence (imageSentence aligns with the real splitter)', () => {
                // A description node's imageSrc repeats on every sentence page unless
                // imageSentence pins it. Engine splits with splitByNewlines=true.
                const sentences = parseIntoSentences(node.description, true)
                expect(node.imageSentence).toBe(sentences.length)
                // The pinned sentence is the one holding the on-screen quote.
                expect(sentences[node.imageSentence - 1]).toContain('"')
            })
        })
    }

    it('keeps both pop-up notices as distractors, not graded evidence', () => {
        const graded = new Set<string>()
        for (const v of caseData.violations) {
            for (const set of v.acceptableFieldEvidenceSets) {
                for (const [k, val] of Object.entries(set)) {
                    if (k !== 'topic' && k !== 'correctReportFeedback') graded.add(val as string)
                }
            }
        }
        expect(graded.has('INITIAL_POPUP_NOTICE')).toBe(false)
        expect(graded.has('LATER_POPUP_NOTICE')).toBe(false)
    })
})

describe('VIZIO case — evidence categories on a topical axis (C21)', () => {
    const ev: Record<string, any> = caseData.evidence
    const catOf = (id: string) => ev[id].category

    it('co-locates the misrepresentation count\'s claim and actual_practice in one category (no promised/actual leak)', () => {
        // C21: a count's claim and practice must share a category, never split into
        // "promised" vs "actual" — that role-split leaks the claim↔practice pairing.
        const misrep = caseData.violations.find((v: any) => v.violationId === MISREPRESENTATION)
        for (const set of misrep.acceptableFieldEvidenceSets) {
            expect(catOf(set.claim), 'claim and actual_practice must share a category').toBe(catOf(set.actual_practice))
        }
    })

    it('uses topical categories, not the old promised/actual role labels', () => {
        const roleLabels = ['FEATURE DESCRIPTION', 'FEATURE BEHAVIOR']
        for (const e of Object.values(ev) as any[]) {
            expect(roleLabels, `category "${e.category}" is a violation-role label`).not.toContain(e.category)
        }
    })
})
