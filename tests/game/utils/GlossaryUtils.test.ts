import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { GlossaryUtils } from '@/game/utils/GlossaryUtils'

const CASES_DIR = resolve(__dirname, '../../../src/game/data/cases')

function render(text: string, glossary: Record<string, string>): HTMLElement {
    const el = document.createElement('div')
    el.innerHTML = GlossaryUtils.processText(text, glossary)
    return el
}

describe('GlossaryUtils.processText', () => {
    it('keeps the text intact when one definition contains another term', () => {
        const glossary = { COPPA: 'A privacy law.', 'Parental Consent': 'A COPPA requirement.' }
        const el = render('Skipping parental consent violates COPPA.', glossary)

        expect(el.textContent).toBe('Skipping parental consent violates COPPA.')
        const terms = [...el.querySelectorAll('.glossary-term')]
        expect(terms.map(t => t.getAttribute('data-term'))).toEqual(['Parental Consent', 'COPPA'])
        expect(terms[0].getAttribute('data-definition')).toBe('A COPPA requirement.')
    })

    it('keeps quotation marks in a definition', () => {
        const el = render('A gamerpic.', { Gamerpic: 'Called a "gamerpic" on Xbox.' })
        expect(el.querySelector('.glossary-term')?.getAttribute('data-definition')).toBe('Called a "gamerpic" on Xbox.')
    })

    it('prefers the longest term, and matches plurals and any letter case', () => {
        const el = render('Dark patterns and a pattern.', { Pattern: 'short', 'Dark Pattern': 'long' })
        expect([...el.querySelectorAll('.glossary-term')].map(t => [t.textContent, t.getAttribute('data-term')]))
            .toEqual([['Dark patterns', 'Dark Pattern'], ['pattern', 'Pattern']])
    })

    it('returns the text unchanged without a glossary', () => {
        expect(GlossaryUtils.processText('Plain text.', {})).toBe('Plain text.')
    })

    for (const file of readdirSync(CASES_DIR).filter(f => f.endsWith('.json'))) {
        it(`never alters the visible text of ${file}`, () => {
            const data = JSON.parse(readFileSync(resolve(CASES_DIR, file), 'utf-8'))
            const texts: string[] = [
                ...Object.values<any>(data.nodes).flatMap(n => [n.description, n.intro, n.quote]),
                ...data.violations.flatMap((v: any) => v.acceptableFieldEvidenceSets.map((s: any) => s.correctReportFeedback)),
            ].filter(Boolean)
            for (const text of texts) expect(render(text, data.glossary || {}).textContent).toBe(text)
        })
    }
})
