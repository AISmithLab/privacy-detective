import investigationData from '../data/investigationData.json'

export interface InvestigationOption {
    id: string
    text: string
    leadsTo: string
    evidence?: string
}

export interface InvestigationNode {
    id: string
    description: string
    options: InvestigationOption[]
    isEndNode?: boolean
    isHarmNode?: boolean
    type?: 'policy' | 'default'
    // Optional visual context
    imageSrc?: string
    imageAttribution?: string
}

export interface Evidence {
    id: string
    title: string
    category?: string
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
    // Deprecated: Use acceptableFieldEvidenceSets instead
    acceptableEvidenceSets?: string[][]
    // Deprecated: Use acceptableFieldEvidenceSets instead
    requiredEvidenceIds?: string[]
}

export interface CaseData {
    id: string
    title: string
    description: string
    startNode: string
    nodes: Record<string, InvestigationNode>
    evidence: Record<string, Evidence>
    violations?: ViolationType[]
}

export interface InvestigationData {
    cases: Record<string, CaseData>
}

export class InvestigationDataLoader {
    private static instance: InvestigationDataLoader
    private data: InvestigationData

    private constructor() {
        this.data = investigationData as InvestigationData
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
}
