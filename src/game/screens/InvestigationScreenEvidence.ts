import { Evidence } from '../services/InvestigationDataLoader'

export class InvestigationScreenEvidence {
    private evidence: Evidence[] = []
    private starredEvidenceIds: Set<string> = new Set()

    constructor(private element: HTMLElement) {}

    getEvidence(): Evidence[] {
        return this.evidence
    }

    addEvidence(evidence: Evidence): void {
        if (!this.evidence.find(e => e.id === evidence.id)) {
            this.evidence.push(evidence)
        }
    }

    clearEvidence(): void {
        this.evidence = []
        this.starredEvidenceIds.clear()
    }

    getCategory(e: Evidence): string {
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

    renderEvidenceTabs(): string {
        const tabs = [{ id: 'all', label: 'All', count: this.evidence.length }]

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

    renderEvidenceChestItems(category: string = 'all'): string {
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

    renderEvidenceModal(): string {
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

    toggleStar(evidenceId: string): void {
        if (this.starredEvidenceIds.has(evidenceId)) {
            this.starredEvidenceIds.delete(evidenceId)
        } else {
            this.starredEvidenceIds.add(evidenceId)
        }
    }

    isStarred(evidenceId: string): boolean {
        return this.starredEvidenceIds.has(evidenceId)
    }

    updateEvidenceDisplay(
        onUpdateTabs: () => void,
        onUpdateItems: (category: string) => void,
        onSetupDragAndDrop: () => void
    ): void {
        const evidenceCountBadge = this.element.querySelector('#evidence-count-badge')
        if (evidenceCountBadge) {
            evidenceCountBadge.textContent = this.evidence.length.toString()
        }

        const evidenceContainer = this.element.querySelector('#evidence-items-container')
        const tabsContainer = this.element.querySelector('.evidence-tabs-container')
        if (evidenceContainer) {
            const activeTab = this.element.querySelector('.evidence-tab.active') as HTMLElement | null
            const activeCategory = activeTab?.getAttribute('data-category') || 'all'
            onUpdateItems(activeCategory)
            onSetupDragAndDrop()
        }
        if (tabsContainer) {
            onUpdateTabs()
        }
    }

    flashEvidenceAdded(): void {
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                const indicator = this.element.querySelector('#evidence-plus-indicator') as HTMLElement | null
                const badge = this.element.querySelector('#evidence-count-badge') as HTMLElement | null

                if (!indicator || !badge) {
                    console.warn('Evidence indicator or badge not found')
                    return
                }

                indicator.classList.remove('flash')
                badge.classList.remove('pulse')

                void indicator.offsetHeight
                void badge.offsetHeight

                indicator.classList.add('flash')
                badge.classList.add('pulse')

                setTimeout(() => {
                    indicator.classList.remove('flash')
                    badge.classList.remove('pulse')
                }, 600)
            })
        })
    }

    setupDragAndDrop(
        onToggleStar: (evidenceId: string) => void
    ): void {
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

        const starButtons = this.element.querySelectorAll('.evidence-star-btn')
        starButtons.forEach(btn => {
            const newBtn = btn.cloneNode(true) as HTMLElement
            btn.parentNode?.replaceChild(newBtn, btn)

            newBtn.addEventListener('click', (e) => {
                e.stopPropagation()
                e.preventDefault()
                const button = e.currentTarget as HTMLElement
                const evidenceId = button.getAttribute('data-evidence-id')
                if (evidenceId) {
                    onToggleStar(evidenceId)
                }
            })
        })
    }

    attachTabListeners(
        onUpdateItems: (category: string) => void,
        onSetupDragAndDrop: () => void
    ): void {
        const tabs = this.element.querySelectorAll('.evidence-tab')
        tabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                const target = e.currentTarget as HTMLElement
                const category = target.getAttribute('data-category') || 'all'

                tabs.forEach(t => t.classList.remove('active'))
                target.classList.add('active')

                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    onUpdateItems(category)
                    onSetupDragAndDrop()
                }
            })
        })
    }
}

