import { describe, it, expect, beforeEach } from 'vitest'
import { EventBus } from '@/game/core/EventBus'
import { CookieBanner } from '@/game/screens/CookieBanner'
import { LandingPage } from '@/game/screens/LandingPage'
import { FaqScreen } from '@/game/screens/FaqScreen'

let root: HTMLElement
const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector))
const hidden = () => all('.cookie-banner').map(b => b.hidden)
const labels = () => all('.app-footer-cookies').map(l => l.textContent)
const click = (selector: string) => all(selector)[0].click()

function mount(): EventBus {
    document.body.innerHTML = '<div id="root"></div>'
    root = document.getElementById('root')!
    const bus = new EventBus()
    root.append(new LandingPage(bus).getElement(), new FaqScreen(bus).getElement())
    new CookieBanner(root, bus)
    return bus
}

beforeEach(() => localStorage.clear())

describe('Cookie banner', () => {
    it('asks on every page with a footer, directly above it', () => {
        mount()
        expect(hidden()).toEqual([false, false])
        expect(labels()).toEqual(['Cookies', 'Cookies'])
        all('.cookie-banner').forEach(b => expect(b.nextElementSibling?.classList.contains('app-footer')).toBe(true))
    })

    it.each([['off', 'Cookies: off'], ['on', 'Cookies: on']])('closes everywhere on "%s" and shows it in the footer', (choice, label) => {
        mount()
        click(`[data-cookie-choice="${choice}"]`)
        expect(hidden()).toEqual([true, true])
        expect(labels()).toEqual([label, label])
        expect(document.activeElement?.classList.contains('app-footer-cookies')).toBe(true)

        mount() // a later visit
        expect(hidden()).toEqual([true, true])
        expect(labels()).toEqual([label, label])
    })

    it('reopens from the footer with the same question, keeping the choice until answered', () => {
        mount()
        const question = all('.cookie-banner')[0].textContent
        click('[data-cookie-choice="off"]')
        click('.app-footer-cookies')
        expect(hidden()).toEqual([false, false])
        expect(all('.cookie-banner')[0].textContent).toBe(question)
        expect(labels()).toEqual(['Cookies: off', 'Cookies: off'])
        click('[data-cookie-choice="on"]')
        expect(labels()).toEqual(['Cookies: on', 'Cookies: on'])
    })

    it('announces layout changes so the case list can re-measure', () => {
        const bus = mount()
        let count = 0
        bus.on('cookies:layout', () => { count++ })
        click('[data-cookie-choice="off"]')
        expect(count).toBe(1)
    })
})
