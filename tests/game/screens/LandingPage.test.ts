import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { EventBus } from '@/game/core/EventBus'
import { LandingPage } from '@/game/screens/LandingPage'

/**
 * Regression guard for the landing page case grid.
 *
 * The homepage renders from a hardcoded `levels` array, NOT from the case files
 * in src/game/data/cases/. Adding a case JSON without a matching card silently
 * hides it (this is why only 3 of the cases originally showed). All cards now
 * render together in a responsive grid, so the test reads the full rendered set
 * in one pass and compares it to the case files on disk.
 */
const CASES_DIR = resolve(__dirname, '../../../src/game/data/cases')

function caseIdsFromDisk(): string[] {
    return readdirSync(CASES_DIR)
        .filter(f => f.endsWith('.json'))
        .map(f => {
            const data = JSON.parse(readFileSync(resolve(CASES_DIR, f), 'utf-8'))
            return data.id as string
        })
}

function renderedCardIds(page: LandingPage): string[] {
    const cards = page.getElement().querySelectorAll('.level-card[data-level-id]')
    return Array.from(cards).map(c => c.getAttribute('data-level-id') as string)
}

describe('LandingPage — every case file has a card', () => {
    it('renders one card per case JSON on disk', () => {
        const onDisk = caseIdsFromDisk().sort()
        const rendered = [...new Set(renderedCardIds(new LandingPage(new EventBus())))].sort()

        const missing = onDisk.filter(id => !rendered.includes(id))
        expect(missing, `case files with no landing-page card: ${missing.join(', ')}`).toEqual([])
    })

    it('does not render cards for cases that have no JSON file', () => {
        const onDisk = caseIdsFromDisk()
        const rendered = renderedCardIds(new LandingPage(new EventBus()))

        const orphans = rendered.filter(id => !onDisk.includes(id))
        expect(orphans, `landing-page cards with no case file: ${orphans.join(', ')}`).toEqual([])
    })
})

describe('LandingPage — grid', () => {
    it('renders all cases at once (no pagination)', () => {
        const page = new LandingPage(new EventBus())
        const rendered = renderedCardIds(page)

        // Every case is visible in a single render — no carousel controls remain.
        expect(rendered.length).toBe(caseIdsFromDisk().length)
        expect(page.getElement().querySelector('.levels-nav')).toBeNull()
        expect(page.getElement().querySelector('.levels-pagination')).toBeNull()
    })

    it('renders each card with no duplicates', () => {
        const rendered = renderedCardIds(new LandingPage(new EventBus()))
        expect(new Set(rendered).size).toBe(rendered.length)
    })

    it('renders a decorative scroll cue for the hidden-scrollbar overflow', () => {
        const page = new LandingPage(new EventBus())
        const cue = page.getElement().querySelector('.levels-scroll-cue')
        expect(cue).not.toBeNull()
        expect(cue?.getAttribute('aria-hidden')).toBe('true')
    })

    it('emits game:start-level with the case id when the whole card is clicked', () => {
        const bus = new EventBus()
        let received: string | undefined
        bus.on('game:start-level', (id: string) => { received = id })

        const page = new LandingPage(bus)
        const card = page.getElement().querySelector('.level-card.available[data-level-id]') as HTMLElement
        card.click()

        expect(received).toBe(card.getAttribute('data-level-id'))
    })

    it('emits game:navigate from the footer links to the info pages', () => {
        const bus = new EventBus()
        const targets: string[] = []
        bus.on('game:navigate', (path: string) => { targets.push(path) })

        const page = new LandingPage(bus)
        const links = page.getElement().querySelectorAll('.app-footer-link[data-path]')
        links.forEach(link => (link as HTMLElement).click())

        expect(targets).toEqual(['/about', '/privacy', '/faq'])
    })
})
