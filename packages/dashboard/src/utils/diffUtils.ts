import { MAX_DIFF_DEPTH } from '../constants'
import type { FlatDiffEntry, StateDiff } from '../types'

export type { FlatDiffEntry } from '../types'

// ── Deep diff utility ───────────────────────────────────────────────

function isObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

/**
 *
 */
export function flattenChanges(
  before: unknown,
  after: unknown,
  prefix: string,
  depth = 0,
): FlatDiffEntry[] {
  if (depth > MAX_DIFF_DEPTH)
    return [{ path: prefix, type: 'change', oldValue: before, newValue: after }]

  if (before === after) return []

  if (isObject(before) && isObject(after)) {
    const allKeys = new Set([...Object.keys(before), ...Object.keys(after)])
    const entries: FlatDiffEntry[] = []
    for (const key of allKeys) {
      const path = prefix ? `${prefix}.${key}` : key
      const inBefore = key in before
      const inAfter = key in after

      if (!inBefore && inAfter) {
        entries.push({ path, type: 'add', newValue: after[key] })
      } else if (inBefore && !inAfter) {
        entries.push({ path, type: 'remove', oldValue: before[key] })
      } else if (inBefore && inAfter && before[key] !== after[key]) {
        entries.push(...flattenChanges(before[key], after[key], path, depth + 1))
      }
    }
    return entries
  }

  if (Array.isArray(before) && Array.isArray(after)) {
    const entries: FlatDiffEntry[] = []
    const maxLen = Math.max(before.length, after.length)
    for (let i = 0; i < maxLen; i++) {
      const path = `${prefix}[${i}]`
      if (i >= before.length) {
        entries.push({ path, type: 'add', newValue: after[i] })
      } else if (i >= after.length) {
        entries.push({ path, type: 'remove', oldValue: before[i] })
      } else if (before[i] !== after[i]) {
        entries.push(...flattenChanges(before[i], after[i], path, depth + 1))
      }
    }
    if (before.length !== after.length) {
      entries.push({
        path: `${prefix}.length`,
        type: 'change',
        oldValue: before.length,
        newValue: after.length,
      })
    }
    return entries
  }

  return [{ path: prefix, type: 'change', oldValue: before, newValue: after }]
}

function flattenValue(
  value: unknown,
  prefix: string,
  type: 'add' | 'remove',
  depth = 0,
): FlatDiffEntry[] {
  if (depth > MAX_DIFF_DEPTH) {
    return [{ path: prefix, type, ...(type === 'add' ? { newValue: value } : { oldValue: value }) }]
  }

  if (value === null || value === undefined || typeof value !== 'object') {
    return [{ path: prefix, type, ...(type === 'add' ? { newValue: value } : { oldValue: value }) }]
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return [
        { path: prefix, type, ...(type === 'add' ? { newValue: value } : { oldValue: value }) },
      ]
    }
    return value.flatMap((item, i) => flattenValue(item, `${prefix}[${i}]`, type, depth + 1))
  }

  const keys = Object.keys(value as Record<string, unknown>)
  if (keys.length === 0) {
    return [{ path: prefix, type, ...(type === 'add' ? { newValue: value } : { oldValue: value }) }]
  }

  return keys.flatMap((key) =>
    flattenValue(
      (value as Record<string, unknown>)[key],
      prefix ? `${prefix}.${key}` : key,
      type,
      depth + 1,
    ),
  )
}

/**
 *
 */
export function flattenStateDiff(stateDiff: StateDiff): FlatDiffEntry[] {
  const entries: FlatDiffEntry[] = []

  for (const [key, value] of Object.entries(stateDiff.added)) {
    entries.push(...flattenValue(value, key, 'add'))
  }

  for (const [key, value] of Object.entries(stateDiff.removed)) {
    entries.push(...flattenValue(value, key, 'remove'))
  }

  for (const [key, { before, after }] of Object.entries(stateDiff.changed)) {
    entries.push(...flattenChanges(before, after, key))
  }

  return entries
}

// ── Public utility ──────────────────────────────────────────────────

function deepHasChange(before: unknown, after: unknown, depth: number): boolean {
  if (before === after) return false
  if (depth > MAX_DIFF_DEPTH) return true
  if (isObject(before) && isObject(after)) {
    const allKeys = new Set([...Object.keys(before), ...Object.keys(after)])
    for (const key of allKeys) {
      if (!(key in before) || !(key in after)) return true
      if (deepHasChange(before[key], after[key], depth + 1)) return true
    }
    return false
  }
  if (Array.isArray(before) && Array.isArray(after)) {
    if (before.length !== after.length) return true
    for (let i = 0; i < before.length; i++) {
      if (deepHasChange(before[i], after[i], depth + 1)) return true
    }
    return false
  }
  return true
}

/** Quick check: does the stateDiff contain any real leaf-level changes? */
export function hasRealChanges(stateDiff: StateDiff): boolean {
  if (Object.keys(stateDiff.added).length > 0) return true
  if (Object.keys(stateDiff.removed).length > 0) return true
  for (const [, { before, after }] of Object.entries(stateDiff.changed)) {
    if (deepHasChange(before, after, 0)) return true
  }
  return false
}
