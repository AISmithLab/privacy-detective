import { BaseScreen } from '../core/BaseScreen'
import { EventBus } from '../core/EventBus'
import { renderMarkdown } from '../utils/MarkdownUtils'
import { renderAppFooter } from './AppFooter'
import { renderBreadcrumb } from './Breadcrumb'

/**
 * Base for the static, prose info pages (About, Privacy, FAQ). Each page's text
 * lives in a `.md` file under src/game/content/; subclasses pass that raw
 * Markdown (plus the tab `title` and current `route`) to the constructor, and
 * this base renders it.
 *
 * Title/route/markdown are constructor args rather than abstract fields so the
 * base can render in its own constructor — subclass field initializers wouldn't
 * have run yet at that point.
 *
 * Navigation lives in the shared footer (same bar as the landing); any element
 * with a `data-path` attribute — footer links and internal links the Markdown
 * renderer produces — emits `game:navigate`, which GameApp turns into a
 * pushState route change.
 */
export abstract class InfoScreen extends BaseScreen {
  constructor(
    eventBus: EventBus,
    private readonly pageTitle: string,
    private readonly route: string,
    private readonly markdown: string,
    private readonly contentClass: string = '',
  ) {
    super(eventBus)
    this.render()
  }

  render(): void {
    this.element.innerHTML = `
      <div class="info-page">
        <div class="info-main">
          ${renderBreadcrumb(this.pageTitle)}
          <div class="info-panel">
            <div class="info-content ${this.contentClass}">
              ${renderMarkdown(this.markdown)}
            </div>
          </div>
        </div>
        ${renderAppFooter(this.route)}
      </div>
    `

    this.attachEventListeners()
  }

  private attachEventListeners(): void {
    this.element.querySelectorAll<HTMLElement>('[data-path]').forEach(el => {
      el.addEventListener('click', event => {
        event.preventDefault()
        const path = el.getAttribute('data-path')
        if (path) this.eventBus.emit('game:navigate', path)
      })
    })
  }
}
