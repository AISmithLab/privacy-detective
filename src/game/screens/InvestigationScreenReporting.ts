import { CaseData, Evidence } from '../services/InvestigationDataLoader'

export interface ReportingState {
    isReportingMode: boolean
    reportingStep: 1 | 2
    selectedViolationId: string | null
    selectedEvidenceIds: Set<string>
    selectedEvidenceByField: Map<number, string>
    isShowingResult: boolean
    lastReportResult: boolean
    matchedFeedback: string | null
    isDuplicateSubmission: boolean
    reportAttempts: number
    foundViolations: Set<string>
    foundViolationInstances: Set<string>
}

export class InvestigationScreenReporting {
    private state: ReportingState = {
        isReportingMode: false,
        reportingStep: 1,
        selectedViolationId: null,
        selectedEvidenceIds: new Set(),
        selectedEvidenceByField: new Map(),
        isShowingResult: false,
        lastReportResult: false,
        matchedFeedback: null,
        isDuplicateSubmission: false,
        reportAttempts: 0,
        foundViolations: new Set(),
        foundViolationInstances: new Set()
    }

    constructor(
        private element: HTMLElement,
        private caseData: CaseData | null,
        private getEvidence: () => Evidence[],
        private getCategory: (e: Evidence) => string,
        private escapeHtmlAttribute: (text: string) => string,
        private onRender: () => void,
        private onAttachEventListeners: () => void,
        private onUpdateViolationCounter: () => void,
        private onMaybeShowCongratulations: () => void,
        private onSetupDropZone: () => void,
        private onUpdateReportStep2: () => void
    ) {}

    getState(): ReportingState {
        return this.state
    }

    reset(): void {
        this.state.isReportingMode = false
        this.state.reportingStep = 1
        this.state.selectedViolationId = null
        this.state.selectedEvidenceIds = new Set()
        this.state.selectedEvidenceByField = new Map()
        this.state.isShowingResult = false
        this.state.matchedFeedback = null
        this.state.isDuplicateSubmission = false
    }

    handleReportViolation(): void {
        const evidence = this.getEvidence()
        if (evidence.length === 0) {
            const guidance = document.createElement('div')
            guidance.className = 'evidence-guidance-message'
            guidance.innerHTML = `
                <div class="guidance-content">
                    <div class="guidance-icon">ℹ️</div>
                    <div class="guidance-text">
                        <strong>No evidence collected yet</strong>
                        <p>Explore the investigation options above to gather evidence (privacy policy excerpts, logs, SDK behaviors, etc.) before reporting a violation.</p>
                    </div>
                    <button class="guidance-close">×</button>
                </div>
            `
            this.element.appendChild(guidance)

            setTimeout(() => {
                guidance.remove()
            }, 5000)

            guidance.querySelector('.guidance-close')?.addEventListener('click', () => {
                guidance.remove()
            })

            return
        }

        const violations = this.caseData?.violations || []
        if (violations.length === 0) {
            alert('No violation types configured for this case yet.')
            return
        }

        this.state.isReportingMode = true
        this.state.isShowingResult = false
        this.state.matchedFeedback = null
        this.state.isDuplicateSubmission = false
        this.state.reportingStep = 1
        this.state.selectedViolationId = null
        this.state.selectedEvidenceIds = new Set()
        this.state.selectedEvidenceByField = new Map()

        this.onRender()
        this.onAttachEventListeners()
    }

    renderReportingInterface(): string {
        return `
            <div class="reporting-interface">
                <div class="reporting-header">
                    <h1 class="reporting-title">Report Privacy Violation</h1>
                    <button class="reporting-close-btn" id="reporting-cancel-btn" aria-label="Close">&times;</button>
                </div>
                <div class="reporting-content" id="reporting-content">
                    ${this.renderReportModalBody()}
                </div>
                <div class="reporting-actions">
                    <button id="report-back-btn" class="btn-secondary" style="display:${this.state.reportingStep === 2 ? 'inline-block' : 'none'}">Back</button>
                    <button id="report-next-btn" class="btn-primary" style="display:${this.state.reportingStep === 1 ? 'inline-block' : 'none'}">Next</button>
                    <button id="report-submit-btn" class="btn-primary" style="display:${this.state.reportingStep === 2 ? 'inline-block' : 'none'}">Submit</button>
                </div>
            </div>
        `
    }

    renderReportModalBody(): string {
        const violations = this.caseData?.violations || []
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

        const pickedViolation = (this.caseData?.violations || []).find(v => v.id === this.state.selectedViolationId || '')
        const pickedTitle = pickedViolation ? pickedViolation.title : 'this violation'
        const evidence = this.getEvidence()

        if (pickedViolation?.fields && pickedViolation.fields.length > 0) {
            return `
                <div class="report-step">
                    <p>Drag and drop evidence from the evidence chest below to support: <strong>${pickedTitle}</strong></p>
                    <div class="report-structured-fields">
                        ${pickedViolation.fields.map((field, index) => {
                const evidenceId = this.state.selectedEvidenceByField.get(index)
                const ev = evidenceId ? evidence.find(e => e.id === evidenceId) : null
                return `
                                <div class="report-field-container">
                                    <div class="report-field-header">
                                        <label class="report-field-label">${field.label}</label>
                                        ${field.description ? `<div class="report-field-description">${field.description}</div>` : ''}
                                    </div>
                                    <div class="report-evidence-drop-zone ${ev ? 'occupied' : ''}" 
                                         data-field-index="${index}" 
                                         id="report-evidence-drop-zone-${index}">
                                        ${ev ? `
                                            <div class="dropped-evidence-item" data-evidence-id="${ev.id}">
                                                <div class="dropped-evidence-header">
                                                    <div class="dropped-evidence-title">${ev.title}</div>
                                                    <button class="remove-evidence-btn" data-field-index="${index}" data-evidence-id="${ev.id}" aria-label="Remove">×</button>
                                                </div>
                                                <div class="dropped-evidence-badge">${this.getCategory(ev)}</div>
                                            </div>
                                        ` : `
                                            <div class="drop-zone-placeholder">Drag one evidence here</div>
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
            feedback = 'Your report didn\'t match the required evidence pattern. Review the evidence and try again.'
        }

        return `
            <div class="report-result-container">
                <div class="report-result-header">
                    <h1 class="report-result-header-title">Report Result</h1>
                    <button class="reporting-close-btn" id="report-result-close-btn" aria-label="Close">&times;</button>
                </div>
                <div class="report-result-content">
                    <div class="report-result-emoji">${emoji}</div>
                    <div class="report-result-title">${title}</div>
                    <div class="report-result-feedback" data-feedback-text="${this.escapeHtmlAttribute(feedback)}"></div>
                </div>
                <div class="report-result-actions" id="report-result-actions" style="display: none;">
                    <button class="report-harm-btn" id="report-another-btn">Report Another Privacy Violation</button>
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

    setReportingStep(step: 1 | 2): void {
        this.state.reportingStep = step
    }

    addEvidenceToField(fieldIndex: number, evidenceId: string): void {
        this.state.selectedEvidenceByField.forEach((id, idx) => {
            if (id === evidenceId && idx !== fieldIndex) {
                this.state.selectedEvidenceByField.delete(idx)
            }
        })
        this.state.selectedEvidenceByField.set(fieldIndex, evidenceId)
    }

    removeEvidenceFromField(fieldIndex: number): void {
        this.state.selectedEvidenceByField.delete(fieldIndex)
    }

    addEvidenceToSelection(evidenceId: string): void {
        this.state.selectedEvidenceIds.add(evidenceId)
    }

    clearEvidenceSelection(): void {
        this.state.selectedEvidenceIds = new Set()
        this.state.selectedEvidenceByField = new Map()
    }

    submitReport(): { success: boolean; matchedIndex: number | null } {
        if (!this.state.selectedViolationId) {
            return { success: false, matchedIndex: null }
        }

        const violation = (this.caseData?.violations || []).find(v => v.id === this.state.selectedViolationId)
        if (!violation) {
            return { success: false, matchedIndex: null }
        }

        if (violation.fields && violation.fields.length > 0) {
            const allFieldsFilled = violation.fields.every((_, index) => {
                return this.state.selectedEvidenceByField.has(index)
            })

            if (!allFieldsFilled) {
                alert(`Please provide evidence for all required fields: ${violation.fields.map(f => f.label).join(', ')}`)
                return { success: false, matchedIndex: null }
            }

            const acceptableFieldSets = (violation as any).acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            if (!acceptableFieldSets || acceptableFieldSets.length === 0) {
                alert('No acceptable evidence sets configured for this violation.')
                return { success: false, matchedIndex: null }
            }

            const normalizeKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '_')
            const selectedByKey: Record<string, string> = {}
            const requiredKeys = new Set<string>()
            violation.fields.forEach((f, idx) => {
                const key = normalizeKey(f.label)
                requiredKeys.add(key)
                const val = this.state.selectedEvidenceByField.get(idx)
                if (val) selectedByKey[key] = val
            })

            let matchedIndex: number | null = null
            acceptableFieldSets.forEach((setObj, idx) => {
                if (matchedIndex !== null) return
                const evidenceEntries = Object.entries(setObj).filter(([k]) => normalizeKey(k) !== 'feedback')
                const acceptableKeys = new Set(evidenceEntries.map(([k]) => normalizeKey(k)))
                const hasAllFields = Array.from(requiredKeys).every(key => acceptableKeys.has(key))
                if (!hasAllFields) return

                const ok = evidenceEntries.every(([k, v]) => {
                    const key = normalizeKey(k)
                    return selectedByKey[key] === v
                })
                if (ok) matchedIndex = idx
            })

            this.state.reportAttempts += 1

            if (matchedIndex !== null) {
                const instanceKey = `${violation.id}:${matchedIndex}`
                if (this.state.foundViolationInstances.has(instanceKey)) {
                    this.state.isDuplicateSubmission = true
                    this.state.matchedFeedback = null
                } else {
                    this.state.isDuplicateSubmission = false
                    this.state.foundViolations.add(violation.id)
                    this.state.foundViolationInstances.add(instanceKey)
                    const matchedSet = acceptableFieldSets[matchedIndex]
                    const setFeedback = (matchedSet as any)?.feedback as string | undefined
                    this.state.matchedFeedback = setFeedback || null
                }
                return { success: true, matchedIndex }
            } else {
                this.state.matchedFeedback = null
                return { success: false, matchedIndex: null }
            }
        }

        alert('This violation type is not properly configured.')
        return { success: false, matchedIndex: null }
    }

    showReportResult(isSuccess: boolean): void {
        this.state.isShowingResult = true
        this.state.lastReportResult = isSuccess
        this.state.isReportingMode = false
    }

    maybeShowCongratulations(): void {
        const total = (this.caseData?.violations || []).reduce((sum, v) => {
            const fieldSets = (v as any).acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            const setsCount = fieldSets && fieldSets.length > 0 ? fieldSets.length : 0
            return sum + setsCount
        }, 0)
        const foundCount = this.state.foundViolationInstances.size
        if (total > 0 && foundCount >= total) {
            const modal = this.element.querySelector('#congrats-modal') as HTMLElement | null
            const body = this.element.querySelector('#congrats-body') as HTMLElement | null
            if (modal && body) {
                body.innerHTML = `
                    <div style="text-align:center;">
                        <div style="font-size:64px; line-height:1; margin-bottom:10px;">🎉</div>
                        <div style="font-size:1.2rem; font-weight:700; margin-bottom:6px;">Outstanding work, Detective!</div>
                        <div style="color:#6c757d;">You found all <strong>${total}</strong> hidden violations in <strong>${this.state.reportAttempts}</strong> attempts.</div>
                    </div>
                `
                modal.classList.add('active')
            }
        }
    }

    updateViolationCounter(): void {
        const total = (this.caseData?.violations || []).reduce((sum, v) => {
            const fieldSets = (v as any).acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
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

    setupDropZone(
        onEvidenceDropped: (fieldIndex: number | null, evidenceId: string) => void
    ): void {
        const structuredDropZones = this.element.querySelectorAll('.report-evidence-drop-zone[data-field-index]')
        if (structuredDropZones.length > 0) {
            structuredDropZones.forEach((dropZone) => {
                const zone = dropZone as HTMLElement
                const fieldIndex = parseInt(zone.getAttribute('data-field-index') || '-1', 10)
                if (fieldIndex < 0) return

                const newDropZone = zone.cloneNode(true) as HTMLElement
                zone.parentNode?.replaceChild(newDropZone, zone)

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
        onCancel: () => void,
        onNext: () => void,
        onBack: () => void,
        onSubmit: () => void,
        onRemoveEvidence: (fieldIndex: number) => void
    ): void {
        const cancelBtn = this.element.querySelector('#reporting-cancel-btn') as HTMLElement | null
        if (cancelBtn) {
            const newCancelBtn = cancelBtn.cloneNode(true) as HTMLElement
            cancelBtn.parentNode?.replaceChild(newCancelBtn, cancelBtn)
            newCancelBtn.addEventListener('click', onCancel)
        }

        if (!this.state.isReportingMode) return

        const nextBtn = this.element.querySelector('#report-next-btn') as HTMLButtonElement | null
        const backBtn = this.element.querySelector('#report-back-btn') as HTMLButtonElement | null
        const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null

        if (nextBtn) {
            const newNextBtn = nextBtn.cloneNode(true) as HTMLButtonElement
            nextBtn.parentNode?.replaceChild(newNextBtn, nextBtn)
        }
        if (backBtn) {
            const newBackBtn = backBtn.cloneNode(true) as HTMLButtonElement
            backBtn.parentNode?.replaceChild(newBackBtn, backBtn)
        }
        if (submitBtn) {
            const newSubmitBtn = submitBtn.cloneNode(true) as HTMLButtonElement
            submitBtn.parentNode?.replaceChild(newSubmitBtn, submitBtn)
        }

        const freshNextBtn = this.element.querySelector('#report-next-btn') as HTMLButtonElement | null
        const freshBackBtn = this.element.querySelector('#report-back-btn') as HTMLButtonElement | null
        const freshSubmitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null

        const violationButtons = this.element.querySelectorAll('[data-violation-id]')
        violationButtons.forEach(btn => {
            const newBtn = btn.cloneNode(true) as HTMLElement
            btn.parentNode?.replaceChild(newBtn, btn)
            newBtn.addEventListener('click', (e) => {
                const button = e.currentTarget as HTMLElement
                const id = button.getAttribute('data-violation-id')
                if (id) {
                    this.selectViolation(id)
                    const content = this.element.querySelector('#reporting-content')
                    if (content) {
                        content.innerHTML = this.renderReportModalBody()
                        this.attachReportingInterfaceListeners(onCancel, onNext, onBack, onSubmit, onRemoveEvidence)
                    }
                }
            })
        })

        freshNextBtn?.addEventListener('click', onNext)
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
            this.state.reportingStep = 1
            this.state.selectedViolationId = null
            this.state.selectedEvidenceIds = new Set()
            this.state.selectedEvidenceByField = new Map()
            onClose()
        }

        this.element.querySelector('#report-modal-close')?.addEventListener('click', close)

        const nextBtn = this.element.querySelector('#report-next-btn') as HTMLButtonElement | null
        const backBtn = this.element.querySelector('#report-back-btn') as HTMLButtonElement | null
        const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null

        nextBtn?.addEventListener('click', onNext)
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
                const id = btn.getAttribute('data-violation-id')
                if (!id) return
                this.selectViolation(id)
                reportBody.querySelectorAll('.violation-btn').forEach(b => b.classList.remove('selected'))
                btn.classList.add('selected')
            })

            if (this.state.reportingStep === 2) {
                this.setupDropZone((fieldIndex, evidenceId) => {
                    if (fieldIndex !== null) {
                        this.addEvidenceToField(fieldIndex, evidenceId)
                    } else {
                        this.addEvidenceToSelection(evidenceId)
                    }
                    this.onUpdateReportStep2()
                })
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

    attachReportResultListeners(
        onClose: () => void,
        onReportAnother: () => void
    ): void {
        const resultModal = this.element.querySelector('#report-result-modal') as HTMLElement | null
        if (!resultModal) return

        const close = () => {
            resultModal.classList.remove('active')
            const reportModal = this.element.querySelector('#report-modal') as HTMLElement | null
            if (reportModal) reportModal.classList.remove('active')
            onClose()
        }

        this.element.querySelector('#report-result-close')?.addEventListener('click', close)
        resultModal.addEventListener('click', (e) => {
            if (e.target === resultModal) close()
        })

        const reportAnotherBtn = this.element.querySelector('#report-another-btn')
        reportAnotherBtn?.addEventListener('click', onReportAnother)
    }

    attachCongratsListeners(
        onClose: () => void,
        onBackToCases: () => void
    ): void {
        const modal = this.element.querySelector('#congrats-modal') as HTMLElement | null
        if (!modal) return

        const close = () => modal.classList.remove('active')
        this.element.querySelector('#congrats-close')?.addEventListener('click', close)
        this.element.querySelector('#congrats-back-btn')?.addEventListener('click', onBackToCases)
        modal.addEventListener('click', (e) => {
            if (e.target === modal) close()
        })
    }
}

