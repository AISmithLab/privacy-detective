import { describe, it, expect, beforeEach, vi } from 'vitest'
import { InvestigationScreenReporting } from '@/game/screens/InvestigationScreenReporting'
import { ViolationType, InvestigationDataLoader } from '@/game/services/InvestigationDataLoader'

describe('InvestigationScreenReporting - Correctness Check', () => {
    let reporting: InvestigationScreenReporting
    let mockElement: HTMLElement
    let mockDataLoader: any
    let mockGetEvidence: any
    let mockGetViolations: any
    let mockGetCategory: any
    let mockEscapeHtml: any
    let mockOnRender: any
    let mockOnAttach: any
    let mockOnUpdate: any

    beforeEach(() => {
        mockElement = document.createElement('div')
        mockGetEvidence = vi.fn(() => [])
        mockGetViolations = vi.fn(() => [])
        mockGetCategory = vi.fn(() => 'CATEGORY')
        mockEscapeHtml = vi.fn((text) => text)
        mockOnRender = vi.fn()
        mockOnAttach = vi.fn()
        mockOnUpdate = vi.fn()

        mockDataLoader = {
            getFeedbackTemplates: vi.fn(),
            getViolationDefinition: vi.fn(),
        }

        vi.spyOn(InvestigationDataLoader, 'getInstance').mockReturnValue(mockDataLoader as any)

        reporting = new InvestigationScreenReporting(
            mockElement,
            mockGetEvidence,
            mockGetViolations,
            mockGetCategory,
            mockEscapeHtml,
            mockOnRender,
            mockOnAttach,
            mockOnUpdate
        )
    })

    describe('Correct report', () => {
        it('should correctly identify a matching evidence set', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'EVIDENCE_1',
                        actual_behavior: 'EVIDENCE_2',
                        topic: 'data sharing',
                        correctReportFeedback: 'Correct! This is a violation.',
                    },
                ],
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue({})
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'EVIDENCE_1'],
                    [1, 'EVIDENCE_2'],
                ])

            const result = reporting.submitReport()

            expect(result.success).toBe(true)
            expect(result.matchedIndex).toBe(0)
            expect((reporting as any).state.matchedFeedback).toBe('Correct! This is a violation.')
        })

        it('should keep submissions in the browser (no network or storage)', () => {
            mockGetViolations.mockReturnValue([{
                id: 'V1',
                title: 'Violation',
                description: 'Test violation',
                fields: [{ label: 'Claim', description: 'The promise' }],
                acceptableFieldEvidenceSets: [{ claim: 'EVIDENCE_1', correctReportFeedback: 'Correct!' }],
            }])
            mockDataLoader.getFeedbackTemplates.mockReturnValue({})
            mockDataLoader.getViolationDefinition.mockReturnValue({ id: 'V1', title: 'Violation' })
            const fetchSpy = vi.fn()
            vi.stubGlobal('fetch', fetchSpy)
            const storageSpy = vi.spyOn(Storage.prototype, 'setItem')

            try {
                ; (reporting as any).state.selectedViolationId = 'V1'
                ; (reporting as any).state.selectedEvidenceByField = new Map([[0, 'EVIDENCE_1']])

                expect(reporting.submitReport().success).toBe(true)
                expect(fetchSpy).not.toHaveBeenCalled()
                expect(storageSpy).not.toHaveBeenCalled()
            } finally {
                storageSpy.mockRestore()
                vi.unstubAllGlobals()
            }
        })

        it('should detect duplicate submission', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'EVIDENCE_1',
                        actual_behavior: 'EVIDENCE_2',
                        topic: 'data sharing',
                        correctReportFeedback: 'Correct! This is a violation.',
                    },
                ],
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue({})
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'EVIDENCE_1'],
                    [1, 'EVIDENCE_2'],
                ])
                ; (reporting as any).state.foundViolationInstances.add('VIOLATION_UNFAIR_OR_DECEPTIVE:0')

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.isDuplicateSubmission).toBe(true)
        })
    })

    describe('Near match', () => {
        it('should return near_match feedback when one evidence differs', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'CORRECT_CLAIM',
                        actual_behavior: 'CORRECT_BEHAVIOR',
                        topic: 'data sharing',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    near_match: {
                        byField: {
                            claim: {
                                message: 'Rethink your Claim: what was promised about {topic} in the company\'s consumer-facing statements.',
                            },
                        },
                    },
                },
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue(feedbackTemplates)
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                fields: [{ label: 'Claim', description: 'The promise' }, { label: 'Actual Behavior', description: 'The behavior' }],
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'WRONG_CLAIM'],
                    [1, 'CORRECT_BEHAVIOR'],
                ])

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).toContain('So close!')
            expect((reporting as any).state.matchedFeedback).toContain('Rethink your Claim')
            expect((reporting as any).state.matchedFeedback).toContain('data sharing')
        })

        it('should use hardcoded fallback when no field-specific message exists', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'CORRECT_CLAIM',
                        actual_behavior: 'CORRECT_BEHAVIOR',
                        topic: 'data sharing',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    near_match: {
                        byField: {},
                    },
                },
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue(feedbackTemplates)
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                fields: [{ label: 'Claim', description: 'The promise' }, { label: 'Actual Behavior', description: 'The behavior' }],
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'WRONG_CLAIM'],
                    [1, 'CORRECT_BEHAVIOR'],
                ])

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).toBe('So close! You\'ve correctly identified that there\'s a unfair or deceptive practices violation here.')
        })

        it('should not match near_match when differences are more than one', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'CORRECT_CLAIM',
                        actual_behavior: 'CORRECT_BEHAVIOR',
                        topic: 'data sharing',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    no_match: {
                        messageTemplate: 'There\'s an unidentified gap between the company\'s claims and their actual practices. Review what they promised on {field} in their privacy policy or permission requests versus what actually happened.',
                    },
                },
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue(feedbackTemplates)
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                fields: [{ label: 'Claim', description: 'The promise' }],
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'WRONG_CLAIM'],
                    [1, 'WRONG_BEHAVIOR'],
                ])

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).not.toContain('So close!')
        })
    })

    describe('Reasoning misalignment', () => {
        it('should return reasoning_misalignment feedback when evidence set matches but order is wrong', () => {
            const violation1: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'EVIDENCE_1',
                        actual_behavior: 'EVIDENCE_2',
                        topic: 'data sharing',
                    },
                ],
            }

            const violation2: ViolationType = {
                id: 'VIOLATION_HBNR',
                title: 'Health Breach Notification Rule',
                description: 'HBNR violation',
                fields: [
                    { label: 'Unauthorized Disclosure', description: 'Disclosure' },
                    { label: 'Notification Failure', description: 'Notification' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        unauthorized_disclosure: 'EVIDENCE_1',
                        notification_failure: 'EVIDENCE_2',
                        topic: 'health information disclosure',
                    },
                ],
            }

            mockGetViolations.mockReturnValue([violation1, violation2])
            mockDataLoader.getFeedbackTemplates.mockReturnValue({})
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'EVIDENCE_2'],
                    [1, 'EVIDENCE_1'],
                ])

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).toContain('You\'ve got the pieces')
            expect((reporting as any).state.matchedFeedback).toContain('some roles don\'t fit')
        })
    })

    describe('No match', () => {
        it('should return no_match feedback when no violation matches', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'CORRECT_CLAIM',
                        actual_behavior: 'CORRECT_BEHAVIOR',
                        topic: 'data sharing',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    no_match: {
                        messageTemplate: 'There\'s an unidentified gap between the company\'s claims and their actual practices. Review what they promised on {field} in their privacy policy or permission requests versus what actually happened.',
                    },
                },
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue(feedbackTemplates)
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                fields: [{ label: 'Claim', description: 'The promise' }],
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'UNRELATED_EVIDENCE_1'],
                    [1, 'UNRELATED_EVIDENCE_2'],
                ])

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).toContain('unidentified gap')
            expect((reporting as any).state.matchedFeedback).toContain('claim')
        })

        it('should use suggested violation field for no_match feedback', () => {
            const violation1: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'CORRECT_CLAIM',
                        actual_behavior: 'CORRECT_BEHAVIOR',
                        topic: 'data sharing',
                    },
                ],
            }

            const violation2: ViolationType = {
                id: 'VIOLATION_HBNR',
                title: 'Health Breach Notification Rule',
                description: 'HBNR violation',
                fields: [
                    { label: 'Unauthorized Disclosure', description: 'Disclosure' },
                    { label: 'Notification Failure', description: 'Notification' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        unauthorized_disclosure: 'EVIDENCE_A',
                        notification_failure: 'EVIDENCE_B',
                        topic: 'health information disclosure',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    no_match: {
                        messageTemplate: 'There\'s an unidentified gap between the company\'s claims and their actual practices. Review what they promised on {topic} in their privacy policy or permission requests versus what actually happened.',
                    },
                },
                VIOLATION_HBNR: {
                    no_match: {
                        messageTemplate: 'There\'s an unidentified health information breach notification violation. Review what health information was disclosed regarding {topic} and whether the company provided required notifications to users, the FTC, or media.',
                    },
                },
            }

            mockGetViolations.mockReturnValue([violation1, violation2])
            mockDataLoader.getFeedbackTemplates.mockReturnValue(feedbackTemplates)
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_HBNR',
                title: 'Health Breach Notification Rule',
                fields: [
                    { label: 'Unauthorized Disclosure', description: 'Disclosure' },
                ],
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'UNRELATED_EVIDENCE_1'],
                    [1, 'UNRELATED_EVIDENCE_2'],
                ])

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).toMatch(/unidentified (gap|health information breach notification violation)/)
            expect((reporting as any).state.matchedFeedback).toMatch(/(data sharing|health information disclosure)/)
        })
    })

    describe('With already identified violations', () => {
        it('should only match against unfound violations for correct report', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'EVIDENCE_1',
                        actual_behavior: 'EVIDENCE_2',
                        topic: 'data sharing',
                        correctReportFeedback: 'First violation found.',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        topic: 'location access',
                        correctReportFeedback: 'Second violation found.',
                    },
                ],
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue({})
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'EVIDENCE_3'],
                    [1, 'EVIDENCE_4'],
                ])
                ; (reporting as any).state.foundViolationInstances.add('VIOLATION_UNFAIR_OR_DECEPTIVE:0')

            const result = reporting.submitReport()

            expect(result.success).toBe(true)
            expect(result.matchedIndex).toBe(1)
            expect((reporting as any).state.matchedFeedback).toBe('Second violation found.')
        })

        it('should only consider unfound violations for near_match', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'CORRECT_CLAIM_1',
                        actual_behavior: 'CORRECT_BEHAVIOR_1',
                        topic: 'data sharing',
                    },
                    {
                        claim: 'CORRECT_CLAIM_2',
                        actual_behavior: 'CORRECT_BEHAVIOR_2',
                        topic: 'location access',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    near_match: {
                        byField: {
                            claim: {
                                message: 'Rethink your Claim: what was promised about {topic} in the company\'s consumer-facing statements.',
                            },
                        },
                    },
                },
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue(feedbackTemplates)
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                fields: [{ label: 'Claim', description: 'The promise' }, { label: 'Actual Behavior', description: 'The behavior' }],
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'WRONG_CLAIM'],
                    [1, 'CORRECT_BEHAVIOR_2'],
                ])
                ; (reporting as any).state.foundViolationInstances.add('VIOLATION_UNFAIR_OR_DECEPTIVE:0')

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).toContain('So close!')
            expect((reporting as any).state.matchedFeedback).toContain('Rethink your Claim')
            expect((reporting as any).state.matchedFeedback).toContain('location access')
        })

        it('should only consider unfound violations for reasoning_misalignment', () => {
            const violation1: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'EVIDENCE_1',
                        actual_behavior: 'EVIDENCE_2',
                        topic: 'data sharing',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        topic: 'location access',
                    },
                ],
            }

            const violation2: ViolationType = {
                id: 'VIOLATION_HBNR',
                title: 'Health Breach Notification Rule',
                description: 'HBNR violation',
                fields: [
                    { label: 'Unauthorized Disclosure', description: 'Disclosure' },
                    { label: 'Notification Failure', description: 'Notification' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        unauthorized_disclosure: 'EVIDENCE_3',
                        notification_failure: 'EVIDENCE_4',
                        topic: 'health information disclosure',
                    },
                ],
            }

            mockGetViolations.mockReturnValue([violation1, violation2])
            mockDataLoader.getFeedbackTemplates.mockReturnValue({})
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'EVIDENCE_4'],
                    [1, 'EVIDENCE_3'],
                ])
                ; (reporting as any).state.foundViolationInstances.add('VIOLATION_UNFAIR_OR_DECEPTIVE:0')

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).toContain('You\'ve got the pieces')
            expect((reporting as any).state.matchedFeedback).toContain('some roles don\'t fit')
        })

        it('should only suggest from unfound violations for no_match', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'EVIDENCE_1',
                        actual_behavior: 'EVIDENCE_2',
                        topic: 'data sharing',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        topic: 'location access',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    no_match: {
                        messageTemplate: 'There\'s an unidentified gap between the company\'s claims and their actual practices. Review what they promised on {field} in their privacy policy or permission requests versus what actually happened.',
                    },
                },
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue(feedbackTemplates)
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                fields: [{ label: 'Claim', description: 'The promise' }],
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'UNRELATED_EVIDENCE_1'],
                    [1, 'UNRELATED_EVIDENCE_2'],
                ])
                ; (reporting as any).state.foundViolationInstances.add('VIOLATION_UNFAIR_OR_DECEPTIVE:0')

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.matchedFeedback).toContain('unidentified gap')
            expect((reporting as any).state.matchedFeedback).toContain('claim')
        })

        it('should not match already found violation even if evidence matches', () => {
            const violation: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'EVIDENCE_1',
                        actual_behavior: 'EVIDENCE_2',
                        topic: 'data sharing',
                        correctReportFeedback: 'This should not match.',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        topic: 'location access',
                        correctReportFeedback: 'This should match.',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    no_match: {
                        messageTemplate: 'There\'s an unidentified gap between the company\'s claims and their actual practices. Review what they promised on {field} in their privacy policy or permission requests versus what actually happened.',
                    },
                },
            }

            mockGetViolations.mockReturnValue([violation])
            mockDataLoader.getFeedbackTemplates.mockReturnValue(feedbackTemplates)
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                fields: [{ label: 'Claim', description: 'The promise' }],
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'EVIDENCE_1'],
                    [1, 'EVIDENCE_2'],
                ])
                ; (reporting as any).state.foundViolationInstances.add('VIOLATION_UNFAIR_OR_DECEPTIVE:0')

            const result = reporting.submitReport()

            expect(result.success).toBe(false)
            expect((reporting as any).state.isDuplicateSubmission).toBe(true)
            expect((reporting as any).state.matchedFeedback).toBeNull()
        })

        it('should handle multiple violations with some already found', () => {
            const violation1: ViolationType = {
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
                description: 'Test violation',
                fields: [
                    { label: 'Claim', description: 'The promise' },
                    { label: 'Actual Behavior', description: 'The behavior' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        claim: 'EVIDENCE_1',
                        actual_behavior: 'EVIDENCE_2',
                        topic: 'data sharing',
                        correctReportFeedback: 'First violation.',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        topic: 'location access',
                        correctReportFeedback: 'Second violation.',
                    },
                ],
            }

            const violation2: ViolationType = {
                id: 'VIOLATION_HBNR',
                title: 'Health Breach Notification Rule',
                description: 'HBNR violation',
                fields: [
                    { label: 'Unauthorized Disclosure', description: 'Disclosure' },
                    { label: 'Notification Failure', description: 'Notification' },
                ],
                acceptableFieldEvidenceSets: [
                    {
                        unauthorized_disclosure: 'EVIDENCE_5',
                        notification_failure: 'EVIDENCE_6',
                        topic: 'health information disclosure',
                        correctReportFeedback: 'HBNR violation.',
                    },
                ],
            }

            mockGetViolations.mockReturnValue([violation1, violation2])
            mockDataLoader.getFeedbackTemplates.mockReturnValue({})
            mockDataLoader.getViolationDefinition.mockReturnValue({
                id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
                title: 'Unfair or Deceptive Practices',
            })

                ; (reporting as any).state.selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
                ; (reporting as any).state.selectedEvidenceByField = new Map([
                    [0, 'EVIDENCE_3'],
                    [1, 'EVIDENCE_4'],
                ])
                ; (reporting as any).state.foundViolationInstances.add('VIOLATION_UNFAIR_OR_DECEPTIVE:0')
                ; (reporting as any).state.foundViolationInstances.add('VIOLATION_HBNR:0')

            const result = reporting.submitReport()

            expect(result.success).toBe(true)
            expect(result.matchedIndex).toBe(1)
            expect((reporting as any).state.matchedFeedback).toBe('Second violation.')
        })
    })
})

describe('InvestigationScreenReporting - Tap-to-place fallback', () => {
    let reporting: InvestigationScreenReporting
    let mockGetViolations: any

    const fieldViolation: ViolationType = {
        id: 'VIOLATION_UNFAIR_OR_DECEPTIVE',
        title: 'Unfair or Deceptive Practices',
        description: 'Test violation',
        fields: [
            { label: 'Claim', description: 'The promise' },
            { label: 'Actual Behavior', description: 'The behavior' },
        ],
        acceptableFieldEvidenceSets: [],
    }

    // A violation with no structured fields uses the single drop-zone path.
    const singleZoneViolation: ViolationType = {
        id: 'VIOLATION_SINGLE',
        title: 'Single Zone',
        description: 'No structured fields',
    } as ViolationType

    const state = () => (reporting as any).state

    beforeEach(() => {
        mockGetViolations = vi.fn(() => [fieldViolation, singleZoneViolation])
        vi.spyOn(InvestigationDataLoader, 'getInstance').mockReturnValue({
            getFeedbackTemplates: vi.fn(),
            getViolationDefinition: vi.fn(),
        } as any)

        reporting = new InvestigationScreenReporting(
            document.createElement('div'),
            vi.fn(() => []),
            mockGetViolations,
            vi.fn(() => 'CATEGORY'),
            vi.fn((t) => t),
            vi.fn(),
            vi.fn(),
            vi.fn()
        )
        state().selectedViolationId = 'VIOLATION_UNFAIR_OR_DECEPTIVE'
    })

    it('places a card into a field when the card is tapped first, then the field', () => {
        reporting.handleEvidenceTap('EVIDENCE_1')
        expect(reporting.getTapSelectedEvidenceId()).toBe('EVIDENCE_1')

        reporting.handleFieldTap(1)
        expect(state().selectedEvidenceByField.get(1)).toBe('EVIDENCE_1')
        // Selection clears after a placement.
        expect(reporting.getTapSelectedEvidenceId()).toBeNull()
        expect(reporting.getTapTargetFieldIndex()).toBeNull()
    })

    it('places a card into a field when the field is tapped first, then the card', () => {
        reporting.handleFieldTap(0)
        expect(reporting.getTapTargetFieldIndex()).toBe(0)

        reporting.handleEvidenceTap('EVIDENCE_9')
        expect(state().selectedEvidenceByField.get(0)).toBe('EVIDENCE_9')
        expect(reporting.getTapSelectedEvidenceId()).toBeNull()
        expect(reporting.getTapTargetFieldIndex()).toBeNull()
    })

    it('toggles a picked-up card off when tapped again', () => {
        reporting.handleEvidenceTap('EVIDENCE_1')
        reporting.handleEvidenceTap('EVIDENCE_1')
        expect(reporting.getTapSelectedEvidenceId()).toBeNull()
        expect(state().selectedEvidenceByField.size).toBe(0)
    })

    it('switches the picked-up card when a different card is tapped', () => {
        reporting.handleEvidenceTap('EVIDENCE_1')
        reporting.handleEvidenceTap('EVIDENCE_2')
        expect(reporting.getTapSelectedEvidenceId()).toBe('EVIDENCE_2')
    })

    it('toggles a target field off when tapped again', () => {
        reporting.handleFieldTap(1)
        reporting.handleFieldTap(1)
        expect(reporting.getTapTargetFieldIndex()).toBeNull()
    })

    it('moves a card to a new field instead of duplicating it across fields', () => {
        reporting.handleEvidenceTap('EVIDENCE_1')
        reporting.handleFieldTap(0)
        reporting.handleEvidenceTap('EVIDENCE_1')
        reporting.handleFieldTap(1)

        expect(state().selectedEvidenceByField.has(0)).toBe(false)
        expect(state().selectedEvidenceByField.get(1)).toBe('EVIDENCE_1')
    })

    it('adds the card to the selection set for single-zone violations (no fields)', () => {
        state().selectedViolationId = 'VIOLATION_SINGLE'
        reporting.handleEvidenceTap('EVIDENCE_5')
        // No field pairing for single-zone; the tap just collects the card.
        expect(state().selectedEvidenceIds.has('EVIDENCE_5')).toBe(true)
        expect(reporting.getTapSelectedEvidenceId()).toBeNull()
    })

    it('clears any in-progress tap selection on a step transition', () => {
        reporting.handleEvidenceTap('EVIDENCE_1')
        reporting.handleFieldTap(0) // places EVIDENCE_1, but pick another to leave state dirty
        reporting.handleEvidenceTap('EVIDENCE_2')
        expect(reporting.getTapSelectedEvidenceId()).toBe('EVIDENCE_2')

        reporting.setReportingStep(1)
        expect(reporting.getTapSelectedEvidenceId()).toBeNull()
        expect(reporting.getTapTargetFieldIndex()).toBeNull()
    })
})

describe('InvestigationScreenReporting - Tap-to-place DOM wiring', () => {
    let reporting: InvestigationScreenReporting
    let element: HTMLElement
    let onUpdate: any

    const fieldViolation: ViolationType = {
        id: 'V',
        title: 'V',
        description: 'd',
        fields: [
            { label: 'Claim', description: '' },
            { label: 'Actual', description: '' },
        ],
        acceptableFieldEvidenceSets: [],
    }

    beforeEach(() => {
        element = document.createElement('div')
        onUpdate = vi.fn()
        vi.spyOn(InvestigationDataLoader, 'getInstance').mockReturnValue({
            getFeedbackTemplates: vi.fn(),
            getViolationDefinition: vi.fn(),
        } as any)
        reporting = new InvestigationScreenReporting(
            element,
            vi.fn(() => []),
            vi.fn(() => [fieldViolation]),
            vi.fn(() => 'CAT'),
            vi.fn((t) => t),
            vi.fn(),
            vi.fn(),
            onUpdate
        )
        ;(reporting as any).state.selectedViolationId = 'V'
        ;(reporting as any).state.reportingStep = 2
    })

    it('setupDropZone wires a click on a field slot to onFieldTap', () => {
        element.innerHTML = `<div class="report-evidence-drop-zone" data-field-index="1" id="z1"></div>`
        const onFieldTap = vi.fn()
        reporting.setupDropZone(vi.fn(), onFieldTap)
        element.querySelector('#z1')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(onFieldTap).toHaveBeenCalledWith(1)
    })

    it('a click on the remove button inside a slot does not trigger a field tap', () => {
        element.innerHTML = `<div class="report-evidence-drop-zone" data-field-index="0" id="z0"><button class="remove-evidence-btn" id="rm">x</button></div>`
        const onFieldTap = vi.fn()
        reporting.setupDropZone(vi.fn(), onFieldTap)
        element.querySelector('#rm')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(onFieldTap).not.toHaveBeenCalled()
    })

    // Regression guard: the modal-path attach must wire field tap too, or a
    // render() at step 2 would re-clone the live drop zones without it.
    it('attachReportModalListeners wires field tap at step 2', () => {
        element.innerHTML = `
            <div id="report-modal">
                <div id="report-modal-body">
                    <div class="report-evidence-drop-zone" data-field-index="0" id="z0"></div>
                </div>
            </div>`
        const noop = () => { }
        reporting.attachReportModalListeners(noop, noop, noop, noop, noop)
        element.querySelector('#z0')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(reporting.getTapTargetFieldIndex()).toBe(0)
        expect(onUpdate).toHaveBeenCalled()
    })

    it('lights up empty slots as tap-ready while a card is picked up', () => {
        ;(reporting as any).state.tapSelectedEvidenceId = 'E1'
        const html = reporting.renderReportModalBody()
        expect(html).toContain('tap-ready')
        expect(html).toContain('Now tap a slot')
    })
})
