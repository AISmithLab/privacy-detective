import { EventBus } from './EventBus'
import { BaseScreen } from './BaseScreen'

export class ScreenManager {
    private screens: Map<string, BaseScreen> = new Map()
    private currentScreen: BaseScreen | null = null
    private container: HTMLElement

    constructor(private eventBus: EventBus) {
        this.container = document.createElement('div')
        this.container.className = 'screen-manager'
    }

    registerScreen(name: string, screen: BaseScreen): void {
        this.screens.set(name, screen)
        console.log(`Registered screen: ${name}`)
    }

    showScreen(name: string): void {
        const screen = this.screens.get(name)
        if (!screen) {
            console.error(`Screen not found: ${name}`)
            return
        }

        // Hide current screen
        if (this.currentScreen) {
            this.currentScreen.hide()
        }

        // Show new screen
        this.currentScreen = screen
        this.container.innerHTML = ''
        this.container.appendChild(screen.getElement())
        screen.show()

        console.log(`Showing screen: ${name}`)
    }

    getCurrentScreen(): BaseScreen | null {
        return this.currentScreen
    }

    getScreen(name: string): BaseScreen | null {
        return this.screens.get(name) || null
    }

    getContainer(): HTMLElement {
        return this.container
    }

    // Development helpers
    getAvailableScreens(): string[] {
        return Array.from(this.screens.keys())
    }

    getEventBus(): EventBus {
        return this.eventBus
    }
}
