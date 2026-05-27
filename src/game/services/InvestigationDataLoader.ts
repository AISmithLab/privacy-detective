import violationsData from '../data/violations.json'

export interface InvestigationOption {
    id: string
    text: string
    leadsTo: string
}

export interface InvestigationNode {
    description: string
    options: InvestigationOption[]
    evidence?: string
    isEndNode?: boolean
    isHarmNode?: boolean
    type?: 'policy' | 'default'
    intro?: string
    quote?: string
    quoteTitle?: string
    imageSrc?: string
    imageAttribution?: string
    // 1-based index of the description sentence the image illustrates. When set,
    // the image is shown only while that sentence is on screen (not on every
    // sentence "page"). Omit to keep the image visible throughout the node.
    imageSentence?: number
}

export interface Evidence {
    id: string
    title: string
    category?: string
    key?: string
}

export interface ViolationField {
    label: string
    description?: string
}

export interface ViolationType {
    id: string
    title: string
    description: string
    // Structured fields for reporting (e.g., "claim" and "actual behavior")
    fields?: ViolationField[]
    // Acceptable answers keyed by field name (normalized keys recommended)
    // Each set can include a "feedback" field for success feedback
    acceptableFieldEvidenceSets?: Array<Record<string, string>>
}

export interface CaseViolation {
    violationId: string
    acceptableFieldEvidenceSets?: Array<Record<string, string>>
}

export interface CaseData {
    id: string
    title: string
    description: string
    startNode: string
    nodes: Record<string, InvestigationNode>
    evidence: Record<string, Evidence>
    violations?: CaseViolation[]
    glossary?: Record<string, string>
}

export interface ViolationDefinition {
    title: string
    description: string
    fields?: ViolationField[]
}

export interface ViolationFeedbackTemplate {
    near_match?: {
        byField?: {
            [fieldKey: string]: {
                message: string
            }
        }
    }
    no_match?: {
        message?: string
        messageTemplate?: string
    }
}

export interface FeedbackTemplates {
    [violationId: string]: ViolationFeedbackTemplate
}

export interface InvestigationData {
    violationDefinitions?: Record<string, ViolationDefinition>
    feedbackTemplates?: FeedbackTemplates
    cases: Record<string, CaseData>
}

const caseModules = (import.meta as any).glob('../data/cases/*.json', { eager: true }) as Record<string, { default: CaseData }>

export class InvestigationDataLoader {
    private static instance: InvestigationDataLoader
    private data: InvestigationData

    private constructor() {
        const cases: Record<string, CaseData> = {}

        for (const path in caseModules) {
            const caseData = caseModules[path].default
            // Inject evidence id from the map key so JSON files don't need to duplicate it
            for (const evidenceId in caseData.evidence) {
                caseData.evidence[evidenceId].id = evidenceId
            }
            cases[caseData.id] = caseData
        }

        this.data = {
            violationDefinitions: violationsData.violationDefinitions,
            feedbackTemplates: violationsData.feedbackTemplates,
            cases
        }
    }

    public static getInstance(): InvestigationDataLoader {
        if (!InvestigationDataLoader.instance) {
            InvestigationDataLoader.instance = new InvestigationDataLoader()
        }
        return InvestigationDataLoader.instance
    }

    public getCase(caseId: string): CaseData | null {
        return this.data.cases[caseId] || null
    }

    public getNode(caseId: string, nodeId: string): InvestigationNode | null {
        const caseData = this.getCase(caseId)
        if (!caseData) return null
        return caseData.nodes[nodeId] || null
    }

    public getEvidence(caseId: string, evidenceId: string): Evidence | null {
        const caseData = this.getCase(caseId)
        if (!caseData) return null
        return caseData.evidence[evidenceId] || null
    }

    public getAllCases(): CaseData[] {
        return Object.values(this.data.cases)
    }

    public getCaseStartNode(caseId: string): InvestigationNode | null {
        const caseData = this.getCase(caseId)
        if (!caseData) return null
        return this.getNode(caseId, caseData.startNode)
    }

    public getViolationsForCase(caseId: string): ViolationType[] {
        const caseData = this.getCase(caseId)
        if (!caseData || !caseData.violations) return []

        const violationDefinitions = this.data.violationDefinitions || {}

        return caseData.violations.map(caseViolation => {
            const definition = violationDefinitions[caseViolation.violationId]
            if (!definition) {
                console.warn(`Violation definition not found for: ${caseViolation.violationId}`)
                return null
            }

            return {
                id: caseViolation.violationId,
                title: definition.title,
                description: definition.description,
                fields: definition.fields,
                acceptableFieldEvidenceSets: caseViolation.acceptableFieldEvidenceSets || []
            } as ViolationType
        }).filter((v): v is ViolationType => v !== null)
    }

    public getViolationDefinition(violationId: string): ViolationDefinition | null {
        const violationDefinitions = this.data.violationDefinitions || {}
        return violationDefinitions[violationId] || null
    }

    public getFeedbackTemplates(): FeedbackTemplates | null {
        return this.data.feedbackTemplates || null
    }

    public getGlossary(caseId: string): Record<string, string> {
        const caseData = this.getCase(caseId)
        return caseData?.glossary || {}
    }
}
