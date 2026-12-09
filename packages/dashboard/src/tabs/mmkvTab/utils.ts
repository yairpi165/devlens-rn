/** Recursively parse JSON strings into objects */
export function deepParseJson(data: unknown): unknown {
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      if (typeof parsed === 'object' && parsed !== null) return deepParseJson(parsed)
      return parsed
    } catch {
      return data
    }
  }
  if (Array.isArray(data)) return data.map(deepParseJson)
  if (typeof data === 'object' && data !== null) {
    const result: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(data)) {
      result[key] = deepParseJson(value)
    }
    return result
  }
  return data
}
