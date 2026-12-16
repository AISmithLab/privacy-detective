import { describe, it, expect } from 'vitest'
import { renderMarkdown } from '@/game/utils/MarkdownUtils'

describe('renderMarkdown', () => {
    it('renders headings', () => {
        expect(renderMarkdown('# Page')).toBe('<h1>Page</h1>')
        expect(renderMarkdown('## Title')).toBe('<h2>Title</h2>')
        expect(renderMarkdown('### Sub')).toBe('<h3>Sub</h3>')
    })

    it('joins consecutive non-blank lines into one paragraph, split on blank lines', () => {
        const html = renderMarkdown('one\ntwo\n\nthree')
        expect(html).toBe('<p>one two</p>\n<p>three</p>')
    })

    it('renders unordered lists', () => {
        expect(renderMarkdown('- a\n- b')).toBe('<ul><li>a</li><li>b</li></ul>')
    })

    it('renders a blockquote as the info callout box', () => {
        expect(renderMarkdown('> heads up')).toBe('<div class="info-callout">heads up</div>')
    })

    it('keeps fenced code verbatim, and escaped, with a labelled copy button', () => {
        const el = document.createElement('div')
        el.innerHTML = renderMarkdown('before\n```BibTeX\n@a{x,\n\n  t={*A* <b> & C}\n}\n```\nafter')
        expect(el.querySelector('code')?.textContent).toBe('@a{x,\n\n  t={*A* <b> & C}\n}')
        expect(el.querySelector('button.info-copy-button')?.getAttribute('aria-label')).toBe('Copy BibTeX')
        expect([...el.querySelectorAll('p')].map(p => p.textContent)).toEqual(['before', 'after'])
    })

    it('renders --- as a divider', () => {
        expect(renderMarkdown('---')).toBe('<hr>')
    })

    it('renders bold and italic', () => {
        expect(renderMarkdown('**b** and *i*')).toBe('<p><strong>b</strong> and <em>i</em></p>')
    })

    it('turns internal links into in-app (data-path) links', () => {
        const html = renderMarkdown('see [Privacy](/privacy)')
        expect(html).toContain('data-path="/privacy"')
        expect(html).toContain('class="info-inline-link"')
        expect(html).toContain('href="/privacy"')
    })

    it('leaves external and mailto links as plain links (no data-path)', () => {
        const mail = renderMarkdown('[mail](mailto:a@b.com)')
        expect(mail).toContain('href="mailto:a@b.com"')
        expect(mail).not.toContain('data-path')

        const ext = renderMarkdown('[site](https://example.com)')
        expect(ext).toContain('href="https://example.com"')
        expect(ext).not.toContain('data-path')
    })

    it('opens external http(s) links in a new tab, but not mailto or internal links', () => {
        const ext = renderMarkdown('[site](https://example.com)')
        expect(ext).toContain('target="_blank"')
        expect(ext).toContain('rel="noopener noreferrer"')

        expect(renderMarkdown('[mail](mailto:a@b.com)')).not.toContain('target="_blank"')
        expect(renderMarkdown('see [Privacy](/privacy)')).not.toContain('target="_blank"')
    })

    it('escapes HTML in text so stray markup cannot break the page', () => {
        expect(renderMarkdown('a < b & c')).toBe('<p>a &lt; b &amp; c</p>')
    })

    it('strips HTML comments (editor-only notes)', () => {
        const html = renderMarkdown('kept <!-- TODO secret --> text')
        expect(html).not.toContain('TODO')
        expect(html).toContain('kept')
        expect(html).toContain('text')
    })
})
