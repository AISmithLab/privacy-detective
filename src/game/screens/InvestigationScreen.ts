import { BaseScreen } from '../core/BaseScreen'
import { EventBus } from '../core/EventBus'
import { InvestigationDataLoader, InvestigationNode, Evidence, CaseData } from '../services/InvestigationDataLoader'

export class InvestigationScreen extends BaseScreen {
    private currentNodeId: string = 'start'
    private evidence: Evidence[] = []
    private caseId: string = 'easyhealthcare'
    private dataLoader: InvestigationDataLoader
    private caseData: CaseData | null = null
    private navigationHistory: string[] = [] // Track navigation path
    private nodeTitleById: Record<string, string> = {}
    private foundViolations: Set<string> = new Set()
    private foundViolationInstances: Set<string> = new Set()
    private reportAttempts: number = 0
    // Reporting state
    private reportingStep: 1 | 2 = 1
    private selectedViolationId: string | null = null
    private selectedEvidenceIds: Set<string> = new Set()

    constructor(eventBus: EventBus, caseId: string = 'easyhealthcare') {
        super(eventBus)
        this.dataLoader = InvestigationDataLoader.getInstance()
        this.caseId = caseId
        this.caseData = this.dataLoader.getCase(this.caseId)
        this.currentNodeId = this.caseData?.startNode || 'start'
        this.evidence = [] // Reset evidence for new case
        this.navigationHistory = [] // Reset navigation history
        this.nodeTitleById = {}
        this.render()
    }

    public loadCase(caseId: string): void {
        this.caseId = caseId
        this.caseData = this.dataLoader.getCase(this.caseId)
        this.currentNodeId = this.caseData?.startNode || 'start'
        this.evidence = [] // Reset evidence for new case
        this.navigationHistory = [] // Reset navigation history
        this.reportAttempts = 0
        this.foundViolations.clear()
        this.foundViolationInstances.clear()
        this.nodeTitleById = {}
        this.render()
    }


    render(): void {
        const currentNode = this.getCurrentNode()
        if (!currentNode) return

        const isRoot = this.currentNodeId === (this.caseData?.startNode || 'start')
        const questionTitle = !isRoot ? (this.nodeTitleById[this.currentNodeId] || '') : ''
        const headerTitle = this.caseData?.title || 'Case'

        const totalViolations = (this.caseData?.violations || []).reduce((sum, v) => {
            const sets = v.acceptableEvidenceSets && v.acceptableEvidenceSets.length > 0 ? v.acceptableEvidenceSets.length : (v.requiredEvidenceIds ? 1 : 0)
            return sum + sets
        }, 0)
        const foundCount = this.foundViolationInstances.size

        this.element.innerHTML = `
            <div class="investigation-container">
                <div class="case-header">
                    <h1 class="case-title">${headerTitle}</h1>
                    ${totalViolations > 0 ? `
                    <div class="violation-counter">
                        <div class="violation-progress-container">
                            <div class="violation-progress-bar">
                                <div class="violation-progress-fill" style="width: ${(foundCount / totalViolations) * 100}%"></div>
                            </div>
                            <span class="violation-progress-text">${foundCount}/${totalViolations} violations</span>
                            <span class="violation-progress-text">•</span>
                            <span class="violation-progress-text">${this.reportAttempts} attempts</span>
                        </div>
                    </div>
                    ` : ''}
                </div>
                
                ${currentNode.type === 'policy' ? `
                <div class="current-facts">
                    ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                    ${this.renderPolicyContainers(currentNode.description)}
                </div>
                ` : `
                <div class="current-facts">
                    ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                    <p id="fact-description" data-full-text="${this.escapeHtml(currentNode.description)}"></p>
                </div>
                `}
                
                <div class="investigation-options">
                    ${this.renderInvestigationOptions()}
                </div>
                
                <div class="investigation-actions">
                    <div class="nav-actions">
                        <button class="back-btn" id="back-btn" ${this.navigationHistory.length === 0 ? 'disabled' : ''}>Back</button>
                        <button class="home-btn" id="home-btn" ${isRoot ? 'disabled' : ''}>Home</button>
                    </div>
                    <button class="report-harm-btn" id="report-harm" ${this.evidence.length === 0 ? 'disabled' : ''}>Report privacy violation!</button>
                </div>
            </div>
            
            <!-- Evidence Chest -->
            <div class="evidence-chest" id="evidence-chest" title="Click to view collected evidence">
                <div class="evidence-chest-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M3 8H21L20 20H4L3 8Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M8 8V6C8 5.44772 8.44772 5 9 5H15C15.5523 5 16 5.44772 16 6V8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M6 8H18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M10 12H14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M10 16H14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <circle cx="12" cy="14" r="1" fill="currentColor"/>
                    </svg>
                    <div class="evidence-count" id="evidence-count">${this.evidence.length}</div>
                </div>
                <div class="evidence-tooltip">Click to view collected evidence</div>
            </div>
            
            <!-- Evidence Modal -->
            <div class="evidence-modal" id="evidence-modal">
                <div class="evidence-modal-content">
                    <div class="evidence-modal-header">
                        <h2>Evidence Collected</h2>
                        <button class="evidence-modal-close" id="evidence-modal-close">&times;</button>
                    </div>
                    <div class="evidence-modal-body" id="evidence-modal-body">
                        ${this.renderEvidenceModal()}
                    </div>
                </div>
            </div>

            <!-- Report Violation Modal -->
            <div class="evidence-modal" id="report-modal">
                <div class="evidence-modal-content">
                    <div class="evidence-modal-header">
                        <h2>Report Privacy Violation</h2>
                        <button class="evidence-modal-close" id="report-modal-close">&times;</button>
                    </div>
                    <div class="evidence-modal-body" id="report-modal-body">
                        ${this.renderReportModalBody()}
                    </div>
                    <div class="report-modal-actions" style="display:flex;gap:10px;justify-content:flex-end;padding:12px 16px;">
                        <button id="report-back-btn" class="btn-secondary" style="display:${this.reportingStep === 2 ? 'inline-block' : 'none'}">Back</button>
                        <button id="report-next-btn" class="btn-primary" style="display:${this.reportingStep === 1 ? 'inline-block' : 'none'}">Next</button>
                        <button id="report-submit-btn" class="btn-primary" style="display:${this.reportingStep === 2 ? 'inline-block' : 'none'}">Submit</button>
                    </div>
                </div>
            </div>

            <!-- Report Result Modal -->
            <div class="evidence-modal" id="report-result-modal">
                <div class="evidence-modal-content">
                    <div class="evidence-modal-header">
                        <h2 id="report-result-title">Report Result</h2>
                        <button class="evidence-modal-close" id="report-result-close">&times;</button>
                    </div>
                    <div class="evidence-modal-body" id="report-result-body"></div>
                </div>
            </div>
            <!-- Congratulations Modal -->
            <div class="evidence-modal" id="congrats-modal">
                <div class="evidence-modal-content">
                    <div class="evidence-modal-header">
                        <h2 class="congrats-title">Congratulations</h2>
                        <button class="evidence-modal-close" id="congrats-close">&times;</button>
                    </div>
                    <div class="evidence-modal-body" id="congrats-body"></div>
                    <div class="report-modal-actions" style="display:flex;gap:10px;justify-content:flex-end;padding:12px 16px;">
                        <button id="congrats-back-btn" class="btn-primary">Let's crack another!</button>
                    </div>
                </div>
            </div>
        `

        this.attachEventListeners()
        this.attachReportModalListeners()
        this.attachReportResultListeners()
        this.attachCongratsListeners()

        // Set fixed heights before animation starts
        this.requestAnimationFrame(() => {
            this.setFixedHeights()
            this.animateTextContent()
        })
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div')
        div.textContent = text
        return div.innerHTML
    }

    private setFixedHeights(): void {
        // Set fixed height for root description
        const factDescription = this.element.querySelector('#fact-description') as HTMLElement | null
        if (factDescription) {
            const fullText = factDescription.getAttribute('data-full-text')
            if (fullText) {
                const decodedText = this.decodeHtml(fullText)
                factDescription.textContent = decodedText
                const height = factDescription.scrollHeight
                factDescription.textContent = ''
                factDescription.style.minHeight = `${height}px`
            }
        }

        // Set fixed heights for policy quotes
        const policyQuotes = this.element.querySelectorAll('.policy-quote[data-full-text]')
        policyQuotes.forEach((quote) => {
            const element = quote as HTMLElement
            const fullText = element.getAttribute('data-full-text')
            if (fullText) {
                const decodedText = this.decodeHtml(fullText)

                // Temporarily show container to measure height
                const containerIndex = element.getAttribute('data-policy-index')
                const container = this.element.querySelector(`[data-policy-container-index="${containerIndex}"]`) as HTMLElement
                if (container) {
                    // Always show temporarily to measure
                    container.style.display = 'block'

                    element.textContent = decodedText
                    const height = element.scrollHeight
                    element.textContent = ''
                    element.style.minHeight = `${height}px`

                    // Restore original visibility: first one (index 0) stays visible, others hidden
                    if (containerIndex === '0') {
                        container.style.display = 'block'
                    } else {
                        container.style.display = 'none'
                    }
                }
            }
        })
    }

    private animateTextContent(): void {
        // Animate root description
        const factDescription = this.element.querySelector('#fact-description') as HTMLElement | null
        if (factDescription) {
            const fullText = factDescription.getAttribute('data-full-text')
            if (fullText) {
                this.typeText(factDescription, fullText, 15, () => {
                    // After root description, start animating policy quotes sequentially
                    this.animatePolicyQuotesSequentially()
                })
            }
        } else {
            // If no root description, start policy quotes directly
            this.animatePolicyQuotesSequentially()
        }

        // Animate evidence descriptions in modal when it opens
        // We'll handle this in openEvidenceModal
    }

    private animatePolicyQuotesSequentially(): void {
        const policyQuotes = Array.from(this.element.querySelectorAll('.policy-quote[data-full-text]')) as HTMLElement[]
        if (policyQuotes.length === 0) return

        let currentIndex = 0

        const animateNext = () => {
            if (currentIndex >= policyQuotes.length) return

            const quote = policyQuotes[currentIndex]
            const fullText = quote.getAttribute('data-full-text')

            if (fullText) {
                // Show the container for this policy (only if not already visible)
                const containerIndex = quote.getAttribute('data-policy-index')
                const container = this.element.querySelector(`[data-policy-container-index="${containerIndex}"]`) as HTMLElement
                if (container && container.style.display === 'none') {
                    container.style.display = 'block'
                }

                // Only animate if not already animated
                if (quote.dataset.animated !== 'true') {
                    // Start typing animation
                    this.typeText(quote, fullText, 15, () => {
                        // After this quote finishes typing, wait 0.5 seconds before moving to next
                        setTimeout(() => {
                            currentIndex++
                            animateNext()
                        }, 500)
                    })
                } else {
                    // Already animated, skip to next
                    currentIndex++
                    animateNext()
                }
            }
        }

        // Start with first policy quote (already visible)
        animateNext()
    }

    private requestAnimationFrame(callback: () => void): void {
        if (typeof window !== 'undefined' && window.requestAnimationFrame) {
            window.requestAnimationFrame(callback)
        } else {
            setTimeout(callback, 0)
        }
    }

    private typeText(element: HTMLElement, fullText: string, speed: number = 15, onComplete?: () => void): void {
        // Prevent re-animation if already animating or animated
        if (element.dataset.animating === 'true') {
            return
        }
        if (element.dataset.animated === 'true') {
            if (onComplete) {
                onComplete()
            }
            return
        }

        element.dataset.animating = 'true'
        element.textContent = ''
        const decodedText = this.decodeHtml(fullText)
        let index = 0

        const typeNext = () => {
            if (index < decodedText.length) {
                element.textContent = decodedText.substring(0, index + 1)
                index++
                setTimeout(typeNext, speed)
            } else {
                // Animation complete - mark as done
                element.dataset.animating = 'false'
                element.dataset.animated = 'true'

                if (onComplete) {
                    onComplete()
                }
            }
        }

        typeNext()
    }

    private decodeHtml(html: string): string {
        const div = document.createElement('div')
        div.innerHTML = html
        return div.textContent || div.innerText || ''
    }

    private getCurrentNode(): InvestigationNode | null {
        return this.dataLoader.getNode(this.caseId, this.currentNodeId)
    }

    private renderInvestigationOptions(): string {
        const node = this.getCurrentNode()
        if (!node) return ''
        return node.options.map(option => `
            <button class="investigation-option" data-option-id="${option.id}">
                ${option.text}
            </button>
        `).join('')
    }

    private renderEvidenceModal(): string {
        if (this.evidence.length === 0) {
            return `
                <div class="no-evidence-message">
                    <p>No evidence collected yet.</p>
                    <p>Investigate the case to collect evidence.</p>
                </div>
            `
        }

        const getCategory = (e: Evidence): string => {
            if (e.category && e.category.trim().length > 0) return e.category.toUpperCase()
            const id = (e.id || '').toUpperCase()
            if (id.startsWith('POLICY_') || id.startsWith('THIRD_PARTY_POLICIES_')) return 'PRIVACY POLICY'
            if (id.startsWith('LOGGING_')) return 'LOGGING'
            if (id.startsWith('SDKS_')) return 'SDK / THIRD-PARTY'
            if (id.startsWith('NO_NOTIFICATION')) return 'NOTIFICATION'
            if (id.startsWith('HEALTH_INFO_COLLECTION')) return 'DATA COLLECTION'
            if (id.startsWith('PERMISSIONS_')) return 'PERMISSIONS'
            return 'EVIDENCE'
        }

        return this.evidence.map((evidence, index) => `
            <div class="evidence-item">
                <div class="evidence-item-header">
                    <h3>${evidence.title}</h3>
                    <div class="evidence-item-badge">${getCategory(evidence)}</div>
                </div>
                <p class="evidence-item-description" data-full-text="${this.escapeHtml(evidence.description)}" data-evidence-index="${index}"></p>
            </div>
        `).join('')
    }

    private attachEventListeners(): void {
        // Investigation option buttons
        this.element.querySelectorAll('.investigation-option').forEach(button => {
            button.addEventListener('click', (e) => {
                const optionId = (e.target as HTMLElement).getAttribute('data-option-id')
                this.selectOption(optionId!)
            })
        })

        // Back button
        const backButton = this.element.querySelector('#back-btn')
        backButton?.addEventListener('click', () => {
            this.goBack()
        })

        // Home button → go to case root node
        const homeButton = this.element.querySelector('#home-btn')
        homeButton?.addEventListener('click', () => {
            const startNode = this.caseData?.startNode || 'start'
            this.currentNodeId = startNode
            this.navigationHistory = []
            this.render()
        })

        // Report harm button
        const reportButton = this.element.querySelector('#report-harm')
        reportButton?.addEventListener('click', () => {
            this.handleReportViolation()
        })

        // Evidence chest click
        const evidenceChest = this.element.querySelector('#evidence-chest')
        evidenceChest?.addEventListener('click', () => {
            this.openEvidenceModal()
        })

        // Evidence modal close
        const modalClose = this.element.querySelector('#evidence-modal-close')
        modalClose?.addEventListener('click', () => {
            this.closeEvidenceModal()
        })

        // Close modal when clicking outside
        const evidenceModal = this.element.querySelector('#evidence-modal')
        evidenceModal?.addEventListener('click', (e) => {
            if (e.target === evidenceModal) {
                this.closeEvidenceModal()
            }
        })
    }

    private selectOption(optionId: string): void {
        const node = this.getCurrentNode()
        if (!node) return

        const option = node.options.find(opt => opt.id === optionId)
        if (!option) return

        // Add current node to navigation history before moving forward
        this.navigationHistory.push(this.currentNodeId)

        // Add evidence only if this leads to a leaf node (no further options)
        if (option.evidence) {
            const destinationNode = this.dataLoader.getNode(this.caseId, option.leadsTo)
            const originalDescription = destinationNode?.description
            this.addEvidence(option.evidence, originalDescription)
        }

        // Record the title for the destination node as the selected question
        this.nodeTitleById[option.leadsTo] = option.text

        // Move to next node
        this.currentNodeId = option.leadsTo
        this.render() // Re-render with new content
    }

    private addEvidence(evidenceId: string, originalDescription?: string | null): void {
        const evidence = this.dataLoader.getEvidence(this.caseId, evidenceId)
        if (evidence && !this.evidence.find(e => e.id === evidenceId)) {
            const stored = { ...evidence, description: originalDescription || evidence.description }
            this.evidence.push(stored)
            this.updateEvidenceDisplay()
        }
    }

    private updateEvidenceDisplay(): void {
        const evidenceCount = this.element.querySelector('#evidence-count')
        if (evidenceCount) {
            evidenceCount.textContent = this.evidence.length.toString()
        }

        const reportButton = this.element.querySelector('#report-harm') as HTMLButtonElement
        if (reportButton) {
            reportButton.disabled = this.evidence.length === 0
        }

        const backButton = this.element.querySelector('#back-btn') as HTMLButtonElement
        if (backButton) {
            backButton.disabled = this.navigationHistory.length === 0
        }
    }

    private goBack(): void {
        if (this.navigationHistory.length === 0) return

        // Get the previous node from history
        const previousNodeId = this.navigationHistory.pop()!
        this.currentNodeId = previousNodeId
        this.render()
    }

    private openEvidenceModal(): void {
        const modal = this.element.querySelector('#evidence-modal')
        const modalBody = this.element.querySelector('#evidence-modal-body')

        if (modal && modalBody) {
            modalBody.innerHTML = this.renderEvidenceModal()
            modal.classList.add('active')
            // Animate evidence descriptions
            setTimeout(() => {
                this.animateEvidenceDescriptions()
            }, 100)
        }
    }

    private animateEvidenceDescriptions(): void {
        const evidenceDescriptions = this.element.querySelectorAll('.evidence-item-description[data-full-text]')

        // First, set all fixed heights
        evidenceDescriptions.forEach((desc) => {
            const element = desc as HTMLElement
            const fullText = element.getAttribute('data-full-text')
            if (fullText) {
                const decodedText = this.decodeHtml(fullText)
                element.textContent = decodedText
                const height = element.scrollHeight
                element.textContent = ''
                element.style.minHeight = `${height}px`
            }
        })

        // Then start animations after heights are set
        this.requestAnimationFrame(() => {
            evidenceDescriptions.forEach((desc, index) => {
                const element = desc as HTMLElement
                const fullText = element.getAttribute('data-full-text')
                if (fullText) {
                    // Stagger animations slightly for multiple evidence items
                    setTimeout(() => {
                        this.typeText(element, fullText)
                    }, index * 100)
                }
            })
        })
    }

    private renderPolicyContainers(description: string): string {
        // Use the same splitting logic to get individual pieces
        const quoteRegex = /"([\s\S]*?)"/g
        const pieces: string[] = []
        let match: RegExpExecArray | null
        while ((match = quoteRegex.exec(description)) !== null) {
            const content = match[1].trim()
            if (content.length > 0) pieces.push(content)
        }

        if (pieces.length === 0) {
            const lines = description
                .split(/\r?\n/)
                .map(l => l.trim())
                .filter(l => l.length > 0)
            if (lines.length > 0) pieces.push(...lines)
        }

        // Fallback to the whole description if nothing parsed
        if (pieces.length === 0) pieces.push(description)

        return pieces
            .map((p, index) => `
                <div class=\"policy-container\" data-policy-container-index="${index}" style="display: ${index === 0 ? 'block' : 'none'}">
                    <div class=\"policy-header\">
                        <div class=\"policy-title\">Privacy Policy</div>
                    </div>
                    <div class=\"policy-body\" id=\"fact-description-${index}\">
                        <p class=\"policy-quote\" data-full-text="${this.escapeHtml(p)}" data-policy-index="${index}"></p>
                    </div>
                </div>
            `)
            .join('')
    }

    private closeEvidenceModal(): void {
        const modal = this.element.querySelector('#evidence-modal')
        if (modal) {
            modal.classList.remove('active')
        }
    }

    private handleReportViolation(): void {
        if (this.evidence.length === 0) {
            alert('Collect evidence to start reporting a violation. Explore the options above to gather privacy policy excerpts, logs, and SDK behaviors.')
            return
        }

        const violations = this.caseData?.violations || []
        if (violations.length === 0) {
            alert('No violation types configured for this case yet.')
            return
        }
        // Initialize modal state and open
        this.reportingStep = 1
        this.selectedViolationId = null
        this.selectedEvidenceIds = new Set()
        const reportModal = this.element.querySelector('#report-modal')
        const body = this.element.querySelector('#report-modal-body')
        if (body) (body as HTMLElement).innerHTML = this.renderReportModalBody()
        reportModal && (reportModal as HTMLElement).classList.add('active')
    }

    private renderReportModalBody(): string {
        const violations = this.caseData?.violations || []
        if (this.reportingStep === 1) {
            return `
                <div class="report-step">
                    <p>Select a violation type:</p>
                    <div class="report-violations" id="report-violations">
                        ${violations.map(v => `
                            <button type="button" class="violation-btn ${this.selectedViolationId === v.id ? 'selected' : ''}" data-violation-id="${v.id}">
                                <div class="violation-btn-title">${v.title}</div>
                                <div class="violation-btn-desc">${v.description}</div>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `
        }
        // Step 2: evidence selection (buttons)
        const pickedViolation = (this.caseData?.violations || []).find(v => v.id === this.selectedViolationId || '')
        const pickedTitle = pickedViolation ? pickedViolation.title : 'this violation'
        return `
            <div class="report-step">
                <p>Select evidence that supports: <strong>${pickedTitle}</strong></p>
                <div class="report-evidence-list" id="report-evidence-list">
                    ${this.evidence.map(e => {
            const badge = (e.category || 'EVIDENCE').toString()
            return `
                            <button type=\"button\" class=\"evidence-btn ${this.selectedEvidenceIds.has(e.id) ? 'selected' : ''}\" data-evidence-id=\"${e.id}\">\
                                <div class=\"evidence-item-header\">\
                                    <div class=\"violation-btn-title\">${e.title}</div>\
                                    <div class=\"evidence-item-badge\">${badge}</div>\
                                </div>\
                                <div class=\"violation-btn-desc\">${e.description}</div>\
                            </button>
                        `
        }).join('')}
                </div>
            </div>
        `
    }

    private attachReportModalListeners(): void {
        const reportModal = this.element.querySelector('#report-modal') as HTMLElement | null
        if (!reportModal) return

        const close = () => reportModal.classList.remove('active')
        this.element.querySelector('#report-modal-close')?.addEventListener('click', close)

        const nextBtn = this.element.querySelector('#report-next-btn') as HTMLButtonElement | null
        const backBtn = this.element.querySelector('#report-back-btn') as HTMLButtonElement | null
        const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null

        nextBtn?.addEventListener('click', () => {
            const picked = this.selectedViolationId
            if (!picked) {
                alert('Please select a violation type to continue.')
                return
            }
            this.reportingStep = 2
            const body = this.element.querySelector('#report-modal-body') as HTMLElement | null
            if (body) {
                body.innerHTML = this.renderReportModalBody()
            }
            // toggle buttons
            if (nextBtn) nextBtn.style.display = 'none'
            if (submitBtn) submitBtn.style.display = 'inline-block'
            if (backBtn) backBtn.style.display = 'inline-block'
        })

        backBtn?.addEventListener('click', () => {
            this.reportingStep = 1
            const body = this.element.querySelector('#report-modal-body') as HTMLElement | null
            if (body) {
                body.innerHTML = this.renderReportModalBody()
            }
            if (nextBtn) nextBtn.style.display = 'inline-block'
            if (submitBtn) submitBtn.style.display = 'none'
            if (backBtn) backBtn.style.display = 'none'
        })

        submitBtn?.addEventListener('click', () => {
            // count attempts regardless of outcome
            this.reportAttempts += 1
            if (!this.selectedViolationId) return
            const violation = (this.caseData?.violations || []).find(v => v.id === this.selectedViolationId)
            if (!violation) return
            const provided = this.selectedEvidenceIds
            const sets = violation.acceptableEvidenceSets && violation.acceptableEvidenceSets.length > 0
                ? violation.acceptableEvidenceSets
                : (violation.requiredEvidenceIds ? [violation.requiredEvidenceIds] : [])
            let matchedIndex: number | null = null
            sets.forEach((req, idx) => {
                if (matchedIndex !== null) return
                const required = new Set(req)
                const ok = Array.from(required).every(id => provided.has(id))
                if (ok) matchedIndex = idx
            })
            if (matchedIndex !== null) {
                const instanceKey = `${violation.id}:${matchedIndex}`
                this.foundViolations.add(violation.id)
                this.foundViolationInstances.add(instanceKey)
                close()
                this.updateViolationCounter()
                this.showReportResult(true)
                this.maybeShowCongratulations()
            } else {
                this.updateViolationCounter()
                this.showReportResult(false)
            }
        })

        // Close when clicking overlay
        reportModal.addEventListener('click', (e) => {
            if (e.target === reportModal) {
                close()
            }
        })

        // Delegate clicks on violation buttons (bind to modal body to survive re-renders)
        const reportBody = this.element.querySelector('#report-modal-body') as HTMLElement | null
        if (reportBody) {
            reportBody.addEventListener('click', (ev) => {
                const target = ev.target as HTMLElement
                const btn = target.closest('.violation-btn') as HTMLElement | null
                if (!btn) return
                const id = btn.getAttribute('data-violation-id')
                if (!id) return
                this.selectedViolationId = id
                // update selected state
                reportBody.querySelectorAll('.violation-btn').forEach(b => b.classList.remove('selected'))
                btn.classList.add('selected')
            })
            // evidence buttons toggle
            reportBody.addEventListener('click', (ev) => {
                const target = ev.target as HTMLElement
                const eb = target.closest('.evidence-btn') as HTMLElement | null
                if (!eb) return
                const evid = eb.getAttribute('data-evidence-id')
                if (!evid) return
                if (this.selectedEvidenceIds.has(evid)) {
                    this.selectedEvidenceIds.delete(evid)
                    eb.classList.remove('selected')
                } else {
                    this.selectedEvidenceIds.add(evid)
                    eb.classList.add('selected')
                }
            })
        }
    }

    private attachReportResultListeners(): void {
        const resultModal = this.element.querySelector('#report-result-modal') as HTMLElement | null
        if (!resultModal) return
        const close = () => {
            // Close result modal
            resultModal.classList.remove('active')
            // Ensure the reporting modal is also closed so players return to investigation
            const reportModal = this.element.querySelector('#report-modal') as HTMLElement | null
            if (reportModal) reportModal.classList.remove('active')
        }
        this.element.querySelector('#report-result-close')?.addEventListener('click', close)
        resultModal.addEventListener('click', (e) => {
            if (e.target === resultModal) close()
        })
    }

    private showReportResult(isSuccess: boolean): void {
        const resultModal = this.element.querySelector('#report-result-modal') as HTMLElement | null
        const title = this.element.querySelector('#report-result-title') as HTMLElement | null
        const body = this.element.querySelector('#report-result-body') as HTMLElement | null
        if (!resultModal || !title || !body) return
        title.textContent = isSuccess ? 'Success' : 'Incorrect'
        body.innerHTML = isSuccess
            ? '🎉 Your report is correct.'
            : '❌ Your report is incorrect. Try again.'
        resultModal.classList.add('active')
    }

    private attachCongratsListeners(): void {
        const modal = this.element.querySelector('#congrats-modal') as HTMLElement | null
        if (!modal) return
        const close = () => modal.classList.remove('active')
        this.element.querySelector('#congrats-close')?.addEventListener('click', close)
        this.element.querySelector('#congrats-back-btn')?.addEventListener('click', () => {
            this.eventBus.emit('game:back-to-cases')
            // After landing renders, scroll to levels
            setTimeout(() => {
                const levels = document.querySelector('.levels-section') as HTMLElement | null
                if (levels && 'scrollIntoView' in levels) {
                    levels.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
            }, 250)
        })
        modal.addEventListener('click', (e) => {
            if (e.target === modal) close()
        })
    }

    private maybeShowCongratulations(): void {
        const total = (this.caseData?.violations || []).reduce((sum, v) => {
            const sets = v.acceptableEvidenceSets && v.acceptableEvidenceSets.length > 0 ? v.acceptableEvidenceSets.length : (v.requiredEvidenceIds ? 1 : 0)
            return sum + sets
        }, 0)
        const foundCount = this.foundViolationInstances.size
        if (total > 0 && foundCount >= total) {
            const modal = this.element.querySelector('#congrats-modal') as HTMLElement | null
            const body = this.element.querySelector('#congrats-body') as HTMLElement | null
            if (modal && body) {
                body.innerHTML = `
                    <div style="text-align:center;">
                        <div style=\"font-size:64px; line-height:1; margin-bottom:10px;\">🎉</div>
                        <div style=\"font-size:1.2rem; font-weight:700; margin-bottom:6px;\">Outstanding work, Detective!</div>
                        <div style=\"color:#6c757d;\">You found all <strong>${total}</strong> hidden violations in <strong>${this.reportAttempts}</strong> attempts.</div>
                    </div>
                `
                modal.classList.add('active')
            }
        }
    }

    private updateViolationCounter(): void {
        const total = (this.caseData?.violations || []).reduce((sum, v) => {
            const sets = v.acceptableEvidenceSets && v.acceptableEvidenceSets.length > 0 ? v.acceptableEvidenceSets.length : (v.requiredEvidenceIds ? 1 : 0)
            return sum + sets
        }, 0)
        const foundCount = this.foundViolationInstances.size
        const progressFill = this.element.querySelector('.violation-progress-fill') as HTMLElement | null
        const progressTexts = this.element.querySelectorAll('.violation-progress-text')

        if (progressFill && total > 0) {
            progressFill.style.width = `${(foundCount / total) * 100}%`
        }

        if (progressTexts.length >= 3 && total > 0) {
            progressTexts[0].textContent = `${foundCount}/${total} violations`
            progressTexts[2].textContent = `${this.reportAttempts} attempts`
        }
    }

    protected onShow(): void {
        console.log('Investigation screen shown')
    }

    protected onHide(): void {
        console.log('Investigation screen hidden')
    }
}