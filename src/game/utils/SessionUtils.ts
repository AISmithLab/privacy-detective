import { v4 as uuidv4 } from 'uuid'

const SESSION_ID_KEY = 'ace_detective_session_id'
const CASE_START_TIME_KEY = 'ace_detective_case_start_time'
const TUTORIAL_SEEN_KEY = 'ace_detective_tutorial_seen'

export class SessionUtils {
    private static sessionId: string | null = null
    private static caseStartTime: number | null = null

    static getSessionId(): string {
        if (this.sessionId) {
            return this.sessionId
        }

        let storedSessionId = localStorage.getItem(SESSION_ID_KEY)

        if (!storedSessionId) {
            storedSessionId = uuidv4()
            localStorage.setItem(SESSION_ID_KEY, storedSessionId)
        }

        this.sessionId = storedSessionId
        return storedSessionId
    }

    static hasSeenTutorialTip(): boolean {
        return sessionStorage.getItem(TUTORIAL_SEEN_KEY) === 'true'
    }

    static markTutorialAsSeen(): void {
        sessionStorage.setItem(TUTORIAL_SEEN_KEY, 'true')
    }

    static startCase(caseId: string): void {
        const now = Date.now()
        this.caseStartTime = now
        localStorage.setItem(CASE_START_TIME_KEY, `${caseId}:${now}`)
    }

    static getCaseStartTime(): number | null {
        if (this.caseStartTime !== null) {
            return this.caseStartTime
        }

        const stored = localStorage.getItem(CASE_START_TIME_KEY)
        if (stored) {
            const [, timestamp] = stored.split(':')
            this.caseStartTime = parseInt(timestamp, 10)
            return this.caseStartTime
        }

        return null
    }

    static getRelativeTimestamp(): number {
        const startTime = this.getCaseStartTime()
        if (startTime === null) {
            return 0
        }
        return Date.now() - startTime
    }

    static clearCaseData(): void {
        this.caseStartTime = null
        localStorage.removeItem(CASE_START_TIME_KEY)
    }

    static clearSession(): void {
        this.sessionId = null
        this.caseStartTime = null
        localStorage.removeItem(SESSION_ID_KEY)
        localStorage.removeItem(CASE_START_TIME_KEY)
    }
}

