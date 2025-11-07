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
    // Visited nodes tracking to determine explored branches
    private visitedNodeIds: Set<string> = new Set()
    // Reporting state
    private isReportingMode: boolean = false
    private reportingStep: 1 | 2 = 1
    private selectedViolationId: string | null = null
    private selectedEvidenceIds: Set<string> = new Set()
    // Structured reporting: evidence per field index
    private selectedEvidenceByField: Map<number, string> = new Map()
    // Result display state
    private isShowingResult: boolean = false
    private lastReportResult: boolean = false
    private matchedFeedback: string | null = null
    private isDuplicateSubmission: boolean = false
    // Starred evidence
    private starredEvidenceIds: Set<string> = new Set()
    // RPG-style display state
    private factParts: string[] = []
    private currentFactPartIndex: number = 0
    private isWaitingForInput: boolean = false
    private factDisplayElement: HTMLElement | null = null
    private choicesContainer: HTMLElement | null = null

    constructor(eventBus: EventBus, caseId: string = 'easyhealthcare') {
        super(eventBus)
        this.dataLoader = InvestigationDataLoader.getInstance()
        this.caseId = caseId
        this.caseData = this.dataLoader.getCase(this.caseId)
        this.currentNodeId = this.caseData?.startNode || 'start'
        this.evidence = [] // Reset evidence for new case
        this.navigationHistory = [] // Reset navigation history
        this.nodeTitleById = {}
        this.visitedNodeIds.clear()
        this.isShowingResult = false
        this.resetRPGDisplayState()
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
        this.isShowingResult = false
        this.resetRPGDisplayState()
        this.render()
    }


    render(): void {
        const currentNode = this.getCurrentNode()
        if (!currentNode) return

        const isRoot = this.currentNodeId === (this.caseData?.startNode || 'start')
        const questionTitle = !isRoot ? (this.nodeTitleById[this.currentNodeId] || '') : ''
        const headerTitle = this.caseData?.title || 'Case'

        // Mark current node as visited
        this.visitedNodeIds.add(this.currentNodeId)

        const totalViolations = (this.caseData?.violations || []).reduce((sum, v) => {
            const fieldSets = (v as any).acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            const setsCount = fieldSets && fieldSets.length > 0 ? fieldSets.length : 0
            return sum + setsCount
        }, 0)
        const foundCount = this.foundViolationInstances.size

        this.element.innerHTML = `
            <div class="main-layout-container">
                <div class="investigation-container ${this.isReportingMode ? 'reporting-mode' : ''}">
                    ${this.isReportingMode ? `
                    <div class="reporting-overlay-backdrop"></div>
                    <div class="reporting-overlay-container">
                        ${this.renderReportingInterface()}
                    </div>
                    ` : this.isShowingResult ? `
                    ${this.renderReportResult()}
                    ` : `
                    <div class="case-header">
                        <h1 class="case-title">${headerTitle}</h1>
                    </div>
                    
                    <div class="investigation-actions">
                        <div class="nav-actions">
                            <button class="back-btn" id="back-btn" ${this.navigationHistory.length === 0 ? 'disabled' : ''} aria-label="Back">
                                ${this.renderLucideIcon('ArrowLeft')}
                            </button>
                            <button class="home-btn" id="home-btn" ${isRoot ? 'disabled' : ''} aria-label="Home">
                                ${this.renderLucideIcon('House')}
                            </button>
                        </div>
                    </div>
                    
                    ${currentNode.type === 'policy' ? `
                    <div class="current-facts">
                        ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                        ${this.renderPolicyContainers(currentNode.description)}
                    </div>
                    ` : `
                    <div class="current-facts">
                        ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                        ${currentNode.imageSrc ? `
                        <figure class="root-context-figure">
                            <img class="root-context-image" src="${currentNode.imageSrc}" alt="Case context image"/>
                            ${currentNode.imageAttribution ? `<figcaption class="root-context-caption">${this.formatImageAttribution(currentNode.imageAttribution)}</figcaption>` : ''}
                        </figure>
                        ` : ''}
                        <p id="fact-description" data-full-text="${this.escapeHtmlAttribute(currentNode.description)}" tabindex="0"></p>
                    </div>
                    `}
                    
                    <div class="investigation-options ${isRoot ? 'root-node' : ''}" id="investigation-options-container">
                        ${this.renderInvestigationOptions()}
                    </div>
                    `}
                </div>
                
                <!-- Evidence Chest Panel -->
                <div class="evidence-chest-bar" id="evidence-chest-bar">
                    <div class="evidence-chest-header">
                        <span class="evidence-chest-title">Evidence Collected</span>
                        <span class="evidence-count-badge-wrapper">
                            <span class="evidence-count-badge" id="evidence-count-badge">${this.evidence.length}</span>
                            <span class="evidence-plus-indicator" id="evidence-plus-indicator">+1</span>
                        </span>
                    </div>
                    <div class="evidence-tabs-container">
                        ${this.renderEvidenceTabs()}
                    </div>
                    <div class="evidence-items-container" id="evidence-items-container">
                        ${this.renderEvidenceChestItems()}
                    </div>
                    <div class="evidence-chest-actions">
                        <button class="report-harm-btn" id="report-harm" ${this.isReportingMode || this.isShowingResult ? 'disabled' : ''}>Report Privacy Violation</button>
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
        this.attachReportingInterfaceListeners()
        this.attachReportResultListeners()
        this.attachCongratsListeners()

        // Set fixed heights before animation starts
        this.requestAnimationFrame(() => {
            this.setFixedHeights()
            this.startRPGDisplay()
        })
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

    private renderLucideIcon(iconName: 'ArrowLeft' | 'House'): string {
        // Lucide icon SVG paths
        const icons: Record<'ArrowLeft' | 'House', { viewBox: string; path: string }> = {
            ArrowLeft: {
                viewBox: '0 0 24 24',
                path: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>'
            },
            House: {
                viewBox: '0 0 24 24',
                path: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'
            }
        }

        const icon = icons[iconName]
        return `<svg class="btn-icon" viewBox="${icon.viewBox}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon.path}</svg>`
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

    private resetRPGDisplayState(): void {
        this.factParts = []
        this.currentFactPartIndex = 0
        this.isWaitingForInput = false
        this.factDisplayElement = null
        this.choicesContainer = null
    }

    private parseIntoSentences(text: string): string[] {
        // Split by sentence-ending punctuation, but keep the punctuation
        const sentences: string[] = []
        const regex = /([^.!?\n]+[.!?\n]+)/g
        let match: RegExpExecArray | null

        while ((match = regex.exec(text)) !== null) {
            const sentence = match[1].trim()
            if (sentence.length > 0) {
                sentences.push(sentence)
            }
        }

        // If no sentences found (e.g., no punctuation), treat the whole text as one sentence
        if (sentences.length === 0 && text.trim().length > 0) {
            sentences.push(text.trim())
        }

        // Also handle newlines as potential sentence breaks
        const result: string[] = []
        for (const sentence of sentences) {
            const lines = sentence.split(/\n+/).filter(l => l.trim().length > 0)
            if (lines.length > 1) {
                result.push(...lines)
            } else {
                result.push(sentence)
            }
        }

        return result.length > 0 ? result : [text.trim()]
    }

    private startRPGDisplay(): void {
        const currentNode = this.getCurrentNode()
        if (!currentNode) return

        // Handle policy nodes differently (keep existing behavior)
        if (currentNode.type === 'policy') {
            this.animatePolicyQuotesSequentially()
            return
        }

        // Parse facts into sentences
        const factDescription = this.element.querySelector('#fact-description') as HTMLElement | null
        if (factDescription) {
            const fullText = factDescription.getAttribute('data-full-text')
            if (fullText) {
                const decodedText = this.decodeHtml(fullText)
                this.factParts = this.parseIntoSentences(decodedText)
                this.currentFactPartIndex = 0
                this.factDisplayElement = factDescription
                this.displayNextFactPart()
            }
        }

        // Parse choices (will be displayed all at once after facts)
        this.choicesContainer = this.element.querySelector('#investigation-options-container') as HTMLElement | null
        if (this.choicesContainer && currentNode.options && currentNode.options.length > 0) {
            // Hide all choices initially - they'll be shown after all facts are displayed
            this.choicesContainer.innerHTML = ''
            this.choicesContainer.style.display = 'none'
        }
    }

    private displayNextFactPart(): void {
        if (!this.factDisplayElement || this.currentFactPartIndex >= this.factParts.length) {
            // All fact parts displayed, now show choices or finish if no choices
            const currentNode = this.getCurrentNode()
            if (currentNode && currentNode.options && currentNode.options.length > 0) {
                this.startDisplayingChoices()
            } else {
                // No choices, remove waiting indicator
                this.isWaitingForInput = false
                if (this.factDisplayElement) {
                    this.factDisplayElement.classList.remove('waiting-for-input')
                }
            }
            return
        }

        const part = this.factParts[this.currentFactPartIndex]
        const isLastPart = this.currentFactPartIndex === this.factParts.length - 1
        this.isWaitingForInput = false

        // Clear previous content and type the current part (replacing previous)
        this.factDisplayElement.textContent = ''
        this.factDisplayElement.dataset.animating = 'false'
        this.factDisplayElement.dataset.animated = 'false'

        // Type the current part
        this.typeText(this.factDisplayElement, this.escapeHtmlAttribute(part), 22, () => {
            // After typing completes, wait for user input
            const currentNode = this.getCurrentNode()
            const hasChoices = currentNode && currentNode.options && currentNode.options.length > 0

            if (isLastPart && hasChoices) {
                // Last part and has choices - prepare to show choices on next click
                this.isWaitingForInput = true
                this.factDisplayElement?.classList.add('waiting-for-input')
                this.startDisplayingChoices()
            } else if (isLastPart && !hasChoices) {
                // Last part but no choices - no more input needed
                this.isWaitingForInput = false
                this.factDisplayElement?.classList.remove('waiting-for-input')
            } else {
                // Not last part - wait for input to show next part
                this.isWaitingForInput = true
                this.factDisplayElement?.classList.add('waiting-for-input')
            }
        })
    }

    private startDisplayingChoices(): void {
        if (!this.choicesContainer) {
            return
        }

        // Show the container and wait for user input to display all choices
        // Remove inline display style to let CSS flex layout apply
        this.choicesContainer.style.removeProperty('display')
        this.isWaitingForInput = true
        // Choices will be displayed when user clicks/keys
    }

    private displayAllChoices(): void {
        if (!this.choicesContainer) {
            return
        }

        // Remove inline display style to let CSS flex layout apply (with gap spacing)
        this.choicesContainer.style.removeProperty('display')

        // Use the original renderInvestigationOptions method to maintain the exact same layout
        this.choicesContainer.innerHTML = this.renderInvestigationOptions()
        this.isWaitingForInput = false

        // Remove waiting indicator from fact element since all content is now displayed
        if (this.factDisplayElement) {
            this.factDisplayElement.classList.remove('waiting-for-input')
        }

        // Attach listeners and allow selection
        this.attachChoiceEventListeners()
    }

    private attachChoiceEventListeners(): void {
        // Re-attach listeners for all choice buttons
        this.element.querySelectorAll('.investigation-option').forEach(button => {
            // Remove existing listeners by cloning
            const newButton = button.cloneNode(true) as HTMLElement
            button.parentNode?.replaceChild(newButton, button)

            newButton.addEventListener('click', (e) => {
                // If we're still waiting for input to show choices, show them now
                if (this.isWaitingForInput && this.choicesContainer && this.choicesContainer.children.length === 0) {
                    e.preventDefault()
                    e.stopPropagation()
                    this.advanceToNextPart()
                    return
                }

                // Otherwise, handle the choice selection
                const optionId = newButton.getAttribute('data-option-id')
                if (optionId) {
                    this.selectOption(optionId)
                }
            })
        })

        // Also allow keyboard/click on choices container to show choices (only when waiting for input)
        if (this.choicesContainer && this.isWaitingForInput && this.choicesContainer.children.length === 0) {
            const container = this.choicesContainer
            // Remove existing advance handler if any
            const existingHandler = (container as any).__advanceHandler
            if (existingHandler) {
                container.removeEventListener('click', existingHandler)
            }

            const advanceHandler = (e: Event) => {
                if (this.isWaitingForInput && this.choicesContainer && this.choicesContainer.children.length === 0) {
                    // Only advance if clicking on the container itself, not on a button
                    if (e.target === container || (e.target as HTMLElement).closest('.investigation-option') === null) {
                        e.preventDefault()
                        e.stopPropagation()
                        this.advanceToNextPart()
                    }
                }
            }
            (container as any).__advanceHandler = advanceHandler
            container.addEventListener('click', advanceHandler)
        }
    }

    private advanceToNextPart(): void {
        if (!this.isWaitingForInput) return

        // Check if we're waiting to show choices (all facts displayed)
        if (this.currentFactPartIndex >= this.factParts.length - 1 &&
            this.choicesContainer &&
            this.choicesContainer.children.length === 0) {
            // All facts displayed, show all choices at once
            if (this.factDisplayElement) {
                this.factDisplayElement.classList.remove('waiting-for-input')
            }
            this.currentFactPartIndex = this.factParts.length // Mark as complete
            this.displayAllChoices()
        } else if (this.currentFactPartIndex < this.factParts.length - 1) {
            // Advance to next fact part (not the last one yet)
            this.currentFactPartIndex++
            if (this.factDisplayElement) {
                this.factDisplayElement.classList.remove('waiting-for-input')
                this.displayNextFactPart()
            }
        }
    }

    private handleRPGInput(e: KeyboardEvent | MouseEvent): void {
        if (!this.isWaitingForInput) return

        // Only handle space, enter, or click
        if (e instanceof KeyboardEvent) {
            if (e.key !== ' ' && e.key !== 'Enter') return
            e.preventDefault()
            e.stopPropagation()
        } else {
            e.preventDefault()
            e.stopPropagation()
        }

        // Always use advanceToNextPart which handles both facts and choices
        this.advanceToNextPart()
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
                    this.typeText(quote, fullText, 22, () => {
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
        element.classList.add('typewriter-cursor', 'typewriter-font')
        element.textContent = ''
        const decodedText = this.decodeHtml(fullText)
        let index = 0

        const typeNext = () => {
            if (index < decodedText.length) {
                const textToDisplay = decodedText.substring(0, index + 1)
                // Escape HTML and convert newlines to HTML breaks for proper rendering
                const escapedText = this.escapeHtmlForInnerHTML(textToDisplay)
                element.innerHTML = escapedText.replace(/\n/g, '<br>')
                index++
                setTimeout(typeNext, speed)
            } else {
                // Animation complete - mark as done
                element.dataset.animating = 'false'
                element.dataset.animated = 'true'
                // Remove only the caret; keep monospace font after finishing
                element.classList.remove('typewriter-cursor')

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
        // Show the button after typing completes
        const actionsDiv = this.element.querySelector('#report-result-actions') as HTMLElement | null
        const onComplete = () => {
            if (actionsDiv) {
                actionsDiv.style.display = 'flex'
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
        return node.options.map(option => {
            const leadsTo = option.leadsTo
            const explored = this.isBranchFullyExplored(leadsTo)
            return `
                <button class="investigation-option ${explored ? 'explored' : ''}" data-option-id="${option.id}">
                    <span class="option-text">${option.text}</span>
                    ${explored ? '<span class="option-explored-indicator" aria-label="Explored">✓</span>' : ''}
                </button>
            `
        }).join('')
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

    private getCategory(e: Evidence): string {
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

    private renderEvidenceTabs(): string {
        // Always show "All" tab, even when there's no evidence
        const tabs = [{ id: 'all', label: 'All', count: this.evidence.length }]

        // Get unique categories only if there's evidence
        if (this.evidence.length > 0) {
            const categories = new Set<string>()
            this.evidence.forEach(e => {
                categories.add(this.getCategory(e))
            })
            const sortedCategories = Array.from(categories).sort()

            tabs.push(...sortedCategories.map(cat => ({
                id: cat.toLowerCase().replace(/\s+/g, '-').replace(/\//g, '-'),
                label: cat,
                count: this.evidence.filter(e => this.getCategory(e) === cat).length
            })))
        }

        return `
            <div class="evidence-tabs">
                ${tabs.map((tab, index) => `
                    <button class="evidence-tab ${index === 0 ? 'active' : ''}" 
                            data-tab="${tab.id}" 
                            data-category="${tab.id === 'all' ? 'all' : tab.label}">
                        ${tab.label}
                        <span class="evidence-tab-count">${tab.count}</span>
                    </button>
                `).join('')}
            </div>
        `
    }

    private renderEvidenceChestItems(category: string = 'all'): string {
        if (this.evidence.length === 0) {
            return `<div class="no-evidence-in-chest">Investigate the case to collect evidence.</div>`
        }

        const filteredEvidence = category === 'all'
            ? this.evidence
            : this.evidence.filter(e => this.getCategory(e) === category)

        if (filteredEvidence.length === 0) {
            return `<div class="no-evidence-in-chest">No evidence in this category.</div>`
        }

        return filteredEvidence.map((evidence) => `
            <div class="evidence-chip" draggable="true" data-evidence-id="${evidence.id}">
                <div class="evidence-chip-header">
                    <div class="evidence-chip-title">${evidence.title}</div>
                    <button class="evidence-star-btn ${this.starredEvidenceIds.has(evidence.id) ? 'starred' : ''}" 
                            data-evidence-id="${evidence.id}" 
                            aria-label="${this.starredEvidenceIds.has(evidence.id) ? 'Unstar' : 'Star'}">
                        <span class="star-icon">${this.starredEvidenceIds.has(evidence.id) ? '★' : '☆'}</span>
                    </button>
                </div>
                <div class="evidence-chip-badge">${this.getCategory(evidence)}</div>
            </div>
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

        return this.evidence.map((evidence) => `
            <div class="evidence-item">
                <div class="evidence-item-header">
                    <h3>${evidence.title}</h3>
                    <div class="evidence-item-badge">${this.getCategory(evidence)}</div>
                </div>
            </div>
        `).join('')
    }

    private attachEventListeners(): void {
        // RPG-style input handlers for advancing parts
        const factDescription = this.element.querySelector('#fact-description') as HTMLElement | null
        if (factDescription) {
            // Remove existing listeners by cloning
            const newFactDesc = factDescription.cloneNode(true) as HTMLElement
            factDescription.parentNode?.replaceChild(newFactDesc, factDescription)
            this.factDisplayElement = newFactDesc

            newFactDesc.addEventListener('click', (e) => this.handleRPGInput(e as MouseEvent))
            newFactDesc.addEventListener('keydown', (e) => this.handleRPGInput(e as KeyboardEvent))
        }

        // Investigation option buttons - attach listeners
        // If choices are being displayed, attachChoiceEventListeners will handle it
        // Otherwise, attach normally
        if (this.choicesContainer && this.choicesContainer.children.length > 0) {
            this.attachChoiceEventListeners()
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
            this.resetRPGDisplayState()
            this.render()
        })

        // Report harm button (always enabled)
        const reportButton = this.element.querySelector('#report-harm')
        reportButton?.addEventListener('click', () => {
            this.handleReportViolation()
        })

        // Setup drag and drop for evidence chips
        this.setupDragAndDrop()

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
        this.attachEvidenceTabListeners()

        // Report result buttons
        const reportAnotherBtn = this.element.querySelector('#report-another-btn')
        reportAnotherBtn?.addEventListener('click', () => {
            this.isShowingResult = false
            this.matchedFeedback = null
            this.isDuplicateSubmission = false
            this.selectedViolationId = null
            this.selectedEvidenceIds = new Set()
            this.selectedEvidenceByField = new Map()
            this.handleReportViolation()
        })

        const reportResultCloseBtn = this.element.querySelector('#report-result-close-btn')
        reportResultCloseBtn?.addEventListener('click', () => {
            this.isShowingResult = false
            this.matchedFeedback = null
            this.isDuplicateSubmission = false
            this.selectedViolationId = null
            this.selectedEvidenceIds = new Set()
            this.selectedEvidenceByField = new Map()
            this.render()
            this.attachEventListeners()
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

    private attachEvidenceTabListeners(): void {
        const tabs = this.element.querySelectorAll('.evidence-tab')
        tabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                const target = e.currentTarget as HTMLElement
                const category = target.getAttribute('data-category') || 'all'

                // Update active tab
                tabs.forEach(t => t.classList.remove('active'))
                target.classList.add('active')

                // Update evidence items
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.renderEvidenceChestItems(category)
                    this.setupDragAndDrop()
                }
            })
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
            this.addEvidence(option.evidence)
        }

        // Record the title for the destination node as the selected question
        this.nodeTitleById[option.leadsTo] = option.text

        // Reset RPG display state for new node
        this.resetRPGDisplayState()

        // Move to next node
        this.currentNodeId = option.leadsTo
        this.render() // Re-render with new content
    }

    private addEvidence(evidenceId: string): void {
        const evidence = this.dataLoader.getEvidence(this.caseId, evidenceId)
        if (evidence && !this.evidence.find(e => e.id === evidenceId)) {
            this.evidence.push(evidence)
            this.updateEvidenceDisplay()
            this.flashEvidenceAdded()
        }
    }

    private flashEvidenceAdded(): void {
        // Use requestAnimationFrame to ensure DOM updates are complete
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                const indicator = this.element.querySelector('#evidence-plus-indicator') as HTMLElement | null
                const badge = this.element.querySelector('#evidence-count-badge') as HTMLElement | null

                if (!indicator || !badge) {
                    console.warn('Evidence indicator or badge not found')
                    return
                }

                // Reset any existing animation
                indicator.classList.remove('flash')
                badge.classList.remove('pulse')

                // Force reflow to reset animation
                void indicator.offsetHeight
                void badge.offsetHeight

                // Trigger animations
                indicator.classList.add('flash')
                badge.classList.add('pulse')

                // Remove classes after animation completes
                setTimeout(() => {
                    indicator.classList.remove('flash')
                    badge.classList.remove('pulse')
                }, 600)
            })
        })
    }

    private updateEvidenceDisplay(): void {
        const evidenceCountBadge = this.element.querySelector('#evidence-count-badge')
        if (evidenceCountBadge) {
            evidenceCountBadge.textContent = this.evidence.length.toString()
        }

        // Update evidence chest items
        const evidenceContainer = this.element.querySelector('#evidence-items-container')
        const tabsContainer = this.element.querySelector('.evidence-tabs-container')
        if (evidenceContainer) {
            // Get currently active tab
            const activeTab = this.element.querySelector('.evidence-tab.active') as HTMLElement | null
            const activeCategory = activeTab?.getAttribute('data-category') || 'all'
            evidenceContainer.innerHTML = this.renderEvidenceChestItems(activeCategory)
            this.setupDragAndDrop()
        }
        // Update tabs
        if (tabsContainer) {
            tabsContainer.innerHTML = this.renderEvidenceTabs()
            this.attachEvidenceTabListeners()
        }

        const backButton = this.element.querySelector('#back-btn') as HTMLButtonElement
        if (backButton) {
            backButton.disabled = this.navigationHistory.length === 0
        }
    }

    private setupDragAndDrop(): void {
        // Setup drag for evidence chips
        const evidenceChips = this.element.querySelectorAll('.evidence-chip[draggable="true"]')
        evidenceChips.forEach((chip) => {
            chip.addEventListener('dragstart', (e) => {
                const evidenceId = (chip as HTMLElement).getAttribute('data-evidence-id')
                if (evidenceId) {
                    const dragEvent = e as DragEvent
                    dragEvent.dataTransfer!.setData('text/plain', evidenceId)
                    dragEvent.dataTransfer!.effectAllowed = 'copy'
                    chip.classList.add('dragging')
                }
            })

            chip.addEventListener('dragend', () => {
                chip.classList.remove('dragging')
            })
        })

        // Setup star buttons
        const starButtons = this.element.querySelectorAll('.evidence-star-btn')
        starButtons.forEach(btn => {
            // Clone button to remove existing listeners
            const newBtn = btn.cloneNode(true) as HTMLElement
            btn.parentNode?.replaceChild(newBtn, btn)

            newBtn.addEventListener('click', (e) => {
                e.stopPropagation()
                e.preventDefault()
                const button = e.currentTarget as HTMLElement
                const evidenceId = button.getAttribute('data-evidence-id')
                if (evidenceId) {
                    this.toggleStarEvidence(evidenceId)
                }
            })
        })
    }

    private toggleStarEvidence(evidenceId: string): void {
        if (this.starredEvidenceIds.has(evidenceId)) {
            this.starredEvidenceIds.delete(evidenceId)
        } else {
            this.starredEvidenceIds.add(evidenceId)
        }

        // Update the UI to reflect the change
        const evidenceContainer = this.element.querySelector('#evidence-items-container')
        if (evidenceContainer) {
            const activeTab = this.element.querySelector('.evidence-tab.active') as HTMLElement | null
            const activeCategory = activeTab?.getAttribute('data-category') || 'all'
            evidenceContainer.innerHTML = this.renderEvidenceChestItems(activeCategory)
            this.setupDragAndDrop()
        }
    }

    private setupDropZone(): void {
        // Handle structured fields (multiple drop zones)
        const structuredDropZones = this.element.querySelectorAll('.report-evidence-drop-zone[data-field-index]')
        if (structuredDropZones.length > 0) {
            structuredDropZones.forEach((dropZone) => {
                const zone = dropZone as HTMLElement
                const fieldIndex = parseInt(zone.getAttribute('data-field-index') || '-1', 10)
                if (fieldIndex < 0) return

                // Remove existing listeners by cloning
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
                        // Remove evidence from other fields if it was already assigned
                        this.selectedEvidenceByField.forEach((id, idx) => {
                            if (id === evidenceId && idx !== fieldIndex) {
                                this.selectedEvidenceByField.delete(idx)
                            }
                        })
                        // Assign evidence to this field
                        this.selectedEvidenceByField.set(fieldIndex, evidenceId)
                        // Update UI
                        this.updateReportStep2()
                    }
                })
            })
            return
        }

        // Fallback: single drop zone (for violations without structured fields)
        const dropZone = this.element.querySelector('#report-evidence-drop-zone') as HTMLElement | null
        if (!dropZone) return

        // Remove existing listeners by cloning the drop zone to avoid duplicates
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
                if (!this.selectedEvidenceIds.has(evidenceId)) {
                    this.selectedEvidenceIds.add(evidenceId)
                }
                // Always update to refresh UI and show the dropped evidence
                this.updateReportStep2()
            }
        })
    }

    private updateReportStep2(): void {
        const content = this.element.querySelector('#reporting-content') as HTMLElement | null
        const modalBody = this.element.querySelector('#report-modal-body') as HTMLElement | null
        const target = content || modalBody

        if (target && this.reportingStep === 2) {
            console.log('Updating report step 2. Current selectedEvidenceIds:', Array.from(this.selectedEvidenceIds))
            target.innerHTML = this.renderReportModalBody()
            // Setup drop zone first, then attach listeners
            this.setupDropZone()
            // Only attach reporting interface listeners if we're in reporting mode
            // This avoids re-attaching listeners when we're in modal mode
            if (this.isReportingMode) {
                this.attachReportingInterfaceListeners()
            }
        }
    }

    private goBack(): void {
        if (this.navigationHistory.length === 0) return

        // Get the previous node from history
        const previousNodeId = this.navigationHistory.pop()!

        // Reset RPG display state for previous node
        this.resetRPGDisplayState()

        this.currentNodeId = previousNodeId
        this.render()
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
                        <p class=\"policy-quote\" data-full-text="${this.escapeHtmlAttribute(p)}" data-policy-index="${index}"></p>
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
            // Show guidance message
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

            // Auto-remove after 5 seconds
            setTimeout(() => {
                guidance.remove()
            }, 5000)

            // Close button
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
        // Initialize reporting state and enter reporting mode
        this.isReportingMode = true
        this.isShowingResult = false
        this.matchedFeedback = null
        this.isDuplicateSubmission = false
        this.reportingStep = 1
        this.selectedViolationId = null
        this.selectedEvidenceIds = new Set()
        this.selectedEvidenceByField = new Map()

        // Re-render to show reporting interface
        this.render()
        this.attachEventListeners()
    }

    private renderReportingInterface(): string {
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
                    <button id="report-back-btn" class="btn-secondary" style="display:${this.reportingStep === 2 ? 'inline-block' : 'none'}">Back</button>
                    <button id="report-next-btn" class="btn-primary" style="display:${this.reportingStep === 1 ? 'inline-block' : 'none'}">Next</button>
                    <button id="report-submit-btn" class="btn-primary" style="display:${this.reportingStep === 2 ? 'inline-block' : 'none'}">Submit</button>
                </div>
            </div>
        `
    }

    private cancelReporting(): void {
        this.isReportingMode = false
        this.isShowingResult = false
        this.matchedFeedback = null
        this.isDuplicateSubmission = false
        this.reportingStep = 1
        this.selectedViolationId = null
        this.selectedEvidenceIds = new Set()
        this.selectedEvidenceByField = new Map()
        this.render()
        this.attachEventListeners()
    }

    private attachReportingInterfaceListeners(): void {
        // Cancel button
        const cancelBtn = this.element.querySelector('#reporting-cancel-btn') as HTMLElement | null
        if (cancelBtn) {
            // Remove existing listeners by cloning and replacing
            const newCancelBtn = cancelBtn.cloneNode(true) as HTMLElement
            cancelBtn.parentNode?.replaceChild(newCancelBtn, cancelBtn)
            newCancelBtn.addEventListener('click', () => {
                this.cancelReporting()
            })
        }

        // Only attach if in reporting mode
        if (!this.isReportingMode) return

        const nextBtn = this.element.querySelector('#report-next-btn') as HTMLButtonElement | null
        const backBtn = this.element.querySelector('#report-back-btn') as HTMLButtonElement | null
        const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null

        // Remove existing listeners by cloning and replacing to avoid duplicate listeners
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

        // Get fresh references after cloning
        const freshNextBtn = this.element.querySelector('#report-next-btn') as HTMLButtonElement | null
        const freshBackBtn = this.element.querySelector('#report-back-btn') as HTMLButtonElement | null
        const freshSubmitBtn = this.element.querySelector('#report-submit-btn') as HTMLButtonElement | null

        // Violation selection buttons (step 1)
        const violationButtons = this.element.querySelectorAll('[data-violation-id]')
        violationButtons.forEach(btn => {
            // Remove and re-add listener to avoid duplicates
            const newBtn = btn.cloneNode(true) as HTMLElement
            btn.parentNode?.replaceChild(newBtn, btn)
            newBtn.addEventListener('click', (e) => {
                const button = e.currentTarget as HTMLElement
                const id = button.getAttribute('data-violation-id')
                if (id) {
                    // Toggle selection
                    if (this.selectedViolationId === id) {
                        this.selectedViolationId = null
                    } else {
                        this.selectedViolationId = id
                    }
                    // Re-render to update selected state
                    const content = this.element.querySelector('#reporting-content')
                    if (content) {
                        content.innerHTML = this.renderReportModalBody()
                        this.attachReportingInterfaceListeners()
                    }
                }
            })
        })

        freshNextBtn?.addEventListener('click', () => {
            const picked = this.selectedViolationId
            if (!picked) {
                alert('Please select a violation type to continue.')
                return
            }
            this.reportingStep = 2
            const content = this.element.querySelector('#reporting-content')
            if (content) {
                content.innerHTML = this.renderReportModalBody()
                // Setup drag and drop for step 2
                this.setupDropZone()
            }
            // Update button visibility
            const contentDiv = this.element.querySelector('.reporting-content') as HTMLElement | null
            if (contentDiv) {
                const next = this.element.querySelector('#report-next-btn') as HTMLElement | null
                const back = this.element.querySelector('#report-back-btn') as HTMLElement | null
                const submit = this.element.querySelector('#report-submit-btn') as HTMLElement | null
                if (next) next.style.display = 'none'
                if (submit) submit.style.display = 'inline-block'
                if (back) back.style.display = 'inline-block'
            }
            this.attachReportingInterfaceListeners()
        })

        freshBackBtn?.addEventListener('click', () => {
            this.reportingStep = 1
            // Clear field-based evidence when going back
            this.selectedEvidenceByField = new Map()
            this.selectedEvidenceIds = new Set()
            const content = this.element.querySelector('#reporting-content')
            if (content) {
                content.innerHTML = this.renderReportModalBody()
            }
            // Update button visibility
            const next = this.element.querySelector('#report-next-btn') as HTMLElement | null
            const back = this.element.querySelector('#report-back-btn') as HTMLElement | null
            const submit = this.element.querySelector('#report-submit-btn') as HTMLElement | null
            if (next) next.style.display = 'inline-block'
            if (submit) submit.style.display = 'none'
            if (back) back.style.display = 'none'
            this.attachReportingInterfaceListeners()
        })

        freshSubmitBtn?.addEventListener('click', () => {
            if (!this.selectedViolationId) return
            const violation = (this.caseData?.violations || []).find(v => v.id === this.selectedViolationId)
            if (!violation) return

            // Handle structured fields
            if (violation.fields && violation.fields.length > 0) {
                // Validate that all fields have evidence
                const allFieldsFilled = violation.fields.every((_, index) => {
                    return this.selectedEvidenceByField.has(index)
                })

                if (!allFieldsFilled) {
                    alert(`Please provide evidence for all required fields: ${violation.fields.map(f => f.label).join(', ')}`)
                    return
                }

                // Use acceptableFieldEvidenceSets for validation
                const acceptableFieldSets = (violation as any).acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
                if (!acceptableFieldSets || acceptableFieldSets.length === 0) {
                    alert('No acceptable evidence sets configured for this violation.')
                    return
                }

                const normalizeKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '_')
                const selectedByKey: Record<string, string> = {}
                const requiredKeys = new Set<string>()
                violation.fields.forEach((f, idx) => {
                    const key = normalizeKey(f.label)
                    requiredKeys.add(key)
                    const val = this.selectedEvidenceByField.get(idx)
                    if (val) selectedByKey[key] = val
                })

                let matchedIndex: number | null = null
                acceptableFieldSets.forEach((setObj, idx) => {
                    if (matchedIndex !== null) return
                    // Filter out non-evidence fields (like "feedback") for matching
                    const evidenceEntries = Object.entries(setObj).filter(([k]) => normalizeKey(k) !== 'feedback')
                    // Check that acceptable set has all required fields (excluding feedback)
                    const acceptableKeys = new Set(evidenceEntries.map(([k]) => normalizeKey(k)))
                    const hasAllFields = Array.from(requiredKeys).every(key => acceptableKeys.has(key))
                    if (!hasAllFields) return // Skip if missing required fields

                    // Check that all evidence fields in acceptable set match
                    const ok = evidenceEntries.every(([k, v]) => {
                        const key = normalizeKey(k)
                        return selectedByKey[key] === v
                    })
                    if (ok) matchedIndex = idx
                })

                // count attempts regardless of outcome
                this.reportAttempts += 1

                if (matchedIndex !== null) {
                    const instanceKey = `${violation.id}:${matchedIndex}`
                    // Check if this violation instance was already found
                    if (this.foundViolationInstances.has(instanceKey)) {
                        // Already found - show duplicate message
                        this.isDuplicateSubmission = true
                        this.matchedFeedback = null
                        this.isReportingMode = false
                        this.reportingStep = 1
                        this.selectedEvidenceIds = new Set()
                        this.selectedEvidenceByField = new Map()
                        this.showReportResult(true)
                    } else {
                        // New finding - add to found violations
                        this.isDuplicateSubmission = false
                        this.foundViolations.add(violation.id)
                        this.foundViolationInstances.add(instanceKey)
                        this.updateViolationCounter()
                        // Extract feedback from matched set if available
                        const matchedSet = acceptableFieldSets[matchedIndex]
                        const setFeedback = (matchedSet as any)?.feedback as string | undefined
                        this.matchedFeedback = setFeedback || null
                        // Keep selectedViolationId for feedback display
                        this.isReportingMode = false
                        this.reportingStep = 1
                        this.selectedEvidenceIds = new Set()
                        this.selectedEvidenceByField = new Map()
                        this.showReportResult(true)
                        this.maybeShowCongratulations()
                    }
                } else {
                    this.updateViolationCounter()
                    // Keep selectedViolationId for feedback display
                    this.matchedFeedback = null
                    this.isReportingMode = false
                    this.reportingStep = 1
                    this.showReportResult(false)
                }
                return
            }

            // Violations without fields are not supported
            alert('This violation type is not properly configured.')
        })

        // Delegated remove for structured drop zones
        const reportingContent = this.element.querySelector('#reporting-content') as HTMLElement | null
        reportingContent?.addEventListener('click', (ev) => {
            const target = ev.target as HTMLElement
            const removeBtn = target.closest('.remove-evidence-btn') as HTMLElement | null
            if (!removeBtn) return
            const fieldIndexAttr = removeBtn.getAttribute('data-field-index')
            const idx = fieldIndexAttr ? parseInt(fieldIndexAttr, 10) : -1
            if (idx >= 0) {
                this.selectedEvidenceByField.delete(idx)
                this.updateReportStep2()
            }
        })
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
        // Step 2: structured evidence selection with drag-and-drop
        const pickedViolation = (this.caseData?.violations || []).find(v => v.id === this.selectedViolationId || '')
        const pickedTitle = pickedViolation ? pickedViolation.title : 'this violation'

        // Check if violation has structured fields
        if (pickedViolation?.fields && pickedViolation.fields.length > 0) {
            // Render structured fields
            return `
                <div class="report-step">
                    <p>Drag and drop evidence from the evidence chest below to support: <strong>${pickedTitle}</strong></p>
                    <div class="report-structured-fields">
                        ${pickedViolation.fields.map((field, index) => {
                const evidenceId = this.selectedEvidenceByField.get(index)
                const evidence = evidenceId ? this.evidence.find(e => e.id === evidenceId) : null
                return `
                                <div class="report-field-container">
                                    <div class="report-field-header">
                                        <label class="report-field-label">${field.label}</label>
                                        ${field.description ? `<div class="report-field-description">${field.description}</div>` : ''}
                                    </div>
                                    <div class="report-evidence-drop-zone ${evidence ? 'occupied' : ''}" 
                                         data-field-index="${index}" 
                                         id="report-evidence-drop-zone-${index}">
                                        ${evidence ? `
                                            <div class="dropped-evidence-item" data-evidence-id="${evidence.id}">
                                                <div class="dropped-evidence-header">
                                                    <div class="dropped-evidence-title">${evidence.title}</div>
                                                    <button class="remove-evidence-btn" data-field-index="${index}" data-evidence-id="${evidence.id}" aria-label="Remove">×</button>
                                                </div>
                                                <div class="dropped-evidence-badge">${this.getCategory(evidence)}</div>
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

        // Fallback to old single drop zone for violations without structured fields
        return `
            <div class="report-step">
                <p>Drag and drop evidence from the evidence chest below that supports: <strong>${pickedTitle}</strong></p>
                <div class="report-evidence-drop-zone" id="report-evidence-drop-zone">
                    ${this.selectedEvidenceIds.size === 0 ?
                '<div class="drop-zone-placeholder">Drag evidence here from the evidence chest</div>' :
                Array.from(this.selectedEvidenceIds).map(evidenceId => {
                    const evidence = this.evidence.find(e => e.id === evidenceId)
                    if (!evidence) return ''
                    return `
                                <div class="dropped-evidence-item" data-evidence-id="${evidence.id}">
                                    <div class="dropped-evidence-header">
                                        <div class="dropped-evidence-title">${evidence.title}</div>
                                    </div>
                                    <div class="dropped-evidence-badge">${this.getCategory(evidence)}</div>
                                </div>
                            `
                }).join('')
            }
                </div>
            </div>
        `
    }

    private attachReportModalListeners(): void {
        const reportModal = this.element.querySelector('#report-modal') as HTMLElement | null
        if (!reportModal) return

        const close = () => {
            reportModal.classList.remove('active')
            // Reset state when modal is closed
            this.reportingStep = 1
            this.selectedViolationId = null
            this.selectedEvidenceIds = new Set()
            this.selectedEvidenceByField = new Map()
        }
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
                // Setup drag and drop for step 2
                this.setupDropZone()
            }
            // toggle buttons
            if (nextBtn) nextBtn.style.display = 'none'
            if (submitBtn) submitBtn.style.display = 'inline-block'
            if (backBtn) backBtn.style.display = 'inline-block'
        })

        backBtn?.addEventListener('click', () => {
            this.reportingStep = 1
            // Clear field-based evidence when going back
            this.selectedEvidenceByField = new Map()
            this.selectedEvidenceIds = new Set()
            const body = this.element.querySelector('#report-modal-body') as HTMLElement | null
            if (body) {
                body.innerHTML = this.renderReportModalBody()
            }
            if (nextBtn) nextBtn.style.display = 'inline-block'
            if (submitBtn) submitBtn.style.display = 'none'
            if (backBtn) backBtn.style.display = 'none'
        })

        submitBtn?.addEventListener('click', () => {
            if (!this.selectedViolationId) return
            const violation = (this.caseData?.violations || []).find(v => v.id === this.selectedViolationId)
            if (!violation) return

            // Handle structured fields
            if (violation.fields && violation.fields.length > 0) {
                // Validate that all fields have evidence
                const allFieldsFilled = violation.fields.every((_, index) => {
                    return this.selectedEvidenceByField.has(index)
                })

                if (!allFieldsFilled) {
                    alert(`Please provide evidence for all required fields: ${violation.fields.map(f => f.label).join(', ')}`)
                    return
                }

                // Use acceptableFieldEvidenceSets for validation
                const acceptableFieldSets = (violation as any).acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
                if (!acceptableFieldSets || acceptableFieldSets.length === 0) {
                    alert('No acceptable evidence sets configured for this violation.')
                    return
                }

                const normalizeKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '_')
                const selectedByKey: Record<string, string> = {}
                const requiredKeys = new Set<string>()
                violation.fields.forEach((f, idx) => {
                    const key = normalizeKey(f.label)
                    requiredKeys.add(key)
                    const val = this.selectedEvidenceByField.get(idx)
                    if (val) selectedByKey[key] = val
                })

                let matchedIndex: number | null = null
                acceptableFieldSets.forEach((setObj, idx) => {
                    if (matchedIndex !== null) return
                    // Filter out non-evidence fields (like "feedback") for matching
                    const evidenceEntries = Object.entries(setObj).filter(([k]) => normalizeKey(k) !== 'feedback')
                    // Check that acceptable set has all required fields (excluding feedback)
                    const acceptableKeys = new Set(evidenceEntries.map(([k]) => normalizeKey(k)))
                    const hasAllFields = Array.from(requiredKeys).every(key => acceptableKeys.has(key))
                    if (!hasAllFields) return // Skip if missing required fields

                    // Check that all evidence fields in acceptable set match
                    const ok = evidenceEntries.every(([k, v]) => {
                        const key = normalizeKey(k)
                        return selectedByKey[key] === v
                    })
                    if (ok) matchedIndex = idx
                })

                // count attempts regardless of outcome
                this.reportAttempts += 1

                if (matchedIndex !== null) {
                    const instanceKey = `${violation.id}:${matchedIndex}`
                    // Check if this violation instance was already found
                    if (this.foundViolationInstances.has(instanceKey)) {
                        // Already found - show duplicate message
                        close()
                        this.isDuplicateSubmission = true
                        this.matchedFeedback = null
                        this.isReportingMode = false
                        this.reportingStep = 1
                        this.selectedEvidenceByField = new Map()
                        this.showReportResult(true)
                    } else {
                        // New finding - add to found violations
                        close()
                        this.isDuplicateSubmission = false
                        this.foundViolations.add(violation.id)
                        this.foundViolationInstances.add(instanceKey)
                        this.updateViolationCounter()
                        // Extract feedback from matched set if available
                        const matchedSet = acceptableFieldSets[matchedIndex]
                        const setFeedback = (matchedSet as any)?.feedback as string | undefined
                        this.matchedFeedback = setFeedback || null
                        // Keep selectedViolationId for feedback display
                        this.isReportingMode = false
                        this.reportingStep = 1
                        this.selectedEvidenceByField = new Map()
                        this.showReportResult(true)
                        this.maybeShowCongratulations()
                    }
                } else {
                    this.updateViolationCounter()
                    // Keep selectedViolationId for feedback display
                    this.matchedFeedback = null
                    this.isReportingMode = false
                    this.reportingStep = 1
                    this.showReportResult(false)
                }
                return
            }

            // Violations without fields are not supported
            alert('This violation type is not properly configured.')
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
            // Setup drag and drop for step 2
            if (this.reportingStep === 2) {
                this.setupDropZone()
            }

            // Delegated remove for modal drop zones
            reportBody.addEventListener('click', (ev) => {
                const target = ev.target as HTMLElement
                const removeBtn = target.closest('.remove-evidence-btn') as HTMLElement | null
                if (!removeBtn) return
                const fieldIndex = removeBtn.getAttribute('data-field-index')
                const idx = fieldIndex ? parseInt(fieldIndex, 10) : -1
                if (idx >= 0) {
                    this.selectedEvidenceByField.delete(idx)
                    this.updateReportStep2()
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
        this.isShowingResult = true
        this.lastReportResult = isSuccess
        this.isReportingMode = false
        this.render()
        this.attachEventListeners()
    }

    private renderReportResult(): string {
        const isSuccess = this.lastReportResult

        let emoji: string
        let title: string
        let feedback: string

        if (this.isDuplicateSubmission) {
            // Duplicate submission
            emoji = '⚠️'
            title = 'Already Found'
            feedback = 'This violation has already been reported. You cannot submit the same violation instance twice.'
        } else if (isSuccess) {
            emoji = '🎉'
            title = 'Congratulations!'
            if (this.matchedFeedback) {
                // Use matched set's feedback if available
                feedback = this.matchedFeedback
            } else {
                // Success but no matched feedback - use generic message
                feedback = 'Your report is correct.'
            }
        } else {
            // Failure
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
            const fieldSets = (v as any).acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            const setsCount = fieldSets && fieldSets.length > 0 ? fieldSets.length : 0
            return sum + setsCount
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
            const fieldSets = (v as any).acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            const setsCount = fieldSets && fieldSets.length > 0 ? fieldSets.length : 0
            return sum + setsCount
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