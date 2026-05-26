import { describe, it, expect, vi, afterEach } from 'vitest'
import { EventBus } from '@/game/core/EventBus'
import { InvestigationScreen } from '@/game/screens/InvestigationScreen'
import { InvestigationDataLoader } from '@/game/services/InvestigationDataLoader'

/**
 * Regression guard for the root-node id.
 *
 * Cases use Dewey-decimal node IDs whose root is "1" (per 01-search-space.md C24),
 * while the three original cases use a literal "start". The runtime must return to
 * whatever `caseData.startNode` declares — it must NOT hardcode "start" anywhere
 * (a hardcode in exitFinalReport previously broke Dewey-rooted cases like microsoft).
 */
describe('InvestigationScreen — returns to the case startNode, not a hardcoded "start"', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    function makeScreen(startNode: string): any {
        const caseData = {
            id: 'test-case',
            title: 'Test',
            description: 'desc',
            startNode,
            nodes: { [startNode]: { description: 'root node', options: [] } },
            evidence: {},
            violations: [],
            glossary: {},
        }
        const mockLoader = {
            getCase: vi.fn(() => caseData),
            getGlossary: vi.fn(() => ({})),
            getViolationsForCase: vi.fn(() => []),
            getNode: vi.fn((_caseId: string, nodeId: string) => (caseData.nodes as any)[nodeId] || null),
            getViolationDefinition: vi.fn(),
            getFeedbackTemplates: vi.fn(),
        }
        vi.spyOn(InvestigationDataLoader, 'getInstance').mockReturnValue(mockLoader as any)
        // Isolate the navigation logic from DOM rendering.
        vi.spyOn(InvestigationScreen.prototype as any, 'render').mockImplementation(() => { })
        vi.spyOn(InvestigationScreen.prototype as any, 'attachEventListeners').mockImplementation(() => { })

        return new InvestigationScreen(new EventBus(), 'test-case')
    }

    it('constructor starts at the declared Dewey root "1"', () => {
        const screen = makeScreen('1')
        expect(screen.currentNodeId).toBe('1')
    })

    it('exitFinalReport returns to the Dewey root "1" (not "start")', () => {
        const screen = makeScreen('1')
        screen.currentNodeId = '1.3.2.1' // pretend the player drilled deep into the tree
        screen.exitFinalReport()
        expect(screen.currentNodeId).toBe('1')
    })

    it('still honors a legacy "start" root', () => {
        const screen = makeScreen('start')
        screen.currentNodeId = '2.1'
        screen.exitFinalReport()
        expect(screen.currentNodeId).toBe('start')
    })
})
