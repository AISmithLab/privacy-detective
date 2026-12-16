/**
 * Opt-in Google Analytics. Nothing is requested from Google and no cookie is
 * set until the player accepts; the choice itself is kept in localStorage.
 * The privacy page (content/privacy.md) describes this, so keep them in step.
 */
export type CookieChoice = 'on' | 'off'

export const MEASUREMENT_ID = 'G-JRBTMVCVGX'
const PRODUCTION_HOST = 'privacy-detective.aismithlab.com'
const STORAGE_KEY = 'privacy_detective_analytics_cookies'
// A prefix of our own, so we neither read nor delete `_ga` cookies that another
// aismithlab.com site may have set for the whole domain.
const COOKIE_PREFIX = 'pd'

type AnalyticsWindow = Window & { dataLayer?: unknown[] } & Record<string, unknown>

export class Analytics {
    private choice: CookieChoice | null
    private loaded = false

    constructor(private readonly hostname: string = window.location.hostname) {
        this.choice = this.readChoice()
        this.apply()
    }

    /** null until the player has answered. */
    getChoice(): CookieChoice | null {
        return this.choice
    }

    setChoice(choice: CookieChoice): void {
        this.choice = choice
        try {
            localStorage.setItem(STORAGE_KEY, choice)
        } catch {
            // Storage blocked: the choice still holds until the page is reloaded.
        }
        this.apply()
    }

    /** Picks up a choice made in another tab. Returns whether the event was ours. */
    syncFromStorage(event: StorageEvent): boolean {
        if (event.key !== STORAGE_KEY && event.key !== null) return false
        this.choice = this.readChoice()
        this.apply()
        return true
    }

    private readChoice(): CookieChoice | null {
        try {
            const stored = localStorage.getItem(STORAGE_KEY)
            return stored === 'on' || stored === 'off' ? stored : null
        } catch {
            return null
        }
    }

    private apply(): void {
        // Local development and previews never report to the live property.
        if (this.hostname !== PRODUCTION_HOST) return

        const win = window as unknown as AnalyticsWindow
        // Google's documented switch: while true, gtag sends nothing and sets no cookies.
        win[`ga-disable-${MEASUREMENT_ID}`] = this.choice !== 'on'

        if (this.choice === 'on') {
            this.load(win)
        } else {
            this.deleteCookies()
        }
    }

    private load(win: AnalyticsWindow): void {
        if (this.loaded) return
        this.loaded = true

        const dataLayer = (win.dataLayer = win.dataLayer || [])
        // gtag.js only recognizes commands pushed as an `arguments` object.
        function gtag(..._args: unknown[]): void {
            dataLayer.push(arguments)
        }
        gtag('consent', 'default', {
            analytics_storage: 'granted',
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
        })
        // These must go through 'set': this property's tag ignores cookie options
        // passed to 'config' and would fall back to a domain-wide `_ga` cookie.
        gtag('set', {
            cookie_domain: this.hostname,
            cookie_prefix: COOKIE_PREFIX,
            allow_google_signals: false,
            allow_ad_personalization_signals: false,
        })
        gtag('js', new Date())
        // Route changes are counted by GA's enhanced measurement (history events).
        gtag('config', MEASUREMENT_ID)

        const script = document.createElement('script')
        script.async = true
        script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`
        document.head.appendChild(script)
    }

    private deleteCookies(): void {
        document.cookie.split(';').forEach(pair => {
            const name = pair.split('=')[0].trim()
            if (!name.startsWith(`${COOKIE_PREFIX}_ga`)) return
            document.cookie = `${name}=; Max-Age=0; path=/; domain=${this.hostname}`
        })
    }
}
