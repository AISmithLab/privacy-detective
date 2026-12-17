import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'fs'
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

    it('shows the case grid in a plain panel with no label tab', () => {
        const panel = new LandingPage(new EventBus()).getElement().querySelector('.case-select')!
        expect(panel.hasAttribute('data-tab')).toBe(false)
        expect(panel.getAttribute('aria-label')).toBe('Choose a case')
    })

    it('renders each card with no duplicates', () => {
        const rendered = renderedCardIds(new LandingPage(new EventBus()))
        expect(new Set(rendered).size).toBe(rendered.length)
    })

    it('has a sprite on disk for every image it shows', () => {
        const images = Array.from(new LandingPage(new EventBus()).getElement().querySelectorAll('img'))
        const missing = images
            .map(img => img.getAttribute('src') as string)
            .filter(src => !existsSync(resolve(__dirname, '../../../public' + src)))
        expect(images.length).toBe(caseIdsFromDisk().length + 2) // + random tile and detective
        expect(missing).toEqual([])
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

describe('LandingPage — choosing a case', () => {
    function setup() {
        const bus = new EventBus()
        const started: string[] = []
        bus.on('game:start-level', (id: string) => { started.push(id) })
        const el = new LandingPage(bus).getElement()
        const click = (selector: string) => (el.querySelector(selector) as HTMLElement).click()
        const selectedIds = () => Array.from(el.querySelectorAll('.level-card[aria-pressed="true"]'))
            .map(tile => tile.getAttribute('data-level-id'))
        return { el, started, click, selectedIds }
    }

    it('opens with the first case selected', () => {
        const { el, selectedIds } = setup()
        expect(selectedIds()).toEqual([el.querySelector('.level-card')!.getAttribute('data-level-id')])
        expect(el.querySelector('.case-dialog-text')!.textContent).not.toBe('')
    })

    it('describes a clicked case, and starts it only from the start button', () => {
        const { el, started, click, selectedIds } = setup()
        click('[data-level-id="avast"]')
        expect(selectedIds()).toEqual(['avast'])
        expect(el.querySelector('.case-dialog')!.getAttribute('data-tab')).toBe('Avast')
        expect(el.querySelector('.case-dialog-text')!.textContent).toContain('antivirus')
        expect(started).toEqual([])

        click('.case-start')
        expect(started).toEqual(['avast'])
    })

    it('always moves to a different case from the random tile', () => {
        const { click, selectedIds } = setup()
        for (let i = 0; i < 30; i++) {
            const before = selectedIds()
            click('.case-tile-random')
            expect(selectedIds()).toHaveLength(1)
            expect(selectedIds()).not.toEqual(before)
        }
    })

    it('lists the cases in the chosen order', () => {
        expect(renderedCardIds(new LandingPage(new EventBus()))).toEqual([
            'gemini', 'easyhealthcare', 'alexa', 'amazon', 'microsoft', 'betterhelp',
            'avast', 'vitagene', 'twitter', 'everalbum', 'vizio',
        ])
    })
})
