import { BaseScreen } from '../core/BaseScreen'
import { EventBus } from '../core/EventBus'
import { InvestigationDataLoader, InvestigationNode, Evidence, CaseData } from '../services/InvestigationDataLoader'
import { InvestigationScreenRPG } from './InvestigationScreenRPG'
import { InvestigationScreenEvidence } from './InvestigationScreenEvidence'
import { InvestigationScreenReporting } from './InvestigationScreenReporting'
import { InvestigationScreenRenderers } from './InvestigationScreenRenderers'

export class InvestigationScreen extends BaseScreen {
    private currentNodeId: string = 'start'
    private caseId: string = 'easyhealthcare'
    private dataLoader: InvestigationDataLoader
    private caseData: CaseData | null = null
    private navigationHistory: string[] = []
    private nodeTitleById: Record<string, string> = {}
    private visitedNodeIds: Set<string> = new Set()

    // Module instances
    private rpgDisplay: InvestigationScreenRPG
    private evidenceManager: InvestigationScreenEvidence
    private reportingManager: InvestigationScreenReporting
    private renderers: InvestigationScreenRenderers

    constructor(eventBus: EventBus, caseId: string = 'easyhealthcare') {
        super(eventBus)
        this.dataLoader = InvestigationDataLoader.getInstance()
        this.caseId = caseId
        this.caseData = this.dataLoader.getCase(this.caseId)
        this.currentNodeId = this.caseData?.startNode || 'start'
        this.navigationHistory = []
        this.nodeTitleById = {}
        this.visitedNodeIds.clear()

        // Initialize modules
        this.renderers = new InvestigationScreenRenderers(
            this.escapeHtmlAttribute.bind(this)
        )
        this.evidenceManager = new InvestigationScreenEvidence(this.element)
        this.reportingManager = new InvestigationScreenReporting(
            this.element,
            () => this.evidenceManager.getEvidence(),
            () => this.dataLoader.getViolationsForCase(this.caseId),
            (e: Evidence) => this.evidenceManager.getCategory(e),
            this.escapeHtmlAttribute.bind(this),
            () => this.render(),
            () => this.attachEventListeners(),
            () => this.updateReportStep2()
        )
        // Set up draggable check function after reporting manager is created
        this.evidenceManager.setDraggableCheck(() => {
            const reportingState = this.reportingManager.getState()
            return reportingState.isReportingMode && reportingState.reportingStep === 2
        })
        this.rpgDisplay = new InvestigationScreenRPG(
            this.element,
            () => this.getCurrentNode(),
            this.decodeHtml.bind(this),
            this.escapeHtmlAttribute.bind(this),
            this.typeText.bind(this),
            () => this.renderInvestigationOptions(),
            (optionId: string) => this.selectOption(optionId),
            () => {
                // Callback when all facts are displayed - add evidence if pending
                const pendingEvidenceId = (this.rpgDisplay as any).pendingEvidenceId as string | undefined
                if (pendingEvidenceId) {
                    this.addEvidence(pendingEvidenceId)
                        ; (this.rpgDisplay as any).pendingEvidenceId = undefined
                }
                // Mark node as visited only after all facts are fully displayed
                // This ensures animation plays on first visit
                this.visitedNodeIds.add(this.currentNodeId)
            },
            () => {
                // Check if we should show back option
                const isRoot = this.currentNodeId === (this.caseData?.startNode || 'start')
                return !isRoot && this.navigationHistory.length > 0
            },
            () => {
                // Check if current node was visited before this render
                // This is set in render() before RPG display starts
                return (this as any).__currentNodeWasVisited || false
            }
        )

        this.render()
    }

    public loadCase(caseId: string): void {
        this.caseId = caseId
        this.caseData = this.dataLoader.getCase(this.caseId)
        this.currentNodeId = this.caseData?.startNode || 'start'
        this.navigationHistory = []
        this.nodeTitleById = {}
        this.evidenceManager.clearEvidence()
        this.reportingManager.reset()
        this.rpgDisplay.reset()
        this.render()
    }


    render(): void {
        const currentNode = this.getCurrentNode()
        if (!currentNode) return

        const isRoot = this.currentNodeId === (this.caseData?.startNode || 'start')
        const questionTitle = !isRoot ? (this.nodeTitleById[this.currentNodeId] || '') : ''
        const headerTitle = this.caseData?.title || 'Case'

        // Check if node was visited before this render (for animation skipping)
        // This must be checked BEFORE we add it to visitedNodeIds
        // For root node on first load, visitedNodeIds should be empty, so wasAlreadyVisited will be false
        const wasAlreadyVisited = this.visitedNodeIds.has(this.currentNodeId)

            // Store this state for RPG display to check (must be set before rpgDisplay.start() is called)
            ; (this as any).__currentNodeWasVisited = wasAlreadyVisited

        // DO NOT mark node as visited here - it will be marked after all facts are displayed
        // This ensures the animation plays on first visit

        const reportingState = this.reportingManager.getState()
        const violations = this.dataLoader.getViolationsForCase(this.caseId)
        const totalViolations = violations.reduce((sum, v) => {
            const fieldSets = v.acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            const setsCount = fieldSets && fieldSets.length > 0 ? fieldSets.length : 0
            return sum + setsCount
        }, 0)
        const foundCount = reportingState.foundViolationInstances.size
        const reportAttempts = reportingState.reportAttempts
        const evidenceCount = this.evidenceManager.getEvidence().length

        this.element.innerHTML = `
            <div class="main-layout-container">
                <!-- Top Header Area -->
                <div class="header-area">
                    <div class="rpg-status-bar" data-case-name="${headerTitle}">
                        <div class="status-bar-left">
                            <div class="status-item">
                                <span class="status-label">Attempts:</span>
                                <span class="status-value">${reportAttempts}</span>
                            </div>
                            <div class="status-item">
                                <span class="status-label">Evidence:</span>
                                <span class="status-value">${evidenceCount}</span>
                            </div>
                            ${totalViolations > 0 ? `
                            <div class="status-item">
                                <span class="status-label">Violations:</span>
                                <span class="status-value">${foundCount}/${totalViolations}</span>
                            </div>
                            ` : ''}
                        </div>
                        <div class="status-bar-right">
                            <div class="violation-progress-container">
                                ${totalViolations > 0 ? `
                                <div class="violation-progress-bar">
                                    <div class="violation-progress-fill" style="width: ${(foundCount / totalViolations) * 100}%"></div>
                                </div>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                    <button class="report-harm-btn" id="report-harm" ${reportingState.isReportingMode || reportingState.isShowingResult ? 'disabled' : ''}><span class="report-btn-text">Report<br>Violation</span></button>
                </div>

                <div class="rpg-main-content">
                    <div class="investigation-wrapper">
                        <div class="investigation-container ${reportingState.isReportingMode ? 'reporting-mode' : ''}" id="investigation-container">
                            ${reportingState.isReportingMode ? `
                            <div class="reporting-overlay-backdrop"></div>
                            <div class="reporting-overlay-container">
                                ${this.reportingManager.renderReportingInterface()}
                            </div>
                            ` : reportingState.isShowingResult ? `
                            ${this.reportingManager.renderReportResult()}
                            ` : `
                            
                            ${currentNode.type === 'policy' ? `
                            <div class="current-facts">
                                ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                                ${this.renderers.renderPolicyContainers(currentNode.description)}
                            </div>
                            ` : `
                            <div class="current-facts">
                                ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                                ${currentNode.imageSrc ? `
                                <figure class="root-context-figure">
                                    <img class="root-context-image" src="${this.getImagePath(currentNode.imageSrc)}" alt="Case context image"/>
                                    ${currentNode.imageAttribution ? `<figcaption class="root-context-caption">${this.formatImageAttribution(currentNode.imageAttribution)}</figcaption>` : ''}
                                </figure>
                                ` : ''}
                                <p id="fact-description" data-full-text="${this.escapeHtmlAttribute(currentNode.description)}" tabindex="0"></p>
                            </div>
                            `}
                            `}
                        </div>
                        
                        <!-- Options Panel (initially hidden, appears when options are ready) -->
                        ${!reportingState.isReportingMode && !reportingState.isShowingResult ? `
                        <div class="options-panel" id="options-panel">
                            <div class="investigation-options ${isRoot ? 'root-node' : ''}" id="investigation-options-container">
                                ${this.renderers.renderInvestigationOptions(currentNode, (startNodeId: string) => this.isBranchFullyExplored(startNodeId), !isRoot && this.navigationHistory.length > 0)}
                            </div>
                        </div>
                        ` : ''}
                    </div>
                </div>

                <!-- Evidence Panel at Bottom -->
                <div class="evidence-panel-bottom" id="evidence-panel-bottom">
                    <div class="evidence-chest-header">
                        <div class="evidence-filter-chips">
                            ${this.evidenceManager.renderEvidenceTabs()}
                        </div>
                        <div class="evidence-pagination-container" id="evidence-pagination-container">
                            ${this.evidenceManager.renderPagination()}
                        </div>
                    </div>
                    <div class="evidence-items-container" id="evidence-items-container">
                        ${this.evidenceManager.renderEvidenceChestItems()}
                    </div>
                </div>
            </div>
            
            <!-- Evidence Modal -->
            <div class="evidence-modal" id="evidence-modal">
                <div class="evidence-modal-content">
                    <div class="evidence-modal-header">
                        <h2>Evidence Collected</h2>
                        <button class="evidence-modal-close" id="evidence-modal-close">&times;</button>
                    </div>
                    <div class="evidence-modal-body" id="evidence-modal-body">
                        ${this.evidenceManager.renderEvidenceModal()}
                    </div>
                </div>
            </div>

            <!-- Report Violation Modal -->
            <div class="evidence-modal" id="report-modal">
                <div class="evidence-modal-content">
                    <div class="evidence-modal-header">
                        <button class="evidence-modal-close" id="report-modal-close">&times;</button>
                    </div>
                    <div class="evidence-modal-body" id="report-modal-body">
                        ${this.reportingManager.renderReportModalBody()}
                    </div>
                    <div class="report-modal-actions" style="display:flex;gap:10px;justify-content:flex-end;padding:12px 16px;">
                        <button id="report-back-btn" class="btn-secondary" style="display:${reportingState.reportingStep === 2 ? 'inline-block' : 'none'}">Back</button>
                        <button id="report-submit-btn" class="btn-primary" style="display:${reportingState.reportingStep === 2 ? 'inline-block' : 'none'}">Submit</button>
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
        this.attachReportingInterfaceListeners()
        this.attachReportResultListeners()
        this.attachCongratsListeners()

        // Set fixed heights before animation starts
        this.requestAnimationFrame(() => {
            this.setFixedHeights()
            this.rpgDisplay.start()
        })
    }

    private getImagePath(imageSrc: string): string {
        // In Vite, assets can be in src/assets (processed) or public folder (served as-is)
        // For production builds, ensure the path works correctly
        if (imageSrc.startsWith('/')) {
            return imageSrc
        }
        if (imageSrc.startsWith('assets/')) {
            // Convert to absolute path - works in both dev and production
            return '/' + imageSrc
        }
        return imageSrc
    }

    private escapeHtmlAttribute(text: string): string {
        // For HTML attributes, we need to escape quotes and other special chars
        // This ensures the attribute value doesn't break when containing quotes
        return text
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
    }

    private formatImageAttribution(attribution: string): string {
        // Replace "Premom app website" with a link to https://premom.com/
        return attribution.replace(
            /Premom app website/g,
            '<a href="https://premom.com/" target="_blank" rel="noopener noreferrer" class="attribution-link">Premom app website</a>'
        )
    }


    private setFixedHeights(): void {
        // Set fixed height for root description
        const factDescription = this.element.querySelector('#fact-description') as HTMLElement | null
        if (factDescription) {
            const fullText = factDescription.getAttribute('data-full-text')
            if (fullText) {
                const decodedText = this.decodeHtml(fullText)
                // Escape HTML and convert newlines to HTML breaks for proper height calculation
                const escapedText = this.escapeHtmlForInnerHTML(decodedText)
                factDescription.innerHTML = escapedText.replace(/\n/g, '<br>')
                const height = factDescription.scrollHeight
                factDescription.innerHTML = ''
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



    private requestAnimationFrame(callback: () => void): void {
        if (typeof window !== 'undefined' && window.requestAnimationFrame) {
            window.requestAnimationFrame(callback)
        } else {
            setTimeout(callback, 0)
        }
    }

    private isDebugMode(): boolean {
        // Check for debug mode via URL parameter (most reliable)
        if (typeof window !== 'undefined') {
            const urlParams = new URLSearchParams(window.location.search)
            if (urlParams.get('debug') === 'true') {
                return true
            }
        }
        // Check for debug mode via Vite's environment (works with npm run dev)
        // In Vite, import.meta.env.DEV is true in development mode
        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const viteEnv = (import.meta as any).env
            if (viteEnv && viteEnv.DEV) {
                return true
            }
        } catch {
            // Ignore if import.meta is not available
        }
        return false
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
        element.classList.add('typewriter-cursor', 'typewriter-font')
        element.textContent = ''
        const decodedText = this.decodeHtml(fullText)
        let index = 0
        const timeoutRef: { id: ReturnType<typeof setTimeout> | null } = { id: null }
        const isDebug = this.isDebugMode()

        // Store skip function on element for debug mode
        if (isDebug) {
            ; (element as any).__skipAnimation = () => {
                if (timeoutRef.id !== null) {
                    clearTimeout(timeoutRef.id)
                    timeoutRef.id = null
                }
                // Complete animation immediately
                const escapedText = this.escapeHtmlForInnerHTML(decodedText)
                element.innerHTML = escapedText.replace(/\n/g, '<br>')
                element.dataset.animating = 'false'
                element.dataset.animated = 'true'
                element.classList.remove('typewriter-cursor')
                delete (element as any).__skipAnimation
                if (onComplete) {
                    onComplete()
                }
            }
        }

        const typeNext = () => {
            if (index < decodedText.length) {
                const textToDisplay = decodedText.substring(0, index + 1)
                // Escape HTML and convert newlines to HTML breaks for proper rendering
                const escapedText = this.escapeHtmlForInnerHTML(textToDisplay)
                element.innerHTML = escapedText.replace(/\n/g, '<br>')
                index++
                // Store timeout ID for potential cancellation in debug mode
                timeoutRef.id = setTimeout(typeNext, speed)
            } else {
                // Animation complete - mark as done
                element.dataset.animating = 'false'
                element.dataset.animated = 'true'
                // Remove only the caret; keep monospace font after finishing
                element.classList.remove('typewriter-cursor')
                // Clear skip function and timeout ID
                if (isDebug) {
                    if (timeoutRef.id !== null) {
                        clearTimeout(timeoutRef.id)
                        timeoutRef.id = null
                    }
                    delete (element as any).__skipAnimation
                }

                if (onComplete) {
                    onComplete()
                }
            }
        }

        typeNext()
    }

    private animateFeedbackTyping(element: HTMLElement, encodedText: string): void {
        // Decode the HTML-encoded text from the attribute
        const decodedText = this.decodeHtml(encodedText)
        // Enable buttons after typing completes
        const onComplete = () => {
            // Enable close button
            const closeBtn = this.element.querySelector('#report-result-close-btn') as HTMLButtonElement | null
            if (closeBtn) {
                closeBtn.disabled = false
            }
            // Enable main "Report Violation" button
            const reportHarmBtn = this.element.querySelector('#report-harm') as HTMLButtonElement | null
            if (reportHarmBtn) {
                reportHarmBtn.disabled = false
            }
        }
        // Use typeText with a reasonable speed (30ms per character)
        this.typeText(element, decodedText, 30, onComplete)
    }

    private decodeHtml(html: string): string {
        const div = document.createElement('div')
        div.innerHTML = html
        return div.textContent || div.innerText || ''
    }

    private escapeHtmlForInnerHTML(text: string): string {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
    }

    private getCurrentNode(): InvestigationNode | null {
        return this.dataLoader.getNode(this.caseId, this.currentNodeId)
    }

    private renderInvestigationOptions(): string {
        const node = this.getCurrentNode()
        if (!node) return ''
        const isRoot = this.currentNodeId === (this.caseData?.startNode || 'start')
        // Show back option if we have navigation history and we're not at root
        // (leaf nodes will also show back option if they have navigation history)
        const showBack = !isRoot && this.navigationHistory.length > 0
        return this.renderers.renderInvestigationOptions(node, (startNodeId: string) => this.isBranchFullyExplored(startNodeId), showBack)
    }

    private isBranchFullyExplored(startNodeId: string): boolean {
        if (!this.caseData) return false
        const nodes = this.caseData.nodes

        const stack: string[] = [startNodeId]
        const seen: Set<string> = new Set()

        while (stack.length > 0) {
            const nodeId = stack.pop() as string
            if (seen.has(nodeId)) continue
            seen.add(nodeId)

            const node = nodes[nodeId]
            if (!node) continue

            if (!this.visitedNodeIds.has(nodeId)) {
                return false
            }

            for (const opt of node.options || []) {
                if (opt.leadsTo && !seen.has(opt.leadsTo)) {
                    stack.push(opt.leadsTo)
                }
            }
        }

        return true
    }


    private attachEventListeners(): void {
        // RPG-style input handlers
        this.rpgDisplay.attachInputListeners()

        // Investigation option buttons
        const rpgState = this.rpgDisplay.getState()
        if (rpgState.choicesContainer && rpgState.choicesContainer.children.length > 0) {
            // Choices are being displayed via RPG system
        } else {
            // Fallback for non-RPG mode or when choices are already fully displayed
            this.element.querySelectorAll('.investigation-option').forEach(button => {
                button.addEventListener('click', (e) => {
                    const buttonElement = (e.target as HTMLElement).closest('.investigation-option') as HTMLElement
                    const optionId = buttonElement?.getAttribute('data-option-id')
                    if (optionId) {
                        this.selectOption(optionId)
                    }
                })
            })
        }


        // Report harm button (always enabled)
        const reportButton = this.element.querySelector('#report-harm')
        reportButton?.addEventListener('click', () => {
            this.reportingManager.handleReportViolation()
        })

        // Setup drag and drop for evidence chips
        this.evidenceManager.setupDragAndDrop()

        // Evidence modal close (if still needed for viewing evidence details)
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

        // Evidence tabs
        this.evidenceManager.attachTabListeners(
            () => {
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                    this.evidenceManager.setupDragAndDrop()
                }
            },
            () => {
                this.evidenceManager.setupDragAndDrop()
            },
            () => {
                const paginationContainer = this.element.querySelector('#evidence-pagination-container')
                if (paginationContainer) {
                    paginationContainer.innerHTML = this.evidenceManager.renderPagination()
                    this.attachPaginationListenersRecursive()
                }
            }
        )

        // Evidence pagination
        const paginationContainer = this.element.querySelector('#evidence-pagination-container')
        if (paginationContainer) {
            this.attachPaginationListenersRecursive()
        }

        // Report result close button
        const reportResultCloseBtn = this.element.querySelector('#report-result-close-btn') as HTMLButtonElement | null
        reportResultCloseBtn?.addEventListener('click', () => {
            if (reportResultCloseBtn && !reportResultCloseBtn.disabled) {
                this.reportingManager.reset()
                this.render()
                this.attachEventListeners()
            }
        })

        // Animate feedback typing effect
        const feedbackElement = this.element.querySelector('.report-result-feedback') as HTMLElement | null
        if (feedbackElement) {
            const feedbackText = feedbackElement.getAttribute('data-feedback-text') || ''
            feedbackElement.textContent = ''
            // Use requestAnimationFrame to ensure DOM is ready
            this.requestAnimationFrame(() => {
                this.animateFeedbackTyping(feedbackElement, feedbackText)
            })
        }
    }


    private selectOption(optionId: string): void {
        // Handle back option
        if (optionId === '__BACK__') {
            this.goBack()
            return
        }

        const node = this.getCurrentNode()
        if (!node) return

        const option = node.options.find(opt => opt.id === optionId)
        if (!option) return

        // Add current node to navigation history before moving forward
        this.navigationHistory.push(this.currentNodeId)

        // Store evidence ID to add later when all facts are displayed
        // Don't add evidence immediately - it will be added when all fact parts are displayed
        const evidenceIdToAdd = option.evidence

        // Record the title for the destination node as the selected question
        this.nodeTitleById[option.leadsTo] = option.text

        // Reset RPG display state for new node
        this.rpgDisplay.reset()

        // Move to next node
        this.currentNodeId = option.leadsTo
        this.render() // Re-render with new content

        // Store evidence ID to add when all facts are displayed
        if (evidenceIdToAdd) {
            ; (this.rpgDisplay as any).pendingEvidenceId = evidenceIdToAdd
        }
    }

    private addEvidence(evidenceId: string): void {
        const evidence = this.dataLoader.getEvidence(this.caseId, evidenceId)
        if (evidence) {
            this.evidenceManager.addEvidence(evidence)
            this.updateEvidenceDisplay()
            this.evidenceManager.flashEvidenceAdded()
        }
    }

    private updateEvidenceDisplay(): void {
        this.evidenceManager.updateEvidenceDisplay(
            () => {
                const filterChipsContainer = this.element.querySelector('.evidence-filter-chips')
                if (filterChipsContainer) {
                    filterChipsContainer.innerHTML = this.evidenceManager.renderEvidenceTabs()
                    this.evidenceManager.attachTabListeners(
                        () => {
                            const evidenceContainer = this.element.querySelector('#evidence-items-container')
                            if (evidenceContainer) {
                                evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                                this.evidenceManager.setupDragAndDrop()
                            }
                        },
                        () => {
                            this.evidenceManager.setupDragAndDrop()
                        },
                        () => {
                            const paginationContainer = this.element.querySelector('#evidence-pagination-container')
                            if (paginationContainer) {
                                paginationContainer.innerHTML = this.evidenceManager.renderPagination()
                                this.attachPaginationListenersRecursive()
                            }
                        }
                    )
                }
            },
            () => {
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                }
                const paginationContainer = this.element.querySelector('#evidence-pagination-container')
                if (paginationContainer) {
                    paginationContainer.innerHTML = this.evidenceManager.renderPagination()
                    // Re-attach listeners after updating HTML
                    this.attachPaginationListenersRecursive()
                }
            },
            () => {
                this.evidenceManager.setupDragAndDrop()
            }
        )

        const backButton = this.element.querySelector('#back-btn') as HTMLButtonElement
        if (backButton) {
            backButton.disabled = this.navigationHistory.length === 0
        }
    }

    private setupDropZone(): void {
        this.reportingManager.setupDropZone((fieldIndex: number | null, evidenceId: string) => {
            if (fieldIndex !== null) {
                this.reportingManager.addEvidenceToField(fieldIndex, evidenceId)
            } else {
                this.reportingManager.addEvidenceToSelection(evidenceId)
            }
            this.updateReportStep2()
        })
    }

    private updateReportStep2(): void {
        const content = this.element.querySelector('#reporting-content') as HTMLElement | null
        const modalBody = this.element.querySelector('#report-modal-body') as HTMLElement | null
        const target = content || modalBody
        const reportingState = this.reportingManager.getState()

        if (target && reportingState.reportingStep === 2) {
            target.innerHTML = this.reportingManager.renderReportModalBody()
            this.setupDropZone()
            // Re-render evidence panel to enable dragging
            const evidenceContainer = this.element.querySelector('#evidence-items-container')
            if (evidenceContainer) {
                evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                this.evidenceManager.setupDragAndDrop()
            }
            if (reportingState.isReportingMode) {
                this.attachReportingInterfaceListeners()
            }
        }
    }

    private goBack(): void {
        if (this.navigationHistory.length === 0) return

        // Get the previous node from history
        const previousNodeId = this.navigationHistory.pop()!

        // Reset RPG display state for previous node
        this.rpgDisplay.reset()

        this.currentNodeId = previousNodeId
        this.render()
    }




    private attachPaginationListenersRecursive(): void {
        this.evidenceManager.attachPaginationListeners(
            () => {
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                    this.evidenceManager.setupDragAndDrop()
                }
            },
            () => {
                this.evidenceManager.setupDragAndDrop()
            },
            () => {
                const pagContainer = this.element.querySelector('#evidence-pagination-container')
                if (pagContainer) {
                    pagContainer.innerHTML = this.evidenceManager.renderPagination()
                    // Re-attach listeners after updating HTML
                    this.attachPaginationListenersRecursive()
                }
            }
        )
    }

    private closeEvidenceModal(): void {
        const modal = this.element.querySelector('#evidence-modal')
        if (modal) {
            modal.classList.remove('active')
        }
    }


    private attachReportingInterfaceListeners(): void {
        this.reportingManager.attachReportingInterfaceListeners(
            () => this.reportingManager.cancelReporting(),
            () => {
                const reportingState = this.reportingManager.getState()
                if (!reportingState.selectedViolationId) {
                    alert('Please select a violation type to continue.')
                    return
                }
                this.reportingManager.setReportingStep(2)
                const content = this.element.querySelector('#reporting-content')
                if (content) {
                    content.innerHTML = this.reportingManager.renderReportModalBody()
                    // Use requestAnimationFrame to ensure DOM is updated before setting up drop zone
                    this.requestAnimationFrame(() => {
                        this.setupDropZone()
                    })
                }
                const back = this.element.querySelector('#report-back-btn') as HTMLElement | null
                const submit = this.element.querySelector('#report-submit-btn') as HTMLElement | null
                if (submit) submit.style.display = 'inline-block'
                if (back) back.style.display = 'inline-block'
                // Re-render evidence panel to enable dragging
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                    this.evidenceManager.setupDragAndDrop()
                }
                this.attachReportingInterfaceListeners()
            },
            () => {
                this.reportingManager.setReportingStep(1)
                this.reportingManager.clearEvidenceSelection()
                const content = this.element.querySelector('#reporting-content')
                if (content) {
                    content.innerHTML = this.reportingManager.renderReportModalBody()
                }
                const back = this.element.querySelector('#report-back-btn') as HTMLElement | null
                const submit = this.element.querySelector('#report-submit-btn') as HTMLElement | null
                if (submit) submit.style.display = 'none'
                if (back) back.style.display = 'none'
                // Re-render evidence panel to disable dragging
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                    this.evidenceManager.setupDragAndDrop()
                }
                this.attachReportingInterfaceListeners()
            },
            () => {
                const result = this.reportingManager.submitReport()
                if (result.success) {
                    this.reportingManager.updateViolationCounter()
                    if (result.matchedIndex !== null) {
                        this.reportingManager.showReportResult(true)
                        this.reportingManager.maybeShowCongratulations()
                    } else {
                        this.reportingManager.showReportResult(true)
                    }
                } else {
                    this.reportingManager.updateViolationCounter()
                    this.reportingManager.showReportResult(false)
                }
                this.reportingManager.clearEvidenceSelection()
                this.render()
                this.attachEventListeners()
            },
            (fieldIndex: number) => {
                this.reportingManager.removeEvidenceFromField(fieldIndex)
                this.updateReportStep2()
            }
        )
    }

    private attachReportModalListeners(): void {
        this.reportingManager.attachReportModalListeners(
            () => { },
            () => {
                const reportingState = this.reportingManager.getState()
                if (!reportingState.selectedViolationId) {
                    alert('Please select a violation type to continue.')
                    return
                }
                this.reportingManager.setReportingStep(2)
                const body = this.element.querySelector('#report-modal-body') as HTMLElement | null
                if (body) {
                    body.innerHTML = this.reportingManager.renderReportModalBody()
                    // Use requestAnimationFrame to ensure DOM is updated before setting up drop zone
                    this.requestAnimationFrame(() => {
                        this.setupDropZone()
                    })
                }
                const backBtn = this.element.querySelector('#report-back-btn') as HTMLElement | null
                const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLElement | null
                if (submitBtn) submitBtn.style.display = 'inline-block'
                if (backBtn) backBtn.style.display = 'inline-block'
                // Re-render evidence panel to enable dragging
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                    this.evidenceManager.setupDragAndDrop()
                }
                this.attachReportModalListeners()
            },
            () => {
                this.reportingManager.setReportingStep(1)
                this.reportingManager.clearEvidenceSelection()
                const body = this.element.querySelector('#report-modal-body') as HTMLElement | null
                if (body) {
                    body.innerHTML = this.reportingManager.renderReportModalBody()
                }
                const backBtn = this.element.querySelector('#report-back-btn') as HTMLElement | null
                const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLElement | null
                if (submitBtn) submitBtn.style.display = 'none'
                if (backBtn) backBtn.style.display = 'none'
                // Re-render evidence panel to disable dragging
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                    this.evidenceManager.setupDragAndDrop()
                }
            },
            () => {
                const result = this.reportingManager.submitReport()
                const reportModal = this.element.querySelector('#report-modal') as HTMLElement | null
                if (reportModal) reportModal.classList.remove('active')
                if (result.success) {
                    this.reportingManager.updateViolationCounter()
                    if (result.matchedIndex !== null) {
                        this.reportingManager.showReportResult(true)
                        this.reportingManager.maybeShowCongratulations()
                    } else {
                        this.reportingManager.showReportResult(true)
                    }
                } else {
                    this.reportingManager.updateViolationCounter()
                    this.reportingManager.showReportResult(false)
                }
                this.reportingManager.clearEvidenceSelection()
                this.render()
                this.attachEventListeners()
            },
            (fieldIndex: number) => {
                this.reportingManager.removeEvidenceFromField(fieldIndex)
                this.updateReportStep2()
            }
        )
    }

    private attachReportResultListeners(): void {
        this.reportingManager.attachReportResultListeners(
            () => { },
            () => {
                this.reportingManager.reset()
                this.reportingManager.handleReportViolation()
            }
        )
    }


    private attachCongratsListeners(): void {
        this.reportingManager.attachCongratsListeners(
            () => { },
            () => {
                this.eventBus.emit('game:back-to-cases')
                setTimeout(() => {
                    const levels = document.querySelector('.levels-section') as HTMLElement | null
                    if (levels && 'scrollIntoView' in levels) {
                        levels.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                }, 250)
            }
        )
    }

    protected onShow(): void {
        console.log('Investigation screen shown')
    }

    protected onHide(): void {
        console.log('Investigation screen hidden')
    }
}