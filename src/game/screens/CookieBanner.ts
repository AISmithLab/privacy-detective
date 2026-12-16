import { EventBus } from '../core/EventBus'
import { Analytics, CookieChoice } from '../services/Analytics'

/** The consent box. Rendered just above the footer on every page that has one. */
export function renderCookieBanner(): string {
  return `
    <section class="cookie-banner" aria-label="Cookie choice" tabindex="-1" hidden>
      <p class="cookie-banner-question">Allow analytics cookies?</p>
      <div class="cookie-banner-actions">
        <button type="button" class="cookie-banner-button" data-cookie-choice="off">Decline</button>
        <button type="button" class="cookie-banner-button" data-cookie-choice="on">Accept</button>
      </div>
    </section>
  `
}

/**
 * Drives the banner and footer "Cookies" link. Each screen has its own copy, and
 * only the current screen is attached to the container, so this updates again
 * whenever a screen is shown. Emits `cookies:layout` afterwards, since showing or
 * hiding the banner resizes the content above it.
 */
export class CookieBanner {
  private open: boolean

  constructor(
    private readonly container: HTMLElement,
    private readonly eventBus: EventBus,
    private readonly analytics: Analytics = new Analytics(),
  ) {
    this.open = this.analytics.getChoice() === null
    this.container.addEventListener('click', event => this.handleClick(event))
    this.eventBus.on('screen:shown', () => this.update())
    window.addEventListener('storage', event => {
      if (!this.analytics.syncFromStorage(event)) return
      this.open = this.analytics.getChoice() === null
      this.update()
    })
    this.update()
  }

  private handleClick(event: Event): void {
    const target = event.target as Element
    const screen = target.closest('.screen')

    const choice = target.closest('[data-cookie-choice]')?.getAttribute('data-cookie-choice')
    if (choice) {
      this.analytics.setChoice(choice as CookieChoice)
      this.open = false
      this.update()
      // The clicked button is now hidden; keep keyboard focus nearby.
      screen?.querySelector<HTMLElement>('.app-footer-cookies')?.focus()
      return
    }

    if (target.closest('.app-footer-cookies')) {
      this.open = true
      this.update()
      screen?.querySelector<HTMLElement>('.cookie-banner')?.focus()
    }
  }

  private update(): void {
    const choice = this.analytics.getChoice()
    this.container.querySelectorAll<HTMLElement>('.cookie-banner').forEach(banner => {
      banner.hidden = !this.open
    })
    this.container.querySelectorAll<HTMLElement>('.app-footer-cookies').forEach(link => {
      link.textContent = choice ? `Cookies: ${choice}` : 'Cookies'
    })
    this.eventBus.emit('cookies:layout')
  }
}
