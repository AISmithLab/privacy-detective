/**
 * Tiny Markdown -> HTML renderer for the static info pages (About / Privacy /
 * FAQ). It supports just the subset those pages use, so the content can live in
 * plain `.md` files that are easy to edit:
 *
 *   # Title               -> <h1>
 *   ## Heading            -> <h2>
 *   ### Subheading        -> <h3>
 *   paragraph text        -> <p>   (blank line separates paragraphs)
 *   - item                -> <ul><li>
 *   > callout text        -> <div class="info-callout">  (the TL;DR box)
 *   ---                   -> <hr>
 *   ```Label ... ```      -> code block with a copy icon (InfoScreen adds the
 *                            icon and handles the click)
 *   **bold**  *italic*    -> <strong> / <em>
 *   [label](url)          -> <a>; links starting with "/" become in-app links
 *                            (data-path) so they route client-side
 *   <!-- comment -->      -> stripped (use for editor-only TODO notes)
 *
 * Content is authored by us, not untrusted input, but text is still HTML-escaped
 * before formatting so a stray "<" or "&" can't break the page.
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function renderInline(text: string): string {
  let s = escapeHtml(text)

  // Links: [label](url). Internal links (start with "/") route client-side via
  // the data-path handler; external http(s) links open in a new tab so players
  // don't lose the game; mailto: (and anything else) is a plain link.
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, url: string) => {
    if (url.startsWith('/')) {
      return `<a class="info-inline-link" data-path="${url}" href="${url}">${label}</a>`
    }
    if (/^https?:\/\//.test(url)) {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
    }
    return `<a href="${url}">${label}</a>`
  })

  // Bold before italic so ** isn't eaten by the single-* rule.
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>')

  return s
}

export function renderMarkdown(markdown: string): string {
  // Drop HTML comments (editor-only notes) and normalize newlines.
  const lines = markdown.replace(/<!--[\s\S]*?-->/g, '').replace(/\r\n/g, '\n').split('\n')

  const html: string[] = []
  let paragraph: string[] = []

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      html.push(`<p>${renderInline(paragraph.join(' '))}</p>`)
      paragraph = []
    }
  }

  let i = 0
  while (i < lines.length) {
    const trimmed = lines[i].trim()

    if (trimmed === '') {
      flushParagraph()
      i++
      continue
    }

    // Fenced code: kept verbatim, so it can be copied exactly as written.
    if (trimmed.startsWith('```')) {
      flushParagraph()
      const label = trimmed.slice(3).trim()
      const code: string[] = []
      i++
      while (i < lines.length && lines[i].trim() !== '```') {
        code.push(lines[i])
        i++
      }
      i++ // closing fence
      html.push(
        `<div class="info-code"><pre><code>${escapeHtml(code.join('\n'))}</code></pre>` +
        `<div class="info-copy"><span class="info-copy-status" role="status"></span>` +
        `<button type="button" class="info-copy-button" aria-label="Copy ${escapeHtml(label)}" title="Copy"></button></div></div>`
      )
      continue
    }

    if (trimmed === '---' || trimmed === '***') {
      flushParagraph()
      html.push('<hr>')
      i++
      continue
    }

    if (trimmed.startsWith('### ')) {
      flushParagraph()
      html.push(`<h3>${renderInline(trimmed.slice(4))}</h3>`)
      i++
      continue
    }

    if (trimmed.startsWith('## ')) {
      flushParagraph()
      html.push(`<h2>${renderInline(trimmed.slice(3))}</h2>`)
      i++
      continue
    }

    if (trimmed.startsWith('# ')) {
      flushParagraph()
      html.push(`<h1>${renderInline(trimmed.slice(2))}</h1>`)
      i++
      continue
    }

    // Blockquote (consecutive ">" lines) -> the TL;DR callout box.
    if (trimmed.startsWith('>')) {
      flushParagraph()
      const buffer: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        buffer.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      html.push(`<div class="info-callout">${renderInline(buffer.join(' '))}</div>`)
      continue
    }

    // Unordered list (consecutive "- " lines).
    if (trimmed.startsWith('- ')) {
      flushParagraph()
      const items: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('- ')) {
        items.push(`<li>${renderInline(lines[i].trim().slice(2))}</li>`)
        i++
      }
      html.push(`<ul>${items.join('')}</ul>`)
      continue
    }

    // Otherwise accumulate into the current paragraph.
    paragraph.push(trimmed)
    i++
  }

  flushParagraph()
  return html.join('\n')
}
