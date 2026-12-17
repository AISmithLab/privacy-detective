import { LandingPage } from './screens/LandingPage'
import { InvestigationScreen } from './screens/InvestigationScreen'
import { AboutScreen } from './screens/AboutScreen'
import { PrivacyScreen } from './screens/PrivacyScreen'
import { FaqScreen } from './screens/FaqScreen'
import { CookieBanner } from './screens/CookieBanner'
import { ScreenManager } from './core/ScreenManager'
import { EventBus } from './core/EventBus'
import { InvestigationDataLoader } from './services/InvestigationDataLoader'

export class GameApp {
    private screenManager: ScreenManager
    private eventBus: EventBus
    private container: HTMLElement

    constructor() {
        this.eventBus = new EventBus()
        this.screenManager = new ScreenManager(this.eventBus)
        this.container = document.getElementById('app')!
    }

    init(): void {
        console.log('Initializing Privacy Detective...')

        // Register screens
        this.screenManager.registerScreen('landing', new LandingPage(this.eventBus))
        this.screenManager.registerScreen('investigation', new InvestigationScreen(this.eventBus))
        this.screenManager.registerScreen('about', new AboutScreen(this.eventBus))
        this.screenManager.registerScreen('privacy', new PrivacyScreen(this.eventBus))
        this.screenManager.registerScreen('faq', new FaqScreen(this.eventBus))

        // Set up event listeners
        this.setupEventListeners()

        // Mount to DOM
        this.container.appendChild(this.screenManager.getContainer())

        // Drives the cookie banner and footer link on every screen
        new CookieBanner(this.screenManager.getContainer(), this.eventBus)

        // Initial routing
        this.handleRoute()

        // Listen for browser navigation
        window.addEventListener('popstate', () => this.handleRoute())

        console.log('Game initialized successfully')
    }

    private setupEventListeners(): void {
        // Handle level start events
        this.eventBus.on('game:start-level', (levelId: string) => {
            console.log(`Starting level: ${levelId}`)
            this.navigateTo(`/${levelId}`)
        })

        // Handle back to cases
        this.eventBus.on('game:back-to-cases', () => {
            console.log('Returning to cases...')
            this.navigateTo('/')
        })

        // Handle in-app navigation to static pages (footer/nav links)
        this.eventBus.on('game:navigate', (path: string) => {
            this.navigateTo(path)
        })
    }

    // Static info pages, keyed by route. Checked before the /:caseId branch so
    // e.g. "/about" isn't mistaken for a case id.
    private static readonly STATIC_ROUTES: Record<string, string> = {
        '/about': 'about',
        '/privacy': 'privacy',
        '/faq': 'faq',
    }

    private preserveQueryParams(): string {
        // Preserve query parameters (like ?debug=true) when navigating
        const searchParams = window.location.search
        return searchParams
    }

    private handleRoute(): void {
        const path = window.location.pathname || '/'
        const trimmed = path.replace(/\/+$/, '') || '/'

        if (trimmed === '/' || trimmed === '') {
            this.screenManager.showScreen('landing')
            return
        }

        // Static info pages (about/privacy/faq) — before the case lookup.
        const staticScreen = GameApp.STATIC_ROUTES[trimmed]
        if (staticScreen) {
            this.screenManager.showScreen(staticScreen)
            return
        }

        // Path format: /:caseId
        const caseId = trimmed.slice(1)
        const dataLoader = InvestigationDataLoader.getInstance()
        const caseExists = !!dataLoader.getCase(caseId)

        if (caseExists) {
            const investigationScreen = this.screenManager.getScreen('investigation') as any
            if (investigationScreen && investigationScreen.loadCase) {
                investigationScreen.loadCase(caseId)
            }
            this.screenManager.showScreen('investigation')
            return
        }

        // Fallback
        this.screenManager.showScreen('landing')
    }

    private navigateTo(path: string): void {
        // Preserve query parameters when navigating
        const queryParams = this.preserveQueryParams()
        const fullPath = path + queryParams

        if (window.location.pathname !== path || window.location.search !== queryParams) {
            window.history.pushState({}, '', fullPath)
        }
        this.handleRoute()
        // Screens swap in place, so the new one would keep the old scroll position
        window.scrollTo(0, 0)
    }

    // Development helpers
    getScreenManager(): ScreenManager {
        return this.screenManager
    }

    getEventBus(): EventBus {
        return this.eventBus
    }
}
