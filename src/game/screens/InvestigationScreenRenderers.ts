import { InvestigationNode } from '../services/InvestigationDataLoader'

export class InvestigationScreenRenderers {
    constructor(
        private escapeHtmlAttribute: (text: string) => string
    ) { }

    renderPolicyContainers(description: string): string {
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

        if (pieces.length === 0) pieces.push(description)

        return pieces
            .map((p, index) => `
                <div class="policy-container" data-policy-container-index="${index}" style="display: ${index === 0 ? 'block' : 'none'}">
                    <div class="policy-header">
                        <div class="policy-title">Privacy Policy</div>
                    </div>
                    <div class="policy-body" id="fact-description-${index}">
                        <p class="policy-quote" data-full-text="${this.escapeHtmlAttribute(p)}" data-policy-index="${index}"></p>
                    </div>
                </div>
            `)
            .join('')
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

    renderLucideIcon(iconName: 'ArrowLeft' | 'House'): string {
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
}

