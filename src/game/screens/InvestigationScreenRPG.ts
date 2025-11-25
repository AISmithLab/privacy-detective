import { InvestigationNode } from '../services/InvestigationDataLoader'
import { parseIntoSentences as parseIntoSentencesUtil } from '../utils/TextUtils'
import { SessionUtils } from '../utils/SessionUtils'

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
    private tutorialShownThisLoad: boolean = false

    constructor(
        private element: HTMLElement,
        private getCurrentNode: () => InvestigationNode | null,
        private decodeHtml: (html: string) => string,
        private escapeHtmlAttribute: (text: string) => string,
        private typeText: (element: HTMLElement, fullText: string, speed: number, onComplete?: () => void) => void,
        private renderInvestigationOptions: () => string,
        private onSelectOption: (optionId: string) => void,
        private onAllFactsDisplayed?: () => void,
        private shouldShowBackOption?: () => boolean,
        private isCurrentNodeVisited?: () => boolean,
        private processTextWithGlossary?: (text: string) => string,
        private attachGlossaryHandlers?: () => void
    ) { }

    reset(): void {
        this.state.factParts = []
        this.state.currentFactPartIndex = 0
        this.state.isWaitingForInput = false
        this.state.factDisplayElement = null
        this.state.choicesContainer = null
            ; (this.state as any).policyParts = undefined
            ; (this.state as any).currentPolicyPartIndex = undefined
            ; (this as any).pendingEvidenceId = undefined

        // Clean up tutorial tip when resetting
        this.hideTutorialTip()
        // DON'T reset tutorialShownThisLoad - it should persist for the entire page load
    }

    getState(): RPGDisplayState {
        return this.state
    }

    parseIntoSentences(text: string): string[] {
        // Use the shared utility with newline splitting enabled for investigation phase
        return parseIntoSentencesUtil(text, true)
    }

    start(startAtLastSentence: boolean = false): void {
        const currentNode = this.getCurrentNode()
        if (!currentNode) return

        if (currentNode.type === 'policy') {
            this.startPolicyDisplay(startAtLastSentence)
            return
        }

        const factDescription = this.element.querySelector('#fact-description') as HTMLElement | null
        if (factDescription) {
            const fullText = factDescription.getAttribute('data-full-text')
            if (fullText) {
                const decodedText = this.decodeHtml(fullText)
                this.state.factParts = this.parseIntoSentences(decodedText)
                this.state.currentFactPartIndex = startAtLastSentence ? Math.max(0, this.state.factParts.length - 1) : 0
                this.state.factDisplayElement = factDescription
                this.displayNextFactPart()
            }
        }

        this.state.choicesContainer = this.element.querySelector('#investigation-options-container') as HTMLElement | null
        if (this.state.choicesContainer && currentNode.options && currentNode.options.length > 0) {
            this.state.choicesContainer.innerHTML = ''
            this.state.choicesContainer.style.display = 'none'
        }

        // Hide options panel initially
        const optionsPanel = this.element.querySelector('#options-panel') as HTMLElement | null
        const investigationWrapper = this.element.querySelector('.investigation-wrapper') as HTMLElement | null
        if (optionsPanel) {
            optionsPanel.classList.remove('visible')
        }
        if (investigationWrapper) {
            investigationWrapper.classList.remove('options-visible')
        }
    }

    private startPolicyDisplay(startAtLastSentence: boolean = false): void {
        const currentNode = this.getCurrentNode()

        // Initialize choices container for policy nodes
        this.state.choicesContainer = this.element.querySelector('#investigation-options-container') as HTMLElement | null
        if (this.state.choicesContainer && currentNode && currentNode.options && currentNode.options.length > 0) {
            this.state.choicesContainer.innerHTML = ''
            this.state.choicesContainer.style.display = 'none'
        }

        // Hide options panel initially
        const optionsPanel = this.element.querySelector('#options-panel') as HTMLElement | null
        const investigationWrapper = this.element.querySelector('.investigation-wrapper') as HTMLElement | null
        if (optionsPanel) {
            optionsPanel.classList.remove('visible')
        }
        if (investigationWrapper) {
            investigationWrapper.classList.remove('options-visible')
        }

        // Collect all parts: intro text first, then policy quotes
        const allParts: Array<{ element: HTMLElement; part: string; containerIndex: string }> = []

        // Handle intro text if present
        const introContainer = this.element.querySelector('[data-policy-intro="true"]') as HTMLElement | null
        if (introContainer) {
            const introText = introContainer.querySelector('p[data-full-text]') as HTMLElement | null
            if (introText) {
                const fullText = introText.getAttribute('data-full-text')
                if (fullText) {
                    const decodedText = this.decodeHtml(fullText)
                    const sentences = this.parseIntoSentences(decodedText)

                    sentences.forEach(sentence => {
                        allParts.push({
                            element: introText,
                            part: sentence,
                            containerIndex: 'intro'
                        })
                    })
                }
            }
        }

        // Collect all sentences from all policy quotes
        const policyQuotes = Array.from(this.element.querySelectorAll('.policy-quote[data-full-text]')) as HTMLElement[]
        policyQuotes.forEach((quote) => {
            const fullText = quote.getAttribute('data-full-text')
            if (fullText) {
                const decodedText = this.decodeHtml(fullText)
                const sentences = this.parseIntoSentences(decodedText)
                const containerIndex = quote.getAttribute('data-policy-index') || '0'

                sentences.forEach(sentence => {
                    allParts.push({
                        element: quote,
                        part: sentence,
                        containerIndex
                    })
                })
            }
        })

        if (allParts.length === 0) {
            // if no text, show choices immediately
            this.displayAllChoices()
            return
        }

        // Store policy parts in a special format
        ; (this.state as any).policyParts = allParts
            ; (this.state as any).currentPolicyPartIndex = startAtLastSentence ? Math.max(0, allParts.length - 1) : 0
            ; (this.state as any).currentPolicyContainerIndex = null

        // Hide all containers initially (intro and policy containers)
        const allContainers = this.element.querySelectorAll('[data-policy-container-index], [data-policy-intro]')
        allContainers.forEach((container) => {
            (container as HTMLElement).style.display = 'none'
        })

        // Start displaying first part
        this.displayNextPolicyPart()
    }

    private displayNextPolicyPart(forceAnimate: boolean = false): void {
        const policyParts = (this.state as any).policyParts as Array<{ element: HTMLElement; part: string; containerIndex: string }> | undefined
        const currentPolicyPartIndex = (this.state as any).currentPolicyPartIndex as number | undefined

        if (!policyParts || currentPolicyPartIndex === undefined || currentPolicyPartIndex >= policyParts.length) {
            // All policy parts displayed, show choices if available
            const currentNode = this.getCurrentNode()
            const hasChoices = currentNode && currentNode.options && currentNode.options.length > 0
            const showBack = this.shouldShowBackOption ? this.shouldShowBackOption() : false
            if (hasChoices || showBack) {
                this.displayAllChoices()
            } else {
                this.state.isWaitingForInput = false
            }
            return
        }

        const currentPart = policyParts[currentPolicyPartIndex]
        const isLastPart = currentPolicyPartIndex === policyParts.length - 1
        const previousContainerIndex = (this.state as any).currentPolicyContainerIndex as string | null | undefined

        this.state.isWaitingForInput = false

        // Hide previous container if we're moving to a different one
        if (previousContainerIndex !== null && previousContainerIndex !== undefined && previousContainerIndex !== currentPart.containerIndex) {
            if (previousContainerIndex === 'intro') {
                const previousContainer = this.element.querySelector('[data-policy-intro="true"]') as HTMLElement
                if (previousContainer) {
                    previousContainer.style.display = 'none'
                }
            } else {
                const previousContainer = this.element.querySelector(`[data-policy-container-index="${previousContainerIndex}"]`) as HTMLElement
                if (previousContainer) {
                    previousContainer.style.display = 'none'
                }
            }
        }

        // Show the container for this policy part
        if (currentPart.containerIndex === 'intro') {
            const introContainer = this.element.querySelector('[data-policy-intro="true"]') as HTMLElement
            if (introContainer) {
                introContainer.style.display = 'block'
            }
        } else {
            const container = this.element.querySelector(`[data-policy-container-index="${currentPart.containerIndex}"]`) as HTMLElement
            if (container) {
                container.style.display = 'block'
            }
        }
        ; (this.state as any).currentPolicyContainerIndex = currentPart.containerIndex

        // Clear previous content and type the current part (replacing previous)
        currentPart.element.textContent = ''
        currentPart.element.dataset.animating = 'false'
        currentPart.element.dataset.animated = 'false'

        const isVisited = this.isCurrentNodeVisited ? this.isCurrentNodeVisited() : false
        const onComplete = () => {
            // Ensure choices container is initialized
            if (!this.state.choicesContainer) {
                this.state.choicesContainer = this.element.querySelector('#investigation-options-container') as HTMLElement | null
            }

            const currentNode = this.getCurrentNode()
            const hasChoices = currentNode && currentNode.options && currentNode.options.length > 0

            if (isLastPart) {
                // All policy parts are now displayed - trigger callback to add evidence
                if (this.onAllFactsDisplayed) {
                    this.onAllFactsDisplayed()
                }

                if (hasChoices) {
                    // Automatically show choices without waiting for input (last sentence)
                    this.state.isWaitingForInput = false
                    currentPart.element.classList.remove('waiting-for-input')
                    requestAnimationFrame(() => {
                        this.displayAllChoices()
                    })
                } else {
                    // Check if we should show back option for leaf nodes
                    const showBack = this.shouldShowBackOption ? this.shouldShowBackOption() : false
                    if (showBack) {
                        this.state.isWaitingForInput = false
                        currentPart.element.classList.remove('waiting-for-input')
                        requestAnimationFrame(() => {
                            this.displayAllChoices()
                        })
                    } else {
                        this.state.isWaitingForInput = false
                        currentPart.element.classList.remove('waiting-for-input')
                    }
                }
            } else {
                // For intermediate sentences, wait for user input
                this.state.isWaitingForInput = true
                currentPart.element.classList.add('waiting-for-input')

                // Show tutorial tip if this is the first time and first sentence
                const currentPolicyPartIndex = (this.state as any).currentPolicyPartIndex as number | undefined
                if (currentPolicyPartIndex === 0 && !this.tutorialShownThisLoad) {
                    this.tutorialShownThisLoad = true
                    // Use requestAnimationFrame to ensure DOM is ready and animation is complete
                    requestAnimationFrame(() => {
                        requestAnimationFrame(() => {
                            this.showTutorialTip(currentPart.element)
                        })
                    })
                }
            }
        }

        // Display text immediately if node is visited, otherwise animate
        if (isVisited && !forceAnimate) {
            this.displayTextImmediately(currentPart.element, this.escapeHtmlAttribute(currentPart.part))
            requestAnimationFrame(() => {
                onComplete()
            })
        } else {
            this.typeText(currentPart.element, this.escapeHtmlAttribute(currentPart.part), 22, onComplete)
        }
    }

    advanceToNextPart(): void {
        if (!this.state.isWaitingForInput) return

        // Hide tutorial tip if it's visible (user successfully advanced)
        this.hideTutorialTip()

        // Check if we're in policy mode
        const policyParts = (this.state as any).policyParts as Array<{ element: HTMLElement; part: string; containerIndex: string }> | undefined
        const currentPolicyPartIndex = (this.state as any).currentPolicyPartIndex as number | undefined

        if (policyParts && currentPolicyPartIndex !== undefined) {
            // Policy mode: advance to next policy part
            const showBack = this.shouldShowBackOption ? this.shouldShowBackOption() : false
            if (currentPolicyPartIndex >= policyParts.length - 1 &&
                this.state.choicesContainer &&
                (this.state.choicesContainer.children.length === 0 || showBack)) {
                // All policy parts displayed, show choices (including back option if needed)
                const currentPart = policyParts[currentPolicyPartIndex]
                if (currentPart.element) {
                    currentPart.element.classList.remove('waiting-for-input')
                }
                ; (this.state as any).currentPolicyPartIndex = policyParts.length
                this.displayAllChoices()
            } else if (currentPolicyPartIndex < policyParts.length - 1) {
                // Advance to next policy part
                const currentPart = policyParts[currentPolicyPartIndex]
                if (currentPart.element) {
                    currentPart.element.classList.remove('waiting-for-input')
                }
                ; (this.state as any).currentPolicyPartIndex = currentPolicyPartIndex + 1
                this.displayNextPolicyPart()
            }
            return
        }

        // Regular mode: advance to next fact part
        const showBack = this.shouldShowBackOption ? this.shouldShowBackOption() : false
        if (this.state.currentFactPartIndex >= this.state.factParts.length - 1 &&
            this.state.choicesContainer &&
            (this.state.choicesContainer.children.length === 0 || showBack)) {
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

    private displayTextImmediately(element: HTMLElement, text: string): void {
        const decodedText = this.decodeHtml(text)

        // Process with glossary if available
        const processedText = this.processTextWithGlossary
            ? this.processTextWithGlossary(decodedText)
            : decodedText
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')

        // Convert newlines to breaks
        const finalText = processedText.replace(/\n/g, '<br>')

        element.innerHTML = finalText
        element.dataset.animating = 'false'
        element.dataset.animated = 'true'
        // Keep typewriter font but remove cursor
        element.classList.add('typewriter-font')
        element.classList.remove('typewriter-cursor')

        // Attach glossary handlers after text is displayed
        if (this.attachGlossaryHandlers) {
            this.attachGlossaryHandlers()
        }
    }

    private displayNextFactPart(forceAnimate: boolean = false): void {
        if (!this.state.factDisplayElement || this.state.currentFactPartIndex >= this.state.factParts.length) {
            const currentNode = this.getCurrentNode()
            const hasChoices = currentNode && currentNode.options && currentNode.options.length > 0
            const showBack = this.shouldShowBackOption ? this.shouldShowBackOption() : false
            if (hasChoices || showBack) {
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

        const isVisited = this.isCurrentNodeVisited ? this.isCurrentNodeVisited() : false
        const onComplete = () => {
            // Ensure choices container is initialized
            if (!this.state.choicesContainer) {
                this.state.choicesContainer = this.element.querySelector('#investigation-options-container') as HTMLElement | null
            }

            const currentNode = this.getCurrentNode()
            const hasChoices = currentNode && currentNode.options && currentNode.options.length > 0
            const showBack = this.shouldShowBackOption ? this.shouldShowBackOption() : false

            if (isLastPart) {
                // All fact parts are now displayed - trigger callback to add evidence
                if (this.onAllFactsDisplayed) {
                    this.onAllFactsDisplayed()
                }

                if (hasChoices || showBack) {
                    // Automatically show choices without waiting for input (last sentence)
                    // Show choices if there are regular options OR if we should show back option
                    this.state.isWaitingForInput = false
                    this.state.factDisplayElement?.classList.remove('waiting-for-input')
                    // Use requestAnimationFrame to ensure DOM is ready
                    requestAnimationFrame(() => {
                        this.displayAllChoices()
                    })
                } else {
                    this.state.isWaitingForInput = false
                    this.state.factDisplayElement?.classList.remove('waiting-for-input')
                }
            } else {
                // For intermediate sentences, wait for user input
                this.state.isWaitingForInput = true
                this.state.factDisplayElement?.classList.add('waiting-for-input')

                // Show tutorial tip if this is the first time and first sentence
                if (this.state.currentFactPartIndex === 0 && !this.tutorialShownThisLoad) {
                    this.tutorialShownThisLoad = true
                    // Use requestAnimationFrame to ensure DOM is ready and animation is complete
                    requestAnimationFrame(() => {
                        requestAnimationFrame(() => {
                            this.showTutorialTip(this.state.factDisplayElement)
                        })
                    })
                }
            }
        }

        if (isVisited && !forceAnimate) {
            // Skip animation for visited nodes
            this.displayTextImmediately(this.state.factDisplayElement, this.escapeHtmlAttribute(part))
            // Use requestAnimationFrame to ensure DOM is ready before showing choices
            requestAnimationFrame(() => {
                onComplete()
            })
        } else {
            // Animate for new nodes
            this.typeText(this.state.factDisplayElement, this.escapeHtmlAttribute(part), 22, onComplete)
        }
    }

    private startDisplayingChoices(): void {
        if (!this.state.choicesContainer) return
        this.state.choicesContainer.style.removeProperty('display')
        this.state.isWaitingForInput = true

        // Show options panel
        const optionsPanel = this.element.querySelector('#options-panel') as HTMLElement | null
        const investigationWrapper = this.element.querySelector('.investigation-wrapper') as HTMLElement | null
        if (optionsPanel && investigationWrapper) {
            optionsPanel.classList.add('visible')
            investigationWrapper.classList.add('options-visible')
        }
    }

    displayAllChoices(): void {
        if (!this.state.choicesContainer) return

        this.state.choicesContainer.style.removeProperty('display')
        this.state.choicesContainer.innerHTML = this.renderInvestigationOptions()
        this.state.isWaitingForInput = false

        if (this.state.factDisplayElement) {
            this.state.factDisplayElement.classList.remove('waiting-for-input')
        }

        const policyParts = (this.state as any).policyParts as Array<{ element: HTMLElement; part: string; containerIndex: string }> | undefined
        // Add replay button if needed
        if (this.state.factParts.length > 1 || (policyParts && policyParts.length > 1)) {
            const replayButton = document.createElement('button')
            replayButton.innerHTML = `<span class="option-text">↻ Replay</span>`
            replayButton.classList.add('investigation-option', 'investigation-option-replay')
            replayButton.setAttribute('data-option-id', '__REPLAY__')
            this.state.choicesContainer.appendChild(replayButton)
        }

        // Show options panel with animation
        const optionsPanel = this.element.querySelector('#options-panel') as HTMLElement | null
        const investigationWrapper = this.element.querySelector('.investigation-wrapper') as HTMLElement | null
        if (optionsPanel && investigationWrapper) {
            // Use requestAnimationFrame to ensure the DOM is ready
            requestAnimationFrame(() => {
                optionsPanel.classList.add('visible')
                investigationWrapper.classList.add('options-visible')
            })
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

    replay(): void {
        this.state.currentFactPartIndex = 0
        this.state.isWaitingForInput = false

        const policyParts = (this.state as any).policyParts
        if (policyParts) {
            (this.state as any).currentPolicyPartIndex = 0
        }

        // Hide options
        if (this.state.choicesContainer) {
            this.state.choicesContainer.innerHTML = ''
            this.state.choicesContainer.style.display = 'none'
        }
        const optionsPanel = this.element.querySelector('#options-panel') as HTMLElement | null
        const investigationWrapper = this.element.querySelector('.investigation-wrapper') as HTMLElement | null
        if (optionsPanel) {
            optionsPanel.classList.remove('visible')
        }
        if (investigationWrapper) {
            investigationWrapper.classList.remove('options-visible')
        }

        if (policyParts) {
            this.displayNextPolicyPart(true)
        } else {
            this.displayNextFactPart(true)
        }
    }

    private isDebugMode(): boolean {
        // Check for debug mode via URL parameter (most reliable)
        if (typeof window !== 'undefined') {
            const urlParams = new URLSearchParams(window.location.search)
            if (urlParams.get('debug') === 'true') {
                return true
            }
        }
        // Check for debug mode via Vite's environment (works with npm run dev)
        // In Vite, import.meta.env.DEV is true in development mode
        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const viteEnv = (import.meta as any).env
            if (viteEnv && viteEnv.DEV) {
                return true
            }
        } catch {
            // Ignore if import.meta is not available
        }
        return false
    }

    handleInput(e: KeyboardEvent | MouseEvent): void {
        const isDebug = this.isDebugMode()

        // In debug mode, allow skipping animation even when not waiting for input
        if (isDebug) {
            // Check if we're currently animating and can skip
            const factElement = this.state.factDisplayElement
            if (factElement && factElement.dataset.animating === 'true') {
                const skipAnimation = (factElement as any).__skipAnimation as (() => void) | undefined
                if (skipAnimation) {
                    e.preventDefault()
                    e.stopPropagation()
                    skipAnimation()
                    return
                }
            }

            // Check policy quotes and intro text for animation
            const policyQuotes = this.element.querySelectorAll('.policy-quote[data-full-text], [data-policy-intro] p[data-full-text]')
            for (const quote of Array.from(policyQuotes)) {
                const quoteElement = quote as HTMLElement
                if (quoteElement.dataset.animating === 'true') {
                    const skipAnimation = (quoteElement as any).__skipAnimation as (() => void) | undefined
                    if (skipAnimation) {
                        e.preventDefault()
                        e.stopPropagation()
                        skipAnimation()
                        return
                    }
                }
            }
        }

        // Production behavior: only advance when waiting for input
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

        // Also attach listeners to policy quotes and intro text for policy nodes
        const policyQuotes = this.element.querySelectorAll('.policy-quote[data-full-text]')
        policyQuotes.forEach((quote) => {
            const newQuote = quote.cloneNode(true) as HTMLElement
            quote.parentNode?.replaceChild(newQuote, quote)

            newQuote.addEventListener('click', (e) => this.handleInput(e as MouseEvent))
            newQuote.addEventListener('keydown', (e) => this.handleInput(e as KeyboardEvent))
        })

        // Attach listeners to intro text
        const introContainer = this.element.querySelector('[data-policy-intro="true"]')
        const introText = introContainer ? introContainer.querySelector('p[data-full-text]') : null
        if (introText) {
            const newIntroText = introText.cloneNode(true) as HTMLElement
            introText.parentNode?.replaceChild(newIntroText, introText)

            newIntroText.addEventListener('click', (e) => this.handleInput(e as MouseEvent))
            newIntroText.addEventListener('keydown', (e) => this.handleInput(e as KeyboardEvent))
        }
    }

    private showTutorialTip(targetElement: HTMLElement | null): void {
        if (!targetElement) {
            console.log('Tutorial tip not shown: no target element')
            return
        }

        // Check if user has already seen the tutorial tip in this session
        if (SessionUtils.hasSeenTutorialTip()) {
            console.log('Tutorial tip not shown: already seen this session')
            return
        }

        // Double check that the target element is still in the DOM and visible
        if (!document.body.contains(targetElement)) {
            console.log('Tutorial tip not shown: target element not in DOM')
            return
        }

        const existingTip = document.getElementById('tutorial-tip')
        if (existingTip) {
            console.log('Tutorial tip not shown: already exists')
            return
        }

        const tipContainer = document.createElement('div')
        tipContainer.id = 'tutorial-tip'
        tipContainer.className = 'tutorial-tip'
        tipContainer.innerHTML = `
            <div class="tutorial-tip-content">
                <div class="tutorial-tip-arrow"></div>
                <p class="tutorial-tip-text">Click <span class="tutorial-tip-indicator">▶</span> to continue</p>
                <button class="tutorial-tip-button">Got it</button>
            </div>
        `

        // Append to the investigation screen element instead of body
        const investigationContainer = document.querySelector('.screen.active .investigation-container')
        if (!investigationContainer) {
            console.log('Tutorial tip not shown: investigation container not found')
            return
        }

        console.log('Showing tutorial tip')

        investigationContainer.appendChild(tipContainer)

        const button = tipContainer.querySelector('.tutorial-tip-button')
        if (button) {
            button.addEventListener('click', () => {
                SessionUtils.markTutorialAsSeen()
                this.hideTutorialTip()
            })
        }

        // Position relative to the target element
        const rect = targetElement.getBoundingClientRect()
        const containerRect = investigationContainer.getBoundingClientRect()

        requestAnimationFrame(() => {
            // Position below the target element with the arrow pointing up to the indicator
            const targetCenterX = rect.left + rect.width / 2 - containerRect.left

            tipContainer.style.left = `${targetCenterX}px`
            tipContainer.style.top = `${rect.bottom - containerRect.top + 20}px`

            tipContainer.classList.add('visible')
        })
    }

    private hideTutorialTip(): void {
        const tip = document.getElementById('tutorial-tip')
        if (tip) {
            SessionUtils.markTutorialAsSeen()
            tip.classList.remove('visible')
            setTimeout(() => {
                tip.remove()
            }, 300)
        }
    }
}

