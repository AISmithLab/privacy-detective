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
                        fieldDescription: 'data sharing',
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
                        fieldDescription: 'data sharing',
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
                        fieldDescription: 'data sharing',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    near_match: {
                        byField: {
                            claim: {
                                message: 'Rethink your Claim: what was promised about {fieldDescription} in the company\'s consumer-facing statements.',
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
                        fieldDescription: 'data sharing',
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
                        fieldDescription: 'data sharing',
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
                        fieldDescription: 'data sharing',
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
                        fieldDescription: 'health information disclosure',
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
                        fieldDescription: 'data sharing',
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
                        fieldDescription: 'data sharing',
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
                        fieldDescription: 'health information disclosure',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    no_match: {
                        messageTemplate: 'There\'s an unidentified gap between the company\'s claims and their actual practices. Review what they promised on {field} in their privacy policy or permission requests versus what actually happened.',
                    },
                },
                VIOLATION_HBNR: {
                    no_match: {
                        messageTemplate: 'There\'s an unidentified health information breach notification violation. Review what health information was disclosed regarding {field} and whether the company provided required notifications to users, the FTC, or media.',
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
            expect((reporting as any).state.matchedFeedback).toMatch(/(claim|unauthorized disclosure)/)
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
                        fieldDescription: 'data sharing',
                        correctReportFeedback: 'First violation found.',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        fieldDescription: 'location access',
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
                        fieldDescription: 'data sharing',
                    },
                    {
                        claim: 'CORRECT_CLAIM_2',
                        actual_behavior: 'CORRECT_BEHAVIOR_2',
                        fieldDescription: 'location access',
                    },
                ],
            }

            const feedbackTemplates = {
                VIOLATION_UNFAIR_OR_DECEPTIVE: {
                    near_match: {
                        byField: {
                            claim: {
                                message: 'Rethink your Claim: what was promised about {fieldDescription} in the company\'s consumer-facing statements.',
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
                        fieldDescription: 'data sharing',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        fieldDescription: 'location access',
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
                        fieldDescription: 'health information disclosure',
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
                        fieldDescription: 'data sharing',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        fieldDescription: 'location access',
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
                        fieldDescription: 'data sharing',
                        correctReportFeedback: 'This should not match.',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        fieldDescription: 'location access',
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
                        fieldDescription: 'data sharing',
                        correctReportFeedback: 'First violation.',
                    },
                    {
                        claim: 'EVIDENCE_3',
                        actual_behavior: 'EVIDENCE_4',
                        fieldDescription: 'location access',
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
                        fieldDescription: 'health information disclosure',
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
