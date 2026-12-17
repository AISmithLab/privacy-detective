import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// The green triangle is spelled out ("Click to continue") only until the player
// has moved past a sentence once; afterwards the triangle stands alone.
describe('InvestigationScreenRPG - first-encounter continue hint', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.resetModules() // drop the in-memory flag, like a page reload
    })
    afterEach(() => vi.restoreAllMocks())

    async function load(html: string) {
        const { InvestigationScreenRPG } = await import('@/game/screens/InvestigationScreenRPG')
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

    async function startFacts() {
        const { el, rpg } = await load('<p id="fact-description"></p>')
        rpg.state.factParts = ['One.', 'Two.', 'Three.']
        rpg.state.factDisplayElement = el.querySelector('#fact-description')
        rpg.displayNextFactPart()
        return { el, rpg, fact: el.querySelector('#fact-description') as HTMLElement }
    }

    it('shows the words on the first wait and only the triangle afterwards', async () => {
        const { rpg, fact } = await startFacts()
        expect(fact.querySelector('.with-words')).not.toBeNull()

        rpg.advanceToNextPart()
        expect(fact.textContent).toBe('Two.')
        expect(fact.querySelector('.continue-cue')).not.toBeNull()
        expect(fact.querySelector('.with-words')).toBeNull()
    })

    it('scrolls the cue into view, with or without the words', async () => {
        const scrolled: string[] = []
        Element.prototype.scrollIntoView = function () { scrolled.push(this.className) }
        try {
            const { rpg } = await startFacts()
            rpg.advanceToNextPart()
            expect(scrolled).toEqual(['continue-cue with-words', 'continue-cue'])
        } finally {
            delete (Element.prototype as any).scrollIntoView
        }
    })

    it('never stacks two hints when the same sentence finishes twice', async () => {
        const { el, rpg, fact } = await startFacts()
        rpg.showWaiting(fact)
        expect(el.querySelectorAll('.continue-cue')).toHaveLength(1)
    })

    it('stays learned after a reload', async () => {
        (await startFacts()).rpg.advanceToNextPart()
        vi.resetModules()
        const { fact } = await startFacts()
        expect(fact.querySelector('.continue-cue')).not.toBeNull()
        expect(fact.querySelector('.with-words')).toBeNull()
    })

    it('keeps showing until the player actually continues', async () => {
        await startFacts()
        vi.resetModules()
        const { fact } = await startFacts()
        expect(fact.querySelector('.with-words')).not.toBeNull()
    })

    it('removes the words from a policy quote, whose text stays on screen', async () => {
        const { el, rpg } = await load('<p class="policy-quote"></p><p class="policy-quote"></p><p class="policy-quote"></p>')
        const quotes = [...el.querySelectorAll('.policy-quote')]
        rpg.state.policyParts = quotes.map((element, i) => ({ element, part: `Q${i}`, containerIndex: String(i) }))
        rpg.state.currentPolicyPartIndex = 0
        rpg.displayNextPolicyPart()
        expect(quotes[0].querySelector('.with-words')).not.toBeNull()

        rpg.advanceToNextPart()
        expect(quotes[0].querySelector('.continue-cue')).toBeNull()
        expect(quotes[0].textContent).toBe('Q0')
    })

    it('still learns for the session when storage is blocked', async () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
        const { rpg, fact } = await startFacts()
        expect(fact.querySelector('.with-words')).not.toBeNull()
        rpg.advanceToNextPart()
        expect(fact.querySelector('.with-words')).toBeNull()
    })
})
