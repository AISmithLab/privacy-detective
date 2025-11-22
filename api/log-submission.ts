import { Pool } from 'pg'
import type { VercelRequest, VercelResponse } from '@vercel/node'

interface SubmissionEvent {
    session_id: string
    case_id: string
    correctness: 'correct' | 'near_match' | 'reasoning_misalignment' | 'no_match' | 'duplicate'
    abs_timestamp: string
    rel_timestamp_ms: number
    attempt_number: number
    violation_id?: string
    violation_title?: string
    evidence_ids?: string[]
}

// Create pool singleton
let pool: Pool | null = null

function getPool() {
    if (!pool) {
        // Check for Neon-specific variables first, then fallback to standard ones
        const databaseUrl = process.env.NEON_POSTGRES_URL
            || process.env.NEON_DATABASE_URL
            || process.env.POSTGRES_URL
            || process.env.POSTGRES_PRISMA_URL
            || process.env.DATABASE_URL
            || process.env.POSTGRES_URL_NON_POOLING

        if (!databaseUrl) {
            throw new Error('No database URL found in environment')
        }

        pool = new Pool({
            connectionString: databaseUrl,
            ssl: {
                rejectUnauthorized: false
            }
        })
    }
    return pool
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

    if (req.method === 'OPTIONS') {
        return res.status(200).end()
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' })
    }

    let client
    try {
        const event: SubmissionEvent = req.body

        // Validate required fields
        if (!event.session_id || !event.case_id || !event.correctness || !event.abs_timestamp || event.rel_timestamp_ms === undefined || event.attempt_number === undefined) {
            return res.status(400).json({ error: 'Missing required fields' })
        }

        // Validate correctness value
        const validCorrectness = ['correct', 'near_match', 'reasoning_misalignment', 'no_match', 'duplicate']
        if (!validCorrectness.includes(event.correctness)) {
            return res.status(400).json({ error: 'Invalid correctness value' })
        }

        // Get database connection
        const dbPool = getPool()
        client = await dbPool.connect()

        // Insert the event
        const result = await client.query(
            `INSERT INTO submission_events (
                session_id,
                case_id,
                correctness,
                abs_timestamp,
                rel_timestamp_ms,
                attempt_number,
                violation_id,
                violation_title,
                evidence_ids
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING id`,
            [
                event.session_id,
                event.case_id,
                event.correctness,
                event.abs_timestamp,
                event.rel_timestamp_ms,
                event.attempt_number,
                event.violation_id || null,
                event.violation_title || null,
                event.evidence_ids || null
            ]
        )

        return res.status(200).json({
            success: true,
            id: result.rows[0]?.id
        })
    } catch (error) {
        console.error('Error logging submission:', error)
        return res.status(500).json({
            error: 'Failed to log submission',
            details: error instanceof Error ? error.message : 'Unknown error'
        })
    } finally {
        if (client) {
            client.release()
        }
    }
}

