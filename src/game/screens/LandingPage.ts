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
        <div class="landing-title-container" data-title="Ace Privacy Detective">
          <div class="levels-section" id="levels-section">
            <div class="levels-list">
              ${this.renderLevelCards()}
            </div>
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
        title: 'Easy Healthcare',
        description: 'A top-selling fertility app helping hundreds of thousands of families turn their baby dreams into reality.',
        available: true
      },
      {
        id: 'alexa',
        title: 'Alexa',
        description: 'A family-friendly voice assistant that lets people manage their day, stay entertained, and run their smart home hands-free.',
        available: true
      },
      {
        id: 'level3',
        title: 'Amazon',
        description: 'Coming soon',
        available: false
      },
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
        '<button class="level-play-btn level-locked-btn" disabled>Locked</button>'
      }
        </div>
      </div>
    `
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
  }

  protected onShow(): void {
    console.log('Landing page shown')
  }

  protected onHide(): void {
    console.log('Landing page hidden')
  }
}
