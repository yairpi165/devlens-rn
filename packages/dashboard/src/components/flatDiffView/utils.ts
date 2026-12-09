import { MAX_STRING_DISPLAY_LENGTH, MONO_FONT } from '../../constants'
import { syntaxColors } from '../../theme'

// Re-export diff logic from shared utils
export type { FlatDiffEntry } from '../../utils/diffUtils'
export { flattenChanges, flattenStateDiff, hasRealChanges } from '../../utils/diffUtils'

// ── Value formatting (rendering-specific) ────────────────────────────

/**
 *
 */
export function formatValue(v: unknown): { text: string; color: string } {
  if (v === null) return { text: 'null', color: syntaxColors.null }
  if (v === undefined) return { text: 'undefined', color: syntaxColors.null }
  if (typeof v === 'boolean') return { text: String(v), color: syntaxColors.boolean }
  if (typeof v === 'number') return { text: String(v), color: syntaxColors.number }
  if (typeof v === 'string') {
    const truncated =
      v.length > MAX_STRING_DISPLAY_LENGTH ? v.slice(0, MAX_STRING_DISPLAY_LENGTH) + '\u2026' : v
    return { text: `"${truncated}"`, color: syntaxColors.string }
  }
  if (Array.isArray(v)) return { text: `Array(${v.length})`, color: 'text.disabled' }
  if (typeof v === 'object') return { text: `{${Object.keys(v).length}}`, color: 'text.disabled' }
  return { text: String(v), color: '#e4e5ed' }
}

// ── Style constants ─────────────────────────────────────────────────

export const mono = { fontFamily: MONO_FONT, fontSize: '0.75rem' }
