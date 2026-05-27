/**
 * Utility functions for text processing
 */

/**
 * Splits text into sentences, handling common abbreviations correctly.
 * Protects abbreviations like "e.g.", "i.e.", "etc." from being split.
 * 
 * @param text - The text to split into sentences
 * @param splitByNewlines - If true, also splits sentences by newlines (default: false)
 * @returns Array of sentences
 */
export function parseIntoSentences(text: string, splitByNewlines: boolean = false): string[] {
    const sentences: string[] = []

    // Common abbreviations that should not end sentences (with period).
    // Includes country/region abbreviations like "U.S." so framework names such
    // as "EU-U.S." / "Swiss-U.S." are not split mid-sentence before a capital.
    const abbreviations = ['e.g.', 'i.e.', 'etc.', 'vs.', 'Inc.', 'Ltd.', 'Co.', 'Corp.', 'U.S.', 'U.K.', 'E.U.']

    // Replace abbreviations with placeholders to protect them from sentence splitting
    const placeholders: string[] = []
    let protectedText = text
    abbreviations.forEach((abbr, index) => {
        const placeholder = `__ABBR${index}__`
        placeholders.push(abbr)
        protectedText = protectedText.replace(new RegExp(abbr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), placeholder)
    })

    // Protect quoted text from being split
    const quotedTextPlaceholders: string[] = []
    protectedText = protectedText.replace(/"([^"]*)"/g, (match) => {
        const placeholder = `__QUOTE${quotedTextPlaceholders.length}__`
        quotedTextPlaceholders.push(match)
        return placeholder
    })

    // Split on sentence endings: period followed by space and capital letter, or end of string
    // Also split on !, ?, or newline
    const sentenceRegex = /(\.(?=\s+[A-Z])|\.(?=\s*$)|[!?]['"]?|\n)/g

    let lastIndex = 0
    let match: RegExpMatchArray | null

    while ((match = sentenceRegex.exec(protectedText)) !== null) {
        if (match.index === undefined) break
        const sentenceSliceEnd = match.index + (match[0] === '\n' ? 0 : match[0].length)
        let sentence = protectedText.substring(lastIndex, sentenceSliceEnd).trim()

        // Restore abbreviations (global: one placeholder may repeat in a sentence)
        placeholders.forEach((abbr, index) => {
            sentence = sentence.split(`__ABBR${index}__`).join(abbr)
        })

        // Restore quoted text
        quotedTextPlaceholders.forEach((quotedText, index) => {
            sentence = sentence.replace(`__QUOTE${index}__`, quotedText)
        })

        if (sentence.length > 0) {
            sentences.push(sentence)
        }

        lastIndex = match.index + match[0].length
    }

    // Add remaining text if any
    if (lastIndex < protectedText.length) {
        let remaining = protectedText.substring(lastIndex).trim()
        // Restore abbreviations (global: one placeholder may repeat in a sentence)
        placeholders.forEach((abbr, index) => {
            remaining = remaining.split(`__ABBR${index}__`).join(abbr)
        })
        // Restore quoted text
        quotedTextPlaceholders.forEach((quotedText, index) => {
            remaining = remaining.replace(`__QUOTE${index}__`, quotedText)
        })
        if (remaining.length > 0) {
            sentences.push(remaining)
        }
    }

    if (sentences.length === 0 && text.trim().length > 0) {
        sentences.push(text.trim())
    }

    // If splitByNewlines is true, further split sentences by newlines
    if (splitByNewlines) {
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

    return sentences
}

