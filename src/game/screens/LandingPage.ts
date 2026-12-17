import { BaseScreen } from '../core/BaseScreen'
import { EventBus } from '../core/EventBus'
import { renderAppFooter } from './AppFooter'
import { CompletedCases } from '../services/CompletedCases'

interface LevelInfo {
  id: string
  title: string
  description: string
}

// In display order. The final report suggests unsolved cases from the top of this
// list, so keep the ones to recommend first.
export const LEVELS: LevelInfo[] = [
  {
    id: 'gemini',
    title: 'Google Gemini',
    description: 'An AI chatbot that answers questions, helps with homework, and writes stories, songs, and poetry in conversation.'
  },
  {
    id: 'easyhealthcare',
    title: 'Easy Healthcare',
    description: 'A top-selling fertility app helping hundreds of thousands of families turn their baby dreams into reality.'
  },
  {
    id: 'alexa',
    title: 'Alexa',
    description: 'A family-friendly voice assistant that helps people manage their day and run their smart home hands-free.'
  },
  {
    id: 'amazon',
    title: 'Amazon',
    description: 'A membership program that gives families fast, reliable shipping, endless entertainment, and exclusive deals.'
  },
  {
    id: 'microsoft',
    title: 'Microsoft Xbox',
    description: 'A global gaming service that lets players team up, chat, and play together online from their Xbox consoles.'
  },
  {
    id: 'betterhelp',
    title: 'BetterHelp',
    description: 'An online counseling service that pairs people with licensed therapists for convenient, private therapy.'
  },
  {
    id: 'avast',
    title: 'Avast',
    description: 'A free antivirus and browser-security suite trusted by millions to keep their devices and activity safe.'
  },
  {
    id: 'vitagene',
    title: 'Vitagene',
    description: 'A direct-to-consumer DNA service that turns a simple saliva sample into personal health and ancestry insights.'
  },
  {
    id: 'twitter',
    title: 'Twitter',
    description: 'A fast-moving social network where millions share short public messages and join the global conversation.'
  },
  {
    id: 'everalbum',
    title: 'Everalbum',
    description: 'A photo app that backs up your pictures to the cloud, frees up phone space, and sorts them into albums.'
  },
  {
    id: 'vizio',
    title: 'VIZIO',
    description: 'An affordable line of internet-connected smart TVs that bring streaming apps and live broadcast together on one big screen.'
  },
]

export function renderCaseTile(level: LevelInfo): string {
  return `
    <button type="button" class="level-card case-tile" data-level-id="${level.id}">
      ${renderSprite(level.id)}
      <span class="case-tile-name">${level.title}</span>
    </button>
  `
}

// Each case's sprite is public/assets/sprites/<case id>.svg
function renderSprite(name: string): string {
  return `<img class="pixel-sprite case-tile-sprite" src="/assets/sprites/${name}.svg" alt="">`
}

export class LandingPage extends BaseScreen {
  private selected: LevelInfo = LEVELS[0]

  constructor(eventBus: EventBus) {
    super(eventBus)
    this.render()
  }

  render(): void {
    this.element.innerHTML = `
      <div class="landing-container">
        <header class="landing-header">
          <h1 class="landing-title">Privacy Detective</h1>
          <p class="landing-intro">You're the investigator. Pick a company and find out what it did.</p>
        </header>
        <main class="landing-main">
          <section class="game-panel case-select" data-tab="Choose a case" aria-label="Choose a case">
            <div class="case-grid">
              ${LEVELS.map(renderCaseTile).join('')}
              <button type="button" class="case-tile case-tile-random">
                ${renderSprite('random')}
                <span class="case-tile-name">Random case</span>
              </button>
            </div>
          </section>
          <section class="game-panel case-dialog" aria-label="Selected case">
            <img class="pixel-sprite case-dialog-detective" src="/assets/sprites/detective.svg" alt="">
            <p class="case-dialog-text" aria-live="polite"></p>
            <button type="button" class="case-start">Start</button>
          </section>
        </main>
        ${renderAppFooter()}
      </div>
    `

    this.attachEventListeners()
    this.select(this.selected)
  }

  // The screen is rendered once, so solved marks are refreshed on every visit.
  protected onShow(): void {
    this.element.querySelectorAll('.level-card').forEach(tile => {
      const solved = CompletedCases.has(tile.getAttribute('data-level-id')!)
      const badge = tile.querySelector('.case-tile-solved')
      if (solved && !badge) {
        tile.insertAdjacentHTML('beforeend', '<span class="case-tile-solved">✓ Solved</span>')
      } else if (!solved) {
        badge?.remove()
      }
    })
  }

  private get dialog(): HTMLElement {
    return this.element.querySelector('.case-dialog')!
  }

  /** Highlights a case's tile and describes it in the dialog. */
  private select(level: LevelInfo): void {
    this.selected = level
    this.element.querySelectorAll('.level-card').forEach(tile => {
      tile.setAttribute('aria-pressed', String(tile.getAttribute('data-level-id') === level.id))
    })
    this.dialog.setAttribute('data-tab', level.title)
    this.dialog.querySelector('.case-dialog-text')!.textContent = level.description
    this.dialog.querySelector('.case-start')!.setAttribute('aria-label', `Start case: ${level.title}`)
  }

  private pick(level: LevelInfo): void {
    this.select(level)
    // On small screens the dialog sits below the fold, so bring it into view.
    this.dialog.scrollIntoView?.({ block: 'nearest' })
  }

  private attachEventListeners(): void {
    LEVELS.forEach(level => {
      this.element.querySelector(`[data-level-id="${level.id}"]`)!
        .addEventListener('click', () => this.pick(level))
    })

    this.element.querySelector('.case-tile-random')!.addEventListener('click', () => {
      const others = LEVELS.filter(level => level !== this.selected)
      this.pick(others[Math.floor(Math.random() * others.length)])
    })

    this.element.querySelector('.case-start')!.addEventListener('click', () => {
      this.eventBus.emit('game:start-level', this.selected.id)
    })

    // Footer links to the static info pages.
    this.element.querySelectorAll<HTMLElement>('[data-path]').forEach(link => {
      link.addEventListener('click', event => {
        event.preventDefault()
        const path = link.getAttribute('data-path')
        if (path) this.eventBus.emit('game:navigate', path)
      })
    })
  }
}
