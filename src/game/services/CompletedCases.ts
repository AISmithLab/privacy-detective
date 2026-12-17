/**
 * The cases this player has solved, kept in localStorage so they survive across
 * sessions. Never sent anywhere (see content/privacy.md).
 */
const STORAGE_KEY = 'privacy_detective_completed_cases'

// Storage may be blocked; solved cases then last until the page is reloaded.
const solvedThisSession = new Set<string>()

function read(): string[] {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
        return Array.isArray(stored) ? stored : []
    } catch {
        return []
    }
}

export const CompletedCases = {
    has(caseId: string): boolean {
        return solvedThisSession.has(caseId) || read().includes(caseId)
    },

    add(caseId: string): void {
        solvedThisSession.add(caseId)
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set([...read(), caseId])]))
        } catch {
            // Still remembered for this session.
        }
    },
}
