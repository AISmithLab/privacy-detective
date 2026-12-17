export class GlossaryUtils {
    /**
     * Process text to wrap glossary terms with markup
     * @param text The text to process
     * @param glossary Dictionary of terms and their definitions
     * @returns Processed HTML string with glossary terms wrapped
     */
    static processText(text: string, glossary: Record<string, string>): string {
        if (!glossary || Object.keys(glossary).length === 0) {
            return text
        }

        // Sort terms by length (longest first) to avoid partial matches
        const terms = Object.keys(glossary).sort((a, b) => b.length - a.length)

        // One capture group per term, so a match's group tells which term it is
        const patterns = terms.map(term => {
            const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            // Allow any whitespace between words
            return `(${escapedTerm.replace(/\s+/g, '\\s+')})`
        })

        // Match every term in a single pass: a pass per term would also match terms
        // inside the definitions already written into the markup. Word boundaries
        // match exact phrases (case-insensitive), with optional 's' for plurals.
        const regex = new RegExp(`\\b(?:${patterns.join('|')})s?\\b`, 'gi')

        return text.replace(regex, (match, ...args) => {
            const term = terms[args.findIndex(group => group !== undefined)]
            return `<span class="glossary-term" data-definition="${this.escapeHtml(glossary[term])}" data-term="${this.escapeHtml(term)}">${match}</span>`
        })
    }

    /**
     * Escape HTML special characters, including quotes for use in attributes
     */
    private static escapeHtml(text: string): string {
        const div = document.createElement('div')
        div.textContent = text
        return div.innerHTML.replace(/"/g, '&quot;')
    }
}

