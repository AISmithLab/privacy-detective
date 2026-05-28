import { describe, it, expect } from 'vitest'
import { renderBreadcrumb } from '@/game/screens/Breadcrumb'

describe('renderBreadcrumb', () => {
    it('renders a home-linked Cases crumb and a current (non-link) label', () => {
        const html = renderBreadcrumb('Twitter')
        // "Cases" is a link back to the case list.
        expect(html).toContain('class="app-crumb"')
        expect(html).toContain('data-path="/"')
        expect(html).toContain('>Cases<')
        // The current location is a non-link span.
        expect(html).toContain('app-crumb current')
        expect(html).toContain('Twitter')
    })
})
