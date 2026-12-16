import { InfoScreen } from './InfoScreen'
import { EventBus } from '../core/EventBus'
import content from '../content/privacy.md?raw'

export class PrivacyScreen extends InfoScreen {
  constructor(eventBus: EventBus) {
    super(eventBus, 'Privacy Policy', '/privacy', content, 'info-policy')
  }
}
