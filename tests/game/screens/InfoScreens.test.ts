import { describe, it, expect, vi, afterEach } from 'vitest'
import { EventBus } from '@/game/core/EventBus'
import { AboutScreen } from '@/game/screens/AboutScreen'
import { PrivacyScreen } from '@/game/screens/PrivacyScreen'
import { FaqScreen } from '@/game/screens/FaqScreen'
import { InfoScreen } from '@/game/screens/InfoScreen'

function root(screen: InfoScreen): HTMLElement {
    return screen.getElement()
}

describe('Info pages — structure', () => {
    const cases: Array<[string, () => InfoScreen, string, string]> = [
        ['About', () => new AboutScreen(new EventBus()), 'About', '/about'],
        ['Privacy', () => new PrivacyScreen(new EventBus()), 'Privacy Policy', '/privacy'],
        ['FAQ', () => new FaqScreen(new EventBus()), 'FAQ', '/faq'],
    ]

    it.each(cases)('%s renders a breadcrumb, footer nav, and content', (_name, make, title, route) => {
        const el = root(make())

        // The page name lives in the breadcrumb's current crumb (no panel tab).
        const currentCrumb = el.querySelector('.app-crumb.current')
        expect(currentCrumb?.tagName).toBe('SPAN')
        expect(currentCrumb?.textContent?.trim()).toBe(title)
        // The 'Cases' crumb links home.
        expect(el.querySelector('.app-crumb[data-path="/"]')).not.toBeNull()

        // Nav also lives in the shared footer (About/Privacy/FAQ), current as a span.
        expect(el.querySelectorAll('.app-footer .app-footer-link').length).toBe(3)
        const currentFooter = el.querySelector('.app-footer-link.current')
        expect(currentFooter?.tagName).toBe('SPAN')
        expect(currentFooter?.hasAttribute('data-path')).toBe(false)
        expect(el.querySelector(`.app-footer-link[data-path="${route}"]`)).toBeNull()

        // The credit is plain text.
        const credit = el.querySelector('.app-footer-credit')
        expect(credit?.tagName).toBe('SPAN')
        expect(credit?.hasAttribute('data-path')).toBe(false)

        expect(el.querySelector('.info-content')?.textContent?.trim().length).toBeGreaterThan(0)
    })
})

describe('Info pages — navigation', () => {
    it('emits game:navigate with the target path when a footer link is clicked', () => {
        const bus = new EventBus()
        let target: string | undefined
        bus.on('game:navigate', (path: string) => { target = path })

        const about = new AboutScreen(bus)
        const privacyLink = about.getElement().querySelector('.app-footer-link[data-path="/privacy"]') as HTMLElement
        privacyLink.click()

        expect(target).toBe('/privacy')
    })

    it('returns to the case list from the breadcrumb', () => {
        const bus = new EventBus()
        let target: string | undefined
        bus.on('game:navigate', (path: string) => { target = path })

        const about = new AboutScreen(bus)
        const casesCrumb = about.getElement().querySelector('.app-crumb[data-path="/"]') as HTMLElement
        casesCrumb.click()

        expect(target).toBe('/')
    })

    it('routes inline body links (e.g. FAQ → Privacy) through game:navigate', () => {
        const bus = new EventBus()
        let target: string | undefined
        bus.on('game:navigate', (path: string) => { target = path })

        const faq = new FaqScreen(bus)
        const inline = faq.getElement().querySelector('.info-inline-link[data-path="/privacy"]') as HTMLElement
        expect(inline).not.toBeNull()
        inline.click()

        expect(target).toBe('/privacy')
    })
})

describe('About page — citation', () => {
    afterEach(() => {
        vi.unstubAllGlobals()
        vi.useRealTimers()
        document.body.innerHTML = ''
    })

    function setup(writeText: (text: string) => Promise<void>) {
        vi.useFakeTimers()
        vi.stubGlobal('navigator', { clipboard: { writeText } })
        const el = new AboutScreen(new EventBus()).getElement()
        document.body.appendChild(el)
        return {
            el,
            button: el.querySelector('.info-copy-button') as HTMLButtonElement,
            status: el.querySelector('.info-copy-status') as HTMLElement,
        }
    }

    it('links to the paper', () => {
        const el = new AboutScreen(new EventBus()).getElement()
        expect(el.querySelector('a[href="https://arxiv.org/abs/2607.09022"]')).not.toBeNull()
    })

    it('copies the full BibTeX in one click and confirms briefly', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined)
        const { button, status } = setup(writeText)
        expect(button.querySelector('svg rect')).not.toBeNull()
        button.click()
        await vi.advanceTimersByTimeAsync(0)

        const copied = writeText.mock.calls[0][0] as string
        expect(copied).toMatch(/^@article\{chu2026privacy,\n {2}title=/)
        expect(copied).toContain("Student Developers' Privacy Awareness")
        expect(copied).toMatch(/year=\{2026\}\n\}$/)
        expect(status.textContent).toBe('Copied')
        expect(button.querySelector('svg rect')).toBeNull() // now the check icon

        await vi.advanceTimersByTimeAsync(2000)
        expect(status.textContent).toBe('')
        expect(button.querySelector('svg rect')).not.toBeNull()
    })

    it('selects the BibTeX for a manual copy when the clipboard is blocked', async () => {
        const { el, button, status } = setup(() => Promise.reject(new Error('denied')))
        button.click()
        await vi.advanceTimersByTimeAsync(0)

        expect(status.textContent).toBe('Press Ctrl/⌘+C')
        expect(window.getSelection()?.toString()).toBe(el.querySelector('code')?.textContent)
    })
})

describe('Info pages — content guards', () => {
    it('Privacy page explains the opt-in analytics cookies and how to control them', () => {
        const text = new PrivacyScreen(new EventBus()).getElement().textContent ?? ''
        expect(text).toContain('Last updated')
        // Promises the page must keep to stay honest about Analytics.ts.
        expect(text).toContain('Google Analytics')
        expect(text).toContain('We set them only if you select Accept')
        expect(text).toContain('You can change your decision at any time')
        expect(text).toContain('delete the cookies')
        expect(text).toContain('We do not log your gameplay')
    })

    it('FAQ states the cases are real and that it is not legal advice', () => {
        const text = new FaqScreen(new EventBus()).getElement().textContent ?? ''
        expect(text.toLowerCase()).toContain('federal trade commission')
        expect(text.toLowerCase()).toContain('not')
        expect(text.toLowerCase()).toContain('legal')
    })
})
