import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { EventBus } from '@/game/core/EventBus'
import { LandingPage } from '@/game/screens/LandingPage'

/**
 * Regression guard for the landing page case list + pagination.
 *
 * The homepage renders from a hardcoded `levels` array, NOT from the case files
 * in src/game/data/cases/. Adding a case JSON without a matching card silently
 * hides it (this is why only 3 of the cases originally showed). Cards are now
 * paginated 3 at a time, so the test pages through every page to collect the
 * full rendered set and compares it to the case files on disk.
 */
const CASES_DIR = resolve(__dirname, '../../../src/game/data/cases')
const PAGE_SIZE = 3

function caseIdsFromDisk(): string[] {
    return readdirSync(CASES_DIR)
        .filter(f => f.endsWith('.json'))
        .map(f => {
            const data = JSON.parse(readFileSync(resolve(CASES_DIR, f), 'utf-8'))
            return data.id as string
        })
}

function cardIdsOnCurrentPage(page: LandingPage): string[] {
    const cards = page.getElement().querySelectorAll('.level-card[data-level-id]')
    return Array.from(cards).map(c => c.getAttribute('data-level-id') as string)
}

// Walks the carousel from the first page to the last, clicking "next" each time,
// and returns the ids seen across all pages (in order, no dedup).
function allRenderedCardIds(page: LandingPage): string[] {
    const seen: string[] = []
    // Guard against an infinite loop if "next" ever fails to advance.
    for (let guard = 0; guard < 100; guard++) {
        seen.push(...cardIdsOnCurrentPage(page))
        const next = page.getElement().querySelector('.levels-nav-next') as HTMLButtonElement | null
        if (!next || next.disabled) break
        next.click()
    }
    return seen
}

describe('LandingPage — every case file has a card', () => {
    it('renders one card per case JSON on disk across all pages', () => {
        const onDisk = caseIdsFromDisk().sort()
        const rendered = [...new Set(allRenderedCardIds(new LandingPage(new EventBus())))].sort()

        const missing = onDisk.filter(id => !rendered.includes(id))
        expect(missing, `case files with no landing-page card: ${missing.join(', ')}`).toEqual([])
    })

    it('does not render cards for cases that have no JSON file', () => {
        const onDisk = caseIdsFromDisk()
        const rendered = allRenderedCardIds(new LandingPage(new EventBus()))

        const orphans = rendered.filter(id => !onDisk.includes(id))
        expect(orphans, `landing-page cards with no case file: ${orphans.join(', ')}`).toEqual([])
    })
})

describe('LandingPage — pagination', () => {
    it('shows at most PAGE_SIZE cards per page', () => {
        const page = new LandingPage(new EventBus())
        expect(cardIdsOnCurrentPage(page).length).toBeLessThanOrEqual(PAGE_SIZE)
    })

    it('disables the prev arrow on the first page', () => {
        const page = new LandingPage(new EventBus())
        const prev = page.getElement().querySelector('.levels-nav-prev') as HTMLButtonElement
        const next = page.getElement().querySelector('.levels-nav-next') as HTMLButtonElement
        expect(prev.disabled).toBe(true)
        expect(next.disabled).toBe(false)
    })

    it('advances to a fresh set of cards when next is clicked', () => {
        const page = new LandingPage(new EventBus())
        const firstPage = cardIdsOnCurrentPage(page)

        const next = page.getElement().querySelector('.levels-nav-next') as HTMLButtonElement
        next.click()

        const secondPage = cardIdsOnCurrentPage(page)
        expect(secondPage).not.toEqual(firstPage)
        // No card repeats between consecutive pages.
        expect(secondPage.some(id => firstPage.includes(id))).toBe(false)
        // The prev arrow is now enabled.
        const prev = page.getElement().querySelector('.levels-nav-prev') as HTMLButtonElement
        expect(prev.disabled).toBe(false)
    })

    it('disables the next arrow on the last page', () => {
        const page = new LandingPage(new EventBus())
        let next = page.getElement().querySelector('.levels-nav-next') as HTMLButtonElement | null
        for (let guard = 0; guard < 100 && next && !next.disabled; guard++) {
            next.click()
            next = page.getElement().querySelector('.levels-nav-next') as HTMLButtonElement | null
        }
        expect(next).not.toBeNull()
        expect((next as HTMLButtonElement).disabled).toBe(true)
    })
})
