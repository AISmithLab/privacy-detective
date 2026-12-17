import { describe, it, expect, beforeEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
    it('asks on every page with a footer', () => {
        mount()
        expect(hidden()).toEqual([false, false])
        expect(labels()).toEqual(['Cookies', 'Cookies'])
    })

    it('is a bar over the bottom of the window, with room left to scroll past it', () => {
        const css = readFileSync(resolve(process.cwd(), 'src/styles/main.css'), 'utf8')
        const rule = (selector: string) => css.split(`\n${selector} {`)[1]?.split('}')[0]
        expect(rule('.cookie-banner')).toMatch(/position: fixed;[\s\S]*bottom: 0;/)
        expect(rule('.screen:has(.cookie-banner:not([hidden]))')).toContain('padding-bottom')
        expect(rule('html:has(.screen.active .cookie-banner:not([hidden]))')).toContain('scroll-padding-bottom')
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

    it('does not scroll the page to the footer when answered', () => {
        mount()
        const focus = vi.spyOn(all('.app-footer-cookies')[0], 'focus')
        click('[data-cookie-choice="on"]')
        expect(focus).toHaveBeenCalledWith({ preventScroll: true })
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
})
