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

        let processedText = text

        // Sort terms by length (longest first) to avoid partial matches
        const terms = Object.keys(glossary).sort((a, b) => b.length - a.length)

        for (const term of terms) {
            const definition = glossary[term]
            // Escape special regex characters in the term
            const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            // Replace spaces with flexible whitespace pattern to handle any whitespace variations
            const flexibleTerm = escapedTerm.replace(/\s+/g, '\\s+')
            // Use word boundaries to match exact phrases (case-insensitive), with optional 's' for plurals
            const regex = new RegExp(`\\b${flexibleTerm}s?\\b`, 'gi')

            if (regex.test(text)) {
                // Reset regex lastIndex after test
                regex.lastIndex = 0
                processedText = processedText.replace(regex, (match) => {
                    return `<span class="glossary-term" data-definition="${this.escapeHtml(definition)}" data-term="${this.escapeHtml(term)}">${match}</span>`
                })
            }
        }

        return processedText
    }

    /**
     * Escape HTML special characters to prevent XSS
     */
    private static escapeHtml(text: string): string {
        const div = document.createElement('div')
        div.textContent = text
        return div.innerHTML
    }
}

