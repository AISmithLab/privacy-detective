import { BaseScreen } from '../core/BaseScreen'
import { EventBus } from '../core/EventBus'

export class LandingPage extends BaseScreen {
  constructor(eventBus: EventBus) {
    super(eventBus)
    this.render()
  }

  render(): void {
    this.element.innerHTML = `
      <div class="landing-container">
        <div class="landing-content">
          <h1 class="game-title">Ace Privacy Detective</h1>
          <button id="start-game" class="btn-primary">Start Investigation</button>
        </div>
        
        <div class="levels-section" id="levels-section">
          <div class="levels-list">
            ${this.renderLevelCards()}
          </div>
          
          <div class="level-selection-actions">
            <button id="back-to-top" class="btn-secondary">Back to Top</button>
          </div>
        </div>
      </div>
    `

    this.attachEventListeners()
  }

  private renderLevelCards(): string {
    const levels = [
      {
        id: 'easyhealthcare',
        title: 'EasyHealthcare Case',
        description: 'A top-selling fertility app helping hundreds of thousands of families turn their baby dreams into reality.',
        available: true
      },
      {
        id: 'amazonalexa',
        title: 'Amazon Alexa Case',
        description: 'Investigation of Amazon\'s virtual assistant and children\'s privacy practices.',
        available: true
      },
      {
        id: 'amazonprime',
        title: 'Amazon Prime Case',
        description: 'Investigation of dark patterns in Prime subscription signup and cancellation processes.',
        available: true
      },
      {
        id: 'level4',
        title: 'Case Study 4',
        description: 'Coming soon',
        available: false
      },
      {
        id: 'level5',
        title: 'Case Study 5',
        description: 'Coming soon',
        available: false
      }
    ]

    return levels.map(level => this.renderLevelCard(level)).join('')
  }

  private renderLevelCard(level: any): string {
    const availableClass = level.available ? 'available' : 'locked'

    return `
      <div class="level-card ${availableClass}" data-level-id="${level.id}">
        <div class="level-card-content">
          <h3 class="level-title">${level.title}</h3>
          <p class="level-description">${level.description}</p>
          ${level.available ?
        '<button class="level-play-btn">Start Investigation</button>' :
        '<div class="level-locked">Locked</div>'
      }
        </div>
      </div>
    `
  }

  private attachEventListeners(): void {
    const startButton = this.element.querySelector('#start-game')
    const backToTopButton = this.element.querySelector('#back-to-top')

    startButton?.addEventListener('click', () => {
      console.log('Scrolling to levels...')
      this.scrollToLevels()
    })

    backToTopButton?.addEventListener('click', () => {
      console.log('Scrolling to first case...')
      this.scrollToFirstCase()
    })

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
  }

  private scrollToLevels(): void {
    const levelsSection = this.element.querySelector('#levels-section')
    if (levelsSection) {
      levelsSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }
  }

  private scrollToFirstCase(): void {
    const firstCase = this.element.querySelector('.level-card[data-level-id="easyhealthcare"]')
    if (firstCase) {
      firstCase.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }
  }

  protected onShow(): void {
    console.log('Landing page shown')
  }

  protected onHide(): void {
    console.log('Landing page hidden')
  }
}
