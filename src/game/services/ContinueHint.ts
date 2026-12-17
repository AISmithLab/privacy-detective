/**
 * Whether this player has already clicked past a sentence, kept in localStorage
 * so "Click to continue" is only spelled out the first time. Never sent anywhere
 * (see content/privacy.md).
 */
const STORAGE_KEY = 'privacy_detective_continue_hint_learned'

// Storage may be blocked; the hint then returns after a page reload.
let learnedThisSession = false

export const ContinueHint = {
    isLearned(): boolean {
        if (learnedThisSession) return true
        try {
            return localStorage.getItem(STORAGE_KEY) === 'true'
        } catch {
            return false
        }
    },

    markLearned(): void {
        if (learnedThisSession) return
        learnedThisSession = true
        try {
            localStorage.setItem(STORAGE_KEY, 'true')
        } catch {
            // Still remembered for this session.
        }
    },
}
