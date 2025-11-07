import { InvestigationNode, CaseData } from '../services/InvestigationDataLoader'

export class InvestigationScreenRenderers {
    constructor(
        private element: HTMLElement,
        private escapeHtmlAttribute: (text: string) => string,
        private formatImageAttribution: (attribution: string) => string,
        private renderLucideIcon: (iconName: 'ArrowLeft' | 'House') => string
    ) {}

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
        isBranchFullyExplored: (startNodeId: string) => boolean
    ): string {
        if (!node) return ''
        return node.options.map(option => {
            const leadsTo = option.leadsTo
            const explored = isBranchFullyExplored(leadsTo)
            return `
                <button class="investigation-option ${explored ? 'explored' : ''}" data-option-id="${option.id}">
                    <span class="option-text">${option.text}</span>
                    ${explored ? '<span class="option-explored-indicator" aria-label="Explored">✓</span>' : ''}
                </button>
            `
        }).join('')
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

