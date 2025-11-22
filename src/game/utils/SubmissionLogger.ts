import { SessionUtils } from './SessionUtils'

export type CorrectnessType = 'correct' | 'near_match' | 'reasoning_misalignment' | 'no_match' | 'duplicate'

export interface SubmissionLogData {
    case_id: string
    correctness: CorrectnessType
    attempt_number: number
    violation_id?: string
    violation_title?: string
    evidence_ids?: string[]
}

export class SubmissionLogger {
    private static readonly API_ENDPOINT = '/api/log-submission'

    private static isLocalDevelopment(): boolean {
        return window.location.hostname === 'localhost' 
            || window.location.hostname === '127.0.0.1'
            || window.location.hostname === ''
    }

    static async logSubmission(data: SubmissionLogData): Promise<void> {
        // Skip logging in local development
        if (this.isLocalDevelopment()) {
            return
        }

        try {
            const sessionId = SessionUtils.getSessionId()
            const absTimestamp = new Date().toISOString()
            const relTimestampMs = SessionUtils.getRelativeTimestamp()

            const payload = {
                session_id: sessionId,
                case_id: data.case_id,
                correctness: data.correctness,
                abs_timestamp: absTimestamp,
                rel_timestamp_ms: relTimestampMs,
                attempt_number: data.attempt_number,
                violation_id: data.violation_id,
                violation_title: data.violation_title,
                evidence_ids: data.evidence_ids
            }

            const response = await fetch(this.API_ENDPOINT, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            })

            if (!response.ok) {
                const errorText = await response.text()
                console.error('Failed to log submission:', errorText)
            } else {
                const result = await response.json()
                console.log(
                    `Submission logged: ${data.correctness}`,
                    {
                        id: result.id,
                        case: data.case_id,
                        violation: data.violation_title || data.violation_id,
                        time: `${(relTimestampMs / 1000).toFixed(1)}s`,
                        session: sessionId.slice(0, 8) + '...'
                    }
                )
            }
        } catch (error) {
            console.error('Error logging submission:', error)
        }
    }
}

