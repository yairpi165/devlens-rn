import type { DiffEntry } from 'rn-devlens-shared'

import { MAX_DIFF_DEPTH, VOLATILE_PATTERNS } from '../constants.js'

function isVolatile(path: string): boolean {
  return VOLATILE_PATTERNS.some((pattern) => pattern.test(path))
}

function deepDiff(
  a: unknown,
  b: unknown,
  path: string,
  expectedKeys: Set<string>,
  results: DiffEntry[],
  maxDepth = MAX_DIFF_DEPTH,
): void {
  if (maxDepth <= 0) return
  if (a === b) return

  // Both are objects — recurse
  if (
    a !== null &&
    b !== null &&
    typeof a === 'object' &&
    typeof b === 'object' &&
    !Array.isArray(a) &&
    !Array.isArray(b)
  ) {
    const aObj = a as Record<string, unknown>
    const bObj = b as Record<string, unknown>
    const allKeys = new Set([...Object.keys(aObj), ...Object.keys(bObj)])

    for (const key of allKeys) {
      const childPath = path ? `${path}.${key}` : key

      if (!(key in aObj)) {
        if (!isVolatile(childPath)) {
          results.push({
            path: childPath,
            type: 'added',
            expected: expectedKeys.has(childPath.split('.')[0]),
            newValue: bObj[key],
          })
        }
      } else if (!(key in bObj)) {
        if (!isVolatile(childPath)) {
          results.push({
            path: childPath,
            type: 'removed',
            expected: expectedKeys.has(childPath.split('.')[0]),
            oldValue: aObj[key],
          })
        }
      } else {
        deepDiff(aObj[key], bObj[key], childPath, expectedKeys, results, maxDepth - 1)
      }
    }
    return
  }

  // Both are arrays — compare by index
  if (Array.isArray(a) && Array.isArray(b)) {
    const minLen = Math.min(a.length, b.length)
    const maxLen = Math.max(a.length, b.length)
    for (let i = 0; i < minLen; i++) {
      deepDiff(a[i], b[i], `${path}[${i}]`, expectedKeys, results, maxDepth - 1)
    }
    for (let i = minLen; i < maxLen; i++) {
      const childPath = `${path}[${i}]`
      if (!isVolatile(childPath)) {
        if (i >= a.length) {
          results.push({
            path: childPath,
            type: 'added',
            expected: expectedKeys.has(path.split('.')[0]),
            newValue: b[i],
          })
        } else {
          results.push({
            path: childPath,
            type: 'removed',
            expected: expectedKeys.has(path.split('.')[0]),
            oldValue: a[i],
          })
        }
      }
    }
    return
  }

  // Primitive difference
  if (!isVolatile(path)) {
    results.push({
      path,
      type: 'changed',
      expected: expectedKeys.has(path.split('.')[0]),
      oldValue: a,
      newValue: b,
    })
  }
}

/**
 *
 */
export function diffSnapshots(
  baseline: unknown,
  snapshot: unknown,
  expectedKeys: string[] = [],
): DiffEntry[] {
  const results: DiffEntry[] = []
  const expectedSet = new Set(expectedKeys)
  deepDiff(baseline, snapshot, '', expectedSet, results)
  return results
}

/**
 *
 */
export function formatDiffResults(diffs: DiffEntry[]): string {
  if (diffs.length === 0) return 'No differences found.'

  const lines: string[] = []
  const unexpected = diffs.filter((d) => !d.expected)
  const expected = diffs.filter((d) => d.expected)

  if (unexpected.length > 0) {
    lines.push(`\n[!!!] UNEXPECTED CHANGES (${unexpected.length}):\n`)
    for (const d of unexpected) {
      lines.push(`  ${d.type.toUpperCase()} ${d.path}`)
      if (d.type === 'changed') {
        lines.push(`    before: ${JSON.stringify(d.oldValue)}`)
        lines.push(`    after:  ${JSON.stringify(d.newValue)}`)
      } else if (d.type === 'added') {
        lines.push(`    after:  ${JSON.stringify(d.newValue)}`)
      } else if (d.type === 'removed') {
        lines.push(`    before: ${JSON.stringify(d.oldValue)}`)
      }
    }
  }

  if (expected.length > 0) {
    lines.push(`\n[EXPECTED] Expected changes (${expected.length}):\n`)
    for (const d of expected) {
      lines.push(`  ${d.type.toUpperCase()} ${d.path}`)
    }
  }

  return lines.join('\n')
}
