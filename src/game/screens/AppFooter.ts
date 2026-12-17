import { renderCookieBanner } from './CookieBanner'

interface FooterLink {
  path: string
  label: string
}

const FOOTER_LINKS: FooterLink[] = [
  { path: '/about', label: 'About' },
  { path: '/privacy', label: 'Privacy' },
  { path: '/faq', label: 'FAQ' },
]

/**
 * The shared site footer bar, rendered on the landing and the info pages so
 * every "site" page carries the same chrome (the gameplay screen stays
 * footer-free). The credit is plain branding text; navigation lives in the
 * links, which use `data-path` so each screen's existing `[data-path]` click
 * handler routes them via `game:navigate`. Pass the current route to mark its
 * link (rendered as a non-clickable span). The cookie banner comes
 * along with the footer but is fixed to the bottom of the window; CookieBanner
 * drives both it and the "Cookies" button.
 */
export function renderAppFooter(currentPath?: string): string {
  const links = FOOTER_LINKS.map(link => {
    if (link.path === currentPath) {
      return `<span class="app-footer-link current" aria-current="page">${link.label}</span>`
    }
    return `<a class="app-footer-link" data-path="${link.path}" href="${link.path}">${link.label}</a>`
  }).join('')

  return `
    ${renderCookieBanner()}
    <footer class="app-footer">
      <span class="app-footer-credit">&copy; Privacy Detective</span>
      <nav class="app-footer-links">${links}<button type="button" class="app-footer-cookies">Cookies</button></nav>
    </footer>
  `
}
