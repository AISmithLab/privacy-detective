import { InvestigationNode } from '../services/InvestigationDataLoader'

export class InvestigationScreenRenderers {
    constructor(
        private escapeHtmlAttribute: (text: string) => string
    ) { }

    renderPolicyContainers(node: InvestigationNode): string {
        const introText = node.intro || ''
        const quoteText = node.quote || node.description || ''
        const quoteTitle = node.quoteTitle || 'Privacy Policy'

        if (!quoteText) {
            return ''
        }

        const introHtml = introText ? `
            <div data-policy-intro="true" style="display: none;">
                <p data-full-text="${this.escapeHtmlAttribute(introText)}"></p>
            </div>
        ` : ''

        const policyContainer = `
            <div class="policy-container" data-policy-container-index="0" style="display: none;">
                <div class="policy-header">
                    <div class="policy-title">${this.escapeHtmlAttribute(quoteTitle)}</div>
                </div>
                <div class="policy-body" id="fact-description-0">
                    <p class="policy-quote" data-full-text="${this.escapeHtmlAttribute(quoteText)}" data-policy-index="0"></p>
                </div>
            </div>
        `

        return introHtml + policyContainer
    }

    renderInvestigationOptions(
        node: InvestigationNode,
        isBranchFullyExplored: (startNodeId: string) => boolean,
        showBack: boolean = false
    ): string {
        if (!node) return ''

        const regularOptions = (node.options || []).map(option => {
            const leadsTo = option.leadsTo
            const explored = isBranchFullyExplored(leadsTo)
            return `
                <button class="investigation-option ${explored ? 'explored' : ''}" data-option-id="${option.id}">
                    <span class="option-text">${option.text}</span>
                    ${explored ? '<span class="option-explored-indicator" aria-label="Explored">✓</span>' : ''}
                </button>
            `
        }).join('')

        // Add back option if requested (when not at root and has navigation history)
        const isLeafNode = !node.options || node.options.length === 0

        const backOption = showBack ? `
            <button class="investigation-option investigation-option-back" data-option-id="__BACK__">
                <span class="option-text">← Go Back</span>
            </button>
        ` : ''

        // If it's a leaf node with no options and no back option, return empty
        if (isLeafNode && !showBack) {
            return ''
        }

        return regularOptions + backOption
    }
}

