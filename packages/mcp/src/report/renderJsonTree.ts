import {
  INDENT_PX,
  MAX_ARRAY_PREVIEW_ITEMS,
  MAX_JSON_TREE_DEPTH,
  MAX_STRING_PREVIEW_LENGTH,
} from '../constants.js'
import { escapeHtml } from '../utils.js'

/**
 *
 */
export function renderJsonTree(obj: unknown, depth = 0): string {
  if (depth > MAX_JSON_TREE_DEPTH) return '<span class="truncated">[max depth]</span>'

  if (obj === null) return '<span class="null">null</span>'
  if (obj === undefined) return '<span class="undefined">undefined</span>'
  if (typeof obj === 'string') {
    const truncated =
      obj.length > MAX_STRING_PREVIEW_LENGTH ? `${obj.slice(0, MAX_STRING_PREVIEW_LENGTH)}...` : obj
    return `<span class="string">"${escapeHtml(truncated)}"</span>`
  }
  if (typeof obj === 'number') return `<span class="number">${obj}</span>`
  if (typeof obj === 'boolean') return `<span class="boolean">${obj}</span>`

  const indent = (depth + 1) * INDENT_PX

  if (Array.isArray(obj)) {
    if (obj.length === 0) return '<span class="bracket">[]</span>'
    const items = obj
      .slice(0, MAX_ARRAY_PREVIEW_ITEMS)
      .map(
        (item, i) =>
          `<div class="tree-item" style="margin-left:${indent}px"><span class="key">${i}:</span> ${renderJsonTree(item, depth + 1)}</div>`,
      )
      .join('')
    const more =
      obj.length > MAX_ARRAY_PREVIEW_ITEMS
        ? `<div class="tree-item truncated" style="margin-left:${indent}px">... and ${obj.length - MAX_ARRAY_PREVIEW_ITEMS} more</div>`
        : ''
    return `<span class="bracket">Array(${obj.length})</span>${items}${more}`
  }

  if (typeof obj === 'object') {
    const keys = Object.keys(obj as Record<string, unknown>)
    if (keys.length === 0) return '<span class="bracket">{}</span>'

    const items = keys
      .map((key) => {
        const value = (obj as Record<string, unknown>)[key]
        const isExpandable = value !== null && typeof value === 'object'
        return `<details class="tree-node" style="margin-left:${indent}px">
        <summary><span class="key">${escapeHtml(key)}:</span> ${isExpandable ? `<span class="bracket">${Array.isArray(value) ? `Array(${value.length})` : `{${Object.keys(value as Record<string, unknown>).length}}`}</span>` : renderJsonTree(value, depth + 1)}</summary>
        ${isExpandable ? renderJsonTree(value, depth + 1) : ''}
      </details>`
      })
      .join('')

    return items
  }

  return escapeHtml(String(obj))
}
