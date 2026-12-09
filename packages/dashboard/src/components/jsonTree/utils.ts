import { MAX_DEPTH } from './constants'

/** Check if a value (or any nested key/value) matches the search term */
export function deepMatch(data: unknown, term: string, depth = 0): boolean {
  if (depth > MAX_DEPTH) return false
  if (data === null || data === undefined)
    return 'null'.includes(term) || 'undefined'.includes(term)
  if (typeof data === 'string') return data.toLowerCase().includes(term)
  if (typeof data === 'number' || typeof data === 'boolean')
    return String(data).toLowerCase().includes(term)
  if (Array.isArray(data)) return data.some((item) => deepMatch(item, term, depth + 1))
  if (typeof data === 'object') {
    return Object.entries(data as Record<string, unknown>).some(
      ([key, value]) => key.toLowerCase().includes(term) || deepMatch(value, term, depth + 1),
    )
  }
  return false
}
