# Database Commands Reference

Quick reference for managing your submission events database.

## Setup: Create Table

Run this once in Neon Console SQL Editor:

```sql
CREATE TABLE IF NOT EXISTS submission_events (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(255) NOT NULL,
    case_id VARCHAR(255) NOT NULL,
    correctness VARCHAR(50) NOT NULL CHECK (correctness IN ('correct', 'near_match', 'reasoning_misalignment', 'no_match', 'duplicate')),
    abs_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    rel_timestamp_ms INTEGER NOT NULL,
    violation_id VARCHAR(255),
    violation_title TEXT,
    evidence_ids TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_session_id ON submission_events(session_id);
CREATE INDEX IF NOT EXISTS idx_case_id ON submission_events(case_id);
CREATE INDEX IF NOT EXISTS idx_correctness ON submission_events(correctness);
CREATE INDEX IF NOT EXISTS idx_abs_timestamp ON submission_events(abs_timestamp);
```

Note: Local development (localhost) does not log to database - only production deployment logs events.

---

## Common Queries

### View Recent Submissions

```sql
SELECT 
    id,
    session_id,
    case_id,
    correctness,
    attempt_number,
    violation_title,
    abs_timestamp,
    ROUND(rel_timestamp_ms / 1000.0, 1) as time_seconds
FROM submission_events
ORDER BY abs_timestamp DESC
LIMIT 20;
```

### Count Submissions by Type

```sql
SELECT 
    correctness,
    COUNT(*) as count,
    ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) as percentage
FROM submission_events
GROUP BY correctness
ORDER BY count DESC;
```

### Count by Case

```sql
SELECT 
    case_id,
    COUNT(*) as total_submissions,
    COUNT(DISTINCT session_id) as unique_players,
    SUM(CASE WHEN correctness = 'correct' THEN 1 ELSE 0 END) as correct_count
FROM submission_events
GROUP BY case_id
ORDER BY total_submissions DESC;
```

### Session Details

```sql
-- Replace 'YOUR_SESSION_ID' with actual session_id
SELECT 
    id,
    case_id,
    attempt_number,
    correctness,
    violation_title,
    abs_timestamp,
    ROUND(rel_timestamp_ms / 1000.0, 1) as time_seconds,
    evidence_ids
FROM submission_events
WHERE session_id = 'YOUR_SESSION_ID'
ORDER BY abs_timestamp ASC;
```

### Performance by Case

```sql
SELECT 
    case_id,
    COUNT(*) as attempts,
    SUM(CASE WHEN correctness = 'correct' THEN 1 ELSE 0 END) as correct,
    ROUND(100.0 * SUM(CASE WHEN correctness = 'correct' THEN 1 ELSE 0 END) / COUNT(*), 2) as success_rate,
    ROUND(AVG(rel_timestamp_ms) / 1000.0, 1) as avg_time_seconds,
    ROUND(MIN(rel_timestamp_ms) / 1000.0, 1) as fastest_seconds,
    ROUND(MAX(rel_timestamp_ms) / 1000.0, 1) as slowest_seconds
FROM submission_events
GROUP BY case_id;
```

### All Sessions Summary

```sql
SELECT 
    session_id,
    case_id,
    COUNT(*) as total_attempts,
    MAX(attempt_number) as max_attempt,
    SUM(CASE WHEN correctness = 'correct' THEN 1 ELSE 0 END) as correct,
    SUM(CASE WHEN correctness = 'near_match' THEN 1 ELSE 0 END) as near_match,
    SUM(CASE WHEN correctness = 'no_match' THEN 1 ELSE 0 END) as no_match,
    SUM(CASE WHEN correctness = 'duplicate' THEN 1 ELSE 0 END) as duplicate,
    MIN(abs_timestamp) as started_at,
    MAX(abs_timestamp) as last_submission
FROM submission_events
GROUP BY session_id, case_id
ORDER BY started_at DESC;
```

### Time Analysis (First Correct Submission)

```sql
WITH first_correct AS (
    SELECT DISTINCT ON (session_id, case_id)
        session_id,
        case_id,
        rel_timestamp_ms,
        attempt_number
    FROM submission_events
    WHERE correctness = 'correct'
    ORDER BY session_id, case_id, abs_timestamp
)
SELECT 
    case_id,
    COUNT(*) as sessions,
    ROUND(AVG(rel_timestamp_ms) / 1000.0, 1) as avg_seconds_to_first_correct,
    ROUND(MIN(rel_timestamp_ms) / 1000.0, 1) as fastest_seconds,
    ROUND(MAX(rel_timestamp_ms) / 1000.0, 1) as slowest_seconds,
    ROUND(AVG(attempt_number), 1) as avg_attempts_to_first_correct,
    MIN(attempt_number) as min_attempts,
    MAX(attempt_number) as max_attempts
FROM first_correct
GROUP BY case_id;
```

---

## Data Management

### Count Total Records

```sql
SELECT COUNT(*) as total_records FROM submission_events;
```

### Delete Data (Use Carefully)

```sql
-- Clear specific session
DELETE FROM submission_events 
WHERE session_id = 'YOUR_SESSION_ID';

-- Clear data older than X days
DELETE FROM submission_events 
WHERE abs_timestamp < NOW() - INTERVAL '30 days';
```

### Export Data to CSV (via psql)

```bash
# Get your NEON_POSTGRES_URL from Vercel Dashboard
# Then run:

psql "YOUR_DATABASE_URL" -c "COPY (SELECT * FROM submission_events ORDER BY abs_timestamp) TO STDOUT WITH CSV HEADER" > submissions.csv
```

---

## Using Command Line Tool

If you set up the query script with your database URL in `.env`:

```bash
# Overall statistics
npm run query-db stats

# Recent submissions
npm run query-db recent

# Session summaries
npm run query-db summary

# Performance by case
npm run query-db performance

# Specific session (replace with actual ID)
npm run query-db session abc-123-def
```

---

## Troubleshooting

### Check if table exists

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name = 'submission_events';
```

### View table structure

```sql
\d submission_events
```

### Drop and recreate (CAUTION: Deletes all data)

```sql
DROP TABLE IF EXISTS submission_events CASCADE;

-- Then run the CREATE TABLE command from the Setup section
```

