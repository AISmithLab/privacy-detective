import { describe, it, expect } from 'vitest'
import { InvestigationScreenRPG } from '@/game/screens/InvestigationScreenRPG'

/**
 * Guards the sentence-aligned context image (node.imageSentence): a screenshot
 * tagged with data-image-sentence="N" must show only while the Nth sentence
 * (1-based) is on screen, not repeat across every sentence "page". A figure with
 * no such attribute must stay visible throughout (the default).
 */
function makeRPG(el: HTMLElement): any {
    const noop = () => { }
    return new InvestigationScreenRPG(
        el,
        () => null,            // getCurrentNode
        (s: string) => s,      // decodeHtml
        (s: string) => s,      // escapeHtmlAttribute
        noop as any,           // typeText
        () => '',              // renderInvestigationOptions
        noop as any,           // onSelectOption
    )
}

describe('InvestigationScreenRPG — sentence-aligned context image', () => {
    it('shows a data-image-sentence figure only on its aligned (1-based) sentence', () => {
        const el = document.createElement('div')
        el.innerHTML = '<figure class="root-context-figure" data-image-sentence="2" style="display:none;"><img/></figure>'
        const rpg = makeRPG(el)
        const fig = el.querySelector('.root-context-figure') as HTMLElement

        rpg.updateContextImageVisibility(0) // sentence 1 — hidden
        expect(fig.style.display).toBe('none')

        rpg.updateContextImageVisibility(1) // sentence 2 — the aligned one
        expect(fig.style.display).toBe('')

        rpg.updateContextImageVisibility(2) // past it — hidden again
        expect(fig.style.display).toBe('none')
    })

    it('leaves a figure without data-image-sentence untouched (persistent image)', () => {
        const el = document.createElement('div')
        el.innerHTML = '<figure class="root-context-figure"><img/></figure>'
        const rpg = makeRPG(el)
        const fig = el.querySelector('.root-context-figure') as HTMLElement

        rpg.updateContextImageVisibility(0)
        rpg.updateContextImageVisibility(5)
        expect(fig.style.display).toBe('') // never hidden
    })
})
