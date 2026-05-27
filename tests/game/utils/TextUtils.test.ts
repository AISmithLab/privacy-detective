import { describe, it, expect } from 'vitest'
import { parseIntoSentences } from '@/game/utils/TextUtils'

describe('parseIntoSentences — abbreviation handling', () => {
    it('does not split on "U.S." before a capitalized word', () => {
        // Regression: the Twitter Privacy Shield intro broke at "Swiss-U.S. |
        // Privacy" because "U.S." was not protected as an abbreviation.
        const intro =
            "Twitter self-certified to the EU-U.S. and Swiss-U.S. Privacy Shield frameworks. The frameworks' Principle 5(a) requires:"
        expect(parseIntoSentences(intro)).toEqual([
            'Twitter self-certified to the EU-U.S. and Swiss-U.S. Privacy Shield frameworks.',
            "The frameworks' Principle 5(a) requires:",
        ])
    })

    it('restores every occurrence when an abbreviation repeats in one sentence', () => {
        // The restore step must be global: two "U.S." collapse to the same
        // placeholder, so a first-occurrence-only restore would leave a literal.
        const result = parseIntoSentences('We operate in the U.S. and the U.S. only.')
        expect(result).toEqual(['We operate in the U.S. and the U.S. only.'])
        expect(result.some(s => s.includes('__ABBR'))).toBe(false)
    })

    it('keeps protecting the existing abbreviations (e.g., i.e., Inc.)', () => {
        expect(parseIntoSentences('Use a code, e.g. a one-time PIN. It expires fast.')).toEqual([
            'Use a code, e.g. a one-time PIN.',
            'It expires fast.',
        ])
        expect(parseIntoSentences('Acme Inc. sells widgets. Beta Co. resells them.')).toEqual([
            'Acme Inc. sells widgets.',
            'Beta Co. resells them.',
        ])
    })
})

describe('parseIntoSentences — general splitting', () => {
    it('splits ordinary sentences on terminal punctuation', () => {
        expect(parseIntoSentences('First fact. Second fact! Third fact?')).toEqual([
            'First fact.',
            'Second fact!',
            'Third fact?',
        ])
    })

    it('keeps a quoted clause intact rather than splitting inside it', () => {
        const text = 'The notice said "We will not share your data. Ever." to reassure users.'
        const result = parseIntoSentences(text)
        expect(result.join(' ')).toBe(text)
        expect(result.some(s => s.includes('"We will not share your data. Ever."'))).toBe(true)
    })

    it('splits on newlines when splitByNewlines is true', () => {
        expect(parseIntoSentences('Line one\nLine two', true)).toEqual(['Line one', 'Line two'])
    })
})
