import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { InvestigationScreenEvidence } from '@/game/screens/InvestigationScreenEvidence'
import { Evidence } from '@/game/services/InvestigationDataLoader'

function makeEvidence(id: string, title: string): Evidence {
    return { id, title, key: id, category: 'CAT' } as Evidence
}

describe('InvestigationScreenEvidence - empty chest hint', () => {
    it('centers on the whole panel only while there is no header content', () => {
        const ev = new InvestigationScreenEvidence(document.createElement('div'))
        expect(ev.renderEvidenceChestItems()).toContain('chest-empty')

        // Filters are showing now, so the "no match" hint centers below them.
        ev.addEvidence(makeEvidence('E1', 'T1'))
        ;(ev as any).selectedCategories.clear()
        const html = ev.renderEvidenceChestItems()
        expect(html).toContain('No evidence matches')
        expect(html).not.toContain('chest-empty')
    })
})

describe('InvestigationScreenEvidence - reserved row height', () => {
    beforeEach(() => {
        vi.stubGlobal('ResizeObserver', class { observe() { } disconnect() { } })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    function setup() {
        const element = document.createElement('div')
        element.innerHTML = '<div id="evidence-items-container"></div>'
        return { element, ev: new InvestigationScreenEvidence(element) }
    }

    it('measures every card in the case, collected or not, and cleans up after itself', () => {
        const { element, ev } = setup()
        let measured = 0
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
            measured = this.querySelectorAll('.evidence-chip').length
            return 171
        })
        ev.reserveRowHeight([makeEvidence('E1', 'T1'), makeEvidence('E2', 'T2')])

        expect(measured).toBe(2)
        expect(element.style.getPropertyValue('--evidence-row-height')).toBe('171px')
        expect(element.querySelectorAll('.evidence-chip')).toHaveLength(0)
    })

    it('keeps the previous height when the screen is not laid out', () => {
        const { element, ev } = setup() // jsdom reports offsetHeight 0
        element.style.setProperty('--evidence-row-height', '171px')
        ev.reserveRowHeight([makeEvidence('E1', 'T1')])
        expect(element.style.getPropertyValue('--evidence-row-height')).toBe('171px')
    })
})

describe('InvestigationScreenEvidence - tap-to-place chip wiring', () => {
    it('invokes the chip-tap handler when a chip is clicked in step-2 (draggable) mode', () => {
        const element = document.createElement('div')
        const ev = new InvestigationScreenEvidence(element)
        ev.setDraggableCheck(() => true) // reporting step 2
        const taps: string[] = []
        ev.setChipTapHandler((id) => taps.push(id))
        ev.addEvidence(makeEvidence('E1', 'Title 1'))

        element.innerHTML = ev.renderEvidenceChestItems()
        ev.setupDragAndDrop()

        element.querySelector('.evidence-chip[data-evidence-id="E1"]')!
            .dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(taps).toEqual(['E1'])
    })

    it('marks only the picked-up chip with the tap-selected class', () => {
        const element = document.createElement('div')
        const ev = new InvestigationScreenEvidence(element)
        ev.setDraggableCheck(() => true)
        let picked: string | null = null
        ev.setPickedEvidenceGetter(() => picked)
        ev.addEvidence(makeEvidence('E1', 'T1'))
        ev.addEvidence(makeEvidence('E2', 'T2'))

        picked = 'E2'
        const html = ev.renderEvidenceChestItems()
        expect(html).toMatch(/tap-selected[^>]*data-evidence-id="E2"/)
        expect(html).not.toMatch(/tap-selected[^>]*data-evidence-id="E1"/)
    })

    it('does not wire chip taps outside step-2 (non-draggable) mode', () => {
        const element = document.createElement('div')
        const ev = new InvestigationScreenEvidence(element)
        ev.setDraggableCheck(() => false) // ordinary investigation, not reporting
        const taps: string[] = []
        ev.setChipTapHandler((id) => taps.push(id))
        ev.addEvidence(makeEvidence('E1', 'T1'))

        element.innerHTML = ev.renderEvidenceChestItems()
        ev.setupDragAndDrop()

        element.querySelector('.evidence-chip[data-evidence-id="E1"]')
            ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        expect(taps).toEqual([])
    })
})
