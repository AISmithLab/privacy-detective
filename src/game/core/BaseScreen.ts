import { EventBus } from './EventBus'

export abstract class BaseScreen {
    protected element: HTMLElement
    protected eventBus: EventBus

    constructor(eventBus: EventBus) {
        this.eventBus = eventBus
        this.element = document.createElement('div')
        this.element.className = 'screen'
    }

    abstract render(): void

    show(): void {
        this.element.classList.add('active')
        this.onShow()
    }

    hide(): void {
        this.element.classList.remove('active')
        this.onHide()
    }

    getElement(): HTMLElement {
        return this.element
    }

    // Override in subclasses
    protected onShow(): void { }
    protected onHide(): void { }
}
