import { describe, it, expect, beforeEach, vi } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { InvestigationScreenReporting } from '@/game/screens/InvestigationScreenReporting'
import { ViolationType, InvestigationDataLoader } from '@/game/services/InvestigationDataLoader'

/**
 * Behavioral guard for the shipped Vitagene case.
 *
 * Drives the real `vitagene.json` and real `violations.json` through the actual
 * reporting grader to lock in the C11/C12 design: each of the four
 * (claim, actual_practice) pairs is accepted as its own violation instance, and
 * a cross-theme pairing is rejected (near_match, never "correct"). If a future
 * edit makes two themes interchangeable, this test fails.
 */
const __dirname = path.dirname(new URL(import.meta.url).pathname)
const dataDir = path.join(__dirname, '../../../src/game/data')
const caseData = JSON.parse(fs.readFileSync(path.join(dataDir, 'cases/vitagene.json'), 'utf-8'))
const violationsData = JSON.parse(fs.readFileSync(path.join(dataDir, 'violations.json'), 'utf-8'))

// Build the ViolationType[] exactly as InvestigationDataLoader.getViolationsForCase does.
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

describe('Vitagene case — reporting grader over real data', () => {
    let reporting: InvestigationScreenReporting
    const violations = buildViolations()
    const sets = caseData.violations[0].acceptableFieldEvidenceSets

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

    function submit(claimId: string, actualId: string) {
        ;(reporting as any).state.selectedViolationId = 'VIOLATION_MISREPRESENTATION_OF_PRACTICES'
        ;(reporting as any).state.selectedEvidenceByField = new Map([
            [0, claimId],
            [1, actualId],
        ])
        return reporting.submitReport()
    }

    it('models exactly four misrepresentation instances', () => {
        expect(caseData.violations).toHaveLength(1)
        expect(caseData.violations[0].violationId).toBe('VIOLATION_MISREPRESENTATION_OF_PRACTICES')
        expect(reporting.getTotalViolations()).toBe(4)
    })

    it('accepts each correct (claim, actual_practice) pair as its own instance', () => {
        sets.forEach((set: any, index: number) => {
            // fresh state per submission so earlier finds don't mark later ones duplicate
            ;(reporting as any).state.foundViolationInstances = new Set()
            const result = submit(set.claim, set.actual_practice)
            expect(result.success, `set ${index} should be accepted`).toBe(true)
            expect(result.matchedIndex).toBe(index)
        })
    })

    it('rejects cross-theme pairings as near_match, never correct', () => {
        // security claim paired with each non-matching reality
        const securityClaim = sets[0].claim
        const wrongRealities = [sets[1].actual_practice, sets[2].actual_practice, sets[3].actual_practice]
        wrongRealities.forEach(wrong => {
            ;(reporting as any).state.foundViolationInstances = new Set()
            const result = submit(securityClaim, wrong)
            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).toContain('So close!')
        })
    })

    it('keeps the consumer-reaction evidence as an unused distractor', () => {
        const usedInViolations = new Set<string>()
        for (const set of sets) {
            usedInViolations.add(set.claim)
            usedInViolations.add(set.actual_practice)
        }
        expect(caseData.evidence).toHaveProperty('CONSUMER_BREACH_REACTIONS')
        expect(usedInViolations.has('CONSUMER_BREACH_REACTIONS')).toBe(false)
        // it is still attached to a node (not a dangling definition)
        const attached = Object.values(caseData.nodes).some((n: any) => n.evidence === 'CONSUMER_BREACH_REACTIONS')
        expect(attached).toBe(true)
    })

    // C9a: enough complaint-sourced distractors that the probative pieces don't
    // stand out. The eight graded pieces (4 claims + 4 practices) must be diluted
    // by a meaningful share of unused distractors, so the case can't be solved by
    // reporting nearly everything. Guards against regression below that floor.
    it('carries a meaningful share of unused distractors (C9a)', () => {
        const graded = new Set<string>()
        for (const set of sets) {
            graded.add(set.claim)
            graded.add(set.actual_practice)
        }
        const allEvidence = Object.keys(caseData.evidence)
        const distractors = allEvidence.filter(k => !graded.has(k))
        // every distractor must still attach to a node (no dangling definitions)
        for (const d of distractors) {
            const attached = Object.values(caseData.nodes).some((n: any) => n.evidence === d)
            expect(attached, `distractor ${d} should attach to a node`).toBe(true)
        }
        expect(distractors.length).toBeGreaterThanOrEqual(4)
        // distractors should not be a negligible slice of the evidence
        expect(distractors.length / allEvidence.length).toBeGreaterThanOrEqual(0.25)
    })
})

/**
 * Structural guard for the C5a restructure (search-space rule: organize the tree
 * by investigative source, never co-locate a violation's claim + actual_practice
 * under a "matchmaker" split). These assertions fail if a future edit reverts to
 * grouping each violation's two halves under one parent — which would hand the
 * player the pairing for free.
 */
describe('Vitagene case — C5a source-based structure', () => {
    const nodes: Record<string, any> = caseData.nodes
    const sets = caseData.violations[0].acceptableFieldEvidenceSets

    // The evidence each split node exposes directly through its child options.
    function childEvidence(nodeId: string): Set<string> {
        const out = new Set<string>()
        for (const opt of nodes[nodeId].options || []) {
            const child = nodes[opt.leadsTo]
            if (child?.evidence) out.add(child.evidence)
        }
        return out
    }

    it('groups all four claims under the website-promises branch (1.1)', () => {
        const claimIds = sets.map((s: any) => s.claim)
        for (const claimId of claimIds) {
            const nodeId = Object.keys(nodes).find(id => nodes[id].evidence === claimId)
            expect(nodeId, `claim ${claimId} should sit on a node`).toBeDefined()
            expect(nodeId!.startsWith('1.1'), `claim ${claimId} should live under the 1.1 promises branch, found at ${nodeId}`).toBe(true)
        }
    })

    it('scatters each contradicting practice outside the promises branch', () => {
        for (const set of sets) {
            const nodeId = Object.keys(nodes).find(id => nodes[id].evidence === set.actual_practice)
            expect(nodeId, `practice ${set.actual_practice} should sit on a node`).toBeDefined()
            expect(nodeId!.startsWith('1.1'), `practice ${set.actual_practice} must NOT live under the claims branch 1.1 (found at ${nodeId})`).toBe(false)
        }
    })

    it('never co-locates a claim with its matching practice under one split', () => {
        const splitIds = Object.keys(nodes).filter(id => (nodes[id].options || []).length > 0)
        for (const splitId of splitIds) {
            const exposed = childEvidence(splitId)
            for (const set of sets) {
                const both = exposed.has(set.claim) && exposed.has(set.actual_practice)
                expect(both, `split ${splitId} co-locates a claim with its matching practice (${set.claim} + ${set.actual_practice}) — matchmaker structure forbidden by C5a`).toBe(false)
            }
        }
    })
})
