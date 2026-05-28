import { InfoScreen } from './InfoScreen'
import { EventBus } from '../core/EventBus'
import content from '../content/faq.md?raw'

export class FaqScreen extends InfoScreen {
  constructor(eventBus: EventBus) {
    super(eventBus, 'FAQ', '/faq', content)
  }
}
