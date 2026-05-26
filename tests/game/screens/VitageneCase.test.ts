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
})
