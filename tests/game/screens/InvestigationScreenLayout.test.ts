import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'

// jsdom has no layout engine, so the responsive behaviour itself can't be
// asserted at runtime. These guards instead lock in the CSS invariants that
// make the investigation screen fit any viewport: a future edit that reverts
// them (re-introducing page-level scrolling, or pinning the mobile box to a
// near-full-viewport height) will fail here.

const css = readFileSync(resolve(__dirname, '../../../src/styles/main.css'), 'utf-8')

/**
 * Declaration text of the first rule whose header is exactly `selector {`,
 * searching from `fromIndex`. Skips matches where the selector is the tail of a
 * comma-separated list (a shared rule, e.g. `.a,\n.selector {`), so we land on
 * the dedicated rule rather than a shared one. These rules are flat (no nested
 * braces), so the first `}` after the opening brace ends the block. CSS comments
 * are stripped so prose mentioning old values can't trip up the assertions.
 */
function ruleBody(selector: string, fromIndex = 0): string {
    let from = fromIndex
    for (; ;) {
        const start = css.indexOf(selector + ' {', from)
        if (start === -1) return ''
        // Look back past whitespace: a preceding ',' means this is one of several
        // selectors sharing a rule — not the dedicated rule we want.
        let i = start - 1
        while (i >= 0 && /\s/.test(css[i])) i--
        if (css[i] === ',') {
            from = start + 1
            continue
        }
        const open = css.indexOf('{', start)
        const close = css.indexOf('}', open)
        return css.slice(open + 1, close).replace(/\/\*[\s\S]*?\*\//g, '')
    }
}

// `@media (max-width: 768px)` appears several times; anchor on the comment that
// introduces the investigation screen's responsive block so we scope to it.
const MOBILE_QUERY = 'Responsive Design for Investigation'

describe('Investigation screen — responsive layout invariants', () => {
    it('locks .main-layout-container to one viewport so the page never scrolls', () => {
        const body = ruleBody('.main-layout-container')
        expect(body).toContain('height: calc(100dvh - 40px)')
        expect(body).toContain('overflow: hidden')
        // The old unbounded rule (min-height with no ceiling + overflow:visible)
        // is what let content push the page taller than the viewport.
        expect(body).not.toContain('min-height: calc(100vh - 40px)')
        expect(body).not.toContain('overflow-y: visible')
    })

    it('does not pin the mobile investigation box to a fixed height', () => {
        const media = css.indexOf(MOBILE_QUERY)
        expect(media).toBeGreaterThan(-1)
        const mobileInvestigation = ruleBody('.investigation-container', media)
        // A fixed `height: calc(100vh - 100px)` here previously forced the box to
        // nearly a full viewport on its own, pushing the evidence chest off-screen.
        expect(mobileInvestigation).not.toMatch(/\bheight:/)
    })

    it('stacks the report form fields vertically on narrow screens', () => {
        const media = css.indexOf(MOBILE_QUERY)
        const fields = ruleBody('.report-structured-fields', media)
        expect(fields).toContain('grid-template-columns: 1fr')
    })

    it('stacks facts above options on narrow screens', () => {
        const media = css.indexOf(MOBILE_QUERY)
        const wrapper = ruleBody('.investigation-wrapper', media)
        expect(wrapper).toContain('flex-direction: column')
    })

    it('gives each scroll region its own internal overflow', () => {
        // These are what make the bounded layout usable: when a region is taller
        // than its slot, it scrolls inside itself instead of growing the page.
        expect(ruleBody('.current-facts')).toContain('overflow-y: auto')
        expect(ruleBody('.reporting-content')).toContain('overflow-y: auto')
        expect(ruleBody('.options-panel')).toContain('overflow-y: auto')
        expect(ruleBody('.evidence-panel-bottom .evidence-items-container'))
            .toContain('overflow-y: auto')
    })
})
