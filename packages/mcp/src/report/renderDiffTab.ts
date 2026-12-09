import type { DiffEntry } from 'rn-devlens-shared'

import { escapeHtml } from '../utils.js'

/**
 *
 */
export function renderDiffTab(diffs: DiffEntry[]): string {
  if (diffs.length === 0) return '<p class="pass">No differences found.</p>'

  const unexpected = diffs.filter((d) => !d.expected)
  const expected = diffs.filter((d) => d.expected)

  let html = ''

  if (unexpected.length > 0) {
    html += `<h3 class="unexpected-header">Unexpected Changes (${unexpected.length})</h3>`
    html += unexpected
      .map(
        (d) => `
      <div class="diff-entry unexpected">
        <span class="diff-type">${d.type.toUpperCase()}</span>
        <span class="diff-path">${escapeHtml(d.path)}</span>
        ${
          d.type === 'changed'
            ? `
          <div class="diff-values">
            <div class="diff-old">- ${escapeHtml(JSON.stringify(d.oldValue))}</div>
            <div class="diff-new">+ ${escapeHtml(JSON.stringify(d.newValue))}</div>
          </div>`
            : d.type === 'added'
              ? `
          <div class="diff-values">
            <div class="diff-new">+ ${escapeHtml(JSON.stringify(d.newValue))}</div>
          </div>`
              : d.type === 'removed'
                ? `
          <div class="diff-values">
            <div class="diff-old">- ${escapeHtml(JSON.stringify(d.oldValue))}</div>
          </div>`
                : ''
        }
      </div>`,
      )
      .join('')
  }

  if (expected.length > 0) {
    html += `<h3 class="expected-header">Expected Changes (${expected.length})</h3>`
    html += expected
      .map(
        (d) => `
      <div class="diff-entry expected">
        <span class="diff-type">${d.type.toUpperCase()}</span>
        <span class="diff-path">${escapeHtml(d.path)}</span>
      </div>`,
      )
      .join('')
  }

  return html
}
