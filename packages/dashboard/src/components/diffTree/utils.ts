import { syntaxColors } from '../../theme'

import type { DiffKind, DiffLabelInfo, DiffPrefixInfo, IndexEntry, KeyEntry } from './types'

// ── Type guards ──────────────────────────────────────────────────────

/**
 *
 */
export function isObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

/**
 *
 */
export function isArray(v: unknown): v is unknown[] {
  return Array.isArray(v)
}

/**
 *
 */
export function isPrimitive(v: unknown): boolean {
  return v === null || v === undefined || typeof v !== 'object'
}

// ── Deep equality ────────────────────────────────────────────────────

/**
 *
 */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== typeof b) return false
  if (a === null || b === null) return a === b
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    return a.every((v, i) => deepEqual(v, b[i]))
  }
  if (isObject(a) && isObject(b)) {
    const keysA = Object.keys(a)
    const keysB = Object.keys(b)
    if (keysA.length !== keysB.length) return false
    return keysA.every((k) => k in b && deepEqual(a[k], b[k]))
  }
  return false
}

// ── Formatting ───────────────────────────────────────────────────────

/**
 *
 */
export function formatValue(v: unknown): { text: string; color: string } {
  if (v === null) return { text: 'null', color: syntaxColors.null }
  if (v === undefined) return { text: 'undefined', color: syntaxColors.null }
  if (typeof v === 'boolean') return { text: String(v), color: syntaxColors.boolean }
  if (typeof v === 'number') return { text: String(v), color: syntaxColors.number }
  if (typeof v === 'string') return { text: `"${v}"`, color: syntaxColors.string }
  return { text: String(v), color: '#e4e5ed' }
}

// ── Diff computation ─────────────────────────────────────────────────

/**
 *
 */
export function computeObjectEntries(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): KeyEntry[] {
  const allKeys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
  return allKeys.map((key) => {
    const inBefore = key in before
    const inAfter = key in after
    if (!inBefore) return { key, kind: 'added' }
    if (!inAfter) return { key, kind: 'removed' }
    if (deepEqual(before[key], after[key])) return { key, kind: 'unchanged' }
    return { key, kind: 'modified' }
  })
}

/**
 *
 */
export function computeArrayEntries(before: unknown[], after: unknown[]): IndexEntry[] {
  const maxLen = Math.max(before.length, after.length)
  const entries: IndexEntry[] = []
  for (let i = 0; i < maxLen; i++) {
    if (i >= before.length) entries.push({ index: i, kind: 'added' })
    else if (i >= after.length) entries.push({ index: i, kind: 'removed' })
    else if (deepEqual(before[i], after[i])) entries.push({ index: i, kind: 'unchanged' })
    else entries.push({ index: i, kind: 'modified' })
  }
  return entries
}

// ── Constants ────────────────────────────────────────────────────────

export const MAX_DEPTH = 8

export const monoStyle = {
  fontFamily: '"JetBrains Mono", "Fira Code", Menlo, monospace',
  fontSize: '0.75rem',
}

export const diffBg: Record<DiffKind, string> = {
  unchanged: 'transparent',
  added: 'rgba(74, 222, 128, 0.10)',
  removed: 'rgba(248, 113, 113, 0.10)',
  modified: 'rgba(251, 191, 36, 0.08)',
}

export const diffPrefix: Record<DiffKind, DiffPrefixInfo> = {
  unchanged: null,
  added: { symbol: '+', color: syntaxColors.number },
  removed: { symbol: '−', color: '#f87171' },
  modified: { symbol: '~', color: '#fbbf24' },
}

export const diffLabel: Record<DiffKind, DiffLabelInfo> = {
  unchanged: null,
  added: { text: 'ADD', color: 'success' },
  removed: { text: 'REMOVE', color: 'error' },
  modified: { text: 'UPDATE', color: 'warning' },
}

export const opChipSx = {
  height: 18,
  fontSize: '0.6rem',
  fontWeight: 700,
  letterSpacing: 0.5,
} as const

export const objectRowSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.5,
  borderRadius: 0.5,
  px: 0.5,
  py: 0.25,
  ml: -0.5,
}
