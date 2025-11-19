import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const __dirname = path.dirname(new URL(import.meta.url).pathname);
const violationsPath = path.join(__dirname, '../../../src/game/data/violations.json');

describe('Violations JSON validation', () => {
    let violationsData: any;

    it('should be a valid JSON file', () => {
        const fileContent = fs.readFileSync(violationsPath, 'utf-8');
        expect(() => {
            violationsData = JSON.parse(fileContent);
        }).not.toThrow();
    });

    describe('violationDefinitions structure', () => {
        beforeAll(() => {
            violationsData = JSON.parse(fs.readFileSync(violationsPath, 'utf-8'));
        });

        it('should have violationDefinitions property', () => {
            expect(violationsData).toHaveProperty('violationDefinitions');
            expect(typeof violationsData.violationDefinitions).toBe('object');
        });

        it('should have at least one violation definition', () => {
            const violationIds = Object.keys(violationsData.violationDefinitions);
            expect(violationIds.length).toBeGreaterThan(0);
        });

        describe('each violation definition', () => {
            it('should have required properties', () => {
                for (const violationId in violationsData.violationDefinitions) {
                    const violation = violationsData.violationDefinitions[violationId];

                    expect(violation, `${violationId} missing title`).toHaveProperty('title');
                    expect(violation.title, `${violationId} title should be non-empty string`).toBeTruthy();
                    expect(typeof violation.title).toBe('string');

                    expect(violation, `${violationId} missing description`).toHaveProperty('description');
                    expect(violation.description, `${violationId} description should be non-empty string`).toBeTruthy();
                    expect(typeof violation.description).toBe('string');

                    expect(violation, `${violationId} missing fields`).toHaveProperty('fields');
                    expect(Array.isArray(violation.fields), `${violationId} fields should be an array`).toBe(true);
                    expect(violation.fields.length, `${violationId} should have at least one field`).toBeGreaterThan(0);
                }
            });

            it('should have valid field definitions', () => {
                for (const violationId in violationsData.violationDefinitions) {
                    const violation = violationsData.violationDefinitions[violationId];

                    for (let i = 0; i < violation.fields.length; i++) {
                        const field = violation.fields[i];

                        expect(field, `${violationId} field ${i} missing label`).toHaveProperty('label');
                        expect(typeof field.label, `${violationId} field ${i} label should be string`).toBe('string');
                        expect(field.label, `${violationId} field ${i} label should be non-empty`).toBeTruthy();

                        expect(field, `${violationId} field ${i} missing description`).toHaveProperty('description');
                        expect(typeof field.description, `${violationId} field ${i} description should be string`).toBe('string');
                        expect(field.description, `${violationId} field ${i} description should be non-empty`).toBeTruthy();
                    }
                }
            });

            it('should have unique field labels within each violation', () => {
                for (const violationId in violationsData.violationDefinitions) {
                    const violation = violationsData.violationDefinitions[violationId];
                    const labels = violation.fields.map((f: any) => f.label);
                    const uniqueLabels = new Set(labels);

                    expect(uniqueLabels.size, `${violationId} has duplicate field labels`).toBe(labels.length);
                }
            });
        });
    });

    describe('feedbackTemplates structure', () => {
        beforeAll(() => {
            violationsData = JSON.parse(fs.readFileSync(violationsPath, 'utf-8'));
        });

        it('should have feedbackTemplates property', () => {
            expect(violationsData).toHaveProperty('feedbackTemplates');
            expect(typeof violationsData.feedbackTemplates).toBe('object');
        });

        it('should have feedback templates for all violation definitions', () => {
            const violationIds = Object.keys(violationsData.violationDefinitions);
            const templateIds = Object.keys(violationsData.feedbackTemplates);

            for (const violationId of violationIds) {
                expect(templateIds, `Missing feedback template for ${violationId}`).toContain(violationId);
            }
        });

        it('should not have feedback templates for non-existent violations', () => {
            const violationIds = Object.keys(violationsData.violationDefinitions);
            const templateIds = Object.keys(violationsData.feedbackTemplates);

            for (const templateId of templateIds) {
                expect(violationIds, `Feedback template exists for undefined violation: ${templateId}`).toContain(templateId);
            }
        });

        describe('each feedback template', () => {
            it('should have both near_match and no_match properties', () => {
                for (const violationId in violationsData.feedbackTemplates) {
                    const template = violationsData.feedbackTemplates[violationId];

                    expect(template, `${violationId} template should have near_match`).toHaveProperty('near_match');
                    expect(template, `${violationId} template should have no_match`).toHaveProperty('no_match');
                }
            });

            it('should have valid near_match structure', () => {
                for (const violationId in violationsData.feedbackTemplates) {
                    const template = violationsData.feedbackTemplates[violationId];

                    expect(template.near_match, `${violationId} near_match should have byField`).toHaveProperty('byField');
                    expect(typeof template.near_match.byField, `${violationId} byField should be object`).toBe('object');
                }
            });

            it('should have valid no_match structure', () => {
                for (const violationId in violationsData.feedbackTemplates) {
                    const template = violationsData.feedbackTemplates[violationId];

                    const hasMessage = template.no_match.hasOwnProperty('message');
                    const hasMessageTemplate = template.no_match.hasOwnProperty('messageTemplate');

                    expect(hasMessage || hasMessageTemplate, `${violationId} no_match should have message or messageTemplate`).toBe(true);

                    if (hasMessage) {
                        expect(typeof template.no_match.message, `${violationId} no_match.message should be string`).toBe('string');
                        expect(template.no_match.message, `${violationId} no_match.message should be non-empty`).toBeTruthy();
                    }
                    if (hasMessageTemplate) {
                        expect(typeof template.no_match.messageTemplate, `${violationId} no_match.messageTemplate should be string`).toBe('string');
                        expect(template.no_match.messageTemplate, `${violationId} no_match.messageTemplate should be non-empty`).toBeTruthy();
                    }
                }
            });

            it('should have byField keys exactly matching the normalized field labels from violationDefinitions', () => {
                for (const violationId in violationsData.feedbackTemplates) {
                    const template = violationsData.feedbackTemplates[violationId];
                    const violation = violationsData.violationDefinitions[violationId];

                    if (!violation) {
                        throw new Error(`Violation definition not found for ${violationId}`);
                    }

                    // Get normalized field names from violation definition
                    const expectedFieldKeys = violation.fields.map((f: any) =>
                        f.label.toLowerCase().replace(/ /g, '_')
                    ).sort();

                    const actualFieldKeys = Object.keys(template.near_match.byField).sort();

                    // Check exact match - all fields present, no extra fields
                    expect(actualFieldKeys, `${violationId} byField keys should exactly match violation field labels`).toEqual(expectedFieldKeys);
                }
            });

            it('should have valid message structure in byField', () => {
                for (const violationId in violationsData.feedbackTemplates) {
                    const template = violationsData.feedbackTemplates[violationId];

                    if (!template.near_match || !template.near_match.byField) {
                        continue;
                    }

                    for (const fieldKey in template.near_match.byField) {
                        const fieldFeedback = template.near_match.byField[fieldKey];

                        expect(fieldFeedback, `${violationId}.${fieldKey} missing message property`).toHaveProperty('message');
                        expect(typeof fieldFeedback.message, `${violationId}.${fieldKey} message should be string`).toBe('string');
                        expect(fieldFeedback.message, `${violationId}.${fieldKey} message should be non-empty`).toBeTruthy();
                    }
                }
            });
        });
    });

    describe('field label normalization', () => {
        beforeAll(() => {
            violationsData = JSON.parse(fs.readFileSync(violationsPath, 'utf-8'));
        });

        it('should produce valid normalized field keys', () => {
            for (const violationId in violationsData.violationDefinitions) {
                const violation = violationsData.violationDefinitions[violationId];

                for (const field of violation.fields) {
                    const normalized = field.label.toLowerCase().replace(/ /g, '_');

                    // Should not be empty
                    expect(normalized, `${violationId} field "${field.label}" normalizes to empty string`).toBeTruthy();

                    // Should only contain lowercase letters, numbers, and underscores
                    expect(normalized, `${violationId} field "${field.label}" normalizes to invalid key: ${normalized}`).toMatch(/^[a-z0-9_]+$/);
                }
            }
        });
    });
});

