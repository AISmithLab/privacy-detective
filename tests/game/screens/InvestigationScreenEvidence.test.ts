import { describe, it, expect } from 'vitest'
import { InvestigationScreenEvidence } from '@/game/screens/InvestigationScreenEvidence'
import { Evidence } from '@/game/services/InvestigationDataLoader'

function makeEvidence(id: string, title: string): Evidence {
    return { id, title, key: id, category: 'CAT' } as Evidence
}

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
