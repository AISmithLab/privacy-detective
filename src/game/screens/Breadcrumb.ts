/**
 * Shared breadcrumb used on the info pages and the level screen: "Cases › <here>".
 * "Cases" links home via `data-path` (handled by each screen's click wiring); the
 * current label is a non-link span.
 */
export function renderBreadcrumb(currentLabel: string): string {
  return `
    <nav class="app-breadcrumb">
      <a class="app-crumb" data-path="/" href="/">Cases</a>
      <span class="app-crumb-sep" aria-hidden="true">&rsaquo;</span>
      <span class="app-crumb current" aria-current="page">${currentLabel}</span>
    </nav>
  `
}
