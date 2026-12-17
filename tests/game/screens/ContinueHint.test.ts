import { describe, it, expect, vi } from 'vitest'
import { EventBus } from '@/game/core/EventBus'
import { InvestigationScreen } from '@/game/screens/InvestigationScreen'
import { InvestigationScreenRPG } from '@/game/screens/InvestigationScreenRPG'

vi.stubGlobal('ResizeObserver', class { observe() { } unobserve() { } disconnect() { } })

// The green triangle is spelled out ("Click to continue") only until the player
// has moved past a sentence once in the current case; afterwards the triangle stands alone.
describe('InvestigationScreenRPG - first-encounter continue hint', () => {
    function load(html: string) {
        const el = document.createElement('div')
        el.innerHTML = html
        const same = (s: string) => s
        const rpg = new InvestigationScreenRPG(
            el, () => null, same, same,
            (target, text, _speed, done) => { target.textContent = text; done?.() },
            () => '', () => { },
        ) as any
        return { el, rpg }
    }

    function startFacts() {
        const { el, rpg } = load('<p id="fact-description"></p>')
        rpg.state.factParts = ['One.', 'Two.', 'Three.']
        rpg.state.factDisplayElement = el.querySelector('#fact-description')
        rpg.displayNextFactPart()
        return { el, rpg, fact: el.querySelector('#fact-description') as HTMLElement }
    }

    it('shows the words on the first wait and only the triangle afterwards', () => {
        const { rpg, fact } = startFacts()
        expect(fact.querySelector('.with-words')).not.toBeNull()

        rpg.advanceToNextPart()
        expect(fact.textContent).toBe('Two.')
        expect(fact.querySelector('.continue-cue')).not.toBeNull()
        expect(fact.querySelector('.with-words')).toBeNull()
    })

    it('scrolls the cue into view, with or without the words', () => {
        const scrolled: string[] = []
        Element.prototype.scrollIntoView = function () { scrolled.push(this.className) }
        try {
            const { rpg } = startFacts()
            rpg.advanceToNextPart()
            expect(scrolled).toEqual(['continue-cue with-words', 'continue-cue'])
        } finally {
            delete (Element.prototype as any).scrollIntoView
        }
    })

    it('never stacks two hints when the same sentence finishes twice', () => {
        const { el, rpg, fact } = startFacts()
        rpg.showWaiting(fact)
        expect(el.querySelectorAll('.continue-cue')).toHaveLength(1)
    })

    it('stays learned when moving between nodes of the same case', () => {
        const { rpg, fact } = startFacts()
        rpg.advanceToNextPart()
        rpg.reset()
        rpg.showWaiting(fact)
        expect(fact.querySelector('.continue-cue')).not.toBeNull()
        expect(fact.querySelector('.with-words')).toBeNull()
    })

    it('shows the words again when another case is loaded', () => {
        const screen = new InvestigationScreen(new EventBus()) as any
        const rpg = screen.rpgDisplay
        const wordsShown = () => {
            const p = document.createElement('p')
            rpg.showWaiting(p)
            return p.querySelector('.with-words') !== null
        }
        rpg.state.isWaitingForInput = true
        rpg.advanceToNextPart()
        expect(wordsShown()).toBe(false)

        screen.loadCase('vizio')
        expect(wordsShown()).toBe(true)
    })

    it('removes the words from a policy quote, whose text stays on screen', () => {
        const { el, rpg } = load('<p class="policy-quote"></p><p class="policy-quote"></p><p class="policy-quote"></p>')
        const quotes = [...el.querySelectorAll('.policy-quote')]
        rpg.state.policyParts = quotes.map((element, i) => ({ element, part: `Q${i}`, containerIndex: String(i) }))
        rpg.state.currentPolicyPartIndex = 0
        rpg.displayNextPolicyPart()
        expect(quotes[0].querySelector('.with-words')).not.toBeNull()

        rpg.advanceToNextPart()
        expect(quotes[0].querySelector('.continue-cue')).toBeNull()
        expect(quotes[0].textContent).toBe('Q0')
    })
})
