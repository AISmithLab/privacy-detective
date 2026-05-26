import { BaseScreen } from '../core/BaseScreen'
import { EventBus } from '../core/EventBus'

interface LevelInfo {
  id: string
  title: string
  description: string
  available: boolean
}

export class LandingPage extends BaseScreen {
  private static readonly PAGE_SIZE = 3
  private currentPage = 0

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

  private get totalPages(): number {
    return Math.max(1, Math.ceil(this.levels.length / LandingPage.PAGE_SIZE))
  }

  render(): void {
    // Clamp in case the page index is stale (e.g. the level list shrank).
    this.currentPage = Math.min(Math.max(this.currentPage, 0), this.totalPages - 1)

    const isFirst = this.currentPage === 0
    const isLast = this.currentPage === this.totalPages - 1

    this.element.innerHTML = `
      <div class="landing-container">
        <div class="levels-viewport">
          <button class="levels-nav levels-nav-prev" aria-label="Previous page" ${isFirst ? 'disabled' : ''}>&#8249;</button>
          <div class="landing-title-container" data-title="Ace Privacy Detective">
            <div class="levels-section" id="levels-section">
              <div class="levels-list">
                ${this.renderLevelCards()}
              </div>
            </div>
          </div>
          <button class="levels-nav levels-nav-next" aria-label="Next page" ${isLast ? 'disabled' : ''}>&#8250;</button>
        </div>
        ${this.renderPagination()}
      </div>
    `

    this.attachEventListeners()
  }

  private renderLevelCards(): string {
    const start = this.currentPage * LandingPage.PAGE_SIZE
    const pageLevels = this.levels.slice(start, start + LandingPage.PAGE_SIZE)

    return pageLevels.map(level => this.renderLevelCard(level)).join('')
  }

  private renderPagination(): string {
    if (this.totalPages <= 1) return ''

    const dots = Array.from({ length: this.totalPages }, (_, i) =>
      `<span class="levels-dot ${i === this.currentPage ? 'active' : ''}" data-page="${i}"></span>`
    ).join('')

    return `<div class="levels-pagination">${dots}</div>`
  }

  private renderLevelCard(level: LevelInfo): string {
    const availableClass = level.available ? 'available' : 'locked'

    return `
      <div class="level-card ${availableClass}" data-level-id="${level.id}">
        <div class="level-card-content">
          <h3 class="level-title">${level.title}</h3>
          <p class="level-description">${level.description}</p>
          ${level.available ?
        '<button class="level-play-btn">Start Investigation</button>' :
        '<button class="level-play-btn level-locked-btn" disabled>Locked</button>'
      }
        </div>
      </div>
    `
  }

  private goToPage(page: number): void {
    const clamped = Math.min(Math.max(page, 0), this.totalPages - 1)
    if (clamped === this.currentPage) return
    this.currentPage = clamped
    this.render()
  }

  private attachEventListeners(): void {
    // Level selection buttons
    const levelCards = this.element.querySelectorAll('.level-card.available')
    levelCards.forEach(card => {
      const levelId = card.getAttribute('data-level-id')
      const playButton = card.querySelector('.level-play-btn')

      playButton?.addEventListener('click', () => {
        console.log(`Starting level: ${levelId}`)
        this.eventBus.emit('game:start-level', levelId)
      })
    })

    // Pagination controls
    const prevButton = this.element.querySelector('.levels-nav-prev')
    prevButton?.addEventListener('click', () => this.goToPage(this.currentPage - 1))

    const nextButton = this.element.querySelector('.levels-nav-next')
    nextButton?.addEventListener('click', () => this.goToPage(this.currentPage + 1))

    const dots = this.element.querySelectorAll('.levels-dot')
    dots.forEach(dot => {
      dot.addEventListener('click', () => {
        const page = Number(dot.getAttribute('data-page'))
        this.goToPage(page)
      })
    })
  }
}
