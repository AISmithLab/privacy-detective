import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// Using __dirname with import.meta.url
const __dirname = path.dirname(new URL(import.meta.url).pathname);

const casesDir = path.join(__dirname, '../../../src/game/data/cases');
const violationsPath = path.join(__dirname, '../../../src/game/data/violations.json');

const violationsData = JSON.parse(fs.readFileSync(violationsPath, 'utf-8'));
const violationIds = Object.keys(violationsData.violationDefinitions);
const violationFieldMap: { [key: string]: string[] } = Object.entries(violationsData.violationDefinitions).reduce((acc: { [key: string]: string[] }, [violationId, definition]: [string, any]) => {
    acc[violationId] = definition.fields.map((field: any) => field.label.toLowerCase().replace(/ /g, '_'));
    return acc;
}, {});

const caseFiles = fs.readdirSync(casesDir).filter(file => file.endsWith('.json'));

describe('Case JSON files validation', () => {
    caseFiles.forEach(file => {
        describe(`Validating ${file}`, () => {
            const casePath = path.join(casesDir, file);
            const caseData = JSON.parse(fs.readFileSync(casePath, 'utf-8'));

            it('should be a valid JSON file', () => {
                expect(caseData).toBeTypeOf('object');
            });

            it('should have required top-level fields', () => {
                expect(caseData).toHaveProperty('id');
                expect(caseData).toHaveProperty('title');
                expect(caseData).toHaveProperty('description');
                expect(caseData).toHaveProperty('startNode');
                expect(caseData).toHaveProperty('nodes');
                expect(caseData).toHaveProperty('evidence');
                expect(caseData).toHaveProperty('violations');
            });

            it('should have a valid startNode', () => {
                expect(caseData.nodes).toHaveProperty(caseData.startNode);
            });

            it('should have valid nodes', () => {
                const nodeIds = Object.keys(caseData.nodes);
                const evidenceIds = Object.keys(caseData.evidence);

                for (const nodeId of nodeIds) {
                    const node = caseData.nodes[nodeId];
                    expect(node).toHaveProperty('options');

                    for (const option of node.options) {
                        if (option.leadsTo) {
                            expect(nodeIds, `Node '${nodeId}' has an option with invalid leadsTo: '${option.leadsTo}'`).toContain(option.leadsTo);
                        }
                        if (option.evidence) {
                            expect(evidenceIds, `Node '${nodeId}' has an option with invalid evidence: '${option.evidence}'`).toContain(option.evidence);
                        }
                    }
                }
            });

            it('should have all nodes reachable from startNode', () => {
                const allNodeIds = new Set(Object.keys(caseData.nodes));
                const reachableNodeIds = new Set();
                const queue = [caseData.startNode];
                reachableNodeIds.add(caseData.startNode);

                while (queue.length > 0) {
                    const currentNodeId = queue.shift();
                    const currentNode = caseData.nodes[currentNodeId];

                    if (currentNode && currentNode.options) {
                        for (const option of currentNode.options) {
                            if (option.leadsTo && !reachableNodeIds.has(option.leadsTo)) {
                                reachableNodeIds.add(option.leadsTo);
                                queue.push(option.leadsTo);
                            }
                        }
                    }
                }
                expect(reachableNodeIds).toEqual(allNodeIds);
            });

            it('should have valid evidence', () => {
                // The loader (InvestigationDataLoader) injects each evidence `id`
                // from its map key, so the JSON files intentionally omit `id`.
                // This test reads the raw JSON, so validate the fields the JSON
                // actually carries rather than the loader-injected `id`.
                for (const evidenceId in caseData.evidence) {
                    const evidence = caseData.evidence[evidenceId];
                    expect(evidence, `Evidence '${evidenceId}' should be an object`).toBeTypeOf('object');
                    expect(typeof evidence.title, `Evidence '${evidenceId}' must have a string title`).toBe('string');
                    expect(evidence.title.length, `Evidence '${evidenceId}' must have a non-empty title`).toBeGreaterThan(0);
                }
            });

            it('should have valid violations', () => {
                const evidenceIds = Object.keys(caseData.evidence);

                for (const violation of caseData.violations) {
                    expect(violationIds, `Invalid violationId: ${violation.violationId}`).toContain(violation.violationId);

                    const expectedFields = violationFieldMap[violation.violationId];

                    for (const fieldSet of violation.acceptableFieldEvidenceSets) {
                        const fieldSetKeys = Object.keys(fieldSet).filter(k => k !== 'topic' && k !== 'correctReportFeedback');

                        // Check if all fields in the case file are defined in violations.json
                        for (const key of fieldSetKeys) {
                            expect(expectedFields, `Unexpected field '${key}' in violation '${violation.violationId}'`).toContain(key);
                        }

                        // Check if all evidence IDs are valid
                        for (const key of fieldSetKeys) {
                            expect(evidenceIds, `Invalid evidenceId '${(fieldSet as any)[key]}' for field '${key}' in violation '${violation.violationId}'`).toContain((fieldSet as any)[key]);
                        }
                    }
                }
            });

            it('should fill every defined field in each acceptable set so the violation is reportable', () => {
                // The grader (InvestigationScreenReporting.buildAcceptableViolationSet)
                // only accepts a set when it fills EVERY field the violation type
                // defines (evidenceArray.length === fields.length). A set missing a
                // field is silently dropped, making the violation unreportable. The
                // subset check above does not catch this, so assert completeness here.
                for (const violation of caseData.violations) {
                    const expectedFields = violationFieldMap[violation.violationId];
                    if (!expectedFields) continue; // unknown id is covered by the test above

                    violation.acceptableFieldEvidenceSets.forEach((fieldSet: any, index: number) => {
                        const fieldSetKeys = Object.keys(fieldSet).filter(
                            k => k !== 'topic' && k !== 'correctReportFeedback' && k !== 'feedback'
                        );

                        for (const field of expectedFields) {
                            expect(
                                fieldSetKeys,
                                `Violation '${violation.violationId}' set #${index} is missing required field '${field}'. ` +
                                `The grader only accepts a set that fills every defined field, so this violation would be unreportable.`
                            ).toContain(field);
                        }
                    });
                }
            });
        });
    });
});
