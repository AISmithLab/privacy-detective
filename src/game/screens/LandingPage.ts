import { BaseScreen } from '../core/BaseScreen'
import { EventBus } from '../core/EventBus'
import { renderAppFooter } from './AppFooter'

interface LevelInfo {
  id: string
  title: string
  description: string
  available: boolean
}

export class LandingPage extends BaseScreen {
  private readonly levels: LevelInfo[] = [
    {
      id: 'easyhealthcare',
      title: 'Easy Healthcare',
      description: 'A top-selling fertility app helping hundreds of thousands of families turn their baby dreams into reality.',
      available: true
    },
    {
      id: 'alexa',
      title: 'Alexa',
      description: 'A family-friendly voice assistant that helps people manage their day and run their smart home hands-free.',
      available: true
    },
    {
      id: 'amazon',
      title: 'Amazon',
      description: 'A membership program that gives families fast, reliable shipping, endless entertainment, and exclusive deals.',
      available: true
    },
    {
      id: 'microsoft',
      title: 'Microsoft Xbox',
      description: 'A global gaming service that lets players team up, chat, and play together online from their Xbox consoles.',
      available: true
    },
    {
      id: 'twitter',
      title: 'Twitter',
      description: 'A fast-moving social network where millions share short public messages and join the global conversation.',
      available: true
    },
    {
      id: 'betterhelp',
      title: 'BetterHelp',
      description: 'An online counseling service that pairs people with licensed therapists for convenient, private therapy.',
      available: true
    },
    {
      id: 'avast',
      title: 'Avast',
      description: 'A free antivirus and browser-security suite trusted by millions to keep their devices and activity safe.',
      available: true
    },
    {
      id: 'vitagene',
      title: 'Vitagene',
      description: 'A direct-to-consumer DNA service that turns a simple saliva sample into personal health and ancestry insights.',
      available: true
    },
    {
      id: 'everalbum',
      title: 'Everalbum',
      description: 'A photo app that backs up your pictures to the cloud, frees up phone space, and sorts them into albums.',
      available: true
    },
    {
      id: 'vizio',
      title: 'VIZIO',
      description: 'An affordable line of internet-connected smart TVs that bring streaming apps and live broadcast together on one big screen.',
      available: true
    },
  ]

  constructor(eventBus: EventBus) {
    super(eventBus)
    this.render()
  }

  render(): void {
    this.element.innerHTML = `
      <div class="landing-container">
        <div class="landing-main">
          <div class="landing-title-container" data-title="Privacy Detective">
            <div class="levels-section" id="levels-section">
              <div class="levels-list">
                ${this.renderLevelCards()}
              </div>
            </div>
            <div class="levels-scroll-cue" aria-hidden="true">&#9660; more</div>
          </div>
        </div>
        ${renderAppFooter()}
      </div>
    `

    this.attachEventListeners()
    this.setupScrollAffordance()
  }

  private renderLevelCards(): string {
    return this.levels.map(level => this.renderLevelCard(level)).join('')
  }

  private renderLevelCard(level: LevelInfo): string {
    if (!level.available) {
      return `
      <div class="level-card locked" data-level-id="${level.id}">
        <div class="level-card-content">
          <h3 class="level-title">${level.title}</h3>
          <p class="level-description">${level.description}</p>
          <span class="level-locked-label">Locked</span>
        </div>
      </div>
    `
    }

    // No button: the whole card is the click target, so it carries the button
    // semantics (role/tabindex) and lights up on hover via CSS.
    return `
      <div class="level-card available" data-level-id="${level.id}" role="button" tabindex="0" aria-label="Start investigation: ${level.title}">
        <div class="level-card-content">
          <h3 class="level-title">${level.title}</h3>
          <p class="level-description">${level.description}</p>
        </div>
      </div>
    `
  }

  // Recomputes the scroll-state classes (set on render and on each scroll/
   // resize). Reassigned in setupScrollAffordance once the elements exist.
  private refreshScrollAffordance: () => void = () => {}

  // Hidden scrollbar means the only "there's more below" signal is the bottom
  // fade + cue, so the box gets can-scroll-up/can-scroll-down classes that CSS
  // keys the fade and cue off of.
  private setupScrollAffordance(): void {
    const section = this.element.querySelector('.levels-section') as HTMLElement | null
    const box = this.element.querySelector('.landing-title-container') as HTMLElement | null
    if (!section || !box) return

    this.refreshScrollAffordance = () => {
      const maxScroll = section.scrollHeight - section.clientHeight
      const scrollable = maxScroll > 1
      box.classList.toggle('can-scroll-up', scrollable && section.scrollTop > 1)
      box.classList.toggle('can-scroll-down', scrollable && section.scrollTop < maxScroll - 1)
    }

    section.addEventListener('scroll', this.refreshScrollAffordance, { passive: true })
    window.addEventListener('resize', this.refreshScrollAffordance)
    this.eventBus.on('cookies:layout', this.refreshScrollAffordance)
    this.refreshScrollAffordance()
  }

  // scrollHeight/clientHeight are only meaningful once the element is in the DOM,
  // which is guaranteed by the time the screen is shown.
  protected onShow(): void {
    this.refreshScrollAffordance()
  }

  private attachEventListeners(): void {
    const levelCards = this.element.querySelectorAll('.level-card.available')
    levelCards.forEach(card => {
      const levelId = card.getAttribute('data-level-id')
      const startLevel = () => {
        console.log(`Starting level: ${levelId}`)
        this.eventBus.emit('game:start-level', levelId)
      }

      card.addEventListener('click', startLevel)
      // Keyboard support, since the click target is a <div> with role="button".
      card.addEventListener('keydown', event => {
        const key = (event as KeyboardEvent).key
        if (key === 'Enter' || key === ' ') {
          event.preventDefault()
          startLevel()
        }
      })
    })

    // Footer links to the static info pages (and the credit, back to cases).
    this.element.querySelectorAll<HTMLElement>('[data-path]').forEach(link => {
      link.addEventListener('click', event => {
        event.preventDefault()
        const path = link.getAttribute('data-path')
        if (path) this.eventBus.emit('game:navigate', path)
      })
    })
  }
}
