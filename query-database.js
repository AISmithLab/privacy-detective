#!/usr/bin/env node

/**
 * Database Query Script
 * 
 * This script helps you query the submission events database from the command line.
 * 
 * Usage:
 *   node query-database.js <query-type> [options]
 * 
 * Examples:
 *   node query-database.js recent
 *   node query-database.js summary
 *   node query-database.js session <session-id>
 *   node query-database.js stats
 */

import { neon } from '@neondatabase/serverless'
import 'dotenv/config'

const queries = {
    recent: {
        description: 'Show recent submissions',
        sql: `
      SELECT 
        id,
        session_id,
        case_id,
        correctness,
        violation_title,
        abs_timestamp,
        rel_timestamp_ms / 1000.0 as rel_time_seconds
      FROM submission_events
      ORDER BY abs_timestamp DESC
      LIMIT 20
    `
    },

    summary: {
        description: 'Show summary statistics by session',
        sql: `
      SELECT * FROM submission_summary
      ORDER BY first_submission DESC
      LIMIT 20
    `
    },

    stats: {
        description: 'Show overall statistics',
        sql: `
      SELECT 
        COUNT(*) as total_submissions,
        COUNT(DISTINCT session_id) as unique_sessions,
        COUNT(DISTINCT case_id) as cases,
        SUM(CASE WHEN correctness = 'correct' THEN 1 ELSE 0 END) as correct,
        SUM(CASE WHEN correctness = 'near_match' THEN 1 ELSE 0 END) as near_match,
        SUM(CASE WHEN correctness = 'reasoning_misalignment' THEN 1 ELSE 0 END) as reasoning_misalignment,
        SUM(CASE WHEN correctness = 'no_match' THEN 1 ELSE 0 END) as no_match,
        SUM(CASE WHEN correctness = 'duplicate' THEN 1 ELSE 0 END) as duplicate,
        ROUND(100.0 * SUM(CASE WHEN correctness = 'correct' THEN 1 ELSE 0 END) / COUNT(*), 2) as success_rate_pct
      FROM submission_events
    `
    },

    performance: {
        description: 'Show performance metrics by case',
        sql: `
      SELECT 
        case_id,
        COUNT(DISTINCT session_id) as players,
        COUNT(*) as total_attempts,
        ROUND(AVG(CASE WHEN correctness = 'correct' THEN 1.0 ELSE 0.0 END), 3) as success_rate,
        ROUND(AVG(rel_timestamp_ms) / 1000.0, 2) as avg_time_seconds
      FROM submission_events
      GROUP BY case_id
      ORDER BY players DESC
    `
    },

    session: {
        description: 'Show submissions for a specific session',
        requiresParam: true,
        paramName: 'session_id',
        sql: (sessionId) => `
      SELECT 
        id,
        case_id,
        correctness,
        violation_id,
        violation_title,
        abs_timestamp,
        rel_timestamp_ms / 1000.0 as rel_time_seconds,
        evidence_ids
      FROM submission_events
      WHERE session_id = '${sessionId}'
      ORDER BY abs_timestamp ASC
    `
    }
}

function printHelp() {
    console.log('Database Query Tool\n')
    console.log('Available queries:')
    for (const [name, query] of Object.entries(queries)) {
        const params = query.requiresParam ? ` <${query.paramName}>` : ''
        console.log(`  ${name}${params}`)
        console.log(`    ${query.description}`)
    }
    console.log('\nExamples:')
    console.log('  node query-database.js recent')
    console.log('  node query-database.js stats')
    console.log('  node query-database.js session abc-123-def')
    console.log('\nMake sure POSTGRES_URL is set in your environment.')
}

function formatTable(rows) {
    if (rows.length === 0) {
        return 'No results found.'
    }

    const keys = Object.keys(rows[0])
    const columnWidths = {}

    // Calculate column widths
    keys.forEach(key => {
        columnWidths[key] = Math.max(
            key.length,
            ...rows.map(row => String(row[key] || '').length)
        )
    })

    // Header
    let output = '\n'
    output += keys.map(key => key.padEnd(columnWidths[key])).join(' | ') + '\n'
    output += keys.map(key => '-'.repeat(columnWidths[key])).join('-+-') + '\n'

    // Rows
    rows.forEach(row => {
        output += keys.map(key => {
            let value = row[key]
            if (value === null || value === undefined) {
                value = ''
            } else if (typeof value === 'number') {
                value = value.toString()
            } else if (Array.isArray(value)) {
                value = JSON.stringify(value)
            } else if (value instanceof Date) {
                value = value.toISOString()
            } else {
                value = String(value)
            }
            return value.padEnd(columnWidths[key])
        }).join(' | ') + '\n'
    })

    return output
}

async function main() {
    const args = process.argv.slice(2)

    if (args.length === 0 || args[0] === 'help' || args[0] === '--help' || args[0] === '-h') {
        printHelp()
        process.exit(0)
    }

    const queryType = args[0]
    const queryConfig = queries[queryType]

    if (!queryConfig) {
        console.error(`Unknown query type: ${queryType}`)
        printHelp()
        process.exit(1)
    }

    if (queryConfig.requiresParam && args.length < 2) {
        console.error(`Query '${queryType}' requires a parameter: ${queryConfig.paramName}`)
        process.exit(1)
    }

    const databaseUrl = process.env.NEON_POSTGRES_URL
        || process.env.POSTGRES_URL
        || process.env.DATABASE_URL

    if (!databaseUrl) {
        console.error('Error: Database URL environment variable is not set.')
        console.error('Looking for: NEON_POSTGRES_URL, POSTGRES_URL, or DATABASE_URL')
        console.error('Get it from: Vercel Dashboard > Your Project > Storage > Your Database > .env.local tab')
        process.exit(1)
    }

    try {
        const sql = neon(databaseUrl)
        console.log(`Running query: ${queryType}`)
        console.log(`Description: ${queryConfig.description}\n`)

        let query
        if (queryConfig.requiresParam) {
            query = queryConfig.sql(args[1])
        } else {
            query = queryConfig.sql
        }

        const result = await sql(query)

        console.log(formatTable(result))
        console.log(`\nTotal rows: ${result.length}`)
    } catch (error) {
        console.error('Error querying database:', error.message)
        process.exit(1)
    }
}

main()

