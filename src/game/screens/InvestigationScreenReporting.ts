import { Evidence, ViolationType, InvestigationDataLoader } from '../services/InvestigationDataLoader'
import { SubmissionLogger, CorrectnessType } from '../utils/SubmissionLogger'

export interface FoundViolationData {
    violationId: string
    violationIndex: number
    feedback: string | undefined
    topic: string | undefined
}

export interface SubmissionHistoryEntry {
    violationId: string
    violationTitle: string
    evidenceIds: string[]
    evidenceByField: Array<[number, string]>
    isHit: boolean
    isDuplicate: boolean
    attemptNumber: number
}

export interface ReportingState {
    isReportingMode: boolean
    reportingStep: 1 | 2 | 3
    selectedViolationId: string | null
    selectedEvidenceIds: Set<string>
    selectedEvidenceByField: Map<number, string>
    lastReportResult: boolean
    matchedFeedback: string | null
    isDuplicateSubmission: boolean
    reportAttempts: number
    foundViolations: Set<string>
    foundViolationInstances: Set<string>
    foundViolationData: Map<string, FoundViolationData>
    submissionHistory: SubmissionHistoryEntry[]
    disableSubmit: boolean
    // Tap-to-place fallback for touch devices (drag-and-drop doesn't fire on
    // touchscreens): the picked-up evidence card, and/or a field awaiting one.
    // At most one is non-null at a time.
    tapSelectedEvidenceId: string | null
    tapTargetFieldIndex: number | null
}

type ViolationInstance = {
    violationId: string
    evidenceArray: string[]
    violationIndex?: number
    feedback?: string
    topic?: string
}

type ReportOutcome =
    | { type: 'correct'; violation: ViolationInstance }
    | { type: 'near_match'; violation: ViolationInstance; wrongFieldIndex: number }
    | { type: 'reasoning_misalignment'; violation: ViolationInstance }
    | { type: 'no_match'; suggestion: ViolationInstance }

export class InvestigationScreenReporting {
    private state: ReportingState = {
        isReportingMode: false,
        reportingStep: 1,
        selectedViolationId: null,
        selectedEvidenceIds: new Set(),
        selectedEvidenceByField: new Map(),
        lastReportResult: false,
        matchedFeedback: null,
        isDuplicateSubmission: false,
        reportAttempts: 0,
        foundViolations: new Set(),
        foundViolationInstances: new Set(),
        foundViolationData: new Map(),
        submissionHistory: [],
        disableSubmit: false,
        tapSelectedEvidenceId: null,
        tapTargetFieldIndex: null
    }

    private dataLoader: InvestigationDataLoader
    private caseId: string = ''

    constructor(
        private element: HTMLElement,
        private getEvidence: () => Evidence[],
        private getViolations: () => ViolationType[],
        private getCategory: (e: Evidence) => string,
        private escapeHtmlAttribute: (text: string) => string,
        private onRender: () => void,
        private onAttachEventListeners: () => void,
        private onUpdateReportStep2: () => void
    ) {
        this.dataLoader = InvestigationDataLoader.getInstance()
    }

    setCaseId(caseId: string): void {
        this.caseId = caseId
    }

    getState(): ReportingState {
        return this.state
    }

    setDisableSubmit(disable: boolean): void {
        this.state.disableSubmit = disable
    }

    reset(): void {
        this.state.isReportingMode = false
        this.state.reportingStep = 1
        this.state.selectedViolationId = null
        this.state.selectedEvidenceIds = new Set()
        this.state.selectedEvidenceByField = new Map()
        this.state.matchedFeedback = null
        this.state.isDuplicateSubmission = false
        this.state.tapSelectedEvidenceId = null
        this.state.tapTargetFieldIndex = null
        // Note: submissionHistory, reportAttempts, foundViolationData, foundViolations,
        // and foundViolationInstances are NOT cleared here - they persist across reporting sessions
        // They should only be cleared when loading a new case
    }

    handleReportViolation(): void {
        const violations = this.getViolations()
        if (violations.length === 0) {
            alert('No violation types configured for this case yet.')
            return
        }

        this.state.isReportingMode = true
        this.state.matchedFeedback = null
        this.state.isDuplicateSubmission = false
        this.state.reportingStep = 1
        this.state.selectedViolationId = null
        this.state.selectedEvidenceIds = new Set()
        this.state.selectedEvidenceByField = new Map()
        this.state.tapSelectedEvidenceId = null
        this.state.tapTargetFieldIndex = null

        this.onRender()
        this.onAttachEventListeners()
    }

    renderReportingInterface(): string {
        return `
            <div class="reporting-interface">
                <button class="reporting-close-btn" id="reporting-close-btn" aria-label="Close">&times;</button>
                <div class="reporting-content" id="reporting-content">
                    ${this.renderReportModalBody()}
                </div>
                <div class="reporting-actions">
                    <button id="report-back-btn" class="btn-secondary" style="display:${this.state.reportingStep === 2 ? 'inline-block' : 'none'}">Back</button>
                    <button id="report-submit-btn" class="btn-primary" style="display:${this.state.reportingStep === 2 ? 'inline-block' : 'none'}" ${(this.state.reportingStep === 2 && !this.areAllFieldsFilled()) || this.state.disableSubmit ? 'disabled' : ''}>Submit</button>
                </div>
            </div>
        `
    }

    renderReportModalBody(): string {
        const violations = this.getViolations()
        if (this.state.reportingStep === 1) {
            return `
                <div class="report-step">
                    <p>Select a violation type:</p>
                    <div class="report-violations" id="report-violations">
                        ${violations.map(v => `
                            <button type="button" class="violation-btn ${this.state.selectedViolationId === v.id ? 'selected' : ''}" data-violation-id="${v.id}">
                                <div class="violation-btn-title">${v.title}</div>
                                <div class="violation-btn-desc">${v.description}</div>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `
        }

        if (this.state.reportingStep === 3) {
            return this.renderReportResult()
        }

        const pickedViolation = this.getViolations().find(v => v.id === this.state.selectedViolationId || '')
        const pickedTitle = pickedViolation ? pickedViolation.title : 'this violation'
        const evidence = this.getEvidence()

        if (pickedViolation?.fields && pickedViolation.fields.length > 0) {
            const hasPickedCard = this.state.tapSelectedEvidenceId !== null
            return `
                <div class="report-step">
                    <p>Select evidence to support: <strong>${pickedTitle}</strong></p>
                    <p class="report-tap-hint">${hasPickedCard ? 'Now tap a slot below to place the selected card.' : 'Tap a card in the evidence chest, then tap a slot — or drag a card into a slot.'}</p>
                    <div class="report-structured-fields">
                        ${pickedViolation.fields.map((field, index) => {
                const evidenceId = this.state.selectedEvidenceByField.get(index)
                const ev = evidenceId ? evidence.find(e => e.id === evidenceId) : null
                const isTapTarget = this.state.tapTargetFieldIndex === index
                // An empty slot lights up as a drop target while a card is picked.
                const isTapReady = hasPickedCard && !ev
                return `
                                <div class="report-field-container">
                                    <div class="report-field-header">
                                        <label class="report-field-label">${field.label}</label>
                                        ${field.description ? `<div class="report-field-description">${field.description}</div>` : ''}
                                    </div>
                                    <div class="report-evidence-drop-zone ${ev ? 'occupied' : ''} ${isTapTarget ? 'tap-target' : ''} ${isTapReady ? 'tap-ready' : ''}"
                                         data-field-index="${index}"
                                         id="report-evidence-drop-zone-${index}">
                                        ${ev ? `
                                            <div class="dropped-evidence-item" data-evidence-id="${ev.id}">
                                                <div class="dropped-evidence-content">
                                                    <div class="dropped-evidence-title">${ev.title}</div>
                                                    <div class="dropped-evidence-footer">
                                                        <span class="dropped-evidence-key">${ev.key}</span>
                                                        <span class="dropped-evidence-category">${this.getCategory(ev)}</span>
                                                </div>
                                                </div>
                                                <button class="remove-evidence-btn" data-field-index="${index}" data-evidence-id="${ev.id}" aria-label="Remove">×</button>
                                            </div>
                                        ` : `
                                            <div class="drop-zone-placeholder">${isTapReady ? 'Tap to place here' : isTapTarget ? 'Tap an evidence card to place it here' : 'Tap or drag an evidence card here'}</div>
                                        `}
                                    </div>
                                </div>
                            `
            }).join('')}
                    </div>
                </div>
            `
        }

        return `
            <div class="report-step">
                <p>Drag and drop evidence from the evidence chest below that supports: <strong>${pickedTitle}</strong></p>
                <div class="report-evidence-drop-zone" id="report-evidence-drop-zone">
                    ${this.state.selectedEvidenceIds.size === 0 ?
                '<div class="drop-zone-placeholder">Drag evidence here from the evidence chest</div>' :
                Array.from(this.state.selectedEvidenceIds).map(evidenceId => {
                    const ev = evidence.find(e => e.id === evidenceId)
                    if (!ev) return ''
                    return `
                                <div class="dropped-evidence-item" data-evidence-id="${ev.id}">
                                    <div class="dropped-evidence-header">
                                        <div class="dropped-evidence-title">${ev.title}</div>
                                    </div>
                                    <div class="dropped-evidence-badge">${this.getCategory(ev)}</div>
                                </div>
                            `
                }).join('')
            }
                </div>
            </div>
        `
    }

    renderReportResult(): string {
        const isSuccess = this.state.lastReportResult

        let emoji: string
        let title: string
        let feedback: string

        if (this.state.isDuplicateSubmission) {
            emoji = '⚠️'
            title = 'Already Found'
            feedback = 'This violation has already been reported. You cannot submit the same violation instance twice.'
        } else if (isSuccess) {
            emoji = '🎉'
            title = 'Congratulations!'
            if (this.state.matchedFeedback) {
                feedback = this.state.matchedFeedback
            } else {
                feedback = 'Your report is correct.'
            }
        } else {
            emoji = '❌'
            title = 'Incorrect'
            feedback = this.state.matchedFeedback || 'Your report didn\'t match the required evidence pattern. Review the evidence and try again.'
        }

        return `
            <div class="report-result-container">
                <div class="report-result-content">
                    <div class="report-result-emoji">${emoji}</div>
                    <div class="report-result-title">${title}</div>
                    <div class="report-result-feedback" data-feedback-text="${this.escapeHtmlAttribute(feedback)}"></div>
                </div>
            </div>
        `
    }

    cancelReporting(): void {
        this.reset()
        this.onRender()
        this.onAttachEventListeners()
    }

    selectViolation(id: string): void {
        if (this.state.selectedViolationId === id) {
            this.state.selectedViolationId = null
        } else {
            this.state.selectedViolationId = id
        }
    }

    setReportingStep(step: 1 | 2 | 3): void {
        this.state.reportingStep = step
        // Any step transition abandons an in-progress tap selection.
        this.clearTapSelection()
        if (step === 2) {
            this.updateSubmitButtonState()
        }
    }

    getTapSelectedEvidenceId(): string | null {
        return this.state.tapSelectedEvidenceId
    }

    getTapTargetFieldIndex(): number | null {
        return this.state.tapTargetFieldIndex
    }

    private clearTapSelection(): void {
        this.state.tapSelectedEvidenceId = null
        this.state.tapTargetFieldIndex = null
    }

    /**
     * Tap fallback for placing evidence without dragging. Pairs a tapped card
     * with a tapped field in either order; tapping the already-picked card again
     * releases it.
     */
    handleEvidenceTap(evidenceId: string): void {
        const violation = this.getViolations().find(v => v.id === this.state.selectedViolationId)
        const hasFields = !!(violation?.fields && violation.fields.length > 0)

        if (!hasFields) {
            // Single drop-zone violations have no slots to pair with — a tap just
            // adds the card, mirroring a drop.
            this.addEvidenceToSelection(evidenceId)
            return
        }

        if (this.state.tapTargetFieldIndex !== null) {
            // A slot is already waiting → fill it.
            this.addEvidenceToField(this.state.tapTargetFieldIndex, evidenceId)
            this.clearTapSelection()
            return
        }

        // Otherwise pick up this card (or release it if tapped again).
        this.state.tapSelectedEvidenceId =
            this.state.tapSelectedEvidenceId === evidenceId ? null : evidenceId
    }

    handleFieldTap(fieldIndex: number): void {
        if (this.state.tapSelectedEvidenceId !== null) {
            // A card is already picked up → drop it into this slot.
            this.addEvidenceToField(fieldIndex, this.state.tapSelectedEvidenceId)
            this.clearTapSelection()
            return
        }

        // Otherwise mark this slot as the target (or unmark it if tapped again).
        this.state.tapTargetFieldIndex =
            this.state.tapTargetFieldIndex === fieldIndex ? null : fieldIndex
    }

    addEvidenceToField(fieldIndex: number, evidenceId: string): void {
        this.state.selectedEvidenceByField.forEach((id, idx) => {
            if (id === evidenceId && idx !== fieldIndex) {
                this.state.selectedEvidenceByField.delete(idx)
            }
        })
        this.state.selectedEvidenceByField.set(fieldIndex, evidenceId)
        this.updateSubmitButtonState()
    }

    removeEvidenceFromField(fieldIndex: number): void {
        this.state.selectedEvidenceByField.delete(fieldIndex)
        this.updateSubmitButtonState()
    }

    addEvidenceToSelection(evidenceId: string): void {
        this.state.selectedEvidenceIds.add(evidenceId)
    }

    clearEvidenceSelection(): void {
        this.state.selectedEvidenceIds = new Set()
        this.state.selectedEvidenceByField = new Map()
        this.state.selectedViolationId = null
    }

    areAllFieldsFilled(): boolean {
        if (!this.state.selectedViolationId) {
            return false
        }

        const violation = this.getViolations().find(v => v.id === this.state.selectedViolationId)
        if (!violation || !violation.fields || violation.fields.length === 0) {
            return false
        }

        return violation.fields.every((_, index) => {
            return this.state.selectedEvidenceByField.has(index)
        })
    }

    updateSubmitButtonState(): void {
        const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null
        if (submitBtn) {
            submitBtn.disabled = !this.areAllFieldsFilled() || this.state.disableSubmit
        }
    }

    private normalizeKey(s: string): string {
        return s.trim().toLowerCase().replace(/\s+/g, '_')
    }

    private buildAcceptableViolationSet(): ViolationInstance[] {
        const violations = this.getViolations()
        const acceptableViolations: ViolationInstance[] = []

        violations.forEach(violation => {
            if (!violation.fields || violation.fields.length === 0) return
            if (!violation.acceptableFieldEvidenceSets) return

            const normalizeKey = this.normalizeKey
            const fields = violation.fields

            violation.acceptableFieldEvidenceSets.forEach((setObj, index) => {
                const evidenceArray: string[] = []
                fields.forEach((field) => {
                    const fieldKey = normalizeKey(field.label)
                    const evidenceId = setObj[fieldKey]
                    if (evidenceId) {
                        evidenceArray.push(evidenceId)
                    }
                })

                if (evidenceArray.length === fields.length) {
                    acceptableViolations.push({
                        violationId: violation.id,
                        evidenceArray,
                        violationIndex: index,
                        feedback: (setObj as any).correctReportFeedback || (setObj as any).feedback,
                        topic: (setObj as any).topic
                    })
                }
            })
        })

        return acceptableViolations
    }

    private buildIdentifiedViolationSet(): Set<string> {
        const identified = new Set<string>()

        this.state.foundViolationInstances.forEach(instanceKey => {
            const [violationId, indexStr] = instanceKey.split(':')
            const index = parseInt(indexStr, 10)

            const violation = this.getViolations().find(v => v.id === violationId)
            if (!violation || !violation.fields || !violation.acceptableFieldEvidenceSets) return

            const setObj = violation.acceptableFieldEvidenceSets[index]
            if (!setObj) return

            const normalizeKey = this.normalizeKey
            const evidenceArray: string[] = []
            violation.fields.forEach((field) => {
                const fieldKey = normalizeKey(field.label)
                const evidenceId = setObj[fieldKey]
                if (evidenceId) {
                    evidenceArray.push(evidenceId)
                }
            })

            if (evidenceArray.length === violation.fields.length) {
                const key = this.violationInstanceKey(violationId, evidenceArray)
                identified.add(key)
            }
        })

        return identified
    }

    private violationInstanceKey(violationId: string, evidenceArray: string[]): string {
        return `${violationId}:${evidenceArray.join(',')}`
    }

    private violationsEqual(v1: ViolationInstance, v2: ViolationInstance): boolean {
        if (v1.violationId !== v2.violationId) return false
        if (v1.evidenceArray.length !== v2.evidenceArray.length) return false
        return v1.evidenceArray.every((id, idx) => id === v2.evidenceArray[idx])
    }

    private countOrderedDifferences(arr1: string[], arr2: string[]): number {
        if (arr1.length !== arr2.length) return Math.max(arr1.length, arr2.length)
        let differences = 0
        for (let i = 0; i < arr1.length; i++) {
            if (arr1[i] !== arr2[i]) differences++
        }
        return differences
    }

    private evidenceSetsEqual(arr1: string[], arr2: string[]): boolean {
        if (arr1.length !== arr2.length) return false
        const set1 = new Set(arr1)
        const set2 = new Set(arr2)
        if (set1.size !== set2.size) return false
        return Array.from(set1).every(id => set2.has(id))
    }

    private evaluateSubmission(
        submitted: ViolationInstance,
        unfoundViolations: ViolationInstance[]
    ): ReportOutcome {
        // Category 1: Correct
        for (const unfound of unfoundViolations) {
            if (this.violationsEqual(submitted, unfound)) {
                return { type: 'correct', violation: unfound }
            }
        }

        // Category 2: Near match
        for (const unfound of unfoundViolations) {
            if (submitted.violationId === unfound.violationId) {
                const differences = this.countOrderedDifferences(submitted.evidenceArray, unfound.evidenceArray)
                if (differences === 1) {
                    let wrongFieldIndex = -1
                    for (let i = 0; i < submitted.evidenceArray.length; i++) {
                        if (submitted.evidenceArray[i] !== unfound.evidenceArray[i]) {
                            wrongFieldIndex = i
                            break
                        }
                    }
                    if (wrongFieldIndex >= 0) {
                        return { type: 'near_match', violation: unfound, wrongFieldIndex }
                    }
                }
            }
        }

        // Category 3: Reasoning misalignment
        for (const unfound of unfoundViolations) {
            if (this.evidenceSetsEqual(submitted.evidenceArray, unfound.evidenceArray)) {
                return { type: 'reasoning_misalignment', violation: unfound }
            }
        }

        // Category 4: No match
        if (unfoundViolations.length > 0) {
            const randomIndex = Math.floor(Math.random() * unfoundViolations.length)
            return { type: 'no_match', suggestion: unfoundViolations[randomIndex] }
        }

        const fallback: ViolationInstance = {
            violationId: '',
            evidenceArray: []
        }
        return { type: 'no_match', suggestion: fallback }
    }

    private generateFeedbackForOutcome(
        outcome: ReportOutcome,
        submittedViolation: ViolationType
    ): string {
        const feedbackTemplates = this.dataLoader.getFeedbackTemplates()
        if (!feedbackTemplates) {
            return 'Your report didn\'t match the required evidence pattern. Review the evidence and try again.'
        }

        if (outcome.type === 'correct') {
            return outcome.violation.feedback || 'Your report is correct.'
        }

        if (outcome.type === 'near_match') {
            const violationTemplates = feedbackTemplates[submittedViolation.id] as any
            const violationDefinition = this.dataLoader.getViolationDefinition(submittedViolation.id)
            const violationTitle = violationDefinition?.title || 'this violation'
            const topic = outcome.violation.topic || 'this practice'

            // Try field-specific template under near_match for the single wrong field
            const fields = violationDefinition?.fields || []
            const wrongFieldLabel = fields[outcome.wrongFieldIndex]?.label || ''
            const wrongFieldKey = this.normalizeKey(wrongFieldLabel)
            const nearMatchTemplates = violationTemplates?.near_match
            const fieldSpecific =
                nearMatchTemplates?.byField?.[wrongFieldKey]?.message
                || nearMatchTemplates?.[wrongFieldKey]?.message

            if (fieldSpecific) {
                const filled = fieldSpecific
                    .replace(/{topic}/g, topic)
                    .replace(/{fieldLabel}/g, wrongFieldLabel.toLowerCase())
                return `So close! You've correctly identified that there's a ${violationTitle.toLowerCase()} violation here. ${filled}`
            }

            return `So close! You've correctly identified that there's a ${violationTitle.toLowerCase()} violation here.`
        }

        if (outcome.type === 'reasoning_misalignment') {
            return 'You\'ve got the pieces. You\'ve collected the right clues, but some roles don\'t fit. Rethink about how the evidences connect to each other.'
        }

        if (outcome.type === 'no_match') {
            if (outcome.suggestion.violationId) {
                const suggestedViolationDef = this.dataLoader.getViolationDefinition(outcome.suggestion.violationId)
                const violationTemplates = feedbackTemplates[outcome.suggestion.violationId] as any

                if (suggestedViolationDef?.fields && suggestedViolationDef.fields.length > 0 && violationTemplates?.no_match) {
                    const topic = outcome.suggestion.topic || 'this area'
                    const template = violationTemplates.no_match

                    if (template?.messageTemplate) {
                        return template.messageTemplate.replace(/{topic}/g, topic)
                    }
                }
            }

            const violationTemplates = feedbackTemplates[submittedViolation.id] as any
            if (violationTemplates?.no_match) {
                const template = violationTemplates.no_match
                if (template?.messageTemplate) {
                    return template.messageTemplate.replace(/{topic}/g, 'this area')
                }
                if (template?.message) {
                    return template.message
                }
            }
        }

        return 'Your report didn\'t match the required evidence pattern. Review the evidence and try again.'
    }

    submitReport(): { success: boolean; matchedIndex: number | null } {
        if (!this.state.selectedViolationId) {
            return { success: false, matchedIndex: null }
        }

        const violation = this.getViolations().find(v => v.id === this.state.selectedViolationId)
        if (!violation || !violation.fields || violation.fields.length === 0) {
            return { success: false, matchedIndex: null }
        }

        const allFieldsFilled = violation.fields.every((_, index) => {
            return this.state.selectedEvidenceByField.has(index)
        })

        if (!allFieldsFilled) {
            return { success: false, matchedIndex: null }
        }

        const submittedEvidenceArray: string[] = []
        for (let i = 0; i < violation.fields.length; i++) {
            const evidenceId = this.state.selectedEvidenceByField.get(i)
            if (evidenceId) {
                submittedEvidenceArray.push(evidenceId)
            }
        }

        if (submittedEvidenceArray.length !== violation.fields.length) {
            return { success: false, matchedIndex: null }
        }

        const submittedViolation: ViolationInstance = {
            violationId: violation.id,
            evidenceArray: submittedEvidenceArray
        }

        const acceptableViolations = this.buildAcceptableViolationSet()
        const identifiedKeys = this.buildIdentifiedViolationSet()

        const submittedKey = this.violationInstanceKey(submittedViolation.violationId, submittedViolation.evidenceArray)
        if (identifiedKeys.has(submittedKey)) {
            this.state.reportAttempts += 1
            this.state.isDuplicateSubmission = true
            this.state.matchedFeedback = null

            // Record submission history
            this.state.submissionHistory.push({
                violationId: violation.id,
                violationTitle: violation.title,
                evidenceIds: submittedEvidenceArray,
                evidenceByField: Array.from(this.state.selectedEvidenceByField.entries()),
                isHit: false,
                isDuplicate: true,
                attemptNumber: this.state.reportAttempts
            })

            // Log to database
            SubmissionLogger.logSubmission({
                case_id: this.caseId,
                correctness: 'duplicate',
                attempt_number: this.state.reportAttempts,
                violation_id: violation.id,
                violation_title: violation.title,
                evidence_ids: submittedEvidenceArray
            }).catch(err => console.error('Failed to log submission:', err))

            return { success: false, matchedIndex: null }
        }

        const unfoundViolations = acceptableViolations.filter(v => {
            const key = this.violationInstanceKey(v.violationId, v.evidenceArray)
            return !identifiedKeys.has(key)
        })

        const outcome = this.evaluateSubmission(submittedViolation, unfoundViolations)

        this.state.reportAttempts += 1

        if (outcome.type === 'correct') {
            const matchedViolation = outcome.violation
            const instanceKey = `${matchedViolation.violationId}:${matchedViolation.violationIndex}`

            this.state.isDuplicateSubmission = false
            this.state.foundViolations.add(matchedViolation.violationId)
            this.state.foundViolationInstances.add(instanceKey)
            this.state.matchedFeedback = this.generateFeedbackForOutcome(outcome, violation)

            // Store violation data for final report
            this.state.foundViolationData.set(instanceKey, {
                violationId: matchedViolation.violationId,
                violationIndex: matchedViolation.violationIndex !== undefined ? matchedViolation.violationIndex : -1,
                feedback: matchedViolation.feedback,
                topic: matchedViolation.topic
            })

            // Record submission history
            this.state.submissionHistory.push({
                violationId: violation.id,
                violationTitle: violation.title,
                evidenceIds: submittedEvidenceArray,
                evidenceByField: Array.from(this.state.selectedEvidenceByField.entries()),
                isHit: true,
                isDuplicate: false,
                attemptNumber: this.state.reportAttempts
            })

            // Log to database
            SubmissionLogger.logSubmission({
                case_id: this.caseId,
                correctness: 'correct',
                attempt_number: this.state.reportAttempts,
                violation_id: violation.id,
                violation_title: violation.title,
                evidence_ids: submittedEvidenceArray
            }).catch(err => console.error('Failed to log submission:', err))

            return { success: true, matchedIndex: matchedViolation.violationIndex !== undefined ? matchedViolation.violationIndex : null }
        }

        this.state.isDuplicateSubmission = false
        this.state.matchedFeedback = this.generateFeedbackForOutcome(outcome, violation)

        // Record submission history for failed attempts
        this.state.submissionHistory.push({
            violationId: violation.id,
            violationTitle: violation.title,
            evidenceIds: submittedEvidenceArray,
            evidenceByField: Array.from(this.state.selectedEvidenceByField.entries()),
            isHit: false,
            isDuplicate: false,
            attemptNumber: this.state.reportAttempts
        })

        // Log to database
        const correctness: CorrectnessType = outcome.type as CorrectnessType
        SubmissionLogger.logSubmission({
            case_id: this.caseId,
            correctness: correctness,
            attempt_number: this.state.reportAttempts,
            violation_id: violation.id,
            violation_title: violation.title,
            evidence_ids: submittedEvidenceArray
        }).catch(err => console.error('Failed to log submission:', err))

        return { success: false, matchedIndex: null }
    }

    showReportResult(isSuccess: boolean): void {
        this.state.lastReportResult = isSuccess
        this.state.reportingStep = 3
        this.state.isReportingMode = true
    }


    updateViolationCounter(): void {
        const total = this.getViolations().reduce((sum, v) => {
            const fieldSets = v.acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            const setsCount = fieldSets && fieldSets.length > 0 ? fieldSets.length : 0
            return sum + setsCount
        }, 0)
        const foundCount = this.state.foundViolationInstances.size
        const progressFill = this.element.querySelector('.violation-progress-fill') as HTMLElement | null
        const progressTexts = this.element.querySelectorAll('.violation-progress-text')

        if (progressFill && total > 0) {
            progressFill.style.width = `${(foundCount / total) * 100}%`
        }

        if (progressTexts.length >= 3 && total > 0) {
            progressTexts[0].textContent = `${foundCount}/${total} violations`
            progressTexts[2].textContent = `${this.state.reportAttempts} attempts`
        }
    }

    areAllViolationsFound(): boolean {
        const total = this.getViolations().reduce((sum, v) => {
            const fieldSets = v.acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            const setsCount = fieldSets && fieldSets.length > 0 ? fieldSets.length : 0
            return sum + setsCount
        }, 0)
        const foundCount = this.state.foundViolationInstances.size
        return total > 0 && foundCount >= total
    }

    getFoundViolationsByType(): Map<string, FoundViolationData[]> {
        const grouped = new Map<string, FoundViolationData[]>()
        const violations = this.getViolations()

        this.state.foundViolationData.forEach((data) => {
            const violation = violations.find(v => v.id === data.violationId)
            if (violation) {
                if (!grouped.has(violation.id)) {
                    grouped.set(violation.id, [])
                }
                grouped.get(violation.id)!.push(data)
            }
        })

        return grouped
    }

    getTotalViolations(): number {
        return this.getViolations().reduce((sum, v) => {
            const fieldSets = v.acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            const setsCount = fieldSets && fieldSets.length > 0 ? fieldSets.length : 0
            return sum + setsCount
        }, 0)
    }

    getSubmissionHistory(): SubmissionHistoryEntry[] {
        return [...this.state.submissionHistory]
    }

    setupDropZone(
        onEvidenceDropped: (fieldIndex: number | null, evidenceId: string) => void,
        onFieldTap?: (fieldIndex: number) => void
    ): void {
        const structuredDropZones = this.element.querySelectorAll('.report-evidence-drop-zone[data-field-index]')
        if (structuredDropZones.length > 0) {
            structuredDropZones.forEach((dropZone) => {
                const zone = dropZone as HTMLElement
                const fieldIndex = parseInt(zone.getAttribute('data-field-index') || '-1', 10)
                if (fieldIndex < 0) return

                const newDropZone = zone.cloneNode(true) as HTMLElement
                zone.parentNode?.replaceChild(newDropZone, zone)

                // Tap fallback: tapping the slot (but not its remove button) targets
                // it or drops the picked-up card. Cloning above keeps this listener
                // from stacking across re-renders.
                if (onFieldTap) {
                    newDropZone.addEventListener('click', (e) => {
                        if ((e.target as HTMLElement).closest('.remove-evidence-btn')) return
                        onFieldTap(fieldIndex)
                    })
                }

                newDropZone.addEventListener('dragover', (e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    const dragEvent = e as DragEvent
                    dragEvent.dataTransfer!.dropEffect = 'copy'
                    newDropZone.classList.add('drag-over')
                })

                newDropZone.addEventListener('dragleave', (e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    newDropZone.classList.remove('drag-over')
                })

                newDropZone.addEventListener('drop', (e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    newDropZone.classList.remove('drag-over')

                    const dragEvent = e as DragEvent
                    const evidenceId = dragEvent.dataTransfer!.getData('text/plain')

                    if (evidenceId) {
                        onEvidenceDropped(fieldIndex, evidenceId)
                    }
                })
            })
            return
        }

        const dropZone = this.element.querySelector('#report-evidence-drop-zone') as HTMLElement | null
        if (!dropZone) return

        const newDropZone = dropZone.cloneNode(true) as HTMLElement
        dropZone.parentNode?.replaceChild(newDropZone, dropZone)

        newDropZone.addEventListener('dragover', (e) => {
            e.preventDefault()
            e.stopPropagation()
            const dragEvent = e as DragEvent
            dragEvent.dataTransfer!.dropEffect = 'copy'
            newDropZone.classList.add('drag-over')
        })

        newDropZone.addEventListener('dragleave', (e) => {
            e.preventDefault()
            e.stopPropagation()
            newDropZone.classList.remove('drag-over')
        })

        newDropZone.addEventListener('drop', (e) => {
            e.preventDefault()
            e.stopPropagation()
            newDropZone.classList.remove('drag-over')

            const dragEvent = e as DragEvent
            const evidenceId = dragEvent.dataTransfer!.getData('text/plain')

            if (evidenceId) {
                onEvidenceDropped(null, evidenceId)
            }
        })
    }

    attachReportingInterfaceListeners(
        onClose: () => void,
        onNext: () => void,
        onBack: () => void,
        onSubmit: () => void,
        onRemoveEvidence: (fieldIndex: number) => void
    ): void {
        const closeBtn = this.element.querySelector('#reporting-close-btn') as HTMLElement | null
        if (closeBtn) {
            const newCloseBtn = closeBtn.cloneNode(true) as HTMLElement
            closeBtn.parentNode?.replaceChild(newCloseBtn, closeBtn)
            newCloseBtn.addEventListener('click', onClose)
        }

        if (!this.state.isReportingMode) return

        const backBtn = this.element.querySelector('#report-back-btn') as HTMLButtonElement | null
        const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null

        if (backBtn) {
            const newBackBtn = backBtn.cloneNode(true) as HTMLButtonElement
            backBtn.parentNode?.replaceChild(newBackBtn, backBtn)
        }
        if (submitBtn) {
            const newSubmitBtn = submitBtn.cloneNode(true) as HTMLButtonElement
            submitBtn.parentNode?.replaceChild(newSubmitBtn, submitBtn)
        }

        const freshBackBtn = this.element.querySelector('#report-back-btn') as HTMLButtonElement | null
        const freshSubmitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null

        // Find violation buttons within the reporting content
        const reportingContentContainer = this.element.querySelector('#reporting-content')
        const violationButtons = reportingContentContainer ? reportingContentContainer.querySelectorAll('[data-violation-id]') : this.element.querySelectorAll('[data-violation-id]')

        violationButtons.forEach(btn => {
            const newBtn = btn.cloneNode(true) as HTMLElement
            btn.parentNode?.replaceChild(newBtn, btn)
            newBtn.addEventListener('click', (e) => {
                e.preventDefault()
                e.stopPropagation()
                const button = e.currentTarget as HTMLElement
                const id = button.getAttribute('data-violation-id')
                if (id && this.state.reportingStep === 1) {
                    // Always select the violation (don't toggle)
                    this.state.selectedViolationId = id
                    // Update button visual state - query again to get the new buttons
                    const content = this.element.querySelector('#reporting-content')
                    const allButtons = content ? content.querySelectorAll('[data-violation-id]') : this.element.querySelectorAll('[data-violation-id]')
                    allButtons.forEach(b => {
                        const btnEl = b as HTMLElement
                        if (btnEl.getAttribute('data-violation-id') === id) {
                            btnEl.classList.add('selected')
                        } else {
                            btnEl.classList.remove('selected')
                        }
                    })
                    // Automatically advance to step 2 - onNext will handle UI updates
                    onNext()
                }
            })
        })

        freshBackBtn?.addEventListener('click', onBack)
        freshSubmitBtn?.addEventListener('click', onSubmit)

        const reportingContent = this.element.querySelector('#reporting-content') as HTMLElement | null
        reportingContent?.addEventListener('click', (ev) => {
            const target = ev.target as HTMLElement
            const removeBtn = target.closest('.remove-evidence-btn') as HTMLElement | null
            if (!removeBtn) return
            const fieldIndexAttr = removeBtn.getAttribute('data-field-index')
            const idx = fieldIndexAttr ? parseInt(fieldIndexAttr, 10) : -1
            if (idx >= 0) {
                onRemoveEvidence(idx)
            }
        })
    }

    attachReportModalListeners(
        onClose: () => void,
        onNext: () => void,
        onBack: () => void,
        onSubmit: () => void,
        onRemoveEvidence: (fieldIndex: number) => void
    ): void {
        const reportModal = this.element.querySelector('#report-modal') as HTMLElement | null
        if (!reportModal) return

        const close = () => {
            reportModal.classList.remove('active')
            if (this.state.reportingStep === 3) {
                // If on result step, reset everything
                this.state.reportingStep = 1
                this.state.selectedViolationId = null
                this.state.selectedEvidenceIds = new Set()
                this.state.selectedEvidenceByField = new Map()
            }
            onClose()
        }

        this.element.querySelector('#report-modal-close')?.addEventListener('click', close)

        const backBtn = this.element.querySelector('#report-back-btn') as HTMLButtonElement | null
        const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null

        backBtn?.addEventListener('click', onBack)
        submitBtn?.addEventListener('click', onSubmit)

        reportModal.addEventListener('click', (e) => {
            if (e.target === reportModal) {
                close()
            }
        })

        const reportBody = this.element.querySelector('#report-modal-body') as HTMLElement | null
        if (reportBody) {
            reportBody.addEventListener('click', (ev) => {
                const target = ev.target as HTMLElement
                const btn = target.closest('.violation-btn') as HTMLElement | null
                if (!btn) return
                ev.preventDefault()
                ev.stopPropagation()
                const id = btn.getAttribute('data-violation-id')
                if (!id || this.state.reportingStep !== 1) return
                // Always select the violation (don't toggle)
                this.state.selectedViolationId = id
                // Update button visual state
                reportBody.querySelectorAll('.violation-btn').forEach(b => {
                    const btnEl = b as HTMLElement
                    if (btnEl.getAttribute('data-violation-id') === id) {
                        btnEl.classList.add('selected')
                    } else {
                        btnEl.classList.remove('selected')
                    }
                })
                // Automatically advance to step 2 - onNext will handle UI updates
                onNext()
            })

            if (this.state.reportingStep === 2) {
                // Pass onFieldTap so this path stays symmetric with the live
                // overlay's setupDropZone. setupDropZone matches drop zones across
                // the whole element (including the live overlay's), so omitting
                // onFieldTap here would re-clone those zones without the field-tap
                // listener on any render() that runs at step 2.
                this.setupDropZone(
                    (fieldIndex, evidenceId) => {
                        if (fieldIndex !== null) {
                            this.addEvidenceToField(fieldIndex, evidenceId)
                        } else {
                            this.addEvidenceToSelection(evidenceId)
                        }
                        this.onUpdateReportStep2()
                    },
                    (fieldIndex) => {
                        this.handleFieldTap(fieldIndex)
                        this.onUpdateReportStep2()
                    }
                )
            }

            reportBody.addEventListener('click', (ev) => {
                const target = ev.target as HTMLElement
                const removeBtn = target.closest('.remove-evidence-btn') as HTMLElement | null
                if (!removeBtn) return
                const fieldIndex = removeBtn.getAttribute('data-field-index')
                const idx = fieldIndex ? parseInt(fieldIndex, 10) : -1
                if (idx >= 0) {
                    onRemoveEvidence(idx)
                }
            })
        }
    }

}


