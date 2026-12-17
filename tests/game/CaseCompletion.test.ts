import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { GameApp } from '@/game/GameApp'
import { InvestigationDataLoader } from '@/game/services/InvestigationDataLoader'
import { CompletedCases } from '@/game/services/CompletedCases'

// Plays real cases through the app: what happens once every violation is found.
const STORAGE_KEY = 'privacy_detective_completed_cases'

let app: GameApp

beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('ResizeObserver', class { observe() { } unobserve() { } disconnect() { } })
    window.scrollTo = vi.fn() as typeof window.scrollTo
    localStorage.clear()
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

function boot(path: string): void {
    document.body.innerHTML = '<div id="app"></div>'
    window.history.pushState({}, '', path)
    app = new GameApp()
    app.init()
}

const $ = (selector: string) => document.querySelector(selector) as HTMLElement | null
const ids = (selector: string) => Array.from(document.querySelectorAll(selector))
    .map(el => el.getAttribute('data-level-id'))
const screen = () => app.getScreenManager().getScreen('investigation') as any
const open = (caseId: string) => app.getEventBus().emit('game:start-level', caseId)

/** Files one report through the UI's Submit button and reads all its feedback. */
function submit(violationId: string, evidence: string[]): void {
    const manager = screen().reportingManager
    manager.reset()
    manager.handleReportViolation()
    const state = manager.getState()
    state.selectedViolationId = violationId
    state.reportingStep = 2
    state.selectedEvidenceByField = new Map(evidence.map((id, i) => [i, id]))
    state.selectedEvidenceIds = new Set(evidence)
    screen().render()
    screen().attachEventListeners()
    const button = $('#report-submit-btn') as HTMLButtonElement
    expect(button.disabled).toBe(false)
    button.click()
    readThrough('.feedback-sentence.waiting-for-input')
}

/** Lets text finish typing, clicking every "continue" arrow that appears. */
function readThrough(arrow: string): void {
    vi.advanceTimersByTime(60_000)
    for (let i = 0; i < 60 && $(arrow); i++) {
        $(arrow)!.click()
        vi.advanceTimersByTime(60_000)
    }
}

function reportsFor(caseId: string): Array<[string, string[]]> {
    return InvestigationDataLoader.getInstance().getViolationsForCase(caseId).flatMap((v: any) =>
        v.acceptableFieldEvidenceSets.map((set: any) =>
            [v.id, v.fields.map((f: any) => set[screen().reportingManager.normalizeKey(f.label)])] as [string, string[]]))
}

function solve(caseId: string): void {
    reportsFor(caseId).forEach(([violation, evidence]) => submit(violation, evidence))
    readThrough('.final-report-waiting-indicator')
}

describe('finishing a case', () => {
    it('remembers it, and suggests unsolved cases from the top of the list', () => {
        localStorage.setItem(STORAGE_KEY, '["easyhealthcare"]')
        boot('/twitter')
        expect(CompletedCases.has('twitter')).toBe(false)
        solve('twitter')

        expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual(['easyhealthcare', 'twitter'])
        expect($('.next-cases-message')!.textContent).toContain('Enjoying the game?')
        expect(ids('.next-cases [data-level-id]')).toEqual(['gemini', 'alexa', 'amazon'])
    })

    it('opens a suggested case, where reports can be submitted', () => {
        boot('/twitter')
        solve('twitter')
        $('.next-cases [data-level-id="alexa"]')!.click()
        expect(window.location.pathname).toBe('/alexa')

        const [violation, evidence] = reportsFor('alexa')[0]
        submit(violation, evidence) // asserts that Submit is enabled
        expect(screen().reportingManager.getState().foundViolationInstances.size).toBe(1)
    })

    it('goes back to the case list, where the case is marked as solved', () => {
        const solvedIds = () => Array.from(document.querySelectorAll('.case-tile-solved'))
            .map(badge => badge.parentElement!.getAttribute('data-level-id'))
        boot('/')
        // A case no other test solves: CompletedCases also remembers in memory
        expect(solvedIds()).not.toContain('microsoft')
        open('microsoft')
        solve('microsoft')
        $('.next-cases-all')!.click()

        expect(window.location.pathname).toBe('/')
        expect(solvedIds()).toContain('microsoft')
        expect(solvedIds()).not.toContain('vizio')
    })

    it('still accepts reports in the solved case, without replaying the final report', () => {
        boot('/twitter')
        solve('twitter')
        $('#final-report-cancel-btn')!.click()

        const [violation, evidence] = reportsFor('twitter')[0]
        submit(violation, evidence)
        expect($('.report-result-feedback')).not.toBeNull()
        expect($('.final-report-container')).toBeNull()
    })

    it('does not hint at a missing violation when a later report is wrong', () => {
        boot('/twitter')
        solve('twitter')
        $('#final-report-cancel-btn')!.click()

        submit(reportsFor('twitter')[0][0], ['PC-1', 'PC-2'])
        expect($('.report-result-feedback')!.textContent).toContain('already found every violation')
        expect($('.final-report-container')).toBeNull()
    })

    it('congratulates instead of suggesting once every case is solved', () => {
        boot('/twitter')
        vi.spyOn(CompletedCases, 'has').mockReturnValue(true)
        solve('twitter')
        expect($('.next-cases-message')!.textContent).toContain('You solved every case')
        expect($('.next-cases [data-level-id]')).toBeNull()
        expect($('.next-cases-all')).not.toBeNull()
    })
})

describe('typing animation', () => {
    const isTyping = () => {
        vi.advanceTimersByTime(50) // typing starts on the next frame
        return $('.investigation-container .typewriter-cursor') !== null
    }

    it('plays again when a case is reopened, but not for text already read in this visit', () => {
        boot('/twitter')
        expect(isTyping()).toBe(true)
        screen().visitedNodeIds.add(screen().currentNodeId)
        screen().render()
        expect(isTyping()).toBe(false)

        app.getEventBus().emit('game:back-to-cases')
        open('twitter')
        expect(isTyping()).toBe(true)
    })

    it('abandons text left mid-sentence instead of finishing it in the next case', () => {
        boot('/twitter')
        vi.advanceTimersByTime(50)
        const abandoned = $('.investigation-container .typewriter-cursor')!
        open('alexa')
        const before = abandoned.textContent
        vi.advanceTimersByTime(60_000)
        expect(abandoned.textContent).toBe(before)
    })
})

describe('opening the report form mid-sentence', () => {
    it('still collects the evidence from the text being typed', () => {
        boot('/twitter')
        const s = screen()
        const nodes = InvestigationDataLoader.getInstance().getCase('twitter')!.nodes as Record<string, any>
        const [nodeId, node] = Object.entries(nodes).find(([, n]) => n.evidence)!
        s.rpgDisplay.reset()
        s.currentNodeId = nodeId
        s.startAtLastSentence = true
        s.render()
        s.rpgDisplay.pendingEvidenceId = node.evidence
        vi.advanceTimersByTime(50)
        const collected = () => s.evidenceManager.getEvidence().map((e: any) => e.id)
        expect(collected()).not.toContain(node.evidence)
        $('#report-harm')!.click()
        vi.advanceTimersByTime(60_000)
        expect(collected()).toContain(node.evidence)
    })
})

describe('CompletedCases storage', () => {
    it('ignores corrupt data', () => {
        localStorage.setItem(STORAGE_KEY, '{oops')
        expect(CompletedCases.has('vizio')).toBe(false)
        localStorage.setItem(STORAGE_KEY, 'null')
        expect(CompletedCases.has('vizio')).toBe(false)
    })

    it('lasts for the session when storage is blocked', () => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
        CompletedCases.add('everalbum')
        expect(CompletedCases.has('everalbum')).toBe(true)
    })
})
