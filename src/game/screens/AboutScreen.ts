import { InfoScreen } from './InfoScreen'
import { EventBus } from '../core/EventBus'
import content from '../content/about.md?raw'

export class AboutScreen extends InfoScreen {
  constructor(eventBus: EventBus) {
    super(eventBus, 'About', '/about', content)
  }
}
