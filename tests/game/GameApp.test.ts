import { describe, it, expect, beforeAll, vi } from 'vitest'
import { GameApp } from '@/game/GameApp'

beforeAll(() => {
    window.scrollTo = vi.fn() as typeof window.scrollTo // not implemented in jsdom
    // jsdom has no ResizeObserver; InvestigationScreen sets one up when GameApp
    // constructs it. A no-op stub is enough for these routing tests.
    if (!('ResizeObserver' in globalThis)) {
        ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
    }
})

// Boots a GameApp at the given path. jsdom reflects pushState into
// window.location.pathname, which is what handleRoute() reads on init.
function bootAt(path: string): GameApp {
    document.body.innerHTML = '<div id="app"></div>'
    window.history.pushState({}, '', path)
    const app = new GameApp()
    app.init()
    return app
}

function currentScreenName(app: GameApp): string | null {
    const sm = app.getScreenManager()
    const current = sm.getCurrentScreen()
    for (const name of ['landing', 'investigation', 'about', 'privacy', 'faq']) {
        if (sm.getScreen(name) === current) return name
    }
    return null
}

describe('GameApp routing — static info pages', () => {
    it('routes / to the landing screen', () => {
        expect(currentScreenName(bootAt('/'))).toBe('landing')
    })

    it('routes /about, /privacy, /faq to their own screens (not the case lookup)', () => {
        expect(currentScreenName(bootAt('/about'))).toBe('about')
        expect(currentScreenName(bootAt('/privacy'))).toBe('privacy')
        expect(currentScreenName(bootAt('/faq'))).toBe('faq')
    })

    it('tolerates a trailing slash on a static route', () => {
        expect(currentScreenName(bootAt('/about/'))).toBe('about')
    })

    it('falls back to landing for an unknown path', () => {
        expect(currentScreenName(bootAt('/does-not-exist'))).toBe('landing')
    })

    it('navigates to a static page via the game:navigate event', () => {
        const app = bootAt('/')
        app.getEventBus().emit('game:navigate', '/privacy')
        expect(currentScreenName(app)).toBe('privacy')
        expect(window.location.pathname).toBe('/privacy')
    })

    it('opens a page at its top, wherever the last one was scrolled to', () => {
        const app = bootAt('/')
        vi.mocked(window.scrollTo).mockClear()
        app.getEventBus().emit('game:navigate', '/privacy')
        expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
    })
})

describe('GameApp routing — level screen breadcrumb', () => {
    it('shows a breadcrumb on a level whose Cases crumb returns to the landing', () => {
        const app = bootAt('/twitter')
        expect(currentScreenName(app)).toBe('investigation')

        const el = app.getScreenManager().getScreen('investigation')!.getElement()
        const casesCrumb = el.querySelector('.app-crumb[data-path="/"]') as HTMLElement | null
        expect(casesCrumb).not.toBeNull()

        casesCrumb!.click()
        expect(currentScreenName(app)).toBe('landing')
    })
})

describe('GameApp — cookie banner', () => {
    const banner = () => document.querySelector<HTMLElement>('.cookie-banner')
    const link = () => document.querySelector('.app-footer-cookies')?.textContent

    it('asks on the first screen and carries the answer to screens shown later', () => {
        localStorage.clear()
        const app = bootAt('/')
        expect(banner()?.hidden).toBe(false)

        app.getEventBus().emit('game:navigate', '/faq')
        expect(banner()?.hidden).toBe(false)

        document.querySelector<HTMLElement>('[data-cookie-choice="off"]')!.click()
        app.getEventBus().emit('game:navigate', '/')
        expect(banner()?.hidden).toBe(true)
        expect(link()).toBe('Cookies: off')

        bootAt('/privacy') // a later visit
        expect(banner()?.hidden).toBe(true)
        expect(link()).toBe('Cookies: off')
    })
})
