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
        this.nodeTitleById = {}
        this.render()
    }


    render(): void {
        const currentNode = this.getCurrentNode()
        if (!currentNode) return

        const isRoot = this.currentNodeId === (this.caseData?.startNode || 'start')
        const questionTitle = !isRoot ? (this.nodeTitleById[this.currentNodeId] || '') : ''
        const headerTitle = this.caseData?.title || 'Case'

        this.element.innerHTML = `
            <div class="investigation-container">
                <div class="case-header">
                    <h1 class="case-title">${headerTitle}</h1>
                </div>
                
                ${currentNode.type === 'policy' ? `
                <div class="current-facts">
                    ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                    ${this.renderPolicyContainers(currentNode.description)}
                </div>
                ` : `
                <div class="current-facts">
                    ${questionTitle ? `<h3>${questionTitle}</h3>` : ''}
                    <p id="fact-description">${currentNode.description}</p>
                </div>
                `}
                
                <div class="investigation-options">
                    ${this.renderInvestigationOptions()}
                </div>
                
                <div class="investigation-actions">
                    <button class="back-btn" id="back-btn" ${this.navigationHistory.length === 0 ? 'disabled' : ''}>&lt;&lt; Go to the previous page</button>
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
        `

        this.attachEventListeners()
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
                    <p>Investigate different options to collect evidence of privacy violations.</p>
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

        return this.evidence.map(evidence => `
            <div class="evidence-item">
                <div class="evidence-item-header">
                    <h3>${evidence.title}</h3>
                    <div class="evidence-item-badge">${getCategory(evidence)}</div>
                </div>
                <p class="evidence-item-description">${evidence.description}</p>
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

        // Report harm button
        const reportButton = this.element.querySelector('#report-harm')
        reportButton?.addEventListener('click', () => {
            this.showEvidenceModal()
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

        // Add evidence if this option provides it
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
        }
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
            .map(p => `
                <div class=\"policy-container\">
                    <div class=\"policy-header\">
                        <div class=\"policy-title\">Privacy Policy</div>
                    </div>
                    <div class=\"policy-body\" id=\"fact-description\">
                        <p class=\"policy-quote\">${p}</p>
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

    private showEvidenceModal(): void {
        const evidenceList = this.evidence.map(e => `• ${e.title}: ${e.description}`).join('\n')
        alert(`Evidence Collected:\n\n${evidenceList}\n\nPrivacy violations found in the Premom Ovulation Tracker app!`)
    }

    protected onShow(): void {
        console.log('Investigation screen shown')
    }

    protected onHide(): void {
        console.log('Investigation screen hidden')
    }
}