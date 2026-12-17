import { BaseScreen } from '../core/BaseScreen'
import { EventBus } from '../core/EventBus'
import { InvestigationDataLoader, InvestigationNode, Evidence, CaseData } from '../services/InvestigationDataLoader'
import { InvestigationScreenRPG } from './InvestigationScreenRPG'
import { InvestigationScreenEvidence } from './InvestigationScreenEvidence'
import { InvestigationScreenReporting } from './InvestigationScreenReporting'
import { InvestigationScreenRenderers } from './InvestigationScreenRenderers'
import { parseIntoSentences } from '../utils/TextUtils'
import { GlossaryUtils } from '../utils/GlossaryUtils'
import { renderBreadcrumb } from './Breadcrumb'
import { LEVELS, renderCaseTile } from './LandingPage'
import { CompletedCases } from '../services/CompletedCases'

export class InvestigationScreen extends BaseScreen {
    private currentNodeId: string = 'start'
    private caseId: string = 'easyhealthcare'
    private dataLoader: InvestigationDataLoader
    private caseData: CaseData | null = null
    private navigationHistory: string[] = []
    private nodeTitleById: Record<string, string> = {}
    private visitedNodeIds: Set<string> = new Set()
    private caseVisit: number = 0 // Goes up each time a case is opened
    private isShowingSubmissionHistory: boolean = false
    private startAtLastSentence: boolean = false
    private glossary: Record<string, string> = {}

    // Module instances
    private rpgDisplay: InvestigationScreenRPG
    private evidenceManager: InvestigationScreenEvidence
    private reportingManager: InvestigationScreenReporting
    private renderers: InvestigationScreenRenderers

    // Collapses the category-filter chips into a dropdown when they overflow one row.
    private filterLayoutObserver: ResizeObserver | null = null
    private lastFilterLayoutWidth: number = -1

    constructor(eventBus: EventBus, caseId: string = 'easyhealthcare') {
        super(eventBus)
        this.dataLoader = InvestigationDataLoader.getInstance()
        this.caseId = caseId
        this.caseData = this.dataLoader.getCase(this.caseId)
        this.currentNodeId = this.caseData?.startNode || 'start'
        this.navigationHistory = []
        this.nodeTitleById = {}
        this.visitedNodeIds.clear()
        this.glossary = this.dataLoader.getGlossary(this.caseId)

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
        // Tap-to-place fallback for touch devices: a tapped card routes into the
        // reporting flow, and the picked-up card is highlighted on re-render.
        this.evidenceManager.setPickedEvidenceGetter(() => this.reportingManager.getTapSelectedEvidenceId())
        this.evidenceManager.setChipTapHandler((evidenceId) => {
            const reportingState = this.reportingManager.getState()
            if (!reportingState.isReportingMode || reportingState.reportingStep !== 2) return
            this.reportingManager.handleEvidenceTap(evidenceId)
            this.updateReportStep2()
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
            },
            this.processTextWithGlossary.bind(this),
            this.attachGlossaryHandlers.bind(this)
        )

        this.render()
    }

    public loadCase(caseId: string): void {
        this.caseId = caseId
        this.caseData = this.dataLoader.getCase(this.caseId)
        this.currentNodeId = this.caseData?.startNode || 'start'
        this.navigationHistory = []
        this.nodeTitleById = {}
        this.caseVisit++
        // Node ids repeat across cases, and reopening a case should read as new
        this.visitedNodeIds.clear()
        this.isShowingSubmissionHistory = false
        this.glossary = this.dataLoader.getGlossary(this.caseId)
        this.evidenceManager.clearEvidence()
        this.reportingManager.reset()
        // Explicitly clear submission history and attempts when loading a new case
        const reportingState = this.reportingManager.getState()
        reportingState.submissionHistory = []
        reportingState.reportAttempts = 0
        reportingState.foundViolationData = new Map()
        reportingState.foundViolations = new Set()
        reportingState.foundViolationInstances = new Set()
        this.rpgDisplay.startCase()

        this.render()
    }

    private toggleSubmissionHistory(): void {
        this.isShowingSubmissionHistory = !this.isShowingSubmissionHistory
        this.render()
        this.attachEventListeners()

        // Ensure close button listener is attached after render
        if (this.isShowingSubmissionHistory) {
            requestAnimationFrame(() => {
                const closeHistoryBtn = this.element.querySelector('#close-submission-history')
                if (closeHistoryBtn) {
                    closeHistoryBtn.addEventListener('click', () => {
                        this.toggleSubmissionHistory()
                    })
                }
            })
        }
    }

    private renderSubmissionHistory(): string {
        const history = this.reportingManager.getSubmissionHistory()
        const violations = this.dataLoader.getViolationsForCase(this.caseId)

        if (history.length === 0) {
            return `
                <div class="submission-history-header-wrapper">
                    <button class="close-submission-history" id="close-submission-history">×</button>
                </div>
                <div class="submission-history-empty">
                    <p>No submissions yet. Start reporting violations to see your submission history here.</p>
                </div>
            `
        }

        const historyItems = history.map((entry) => {
            const violation = violations.find(v => v.id === entry.violationId)
            const fields = violation?.fields || []

            const evidenceFields = entry.evidenceByField
                .sort(([a], [b]) => a - b)
                .map(([fieldIndex, evidenceId]) => {
                    const evidence = this.dataLoader.getEvidence(this.caseId, evidenceId)
                    const field = fields[fieldIndex]
                    return {
                        fieldLabel: field?.label || `Field ${fieldIndex + 1}`,
                        evidenceTitle: evidence?.title || evidenceId,
                        evidenceKey: evidence?.key || evidenceId
                    }
                })

            const statusClass = entry.isHit ? 'hit' : entry.isDuplicate ? 'duplicate' : 'miss'
            const statusSymbol = entry.isHit ? '✓' : entry.isDuplicate ? '⚠' : '✗'
            const statusColor = entry.isHit ? '#6b9b8a' : entry.isDuplicate ? '#ffa500' : '#ff6b6b'

            return `
                <div class="submission-history-item ${statusClass}">
                    <div class="submission-history-left">
                        <div class="submission-number" style="color: ${statusColor};">
                            <span class="submission-status-symbol">${statusSymbol}</span> #${entry.attemptNumber}
                        </div>
                    </div>
                    <div class="submission-history-right">
                        <div class="submission-violation-type">
                            ${this.escapeHtmlAttribute(entry.violationTitle)}
                        </div>
                        <div class="submission-evidence-fields">
                            ${evidenceFields.map(field => `
                                <div class="submission-evidence-field">
                                    <span class="field-label">${this.escapeHtmlAttribute(field.fieldLabel)}:</span>
                                    <span class="evidence-key">[${this.escapeHtmlAttribute(field.evidenceKey)}]</span>
                                    <span class="evidence-title">${this.escapeHtmlAttribute(field.evidenceTitle)}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            `
        }).join('')

        return `
            <div class="submission-history-header-wrapper">
                <button class="close-submission-history" id="close-submission-history">×</button>
            </div>
            <div class="submission-history-list">
                ${historyItems}
            </div>
        `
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
        this.element.innerHTML = `
            <div class="main-layout-container">
                ${renderBreadcrumb(headerTitle)}
                <!-- Top Header Area -->
                <div class="header-area">
                    <div class="rpg-status-bar">
                        <div class="status-bar-left">
                            <div class="status-item">
                                <span class="status-label">Attempts:</span>
                                <span class="status-value clickable-attempts" id="attempts-value" style="cursor: pointer;">${reportAttempts}</span>
                            </div>
                        </div>
                        <div class="status-bar-right">
                            <div class="violation-progress-container">
                                ${totalViolations > 0 ? `
                                <span class="status-label">Violations:</span>
                                <div class="violation-progress-bar" data-total-violations="${totalViolations}" style="--total-violations: ${totalViolations};">
                                    <div class="violation-progress-fill" style="width: ${(foundCount / totalViolations) * 100}%"></div>
                                </div>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                    <button class="report-harm-btn" id="report-harm" ${reportingState.isReportingMode ? 'disabled' : ''}><span class="report-btn-text">Report<br>Violation</span></button>
                </div>

                    <div class="rpg-main-content">
                    <div class="investigation-wrapper">
                        <div class="investigation-container ${reportingState.isReportingMode ? 'reporting-mode' : ''} ${this.isShowingSubmissionHistory ? 'submission-history-mode' : ''}" id="investigation-container">
                            ${this.isShowingSubmissionHistory ? `
                            <div class="submission-history-container">
                                ${this.renderSubmissionHistory()}
                            </div>
                            ` : reportingState.isReportingMode ? `
                            <div class="reporting-overlay-backdrop"></div>
                            <div class="reporting-overlay-container">
                                ${this.reportingManager.renderReportingInterface()}
                            </div>
                            ` : `
                            
                            ${currentNode.type === 'policy' ? `
                            <div class="current-facts">
                                ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                                ${this.renderers.renderPolicyContainers(currentNode)}
                                <div id="glossary-box-container"></div>
                            </div>
                            ` : `
                            <div class="current-facts">
                                ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                                ${currentNode.imageSrc ? `
                                <figure class="root-context-figure"${typeof currentNode.imageSentence === 'number' ? ` data-image-sentence="${currentNode.imageSentence}" style="display:none;"` : ''}>
                                    <img class="root-context-image" src="${this.getImagePath(currentNode.imageSrc)}" alt="Case context image"/>
                                </figure>
                                ` : ''}
                                <p id="fact-description" data-full-text="${this.escapeHtmlAttribute(currentNode.description)}" tabindex="0"></p>
                                <div id="glossary-box-container"></div>
                            </div>
                            `}
                            `}
                        </div>
                        
                        <!-- Options Panel (initially hidden, appears when options are ready) -->
                        ${!reportingState.isReportingMode ? `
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
                        <details class="evidence-filter-dropdown">
                            <summary class="evidence-filter-dropdown-summary">Categories</summary>
                            <div class="evidence-filter-dropdown-menu">
                                ${this.evidenceManager.renderEvidenceTabs()}
                            </div>
                        </details>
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
                        <button id="report-submit-btn" class="btn-primary" style="display:${reportingState.reportingStep === 2 ? 'inline-block' : 'none'}" ${reportingState.reportingStep === 2 && !this.reportingManager.areAllFieldsFilled() ? 'disabled' : ''}>Submit</button>
                    </div>
                </div>
            </div>

        `

        this.attachEventListeners()
        this.attachReportModalListeners()
        this.attachReportingInterfaceListeners()

        // Set fixed heights before animation starts
        this.requestAnimationFrame(() => {
            this.setFixedHeights()
            this.rpgDisplay.start(this.startAtLastSentence)
            this.startAtLastSentence = false // Reset the flag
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

    // Re-evaluate the filter layout whenever the header's width changes, so the
    // chips collapse/expand as the panel is resized. Gated on width: collapsing
    // changes the header's height, not its width, so this can't loop.
    private setupFilterLayoutObserver(): void {
        const header = this.element.querySelector('.evidence-chest-header') as HTMLElement | null
        if (!header || typeof ResizeObserver === 'undefined') return
        if (this.filterLayoutObserver) this.filterLayoutObserver.disconnect()
        this.filterLayoutObserver = new ResizeObserver(entries => {
            const width = Math.round(entries[0].contentRect.width)
            if (width === this.lastFilterLayoutWidth) return
            this.lastFilterLayoutWidth = width
            this.updateFilterLayout()
            this.reserveEvidenceRowHeight()
        })
        this.filterLayoutObserver.observe(header)
    }

    private reserveEvidenceRowHeight(): void {
        this.evidenceManager.reserveRowHeight(Object.values(this.caseData?.evidence ?? {}))
    }

    // Collapse the inline category chips into the dropdown whenever they would
    // overflow one row beside the pager (at any screen width). Measures the chips'
    // natural single-line width in a throwaway shrink-to-fit, out-of-flow state —
    // correct even while collapsed — and compares it to the header's leftover
    // space after the pager.
    private updateFilterLayout(): void {
        const header = this.element.querySelector('.evidence-chest-header') as HTMLElement | null
        const chips = this.element.querySelector('.evidence-filter-chips') as HTMLElement | null
        const dropdown = this.element.querySelector('.evidence-filter-dropdown') as HTMLElement | null
        if (!header || !chips || !dropdown) return

        // No evidence collected yet → no filter controls to show.
        if (chips.children.length === 0) {
            header.classList.remove('filters-collapsed')
            dropdown.style.display = 'none'
            return
        }
        dropdown.style.display = ''

        // Skip until the panel is actually laid out, so we don't false-collapse
        // against a zero width while the screen is hidden.
        if (header.clientWidth === 0) return

        // Measure without painting: force a shrink-to-fit, out-of-flow layout
        // (inline styles override the .filters-collapsed `display:none`), read the
        // natural width, then restore.
        const savedStyle = chips.style.cssText
        chips.style.cssText = 'display:flex;flex-wrap:nowrap;position:absolute;visibility:hidden;left:-9999px;top:0;'
        const naturalWidth = chips.scrollWidth
        chips.style.cssText = savedStyle

        const pagination = this.element.querySelector('#evidence-pagination-container') as HTMLElement | null
        const HEADER_GAP = 12
        const pagWidth = pagination ? pagination.offsetWidth : 0
        const available = header.clientWidth - pagWidth - HEADER_GAP

        header.classList.toggle('filters-collapsed', naturalWidth > available)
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

    private processTextWithGlossary(text: string): string {
        return GlossaryUtils.processText(text, this.glossary)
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
        const processedText = this.processTextWithGlossary(decodedText)

        let index = 0
        const visit = this.caseVisit
        const nodeId = this.currentNodeId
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
                element.innerHTML = processedText.replace(/\n/g, '<br>')
                element.dataset.animating = 'false'
                element.dataset.animated = 'true'
                element.classList.remove('typewriter-cursor')
                delete (element as any).__skipAnimation
                // Attach glossary handlers in debug skip mode
                this.attachGlossaryHandlers()
                if (onComplete) {
                    onComplete()
                }
            }
        }

        const typeNext = () => {
            if (index < decodedText.length) {
                const textToDisplay = decodedText.substring(0, index + 1)
                // Process with glossary and convert newlines to HTML breaks
                const processedPartialText = this.processTextWithGlossary(textToDisplay)
                element.innerHTML = processedPartialText.replace(/\n/g, '<br>')
                index++
                // Store timeout ID for potential cancellation in debug mode
                timeoutRef.id = setTimeout(() => {
                    // Stop once the player moves on, or this would finish on behalf
                    // of the node now showing. A re-render of the same node (e.g.
                    // opening the report form) must not lose its evidence, though.
                    if (visit === this.caseVisit && nodeId === this.currentNodeId) typeNext()
                }, speed)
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

                // Attach glossary hover handlers after text is fully displayed
                this.attachGlossaryHandlers()

                if (onComplete) {
                    onComplete()
                }
            }
        }

        typeNext()
    }

    private attachGlossaryHandlers(): void {
        const glossaryTerms = this.element.querySelectorAll('.glossary-term')
        const glossaryContainer = this.element.querySelector('#glossary-box-container')

        if (!glossaryContainer) return

        glossaryTerms.forEach((term) => {
            if (term instanceof HTMLElement) {
                term.addEventListener('mouseenter', () => {
                    const definition = term.getAttribute('data-definition')
                    const termKey = term.getAttribute('data-term') || term.textContent || ''
                    if (definition) {
                        glossaryContainer.innerHTML = `
                            <div class="glossary-box visible">
                                <div class="glossary-box-term">${this.escapeHtmlForInnerHTML(termKey)}</div>
                                <div class="glossary-box-definition">${definition}</div>
                            </div>
                        `
                    }
                })

                term.addEventListener('mouseleave', () => {
                    glossaryContainer.innerHTML = ''
                })
            }
        })
    }


    private animateFeedbackTyping(element: HTMLElement, encodedText: string): void {
        // Decode the HTML-encoded text from the attribute
        const decodedText = this.decodeHtml(encodedText)

        // Split feedback into sentences
        const sentences = parseIntoSentences(decodedText)

        if (sentences.length === 0) {
            return
        }

        // Disable close button when feedback animation starts
        const closeBtn = this.element.querySelector('#reporting-close-btn') as HTMLButtonElement | null
        if (closeBtn) {
            closeBtn.disabled = true
        }

        // Disable attempts button when feedback animation starts
        const attemptsValue = this.element.querySelector('#attempts-value') as HTMLElement | null
        if (attemptsValue) {
            attemptsValue.setAttribute('data-disabled', 'true')
            attemptsValue.style.pointerEvents = 'none'
            attemptsValue.style.cursor = 'default'
        }

        // Clear the element and set up container structure
        element.innerHTML = ''
        element.classList.add('typewriter-font')

        let currentSentenceIndex = 0
        let isWaitingForInput = false
        let isDisplaying = false
        const sentenceCallbacks = new Map<HTMLElement, boolean>()
        const displayedSentenceIndices = new Set<number>()

        const enableCloseButton = () => {
            const closeBtn = this.element.querySelector('#reporting-close-btn') as HTMLButtonElement | null
            if (closeBtn) {
                closeBtn.disabled = false
            }
        }

        const enableAttemptsButton = () => {
            const attemptsValue = this.element.querySelector('#attempts-value') as HTMLElement | null
            if (attemptsValue) {
                attemptsValue.removeAttribute('data-disabled')
                attemptsValue.style.pointerEvents = 'auto'
                attemptsValue.style.cursor = 'pointer'
            }
        }

        // Remove any existing click handlers first to prevent duplicates
        const existingHandler = (element as any).__feedbackClickHandler
        if (existingHandler) {
            element.removeEventListener('click', existingHandler)
        }

        // Add click handler to the entire feedback container and parent panel
        const containerClickHandler = (e: MouseEvent) => {
            // Don't advance if clicking on buttons or other interactive elements
            const target = e.target as HTMLElement
            if (target.closest('button') || target.closest('a')) {
                return
            }

            if (isWaitingForInput && !isDisplaying) {
                e.preventDefault()
                e.stopPropagation()
                // Find the sentence with waiting-for-input class and remove it
                const waitingSentence = element.querySelector('.feedback-sentence.waiting-for-input') as HTMLElement | null
                if (waitingSentence) {
                    waitingSentence.classList.remove('waiting-for-input')
                }
                isWaitingForInput = false

                // Check if this is the final report trigger
                if ((element as any).__showFinalReport) {
                    // Show final report
                    this.showFinalReport()
                    // Clean up handlers
                    const handler = (element as any).__feedbackClickHandler
                    if (handler) {
                        element.removeEventListener('click', handler)
                        delete (element as any).__feedbackClickHandler
                    }
                    const resultContent = this.element.querySelector('.report-result-content') as HTMLElement | null
                    if (resultContent) {
                        const contentHandler = (resultContent as any).__feedbackClickHandler
                        if (contentHandler) {
                            resultContent.removeEventListener('click', contentHandler)
                            delete (resultContent as any).__feedbackClickHandler
                        }
                    }
                    delete (element as any).__showFinalReport
                    // Enable close button and attempts button when final report is shown
                    enableCloseButton()
                    enableAttemptsButton()
                } else {
                    displayNextSentence()
                }
            }
        }

        // Also attach to the report-result-content container (the middle panel)
        const resultContent = this.element.querySelector('.report-result-content') as HTMLElement | null
        if (resultContent) {
            const existingContentHandler = (resultContent as any).__feedbackClickHandler
            if (existingContentHandler) {
                resultContent.removeEventListener('click', existingContentHandler)
            }
            ; (resultContent as any).__feedbackClickHandler = containerClickHandler
            resultContent.addEventListener('click', containerClickHandler)
        }

        // Store handler reference for cleanup
        ; (element as any).__feedbackClickHandler = containerClickHandler
        element.addEventListener('click', containerClickHandler)

        const displayNextSentence = () => {
            // Prevent duplicate calls - check both flags and if we've already displayed this index
            if (isDisplaying || currentSentenceIndex >= sentences.length || displayedSentenceIndices.has(currentSentenceIndex)) {
                return
            }

            // Mark this index as being displayed
            displayedSentenceIndices.add(currentSentenceIndex)
            isDisplaying = true

            // Create a span element for this sentence (inline, not block)
            const sentenceElement = document.createElement('span')
            sentenceElement.className = 'feedback-sentence'
            sentenceElement.setAttribute('data-sentence-index', currentSentenceIndex.toString())
            // Add space before sentence if not the first one
            if (currentSentenceIndex > 0) {
                sentenceElement.style.marginLeft = '0.3em'
            }
            element.appendChild(sentenceElement)

            // Track that this element hasn't completed yet
            sentenceCallbacks.set(sentenceElement, false)

            const currentSentence = sentences[currentSentenceIndex]
            const sentenceIndex = currentSentenceIndex
            const isLastSentence = sentenceIndex === sentences.length - 1

            // Type the sentence character by character
            // typeText will handle the text (it decodes HTML entities if present)
            this.typeText(sentenceElement, currentSentence, 30, () => {
                // Prevent callback from firing multiple times for this specific element
                if (sentenceCallbacks.get(sentenceElement) === true) {
                    return
                }
                sentenceCallbacks.set(sentenceElement, true)

                // Sentence typing complete
                currentSentenceIndex++
                isDisplaying = false

                if (!isLastSentence) {
                    // Show triangle indicator for next sentence
                    sentenceElement.classList.add('waiting-for-input')
                    element.style.cursor = 'pointer'
                    const resultContent = this.element.querySelector('.report-result-content') as HTMLElement | null
                    if (resultContent) {
                        resultContent.style.cursor = 'pointer'
                    }
                    isWaitingForInput = true
                } else {
                    // Last sentence - check if all violations are found
                    // Only the report that solves the case leads to the final report;
                    // the player can keep submitting afterwards.
                    const justSolved = this.reportingManager.getState().lastReportResult
                        && this.reportingManager.areAllViolationsFound()
                    if (justSolved) {
                        // Show triangle indicator for final report
                        sentenceElement.classList.add('waiting-for-input')
                        element.style.cursor = 'pointer'
                        const resultContent = this.element.querySelector('.report-result-content') as HTMLElement | null
                        if (resultContent) {
                            resultContent.style.cursor = 'pointer'
                        }
                        isWaitingForInput = true
                            // Store flag to indicate this is for final report
                            ; (element as any).__showFinalReport = true
                        // Keep close button disabled until final report is shown
                    } else {
                        // Last sentence - enable buttons and remove click handlers
                        const handler = (element as any).__feedbackClickHandler
                        if (handler) {
                            element.removeEventListener('click', handler)
                            delete (element as any).__feedbackClickHandler
                        }
                        const resultContent = this.element.querySelector('.report-result-content') as HTMLElement | null
                        if (resultContent) {
                            const contentHandler = (resultContent as any).__feedbackClickHandler
                            if (contentHandler) {
                                resultContent.removeEventListener('click', contentHandler)
                                delete (resultContent as any).__feedbackClickHandler
                            }
                        }
                        element.style.cursor = 'default'
                        if (resultContent) {
                            resultContent.style.cursor = 'default'
                        }
                        const reportHarmBtn = this.element.querySelector('#report-harm') as HTMLButtonElement | null
                        if (reportHarmBtn) {
                            reportHarmBtn.disabled = false
                        }
                        // Enable close button and attempts button when feedback is fully displayed
                        enableCloseButton()
                        enableAttemptsButton()
                    }
                }
            })
        }

        // Start displaying the first sentence
        displayNextSentence()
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

        // Attach attempts click handler - use event delegation to handle element replacement
        const statusBar = this.element.querySelector('.rpg-status-bar')
        if (statusBar) {
            // Remove existing handler if any
            const existingHandler = (statusBar as any).__attemptsClickHandler
            if (existingHandler) {
                statusBar.removeEventListener('click', existingHandler)
            }

            const attemptsClickHandler = (e: Event) => {
                const target = e.target as HTMLElement
                const attemptsValue = target.id === 'attempts-value' ? target : target.closest('#attempts-value') as HTMLElement | null
                if (attemptsValue && !attemptsValue.hasAttribute('data-disabled')) {
                    this.toggleSubmissionHistory()
                }
            }
                ; (statusBar as any).__attemptsClickHandler = attemptsClickHandler
            statusBar.addEventListener('click', attemptsClickHandler)
        }

        // Close button listener is handled in toggleSubmissionHistory() with requestAnimationFrame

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


        // Breadcrumb "Cases" link → back to the landing page.
        this.element.querySelectorAll<HTMLElement>('.app-crumb[data-path]').forEach(crumb => {
            crumb.addEventListener('click', (event) => {
                event.preventDefault()
                const path = crumb.getAttribute('data-path')
                if (path) this.eventBus.emit('game:navigate', path)
            })
        })

        // Report harm button (always enabled)
        const reportButton = this.element.querySelector('#report-harm')
        reportButton?.addEventListener('click', () => {
            // Close submission history if it's open
            if (this.isShowingSubmissionHistory) {
                this.isShowingSubmissionHistory = false
            }
            this.reportingManager.handleReportViolation()
            // Re-render to update UI state
            this.render()
            this.attachEventListeners()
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

        // Set up resize observer for responsive pagination
        this.evidenceManager.ensureResizeObserver()

        // Collapse the category chips into a dropdown when they overflow one row.
        this.setupFilterLayoutObserver()
        this.requestAnimationFrame(() => {
            this.updateFilterLayout()
            this.reserveEvidenceRowHeight()
        })
        // Titles can wrap differently once the web font replaces the fallback.
        document.fonts?.ready.then(() => this.reserveEvidenceRowHeight())

        // Listen for itemsPerPage changes and update display
        this.element.addEventListener('itemsPerPageChanged', () => {
            const evidenceContainer = this.element.querySelector('#evidence-items-container')
            const pagContainer = this.element.querySelector('#evidence-pagination-container')
            if (evidenceContainer) {
                evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                this.evidenceManager.setupDragAndDrop()
            }
            if (pagContainer) {
                pagContainer.innerHTML = this.evidenceManager.renderPagination()
                this.attachPaginationListenersRecursive()
            }
        })

        // Animate feedback typing effect
        const feedbackElement = this.element.querySelector('.report-result-feedback') as HTMLElement | null
        if (feedbackElement && !feedbackElement.dataset.animationStarted) {
            const feedbackText = feedbackElement.getAttribute('data-feedback-text') || ''
            feedbackElement.textContent = ''
            feedbackElement.dataset.animationStarted = 'true'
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

        if (optionId === '__REPLAY__') {
            this.rpgDisplay.replay()
            return
        }

        const node = this.getCurrentNode()
        if (!node) return

        const option = node.options.find(opt => opt.id === optionId)
        if (!option) return

        // Add current node to navigation history before moving forward
        this.navigationHistory.push(this.currentNodeId)

        // Store evidence ID to add later when all facts are displayed
        // Evidence is attached to the destination node: navigating to a node collects its evidence
        const destinationNode = this.dataLoader.getNode(this.caseId, option.leadsTo)
        const evidenceIdToAdd = destinationNode?.evidence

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
            // Check if evidence is already collected
            const existingEvidence = this.evidenceManager.getEvidence()
            const isAlreadyCollected = existingEvidence.some(e => e.id === evidence.id)

            if (isAlreadyCollected) {
                // Evidence already collected, just update display without animation
                this.updateEvidenceDisplay()
                return
            }

            // Add evidence to manager first
            this.evidenceManager.addEvidence(evidence)

            // Calculate which page the new evidence will appear on
            const filteredEvidence = this.evidenceManager.getFilteredEvidence()
            const evidenceIndex = filteredEvidence.findIndex(e => e.id === evidence.id)
            const itemsPerPage = this.evidenceManager.getItemsPerPage()
            const targetPage = evidenceIndex >= 0 ? Math.floor(evidenceIndex / itemsPerPage) : 0
            // Jump straight to the card's page; fading the row out and back in
            // would read as the whole chest flashing.
            if (evidenceIndex >= 0) this.evidenceManager.setCurrentPage(targetPage)

            this.animateEvidenceToChest(evidence)
        }
    }

    private animateEvidenceToChest(evidence: Evidence): void {
        // Get source position (investigation panel area)
        const investigationContainer = this.element.querySelector('#investigation-container') as HTMLElement | null
        const targetContainer = this.element.querySelector('#evidence-items-container') as HTMLElement | null

        if (!investigationContainer || !targetContainer) {
            // Nothing to animate between, just update display immediately
            this.updateEvidenceDisplay()
            return
        }

        const sourceRect = investigationContainer.getBoundingClientRect()
        const animatingEvidenceId = evidence.id

        // Render the card hidden from the start, so it never shows in the chest
        // before the flying copy lands on it.
        this.evidenceManager.markIncoming(animatingEvidenceId)
        this.updateEvidenceDisplay()

        // Wait for DOM to update, then find the new card
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                // Find the newly added evidence card
                const newCard = targetContainer.querySelector(`[data-evidence-id="${animatingEvidenceId}"]`) as HTMLElement | null

                if (!newCard) {
                    this.evidenceManager.markLanded(animatingEvidenceId)
                    return
                }

                // Hidden cards keep their layout box, so this is the landing spot
                const newCardRect = newCard.getBoundingClientRect()
                const targetX = newCardRect.left + newCardRect.width / 2
                const targetY = newCardRect.top + newCardRect.height / 2

                // Create temporary evidence card element for animation
                const key = evidence.key || evidence.id
                const category = this.evidenceManager.getCategoryForEvidence(evidence)
                const animatedCard = document.createElement('div')
                animatedCard.className = 'evidence-chip evidence-chip-animating'
                animatedCard.innerHTML = `
                    <div class="evidence-chip-badge">
                        <span class="evidence-chip-key">${key}</span>
                        <span class="evidence-chip-category">${category}</span>
                    </div>
                    <div class="evidence-chip-header">
                        <div class="evidence-chip-title">${evidence.title}</div>
                    </div>
                `

                // Position at source
                const sourceX = sourceRect.left + sourceRect.width / 2
                const sourceY = sourceRect.top + sourceRect.height / 2

                animatedCard.style.position = 'fixed'
                animatedCard.style.left = `${sourceX}px`
                animatedCard.style.top = `${sourceY}px`
                animatedCard.style.transform = 'translate(-50%, -50%) scale(0.8)'
                animatedCard.style.opacity = '0'
                animatedCard.style.zIndex = '10000'
                animatedCard.style.pointerEvents = 'none'
                animatedCard.style.width = `${newCardRect.width}px`

                document.body.appendChild(animatedCard)

                // Calculate direct path from source to target
                const deltaX = targetX - sourceX
                const deltaY = targetY - sourceY

                // Trigger animation
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        animatedCard.style.transition = 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)'
                        animatedCard.style.opacity = '1'
                        // Direct translation to target position
                        animatedCard.style.transform = `translate(${deltaX}px, ${deltaY}px) translate(-50%, -50%) scale(1)`
                    })
                })

                // Swap the flying copy for the real card in a single frame. Look the
                // card up again: the chest may have re-rendered mid-flight.
                setTimeout(() => {
                    this.evidenceManager.markLanded(animatingEvidenceId)
                    this.element.querySelector(`[data-evidence-id="${animatingEvidenceId}"]`)
                        ?.classList.remove('evidence-chip-hiding')
                    animatedCard.remove()
                }, 550) // 0.5s flight plus the frames before it starts
            })
        })
    }

    private updateEvidenceDisplay(): void {
        this.evidenceManager.updateEvidenceDisplay(
            () => {
                const filterChipsContainer = this.element.querySelector('.evidence-filter-chips')
                if (filterChipsContainer) {
                    const tabsHtml = this.evidenceManager.renderEvidenceTabs()
                    filterChipsContainer.innerHTML = tabsHtml
                    // Mirror into the collapsed dropdown so both representations
                    // share the same chips and toggle wiring.
                    const dropdownMenu = this.element.querySelector('.evidence-filter-dropdown-menu')
                    if (dropdownMenu) dropdownMenu.innerHTML = tabsHtml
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
                    // The chip set changed — re-check whether it still fits one row.
                    this.updateFilterLayout()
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
        this.reportingManager.setupDropZone(
            (fieldIndex: number | null, evidenceId: string) => {
                if (fieldIndex !== null) {
                    this.reportingManager.addEvidenceToField(fieldIndex, evidenceId)
                } else {
                    this.reportingManager.addEvidenceToSelection(evidenceId)
                }
                this.updateReportStep2()
            },
            (fieldIndex: number) => {
                this.reportingManager.handleFieldTap(fieldIndex)
                this.updateReportStep2()
            }
        )
    }

    private updateReportStep2(): void {
        const content = this.element.querySelector('#reporting-content') as HTMLElement | null
        const modalBody = this.element.querySelector('#report-modal-body') as HTMLElement | null
        const target = content || modalBody
        const reportingState = this.reportingManager.getState()

        if (target && (reportingState.reportingStep === 2 || reportingState.reportingStep === 3)) {
            target.innerHTML = this.reportingManager.renderReportModalBody()

            if (reportingState.reportingStep === 2) {
                this.setupDropZone()
                // Re-render evidence panel to enable dragging
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                    this.evidenceManager.setupDragAndDrop()
                }
            } else if (reportingState.reportingStep === 3) {
                // Step 3: Result - trigger feedback animation
                const feedbackElement = target.querySelector('.report-result-feedback') as HTMLElement | null
                if (feedbackElement) {
                    const feedbackText = feedbackElement.getAttribute('data-feedback-text') || ''
                    feedbackElement.textContent = ''
                    if (!feedbackElement.dataset.animationStarted) {
                        feedbackElement.dataset.animationStarted = 'true'
                        this.requestAnimationFrame(() => {
                            this.animateFeedbackTyping(feedbackElement, feedbackText)
                        })
                    }
                }
            }

            if (reportingState.isReportingMode) {
                this.attachReportingInterfaceListeners()
            }
            // Update submit button state after rendering
            this.reportingManager.updateSubmitButtonState()
        }
    }

    private goBack(): void {
        if (this.navigationHistory.length === 0) return

        // Get the previous node from history
        const previousNodeId = this.navigationHistory.pop()!

        // Reset RPG display state for previous node
        this.rpgDisplay.reset()

        this.currentNodeId = previousNodeId
        this.startAtLastSentence = true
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
                // Update submit button state
                this.reportingManager.updateSubmitButtonState()
            },
            () => {
                // From step 2, go back to step 1
                this.reportingManager.setReportingStep(1)
                this.reportingManager.clearEvidenceSelection()
                const content = this.element.querySelector('#reporting-content')
                if (content) {
                    content.innerHTML = this.reportingManager.renderReportModalBody()
                }
                const back = this.element.querySelector('#report-back-btn') as HTMLElement | null
                const submit = this.element.querySelector('#report-submit-btn') as HTMLElement | null
                const reportingState = this.reportingManager.getState()
                if (submit) submit.style.display = reportingState.reportingStep === 2 ? 'inline-block' : 'none'
                if (back) back.style.display = reportingState.reportingStep === 2 ? 'inline-block' : 'none'
                // Re-render evidence panel
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                    this.evidenceManager.setupDragAndDrop()
                }
                if (reportingState.reportingStep === 2) {
                    this.setupDropZone()
                }
                this.attachReportingInterfaceListeners()
                this.reportingManager.updateSubmitButtonState()
            },
            () => {
                const result = this.submitReport()
                this.reportingManager.updateViolationCounter()
                this.updateStatusBar() // Update status bar with latest violation count
                if (result.success) {
                    this.reportingManager.showReportResult(true)
                } else {
                    this.reportingManager.showReportResult(false)
                }
                // Update to step 3 (result)
                const content = this.element.querySelector('#reporting-content')
                if (content) {
                    content.innerHTML = this.reportingManager.renderReportModalBody()
                }
                const back = this.element.querySelector('#report-back-btn') as HTMLElement | null
                const submit = this.element.querySelector('#report-submit-btn') as HTMLElement | null
                if (submit) submit.style.display = 'none'
                if (back) back.style.display = 'none'
                this.attachReportingInterfaceListeners()
                // Trigger feedback animation
                const feedbackElement = content?.querySelector('.report-result-feedback') as HTMLElement | null
                if (feedbackElement) {
                    const feedbackText = feedbackElement.getAttribute('data-feedback-text') || ''
                    feedbackElement.textContent = ''
                    if (!feedbackElement.dataset.animationStarted) {
                        feedbackElement.dataset.animationStarted = 'true'
                        this.requestAnimationFrame(() => {
                            this.animateFeedbackTyping(feedbackElement, feedbackText)
                        })
                    }
                }
            },
            (fieldIndex: number) => {
                this.reportingManager.removeEvidenceFromField(fieldIndex)
                this.updateReportStep2()
            }
        )
    }

    private attachReportModalListeners(): void {
        this.reportingManager.attachReportModalListeners(
            () => {
                // Close handler - reset and close modal
                const reportingState = this.reportingManager.getState()
                if (reportingState.reportingStep === 3) {
                    // If on result step, reset to step 1
                    this.reportingManager.reset()
                }
            },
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
                // Update submit button state
                this.reportingManager.updateSubmitButtonState()
            },
            () => {
                // From step 2, go back to step 1
                this.reportingManager.setReportingStep(1)
                this.reportingManager.clearEvidenceSelection()
                const body = this.element.querySelector('#report-modal-body') as HTMLElement | null
                if (body) {
                    body.innerHTML = this.reportingManager.renderReportModalBody()
                }
                const backBtn = this.element.querySelector('#report-back-btn') as HTMLElement | null
                const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLElement | null
                const currentState = this.reportingManager.getState()
                if (submitBtn) submitBtn.style.display = currentState.reportingStep === 2 ? 'inline-block' : 'none'
                if (backBtn) backBtn.style.display = currentState.reportingStep === 2 ? 'inline-block' : 'none'
                // Re-render evidence panel
                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    evidenceContainer.innerHTML = this.evidenceManager.renderEvidenceChestItems()
                    this.evidenceManager.setupDragAndDrop()
                }
                if (currentState.reportingStep === 2) {
                    this.setupDropZone()
                }
                this.reportingManager.updateSubmitButtonState()
            },
            () => {
                const result = this.submitReport()
                this.reportingManager.updateViolationCounter()
                this.updateStatusBar() // Update status bar with latest violation count
                if (result.success) {
                    this.reportingManager.showReportResult(true)
                } else {
                    this.reportingManager.showReportResult(false)
                }
                // Update to step 3 (result) in modal
                const body = this.element.querySelector('#report-modal-body') as HTMLElement | null
                if (body) {
                    body.innerHTML = this.reportingManager.renderReportModalBody()
                }
                const backBtn = this.element.querySelector('#report-back-btn') as HTMLElement | null
                const submitBtn = this.element.querySelector('#report-submit-btn') as HTMLElement | null
                if (submitBtn) submitBtn.style.display = 'none'
                if (backBtn) backBtn.style.display = 'none'
                this.attachReportModalListeners()
                // Trigger feedback animation
                const feedbackElement = body?.querySelector('.report-result-feedback') as HTMLElement | null
                if (feedbackElement) {
                    const feedbackText = feedbackElement.getAttribute('data-feedback-text') || ''
                    feedbackElement.textContent = ''
                    if (!feedbackElement.dataset.animationStarted) {
                        feedbackElement.dataset.animationStarted = 'true'
                        this.requestAnimationFrame(() => {
                            this.animateFeedbackTyping(feedbackElement, feedbackText)
                        })
                    }
                }
            },
            (fieldIndex: number) => {
                this.reportingManager.removeEvidenceFromField(fieldIndex)
                this.updateReportStep2()
            }
        )
    }




    protected onShow(): void {
        console.log('Investigation screen shown')
    }

    protected onHide(): void {
        console.log('Investigation screen hidden')
    }

    private updateStatusBar(): void {
        const reportingState = this.reportingManager.getState()
        const violations = this.dataLoader.getViolationsForCase(this.caseId)
        const totalViolations = violations.reduce((sum, v) => {
            const fieldSets = v.acceptableFieldEvidenceSets as Array<Record<string, string>> | undefined
            const setsCount = fieldSets && fieldSets.length > 0 ? fieldSets.length : 0
            return sum + setsCount
        }, 0)
        const foundCount = reportingState.foundViolationInstances.size
        const reportAttempts = reportingState.reportAttempts

        // Update attempts count in status bar
        const attemptsValue = this.element.querySelector('#attempts-value') as HTMLElement | null
        if (attemptsValue) {
            attemptsValue.textContent = reportAttempts.toString()
        }

        // Update violation count in status bar
        // Find the status item that contains "Violations" label
        const statusItems = this.element.querySelectorAll('.rpg-status-bar .status-item')
        statusItems.forEach((item) => {
            const label = item.querySelector('.status-label')
            if (label && label.textContent?.includes('Violations')) {
                const valueElement = item.querySelector('.status-value') as HTMLElement | null
                if (valueElement) {
                    valueElement.textContent = `${foundCount}/${totalViolations}`
                }
            }
        })

        // Update progress bar
        const progressBar = this.element.querySelector('.violation-progress-bar') as HTMLElement | null
        const progressFill = this.element.querySelector('.violation-progress-fill') as HTMLElement | null
        if (progressBar && totalViolations > 0) {
            progressBar.setAttribute('data-total-violations', totalViolations.toString())
            progressBar.style.setProperty('--total-violations', totalViolations.toString())
        }
        if (progressFill && totalViolations > 0) {
            progressFill.style.width = `${(foundCount / totalViolations) * 100}%`
        }
    }

    private submitReport(): { success: boolean } {
        const result = this.reportingManager.submitReport()
        if (this.reportingManager.areAllViolationsFound()) {
            CompletedCases.add(this.caseId)
        }
        return result
    }

    private showFinalReport(): void {
        const reportingState = this.reportingManager.getState()
        const foundCount = reportingState.foundViolationInstances.size
        const attempts = reportingState.reportAttempts
        const violationsByType = this.reportingManager.getFoundViolationsByType()

        // Flatten violations into a sequential list
        const violationSequence: Array<{ type: 'summary' } | { type: 'violation'; violationId: string; violationDef: any; data: any; groupIndex: number; instanceIndex: number }> = []

        // Add summary first
        violationSequence.push({ type: 'summary' })

        // Add violations in order
        violationsByType.forEach((violationDataList, violationId) => {
            const violationDef = this.dataLoader.getViolationDefinition(violationId)
            if (!violationDef) return

            violationDataList.forEach((data, idx) => {
                violationSequence.push({
                    type: 'violation',
                    violationId, // Add violationId to ensure correct grouping
                    violationDef,
                    data,
                    groupIndex: Array.from(violationsByType.keys()).indexOf(violationId),
                    instanceIndex: idx
                })
            })
        })

        const finalReportHTML = `
            <div class="final-report-container">
                <button class="final-report-cancel-btn" id="final-report-cancel-btn" aria-label="Close">&times;</button>
                <div id="final-report-content"></div>
            </div>
        `

        // Replace investigation container content and hide report form
        const investigationContainer = this.element.querySelector('#investigation-container') as HTMLElement | null
        if (investigationContainer) {
            investigationContainer.classList.add('final-report-mode')
            investigationContainer.classList.remove('reporting-mode')
            // Set initial state for animation
            investigationContainer.style.opacity = '0'
            investigationContainer.style.transform = 'translateY(-20px)'
            investigationContainer.innerHTML = finalReportHTML
            // Trigger animation
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    investigationContainer.style.transition = 'opacity 0.4s ease, transform 0.4s ease'
                    investigationContainer.style.opacity = '1'
                    investigationContainer.style.transform = 'translateY(0)'
                })
            })
        }

        // Hide the reporting overlay if visible
        const reportingOverlay = this.element.querySelector('.reporting-overlay-container') as HTMLElement | null
        if (reportingOverlay) {
            reportingOverlay.style.display = 'none'
        }
        const reportingBackdrop = this.element.querySelector('.reporting-overlay-backdrop') as HTMLElement | null
        if (reportingBackdrop) {
            reportingBackdrop.style.display = 'none'
        }

        // Hide evidence panel
        const evidencePanel = this.element.querySelector('#evidence-panel-bottom') as HTMLElement | null
        if (evidencePanel) {
            evidencePanel.style.display = 'none'
        }

        // Hide options panel
        const optionsPanel = this.element.querySelector('#options-panel') as HTMLElement | null
        if (optionsPanel) {
            optionsPanel.style.display = 'none'
        }

        // Start sequential display
        this.animateFinalReport(violationSequence, foundCount, attempts)
    }

    private animateFinalReport(
        violationSequence: Array<{ type: 'summary' } | { type: 'violation'; violationId: string; violationDef: any; data: any; groupIndex: number; instanceIndex: number }>,
        foundCount: number,
        attempts: number
    ): void {
        const contentContainer = this.element.querySelector('#final-report-content') as HTMLElement | null
        if (!contentContainer) return

        let currentIndex = 0
        let isWaitingForInput = false
        let isDisplaying = false
        const violationGroups = new Map<string, HTMLElement>()

        // Helper to show cancel button after animation completes
        const showCancelButton = () => {
            this.renderNextCases(contentContainer)
            const cancelBtn = this.element.querySelector('#final-report-cancel-btn') as HTMLElement | null
            if (cancelBtn) {
                setTimeout(() => {
                    cancelBtn.classList.add('visible')
                    // The invitation usually lands below the fold of a long report
                    contentContainer.querySelector('.next-cases')
                        ?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
                }, 1000)

                cancelBtn.addEventListener('click', () => {
                    this.exitFinalReport()
                })
            }
        }

        const containerClickHandler = (e: MouseEvent) => {
            const target = e.target as HTMLElement
            if (target.closest('button') || target.closest('a')) {
                return
            }

            if (isWaitingForInput && !isDisplaying) {
                e.preventDefault()
                e.stopPropagation()
                const waitingIndicator = contentContainer.querySelector('.final-report-waiting-indicator') as HTMLElement | null
                if (waitingIndicator) {
                    waitingIndicator.remove()
                }
                isWaitingForInput = false
                displayNext()
            }
        }

        contentContainer.addEventListener('click', containerClickHandler)

        const displayNext = () => {
            if (isDisplaying || currentIndex >= violationSequence.length) {
                return
            }

            isDisplaying = true
            const item = violationSequence[currentIndex]

            if (item.type === 'summary') {
                const summaryText = `Congratulations! You found ${foundCount} violation${foundCount !== 1 ? 's' : ''} in ${attempts} attempts.`
                const summaryHTML = `
                    <div class="final-report-summary">
                        <div class="final-report-summary-text"></div>
                    </div>
                `
                contentContainer.innerHTML = summaryHTML
                const summaryTextElement = contentContainer.querySelector('.final-report-summary-text') as HTMLElement | null
                if (summaryTextElement) {
                    // Animate text character by character
                    this.typeText(summaryTextElement, summaryText, 30, () => {
                        // Animation complete - format with strong tags
                        summaryTextElement.innerHTML = `Congratulations! You found <strong>${foundCount}</strong> violation${foundCount !== 1 ? 's' : ''} in <strong>${attempts}</strong> attempts.`
                        // Show indicator
                        currentIndex++
                        isDisplaying = false
                        if (currentIndex < violationSequence.length) {
                            const indicator = document.createElement('div')
                            indicator.className = 'final-report-waiting-indicator'
                            contentContainer.appendChild(indicator)
                            isWaitingForInput = true
                            contentContainer.style.cursor = 'pointer'
                        }
                    })
                } else {
                    currentIndex++
                    isDisplaying = false
                    if (currentIndex < violationSequence.length) {
                        const indicator = document.createElement('div')
                        indicator.className = 'final-report-waiting-indicator'
                        contentContainer.appendChild(indicator)
                        isWaitingForInput = true
                        contentContainer.style.cursor = 'pointer'
                    }
                }
            } else {
                // Display violation
                const { violationId, violationDef, data, instanceIndex } = item

                // Get or create violation group - use violationId for correct grouping
                let groupElement = violationGroups.get(violationId)
                if (!groupElement) {
                    groupElement = document.createElement('div')
                    groupElement.className = 'final-report-violation-group'
                    groupElement.innerHTML = `
                        <div class="final-report-violation-header">
                            <h3 class="final-report-violation-type">${violationDef.title}</h3>
                            <span class="final-report-violation-count">0 found</span>
                        </div>
                        <div class="final-report-violation-instances"></div>
                    `
                    contentContainer.appendChild(groupElement)
                    violationGroups.set(violationId, groupElement)
                }

                // Update count
                const countElement = groupElement.querySelector('.final-report-violation-count') as HTMLElement | null
                if (countElement) {
                    const instances = groupElement.querySelectorAll('.final-report-violation-instance').length + 1
                    countElement.textContent = `${instances} found`
                }

                // Add violation instance
                const instancesContainer = groupElement.querySelector('.final-report-violation-instances') as HTMLElement | null
                if (instancesContainer) {
                    const instanceElement = document.createElement('div')
                    instanceElement.className = 'final-report-violation-instance'
                    const badgeElement = document.createElement('span')
                    badgeElement.className = 'final-report-violation-badge'
                    badgeElement.textContent = `${instanceIndex + 1}`
                    instanceElement.appendChild(badgeElement)

                    if (data.feedback) {
                        const feedbackElement = document.createElement('span')
                        feedbackElement.className = 'final-report-field-description'
                        instancesContainer.appendChild(instanceElement)
                        // Animate feedback text character by character
                        this.typeText(feedbackElement, data.feedback, 30, () => {
                            // Animation complete
                            currentIndex++
                            isDisplaying = false
                            if (currentIndex < violationSequence.length) {
                                // Show indicator
                                const indicator = document.createElement('div')
                                indicator.className = 'final-report-waiting-indicator'
                                contentContainer.appendChild(indicator)
                                isWaitingForInput = true
                                contentContainer.style.cursor = 'pointer'
                            } else {
                                // All done - remove click handler
                                contentContainer.removeEventListener('click', containerClickHandler)
                                contentContainer.style.cursor = 'default'
                                showCancelButton()
                            }
                        })
                        instanceElement.appendChild(feedbackElement)
                    } else {
                        instancesContainer.appendChild(instanceElement)
                        currentIndex++
                        isDisplaying = false
                        if (currentIndex < violationSequence.length) {
                            // Show indicator
                            const indicator = document.createElement('div')
                            indicator.className = 'final-report-waiting-indicator'
                            contentContainer.appendChild(indicator)
                            isWaitingForInput = true
                            contentContainer.style.cursor = 'pointer'
                        } else {
                            // All done - remove click handler
                            contentContainer.removeEventListener('click', containerClickHandler)
                            contentContainer.style.cursor = 'default'
                            showCancelButton()
                        }
                    }
                } else {
                    currentIndex++
                    isDisplaying = false
                    if (currentIndex < violationSequence.length) {
                        // Show indicator
                        const indicator = document.createElement('div')
                        indicator.className = 'final-report-waiting-indicator'
                        contentContainer.appendChild(indicator)
                        isWaitingForInput = true
                        contentContainer.style.cursor = 'pointer'
                    } else {
                        // All done - remove click handler
                        contentContainer.removeEventListener('click', containerClickHandler)
                        contentContainer.style.cursor = 'default'
                        showCancelButton()
                    }
                }
            }
        }

        // Start with summary
        displayNext()
    }

    /** Invites the player to another case once the final report has been read. */
    private renderNextCases(container: HTMLElement): void {
        const unsolved = LEVELS.filter(level => level.id !== this.caseId && !CompletedCases.has(level.id))
        const suggestions = unsolved.slice(0, 3)
        const message = suggestions.length > 0
            ? 'Enjoying the game? Try another case.'
            : 'You solved every case. Great detective work!'

        const section = document.createElement('section')
        section.className = 'next-cases'
        section.innerHTML = `
            <p class="next-cases-message">${message}</p>
            ${suggestions.length > 0 ? `<div class="next-cases-grid">${suggestions.map(renderCaseTile).join('')}</div>` : ''}
            <button type="button" class="next-cases-all">See all cases</button>
        `
        container.appendChild(section)

        section.querySelectorAll('[data-level-id]').forEach(tile => {
            tile.addEventListener('click', () => {
                this.eventBus.emit('game:start-level', tile.getAttribute('data-level-id'))
            })
        })
        section.querySelector('.next-cases-all')!.addEventListener('click', () => {
            this.eventBus.emit('game:back-to-cases')
        })
    }

    private exitFinalReport(): void {
        // Return to root node (use the case's declared startNode, e.g. Dewey "1")
        this.currentNodeId = this.caseData?.startNode || 'start'

        // Close any reporting UI
        this.reportingManager.reset()

        // Re-render to restore the investigation state
        // All evidence and submission history are preserved in the state
        this.render()
        this.attachEventListeners()
    }
}