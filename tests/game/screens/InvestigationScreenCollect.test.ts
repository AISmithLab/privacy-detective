import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { EventBus } from '@/game/core/EventBus'
import { InvestigationScreen } from '@/game/screens/InvestigationScreen'
import { InvestigationDataLoader } from '@/game/services/InvestigationDataLoader'

// Collecting evidence must not flash the chest: the new card stays hidden from
// its first render until the flying copy lands, and the row itself never fades.
describe('InvestigationScreen - collecting evidence', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.stubGlobal('ResizeObserver', class { observe() { } disconnect() { } })
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
        document.body.innerHTML = ''
    })

    function makeScreen(): any {
        const caseData = { id: 'c', startNode: '1', nodes: { '1': { description: 'root', options: [] } } }
        vi.spyOn(InvestigationDataLoader, 'getInstance').mockReturnValue({
            getCase: () => caseData,
            getGlossary: () => ({}),
            getViolationsForCase: () => [],
            getNode: () => caseData.nodes['1'],
            getEvidence: (_c: string, id: string) => ({ id, key: id, title: `Title ${id}`, category: 'CAT' }),
        } as any)
        vi.spyOn(InvestigationScreen.prototype as any, 'render').mockImplementation(() => { })
        const screen = new InvestigationScreen(new EventBus(), 'c') as any
        screen.element.innerHTML = `
            <div id="investigation-container"></div>
            <div class="evidence-filter-chips"></div>
            <div id="evidence-pagination-container"></div>
            <div id="evidence-items-container"></div>`
        document.body.appendChild(screen.element)
        return screen
    }

    const card = (screen: any, id: string) =>
        screen.element.querySelector(`[data-evidence-id="${id}"]`) as HTMLElement

    it('renders the new card hidden, then reveals it when the flying copy lands', () => {
        const screen = makeScreen()
        screen.addEvidence('E1')
        expect(card(screen, 'E1').classList.contains('evidence-chip-hiding')).toBe(true)

        vi.advanceTimersByTime(100)
        expect(document.querySelector('.evidence-chip-animating')).not.toBeNull()
        expect(card(screen, 'E1').classList.contains('evidence-chip-hiding')).toBe(true)

        vi.advanceTimersByTime(1000)
        expect(document.querySelector('.evidence-chip-animating')).toBeNull()
        expect(card(screen, 'E1').classList.contains('evidence-chip-hiding')).toBe(false)
    })

    it('keeps the card hidden if the chest re-renders mid-flight, and still reveals it', () => {
        const screen = makeScreen()
        screen.addEvidence('E1')
        vi.advanceTimersByTime(100)
        screen.updateEvidenceDisplay()
        expect(card(screen, 'E1').classList.contains('evidence-chip-hiding')).toBe(true)

        vi.advanceTimersByTime(1000)
        expect(card(screen, 'E1').classList.contains('evidence-chip-hiding')).toBe(false)
    })

    it('tracks overlapping flights separately', () => {
        const screen = makeScreen()
        // Wide enough for both cards to share a page
        Object.defineProperty(screen.element.querySelector('#evidence-items-container'), 'clientWidth', { value: 1000 })
        const hidden = (id: string) => card(screen, id).classList.contains('evidence-chip-hiding')

        screen.addEvidence('E1')
        vi.advanceTimersByTime(300)
        screen.addEvidence('E2')
        expect([hidden('E1'), hidden('E2')]).toEqual([true, true])

        vi.advanceTimersByTime(350) // E1 has landed, E2 is still flying
        screen.updateEvidenceDisplay()
        expect([hidden('E1'), hidden('E2')]).toEqual([false, true])

        vi.advanceTimersByTime(1000)
        expect(hidden('E2')).toBe(false)
    })

    it('switches to the new card\'s page immediately, leaving the row unfaded', () => {
        const screen = makeScreen() // jsdom has no layout, so one card fits per page
        screen.addEvidence('E1')
        vi.advanceTimersByTime(1000)
        screen.addEvidence('E2')

        expect(card(screen, 'E2')).not.toBeNull()
        expect(card(screen, 'E1')).toBeNull()
        expect(screen.element.querySelector('#evidence-items-container').className).toBe('')
    })

    it('does not transition card opacity, which would blink the card on landing', () => {
        const css = readFileSync(resolve(__dirname, '../../../src/styles/main.css'), 'utf-8')
        const rule = css.match(/\n\.evidence-chip \{([^}]*)\}/)![1].replace(/\/\*[\s\S]*?\*\//g, '')
        expect(rule).toMatch(/transition:/)
        expect(rule).not.toMatch(/transition:[^;]*\b(all|opacity)\b/)
    })
})
