import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

describe('Fonts', () => {
    it('are bundled, so visitors who decline cookies never contact Google', () => {
        const root = resolve(__dirname, '../../src')
        const source = readFileSync(resolve(root, 'styles/main.css'), 'utf8') + readFileSync(resolve(root, 'index.html'), 'utf8')
        expect(source).not.toMatch(/fonts\.(googleapis|gstatic)\.com/)
        expect(source).toContain('@fontsource/inter/latin-400.css')
    })
})
