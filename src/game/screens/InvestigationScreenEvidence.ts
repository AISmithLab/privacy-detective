import { Evidence } from '../services/InvestigationDataLoader'

export class InvestigationScreenEvidence {
    private evidence: Evidence[] = []
    private currentPage: number = 0
    private itemsPerPage: number = 5
    // Cards still flying into the chest; rendered hidden until they land.
    private incomingEvidenceIds: Set<string> = new Set()
    private selectedCategories: Set<string> = new Set()
    private isDraggableEnabled: () => boolean = () => false
    private onChipTap: ((evidenceId: string) => void) | null = null
    private pickedEvidenceGetter: () => string | null = () => null
    private resizeObserver: ResizeObserver | null = null

    constructor(private element: HTMLElement) {
        this.calculateItemsPerPage()
        this.setupResizeObserver()
    }

    setDraggableCheck(checkFn: () => boolean): void {
        this.isDraggableEnabled = checkFn
    }

    // Tap-to-place fallback wiring (touch devices, where native drag won't fire).
    setChipTapHandler(handler: (evidenceId: string) => void): void {
        this.onChipTap = handler
    }

    setPickedEvidenceGetter(getter: () => string | null): void {
        this.pickedEvidenceGetter = getter
    }

    getEvidence(): Evidence[] {
        return this.evidence
    }

    addEvidence(evidence: Evidence): void {
        if (!this.evidence.find(e => e.id === evidence.id)) {
            this.evidence.push(evidence)
            // Automatically enable the category for new evidence
            const category = this.getCategory(evidence)
            this.selectedCategories.add(category)
        }
    }

    clearEvidence(): void {
        this.evidence = []
        this.selectedCategories.clear()
        this.currentPage = 0
    }

    private calculateItemsPerPage(): void {
        const container = this.element.querySelector('#evidence-items-container') as HTMLElement | null
        if (!container) {
            this.itemsPerPage = 5 // Default fallback
            return
        }

        const containerWidth = container.clientWidth
        // Card max-width: 250px, gap: 10px from CSS.
        // Using max-width ensures cards are not cut off.
        const cardMaxWidth = 250
        const gap = 10

        // Calculate how many cards can fit: (containerWidth + gap) / (cardMaxWidth + gap)
        const calculatedItems = Math.floor((containerWidth + gap) / (cardMaxWidth + gap))

        // Ensure at least 1 item per page
        this.itemsPerPage = Math.max(1, calculatedItems)

        // Adjust current page if it's now out of bounds
        const filteredEvidence = this.selectedCategories.size === 0
            ? []
            : this.evidence.filter(e => this.selectedCategories.has(this.getCategory(e)))
        const totalPages = Math.ceil(filteredEvidence.length / this.itemsPerPage)
        if (this.currentPage >= totalPages && totalPages > 0) {
            this.currentPage = Math.max(0, totalPages - 1)
        }
    }

    private setupResizeObserver(): void {
        // Use ResizeObserver for better performance than window resize
        // Try to find container, but if not available, set up observer later
        const container = this.element.querySelector('#evidence-items-container') as HTMLElement | null
        if (!container) {
            // Container not available yet, will be set up when render is called
            return
        }

        // Clean up existing observer if any
        if (this.resizeObserver) {
            this.resizeObserver.disconnect()
        }

        this.resizeObserver = new ResizeObserver(() => {
            const oldItemsPerPage = this.itemsPerPage
            this.calculateItemsPerPage()

            // If itemsPerPage changed, trigger update callbacks
            if (oldItemsPerPage !== this.itemsPerPage) {
                // Dispatch a custom event that InvestigationScreen can listen to
                const event = new CustomEvent('itemsPerPageChanged', {
                    detail: { oldItemsPerPage, newItemsPerPage: this.itemsPerPage }
                })
                this.element.dispatchEvent(event)
            }
        })

        this.resizeObserver.observe(container)
    }

    ensureResizeObserver(): void {
        // Call this after rendering to ensure resize observer is set up
        const container = this.element.querySelector('#evidence-items-container') as HTMLElement | null
        if (!container) return

        // If observer doesn't exist, create it
        if (!this.resizeObserver) {
            this.setupResizeObserver()
            return
        }

        // Check if we're already observing this container
        // Since ResizeObserver doesn't expose observed elements, we'll disconnect and reconnect
        // This ensures we're always observing the current container
        this.resizeObserver.disconnect()
        this.resizeObserver.observe(container)

        // Recalculate items per page when container is available
        this.calculateItemsPerPage()
    }

    getItemsPerPage(): number {
        return this.itemsPerPage
    }

    getCategoryForEvidence(e: Evidence): string {
        return this.getCategory(e)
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
        if (this.evidence.length === 0) {
            return ''
        }

        const categories = new Set<string>()
        this.evidence.forEach(e => {
            categories.add(this.getCategory(e))
        })
        const sortedCategories = Array.from(categories).sort()

        // If no categories are selected, select all by default
        if (this.selectedCategories.size === 0) {
            sortedCategories.forEach(cat => this.selectedCategories.add(cat))
        }

        // Check if all categories are selected (for "All" button state)
        const allSelected = sortedCategories.length > 0 && sortedCategories.every(cat => this.selectedCategories.has(cat))

        // Render "All" button first
        const allButton = `
            <button class="evidence-filter-chip ${allSelected ? 'active' : ''}" 
                    data-category="__ALL__">
                All
                <span class="evidence-filter-chip-count">${this.evidence.length}</span>
            </button>
        `

        // Render individual category buttons
        const categoryButtons = sortedCategories.map(cat => {
            const isActive = this.selectedCategories.has(cat)
            return `
                <button class="evidence-filter-chip ${isActive ? 'active' : ''}" 
                        data-category="${cat}">
                    ${cat}
                    <span class="evidence-filter-chip-count">${this.evidence.filter(e => this.getCategory(e) === cat).length}</span>
                </button>
            `
        }).join('')

        return allButton + categoryButtons
    }

    renderEvidenceChestItems(): string {
        if (this.evidence.length === 0) {
            return `<div class="no-evidence-in-chest chest-empty">Investigate the case to collect evidence.</div>`
        }

        // Recalculate items per page in case container size changed
        this.calculateItemsPerPage()

        // Filter evidence by selected categories (OR logic - show if matches any selected category)
        const filteredEvidence = this.selectedCategories.size === 0
            ? []
            : this.evidence.filter(e => this.selectedCategories.has(this.getCategory(e)))

        if (filteredEvidence.length === 0) {
            return `<div class="no-evidence-in-chest">No evidence matches the selected categories.</div>`
        }

        // Reset to first page if current page is out of bounds
        const totalPages = Math.ceil(filteredEvidence.length / this.itemsPerPage)
        if (this.currentPage >= totalPages && totalPages > 0) {
            this.currentPage = Math.max(0, totalPages - 1)
        }

        // Get items for current page
        const startIndex = this.currentPage * this.itemsPerPage
        const endIndex = startIndex + this.itemsPerPage
        const pageItems = filteredEvidence.slice(startIndex, endIndex)

        return pageItems.map(evidence => this.renderChip(evidence)).join('')
    }

    private renderChip(evidence: Evidence): string {
        const classes = ['evidence-chip']
        if (evidence.id === this.pickedEvidenceGetter()) classes.push('tap-selected')
        if (this.incomingEvidenceIds.has(evidence.id)) classes.push('evidence-chip-hiding')
        return `
            <div class="${classes.join(' ')}" ${this.isDraggableEnabled() ? 'draggable="true"' : ''} data-evidence-id="${evidence.id}">
                <div class="evidence-chip-badge">
                    <span class="evidence-chip-key">${evidence.key || evidence.id}</span>
                    <span class="evidence-chip-category">${this.getCategory(evidence)}</span>
                </div>
                <div class="evidence-chip-header">
                    <div class="evidence-chip-title">${evidence.title}</div>
                </div>
            </div>
        `
    }

    // Reserve room for the tallest card in the whole case, so the chest keeps one
    // height whichever cards are showing. Measured with a throwaway hidden row.
    // Stored on the screen element so it survives re-renders.
    reserveRowHeight(allEvidence: Evidence[]): void {
        const container = this.element.querySelector('#evidence-items-container')
        if (!container) return

        const row = document.createElement('div')
        row.className = 'evidence-items-container'
        row.style.cssText = 'position:absolute;visibility:hidden;left:0;right:0;height:auto;'
        row.innerHTML = allEvidence.map(evidence => this.renderChip(evidence)).join('')
        container.after(row)
        const height = row.offsetHeight
        row.remove()

        // Zero means the screen isn't laid out yet; a later call will measure it.
        if (height > 0) this.element.style.setProperty('--evidence-row-height', `${height}px`)
    }

    renderPagination(): string {
        // Filter evidence by selected categories
        const filteredEvidence = this.selectedCategories.size === 0
            ? []
            : this.evidence.filter(e => this.selectedCategories.has(this.getCategory(e)))

        if (filteredEvidence.length <= this.itemsPerPage) {
            return ''
        }

        const totalPages = Math.ceil(filteredEvidence.length / this.itemsPerPage)
        const currentPage = this.currentPage + 1

        return `
            <div class="evidence-pagination">
                <button class="evidence-pagination-btn" id="evidence-prev-btn" ${this.currentPage === 0 ? 'disabled' : ''} aria-label="Previous page">
                    <span>‹</span>
                </button>
                <span class="evidence-pagination-info">${currentPage} / ${totalPages}</span>
                <button class="evidence-pagination-btn" id="evidence-next-btn" ${this.currentPage >= totalPages - 1 ? 'disabled' : ''} aria-label="Next page">
                    <span>›</span>
                </button>
            </div>
        `
    }

    getCurrentPage(): number {
        return this.currentPage
    }

    setCurrentPage(page: number): void {
        this.currentPage = page
    }

    markIncoming(id: string): void {
        this.incomingEvidenceIds.add(id)
    }

    markLanded(id: string): void {
        this.incomingEvidenceIds.delete(id)
    }

    getFilteredEvidence(): Evidence[] {
        // Same logic as renderEvidenceChestItems
        if (this.selectedCategories.size === 0) {
            return []
        }
        return this.evidence.filter(e => this.selectedCategories.has(this.getCategory(e)))
    }

    getTotalPages(): number {
        const filteredEvidence = this.selectedCategories.size === 0
            ? []
            : this.evidence.filter(e => this.selectedCategories.has(this.getCategory(e)))
        return Math.ceil(filteredEvidence.length / this.itemsPerPage)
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

    updateEvidenceDisplay(
        onUpdateTabs: () => void,
        onUpdateItems: () => void,
        onSetupDragAndDrop: () => void
    ): void {
        const evidenceCountBadge = this.element.querySelector('#evidence-count-badge')
        if (evidenceCountBadge) {
            evidenceCountBadge.textContent = this.evidence.length.toString()
        }

        const evidenceContainer = this.element.querySelector('#evidence-items-container')
        const filterChipsContainer = this.element.querySelector('.evidence-filter-chips')
        if (evidenceContainer) {
            onUpdateItems()
            onSetupDragAndDrop()
        }
        if (filterChipsContainer) {
            onUpdateTabs()
        }
    }

    setupDragAndDrop(): void {
        // Only set up drag and drop if draggable is enabled
        if (!this.isDraggableEnabled()) {
            return
        }

        const evidenceChips = this.element.querySelectorAll('.evidence-chip[draggable="true"]')
        evidenceChips.forEach((chip) => {
            // Clone and replace to avoid duplicate listeners
            const newChip = chip.cloneNode(true) as HTMLElement
            chip.parentNode?.replaceChild(newChip, chip)

            newChip.addEventListener('dragstart', (e) => {
                const evidenceId = newChip.getAttribute('data-evidence-id')
                if (evidenceId) {
                    const dragEvent = e as DragEvent
                    dragEvent.dataTransfer!.setData('text/plain', evidenceId)
                    dragEvent.dataTransfer!.effectAllowed = 'copy'
                    newChip.classList.add('dragging')
                }
            })

            newChip.addEventListener('dragend', () => {
                newChip.classList.remove('dragging')
            })

            // Tap fallback (no-op drag on touch): a plain click/tap picks up the
            // card. A real drag suppresses the click, so the two don't conflict.
            newChip.addEventListener('click', () => {
                const evidenceId = newChip.getAttribute('data-evidence-id')
                if (evidenceId) {
                    this.onChipTap?.(evidenceId)
                }
            })
        })
    }

    attachTabListeners(
        onUpdateItems: () => void,
        onSetupDragAndDrop: () => void,
        onUpdatePagination: () => void
    ): void {
        const chips = this.element.querySelectorAll('.evidence-filter-chip')
        chips.forEach(chip => {
            // Clone and replace to ensure clean event listeners
            const newChip = chip.cloneNode(true) as HTMLElement
            chip.parentNode?.replaceChild(newChip, chip)

            newChip.addEventListener('click', (e) => {
                const target = e.currentTarget as HTMLElement
                const category = target.getAttribute('data-category')

                if (!category) return

                // Get all available categories
                const categories = new Set<string>()
                this.evidence.forEach(e => {
                    categories.add(this.getCategory(e))
                })
                const sortedCategories = Array.from(categories).sort()

                // Re-query chips after potential DOM updates
                const allChips = this.element.querySelectorAll('.evidence-filter-chip')

                // Handle "All" button
                if (category === '__ALL__') {
                    const allSelected = sortedCategories.length > 0 && sortedCategories.every(cat => this.selectedCategories.has(cat))

                    if (allSelected) {
                        // Turn all off
                        this.selectedCategories.clear()
                        allChips.forEach(c => {
                            c.classList.remove('active')
                        })
                    } else {
                        // Turn all on
                        sortedCategories.forEach(cat => {
                            this.selectedCategories.add(cat)
                        })
                        allChips.forEach(c => {
                            const cat = c.getAttribute('data-category')
                            if (cat && (cat === '__ALL__' || this.selectedCategories.has(cat))) {
                                c.classList.add('active')
                            } else {
                                c.classList.remove('active')
                            }
                        })
                    }
                } else {
                    // Handle individual category
                    const allSelected = sortedCategories.length > 0 && sortedCategories.every(cat => this.selectedCategories.has(cat))

                    if (allSelected) {
                        // When "All" is active, clicking a category excludes it (turns it off)
                        // Turn off "All" button and deselect the clicked category
                        this.selectedCategories.delete(category)
                        target.classList.remove('active')

                        // Update "All" button
                        const allButton = Array.from(allChips).find(c => c.getAttribute('data-category') === '__ALL__')
                        if (allButton) {
                            allButton.classList.remove('active')
                        }
                    } else {
                        // Normal toggle behavior when "All" is not active
                        if (this.selectedCategories.has(category)) {
                            this.selectedCategories.delete(category)
                            target.classList.remove('active')
                        } else {
                            this.selectedCategories.add(category)
                            target.classList.add('active')
                        }

                        // Check if all are now selected, and update "All" button
                        const nowAllSelected = sortedCategories.length > 0 && sortedCategories.every(cat => this.selectedCategories.has(cat))
                        const allButton = Array.from(allChips).find(c => c.getAttribute('data-category') === '__ALL__')
                        if (allButton) {
                            if (nowAllSelected) {
                                allButton.classList.add('active')
                            } else {
                                allButton.classList.remove('active')
                            }
                        }
                    }
                }

                // Re-sync the active state on every chip from the source of
                // truth, so the inline row and the collapsed dropdown menu (which
                // both render the same data-category chips) stay consistent no
                // matter which one was clicked.
                const finalAllSelected = sortedCategories.length > 0 && sortedCategories.every(cat => this.selectedCategories.has(cat))
                this.element.querySelectorAll('.evidence-filter-chip').forEach(c => {
                    const cat = c.getAttribute('data-category')
                    const isActive = cat === '__ALL__' ? finalAllSelected : (!!cat && this.selectedCategories.has(cat))
                    c.classList.toggle('active', isActive)
                })

                // Reset to first page when changing filters
                this.currentPage = 0

                const evidenceContainer = this.element.querySelector('#evidence-items-container')
                if (evidenceContainer) {
                    onUpdateItems()
                    onUpdatePagination()
                    onSetupDragAndDrop()
                }
            })
        })
    }

    attachPaginationListeners(
        onUpdateItems: () => void,
        onSetupDragAndDrop: () => void,
        onUpdatePagination: () => void
    ): void {
        const prevBtn = this.element.querySelector('#evidence-prev-btn')
        const nextBtn = this.element.querySelector('#evidence-next-btn')

        // Clone and replace to avoid duplicate listeners
        if (prevBtn) {
            const newPrevBtn = prevBtn.cloneNode(true) as HTMLElement
            prevBtn.parentNode?.replaceChild(newPrevBtn, prevBtn)
            newPrevBtn.addEventListener('click', () => {
                if (this.currentPage > 0) {
                    this.currentPage--
                    onUpdateItems()
                    onUpdatePagination()
                    onSetupDragAndDrop()
                }
            })
        }

        if (nextBtn) {
            const newNextBtn = nextBtn.cloneNode(true) as HTMLElement
            nextBtn.parentNode?.replaceChild(newNextBtn, nextBtn)
            newNextBtn.addEventListener('click', () => {
                const totalPages = this.getTotalPages()
                if (this.currentPage < totalPages - 1) {
                    this.currentPage++
                    onUpdateItems()
                    onUpdatePagination()
                    onSetupDragAndDrop()
                }
            })
        }
    }
}

