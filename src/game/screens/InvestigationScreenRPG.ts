import { InvestigationNode } from '../services/InvestigationDataLoader'

export interface RPGDisplayState {
    factParts: string[]
    currentFactPartIndex: number
    isWaitingForInput: boolean
    factDisplayElement: HTMLElement | null
    choicesContainer: HTMLElement | null
}

export class InvestigationScreenRPG {
    private state: RPGDisplayState = {
        factParts: [],
        currentFactPartIndex: 0,
        isWaitingForInput: false,
        factDisplayElement: null,
        choicesContainer: null
    }

    constructor(
        private element: HTMLElement,
        private getCurrentNode: () => InvestigationNode | null,
        private decodeHtml: (html: string) => string,
        private escapeHtmlAttribute: (text: string) => string,
        private typeText: (element: HTMLElement, fullText: string, speed: number, onComplete?: () => void) => void,
        private renderInvestigationOptions: () => string,
        private animatePolicyQuotesSequentially: () => void,
        private onAdvanceToChoices: () => void,
        private onSelectOption: (optionId: string) => void
    ) {}

    reset(): void {
        this.state.factParts = []
        this.state.currentFactPartIndex = 0
        this.state.isWaitingForInput = false
        this.state.factDisplayElement = null
        this.state.choicesContainer = null
    }

    getState(): RPGDisplayState {
        return this.state
    }

    parseIntoSentences(text: string): string[] {
        const sentences: string[] = []
        const regex = /([^.!?\n]+[.!?\n]+)/g
        let match: RegExpExecArray | null

        while ((match = regex.exec(text)) !== null) {
            const sentence = match[1].trim()
            if (sentence.length > 0) {
                sentences.push(sentence)
            }
        }

        if (sentences.length === 0 && text.trim().length > 0) {
            sentences.push(text.trim())
        }

        const result: string[] = []
        for (const sentence of sentences) {
            const lines = sentence.split(/\n+/).filter(l => l.trim().length > 0)
            if (lines.length > 1) {
                result.push(...lines)
            } else {
                result.push(sentence)
            }
        }

        return result.length > 0 ? result : [text.trim()]
    }

    start(): void {
        const currentNode = this.getCurrentNode()
        if (!currentNode) return

        if (currentNode.type === 'policy') {
            this.animatePolicyQuotesSequentially()
            return
        }

        const factDescription = this.element.querySelector('#fact-description') as HTMLElement | null
        if (factDescription) {
            const fullText = factDescription.getAttribute('data-full-text')
            if (fullText) {
                const decodedText = this.decodeHtml(fullText)
                this.state.factParts = this.parseIntoSentences(decodedText)
                this.state.currentFactPartIndex = 0
                this.state.factDisplayElement = factDescription
                this.displayNextFactPart()
            }
        }

        this.state.choicesContainer = this.element.querySelector('#investigation-options-container') as HTMLElement | null
        if (this.state.choicesContainer && currentNode.options && currentNode.options.length > 0) {
            this.state.choicesContainer.innerHTML = ''
            this.state.choicesContainer.style.display = 'none'
        }
    }

    private displayNextFactPart(): void {
        if (!this.state.factDisplayElement || this.state.currentFactPartIndex >= this.state.factParts.length) {
            const currentNode = this.getCurrentNode()
            if (currentNode && currentNode.options && currentNode.options.length > 0) {
                this.startDisplayingChoices()
            } else {
                this.state.isWaitingForInput = false
                if (this.state.factDisplayElement) {
                    this.state.factDisplayElement.classList.remove('waiting-for-input')
                }
            }
            return
        }

        const part = this.state.factParts[this.state.currentFactPartIndex]
        const isLastPart = this.state.currentFactPartIndex === this.state.factParts.length - 1
        this.state.isWaitingForInput = false

        this.state.factDisplayElement.textContent = ''
        this.state.factDisplayElement.dataset.animating = 'false'
        this.state.factDisplayElement.dataset.animated = 'false'

        this.typeText(this.state.factDisplayElement, this.escapeHtmlAttribute(part), 22, () => {
            const currentNode = this.getCurrentNode()
            const hasChoices = currentNode && currentNode.options && currentNode.options.length > 0

            if (isLastPart && hasChoices) {
                this.state.isWaitingForInput = true
                this.state.factDisplayElement?.classList.add('waiting-for-input')
                this.startDisplayingChoices()
            } else if (isLastPart && !hasChoices) {
                this.state.isWaitingForInput = false
                this.state.factDisplayElement?.classList.remove('waiting-for-input')
            } else {
                this.state.isWaitingForInput = true
                this.state.factDisplayElement?.classList.add('waiting-for-input')
            }
        })
    }

    private startDisplayingChoices(): void {
        if (!this.state.choicesContainer) return
        this.state.choicesContainer.style.removeProperty('display')
        this.state.isWaitingForInput = true
    }

    displayAllChoices(): void {
        if (!this.state.choicesContainer) return

        this.state.choicesContainer.style.removeProperty('display')
        this.state.choicesContainer.innerHTML = this.renderInvestigationOptions()
        this.state.isWaitingForInput = false

        if (this.state.factDisplayElement) {
            this.state.factDisplayElement.classList.remove('waiting-for-input')
        }

        this.attachChoiceEventListeners()
    }

    private attachChoiceEventListeners(): void {
        this.element.querySelectorAll('.investigation-option').forEach(button => {
            const newButton = button.cloneNode(true) as HTMLElement
            button.parentNode?.replaceChild(newButton, button)

            newButton.addEventListener('click', (e) => {
                if (this.state.isWaitingForInput && this.state.choicesContainer && this.state.choicesContainer.children.length === 0) {
                    e.preventDefault()
                    e.stopPropagation()
                    this.advanceToNextPart()
                    return
                }

                const optionId = newButton.getAttribute('data-option-id')
                if (optionId) {
                    this.onSelectOption(optionId)
                }
            })
        })

        if (this.state.choicesContainer && this.state.isWaitingForInput && this.state.choicesContainer.children.length === 0) {
            const container = this.state.choicesContainer
            const existingHandler = (container as any).__advanceHandler
            if (existingHandler) {
                container.removeEventListener('click', existingHandler)
            }

            const advanceHandler = (e: Event) => {
                if (this.state.isWaitingForInput && this.state.choicesContainer && this.state.choicesContainer.children.length === 0) {
                    if (e.target === container || (e.target as HTMLElement).closest('.investigation-option') === null) {
                        e.preventDefault()
                        e.stopPropagation()
                        this.advanceToNextPart()
                    }
                }
            }
            (container as any).__advanceHandler = advanceHandler
            container.addEventListener('click', advanceHandler)
        }
    }

    advanceToNextPart(): void {
        if (!this.state.isWaitingForInput) return

        if (this.state.currentFactPartIndex >= this.state.factParts.length - 1 &&
            this.state.choicesContainer &&
            this.state.choicesContainer.children.length === 0) {
            if (this.state.factDisplayElement) {
                this.state.factDisplayElement.classList.remove('waiting-for-input')
            }
            this.state.currentFactPartIndex = this.state.factParts.length
            this.displayAllChoices()
        } else if (this.state.currentFactPartIndex < this.state.factParts.length - 1) {
            this.state.currentFactPartIndex++
            if (this.state.factDisplayElement) {
                this.state.factDisplayElement.classList.remove('waiting-for-input')
                this.displayNextFactPart()
            }
        }
    }

    handleInput(e: KeyboardEvent | MouseEvent): void {
        if (!this.state.isWaitingForInput) return

        if (e instanceof KeyboardEvent) {
            if (e.key !== ' ' && e.key !== 'Enter') return
            e.preventDefault()
            e.stopPropagation()
        } else {
            e.preventDefault()
            e.stopPropagation()
        }

        this.advanceToNextPart()
    }

    attachInputListeners(): void {
        const factDescription = this.element.querySelector('#fact-description') as HTMLElement | null
        if (factDescription) {
            const newFactDesc = factDescription.cloneNode(true) as HTMLElement
            factDescription.parentNode?.replaceChild(newFactDesc, factDescription)
            this.state.factDisplayElement = newFactDesc

            newFactDesc.addEventListener('click', (e) => this.handleInput(e as MouseEvent))
            newFactDesc.addEventListener('keydown', (e) => this.handleInput(e as KeyboardEvent))
        }
    }
}

