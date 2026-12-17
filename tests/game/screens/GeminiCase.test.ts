import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { EventBus } from '@/game/core/EventBus'
import { LandingPage } from '@/game/screens/LandingPage'
import { InvestigationScreenReporting } from '@/game/screens/InvestigationScreenReporting'
import { ViolationType, InvestigationDataLoader } from '@/game/services/InvestigationDataLoader'
import { parseIntoSentences } from '@/game/utils/TextUtils'

/**
 * Guards the design of the Google Gemini case. Playtests showed that nearby
 * evidence kept fitting a second slot, so the key test submits every ordered
 * card combination to the real grader and allows only the four intended reports.
 */
const __dirname = path.dirname(new URL(import.meta.url).pathname)
const root = path.join(__dirname, '../../..')
const readJson = (p: string) => JSON.parse(fs.readFileSync(path.join(root, 'src/game/data', p), 'utf-8'))
const caseData = readJson('cases/gemini.json')
const violationsData = readJson('violations.json')
const nodes: Record<string, any> = caseData.nodes

const MISREPRESENTATION = 'VIOLATION_MISREPRESENTATION_OF_PRACTICES'
const CONSENT = 'VIOLATION_FAILURE_TO_OBTAIN_VERIFIABLE_PARENTAL_CONSENT'
const NOTICE = 'VIOLATION_FAILURE_OF_PARENTAL_NOTICE_ABOUT_CHILDREN_DATA'

const violations: ViolationType[] = caseData.violations.map((v: any) => ({
    id: v.violationId,
    ...violationsData.violationDefinitions[v.violationId],
    acceptableFieldEvidenceSets: v.acceptableFieldEvidenceSets,
}))

function orderedPicks(items: string[], size: number): string[][] {
    if (size === 0) return [[]]
    return items.flatMap(item =>
        orderedPicks(items.filter(i => i !== item), size - 1).map(rest => [item, ...rest]))
}

const nodeOf = (evidenceId: string) => Object.keys(nodes).find(id => nodes[id].evidence === evidenceId)!

describe('Gemini case: grading', () => {
    let reporting: InvestigationScreenReporting

    beforeEach(() => {
        vi.spyOn(InvestigationDataLoader, 'getInstance').mockReturnValue({
            getFeedbackTemplates: () => violationsData.feedbackTemplates,
            getViolationDefinition: (id: string) => violationsData.violationDefinitions[id],
        } as any)
        reporting = new InvestigationScreenReporting(
            document.createElement('div'), () => [], () => violations, () => 'CATEGORY',
            (t: string) => t, () => {}, () => {}, () => {},
        )
    })
    afterEach(() => vi.restoreAllMocks())

    function submit(violationId: string, cards: string[]): boolean {
        const state = reporting.getState()
        state.foundViolationInstances = new Set()
        state.selectedViolationId = violationId
        state.selectedEvidenceByField = new Map(cards.map((c, i) => [i, c]))
        return reporting.submitReport().success
    }

    it('accepts only the four intended reports out of every card combination', () => {
        const accepted = violations.flatMap(v =>
            orderedPicks(Object.keys(caseData.evidence), v.fields!.length)
                .filter(cards => submit(v.id, cards))
                .map(cards => [v.id, ...cards].join(' ')))

        expect(accepted.sort()).toEqual([
            [MISREPRESENTATION, 'CLAIM_MANAGE_SCREEN_TIME', 'NO_CHAT_TIME_OR_HISTORY'],
            [MISREPRESENTATION, 'CLAIM_DEVELOPMENTAL_NEEDS', 'TEEN_RULES_FOR_CHILDREN'],
            [CONSENT, 'CHILDREN_USE_GEMINI', 'CHILD_CHATS_COLLECTED', 'FIVE_MONTHS_BEFORE_PARENT_OPT_IN'],
            [NOTICE, 'CHILDREN_USE_GEMINI', 'CHILD_CHATS_COLLECTED', 'NOTICE_HIDES_GEMINI'],
        ].map(r => r.join(' ')).sort())
        expect(reporting.getTotalViolations()).toBe(4)
    })
})

describe('Gemini case: structure', () => {
    it('is the first card on the home page', () => {
        const first = new LandingPage(new EventBus()).getElement().querySelector('.level-card')
        expect(first?.getAttribute('data-level-id')).toBe('gemini')
    })

    it('keeps the start screen and its choices about Gemini only', () => {
        const start = nodes[caseData.startNode]
        const text = [start.description, ...start.options.map((o: any) => o.text)].join(' ')
        expect(text).not.toMatch(/child|parent|teen|young|school/i)
    })

    it('puts every screen within three clicks of the start', () => {
        const depths = Object.keys(nodes).map(id => id.split('.').length - 1)
        expect(Math.max(...depths)).toBe(3)
    })

    it('gives the notice card only after the player checks for changes', () => {
        const changed = nodeOf('NOTICE_HIDES_GEMINI')
        const before = nodes[changed.split('.').slice(0, -1).join('.')]
        expect(before.description).toContain('notice')
        expect(before.evidence).toBeUndefined()
    })

    it('shows the launch email without giving a card that competes with the notice', () => {
        const email = Object.values(nodes).find((n: any) => n.imageSrc === 'assets/gemini-parent-email.png') as any
        expect(email).toBeTruthy()
        expect(email.evidence).toBeUndefined()
    })

    it('keeps each claim and its contradicting practice in separate branches but one category', () => {
        const sets = caseData.violations.find((v: any) => v.violationId === MISREPRESENTATION).acceptableFieldEvidenceSets
        for (const s of sets) {
            expect(nodeOf(s.claim).startsWith('1.2')).toBe(true)
            expect(nodeOf(s.actual_practice).startsWith('1.1')).toBe(true)
            expect(caseData.evidence[s.claim].category).toBe(caseData.evidence[s.actual_practice].category)
        }
    })

    it('points every screenshot at a real file and a real sentence', () => {
        const withImages = Object.values(nodes).filter((n: any) => n.imageSrc) as any[]
        expect(withImages).toHaveLength(3)
        for (const n of withImages) {
            expect(n.type).toBeUndefined()
            expect(fs.existsSync(path.join(root, 'public', n.imageSrc))).toBe(true)
            const sentences = parseIntoSentences(n.description, true)
            expect(sentences[n.imageSentence - 1]).toContain('"')
        }
    })
})
