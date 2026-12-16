import { describe, it, expect, beforeEach } from 'vitest'
import { Analytics, MEASUREMENT_ID } from '@/game/services/Analytics'

const LIVE = 'privacy-detective.aismithlab.com'
const KEY = 'privacy_detective_analytics_cookies'
const win = window as unknown as Record<string, any>
const disabled = () => win[`ga-disable-${MEASUREMENT_ID}`]
const scripts = () => document.head.querySelectorAll('script[src*="googletagmanager"]')

beforeEach(() => {
    localStorage.clear()
    document.head.innerHTML = ''
    delete win.dataLayer
    delete win[`ga-disable-${MEASUREMENT_ID}`]
})

describe('Analytics consent', () => {
    it('loads nothing before the player answers', () => {
        const analytics = new Analytics(LIVE)
        expect(analytics.getChoice()).toBeNull()
        expect(scripts().length).toBe(0)
        expect(win.dataLayer).toBeUndefined()
        expect(localStorage.length).toBe(0)
    })

    it('loads nothing after Decline, and remembers it', () => {
        new Analytics(LIVE).setChoice('off')
        expect(scripts().length).toBe(0)
        expect(new Analytics(LIVE).getChoice()).toBe('off')
        expect(scripts().length).toBe(0)
    })

    it('loads once after Accept, with ads off and its own cookie prefix', () => {
        const analytics = new Analytics(LIVE)
        analytics.setChoice('on')
        analytics.setChoice('on')
        expect(scripts().length).toBe(1)
        expect(scripts()[0].getAttribute('src')).toContain(MEASUREMENT_ID)
        expect(disabled()).toBe(false)

        const commands = (win.dataLayer as IArguments[]).map(args => Array.from(args))
        expect(commands.map(c => c[0])).toEqual(['consent', 'set', 'js', 'config'])
        expect(commands[0][2]).toMatchObject({ ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
        expect(commands[1][1]).toMatchObject({ cookie_prefix: 'pd', cookie_domain: LIVE, allow_google_signals: false })
    })

    it('loads on a later visit when already accepted', () => {
        localStorage.setItem(KEY, 'on')
        new Analytics(LIVE)
        expect(scripts().length).toBe(1)
    })

    it('stops sending when turned off, and resumes without a second script', () => {
        const analytics = new Analytics(LIVE)
        analytics.setChoice('on')
        analytics.setChoice('off')
        expect(disabled()).toBe(true)
        analytics.setChoice('on')
        expect(disabled()).toBe(false)
        expect(scripts().length).toBe(1)
    })

    it('deletes only its own analytics cookies when turned off', () => {
        const writes: string[] = []
        Object.defineProperty(document, 'cookie', {
            configurable: true,
            get: () => 'pd_ga=1; pd_ga_JRBTMVCVGX=2; _ga=lab; other=3',
            set: (value: string) => { writes.push(value) },
        })
        try {
            new Analytics(LIVE).setChoice('off')
        } finally {
            delete (document as unknown as Record<string, unknown>).cookie
        }
        expect(new Set(writes.map(w => w.split('=')[0]))).toEqual(new Set(['pd_ga', 'pd_ga_JRBTMVCVGX']))
        expect(writes.every(w => w.includes('Max-Age=0') && w.includes(`domain=${LIVE}`))).toBe(true)
    })

    it('follows a choice made in another tab', () => {
        const analytics = new Analytics(LIVE)
        analytics.setChoice('on')
        localStorage.setItem(KEY, 'off')
        expect(analytics.syncFromStorage(new StorageEvent('storage', { key: KEY }))).toBe(true)
        expect(disabled()).toBe(true)
        expect(analytics.syncFromStorage(new StorageEvent('storage', { key: 'unrelated' }))).toBe(false)
    })

    it('never loads outside the live site', () => {
        new Analytics('localhost').setChoice('on')
        expect(scripts().length).toBe(0)
    })
})
