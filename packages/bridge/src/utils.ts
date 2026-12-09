import { ANSI_RE, MAX_BODY_SIZE, MAX_SERIALIZE_DEPTH } from './constants'

// ── Size estimation (bails early at limit) ──────────────────────────

/**
 *
 */
export function estimateJsonSize(
  value: unknown,
  limit: number,
  current = 0,
  seen?: Set<unknown>,
): number {
  if (current > limit) return current
  if (value === null) return current + 4
  if (value === undefined) return current + 9

  switch (typeof value) {
    case 'string':
      return current + value.length + 2
    case 'number':
    case 'boolean':
      return current + String(value).length
    case 'object': {
      const visited = seen ?? new Set()
      if (visited.has(value)) return current + 20
      visited.add(value)

      if (Array.isArray(value)) {
        let size = current + 2
        for (const item of value) {
          size = estimateJsonSize(item, limit, size, visited)
          if (size > limit) return size
        }
        return size
      }
      let size = current + 2
      for (const key of Object.keys(value)) {
        size += key.length + 3
        size = estimateJsonSize((value as Record<string, unknown>)[key], limit, size, visited)
        if (size > limit) return size
      }
      return size
    }
    default:
      return current + 20
  }
}

/**
 *
 */
export function truncateForSend(value: unknown, maxSize: number): unknown {
  if (value === null || value === undefined) return value
  if (typeof value === 'string') {
    if (value.length <= maxSize) return value
    return `${value.slice(0, 200)}... [string too large (${value.length} chars)]`
  }
  if (typeof value !== 'object') return value

  const estimated = estimateJsonSize(value, maxSize + 1)
  if (estimated <= maxSize) return value

  if (Array.isArray(value)) {
    return `[Array with ${value.length} items — too large to send]`
  }
  const keys = Object.keys(value as object)
  return `[Object with ${keys.length} keys — too large to send]`
}

// ── Console helpers ──────────────────────────────────────────────────

/**
 *
 */
export function stripAnsi(str: string): string {
  return str.replace(ANSI_RE, '')
}

/**
 *
 */
export function safeSerialize(args: unknown[], depth = 0): unknown[] {
  if (depth > MAX_SERIALIZE_DEPTH) return args.map(String)

  return args.map((arg) => {
    if (arg === null || arg === undefined) return arg
    if (typeof arg === 'string') return stripAnsi(arg)
    if (typeof arg === 'number' || typeof arg === 'boolean') return arg

    if (arg instanceof Error) {
      return { name: arg.name, message: arg.message, stack: arg.stack }
    }

    if (typeof arg === 'object') {
      const estimated = estimateJsonSize(arg, MAX_BODY_SIZE + 1)
      if (estimated > MAX_BODY_SIZE) {
        return `[Object too large to serialize (estimated ${estimated}+ chars)]`
      }
      try {
        // Verify serializability with a fast shallow check
        JSON.stringify(arg)
        return arg
      } catch {
        // Circular reference or non-serializable — extract what we can
        if (Array.isArray(arg)) {
          return safeSerialize(arg, depth + 1)
        }
        const safe: Record<string, unknown> = {}
        try {
          for (const key of Object.keys(arg as object)) {
            const val = (arg as Record<string, unknown>)[key]
            if (typeof val === 'function') continue
            safe[key] = safeSerialize([val], depth + 1)[0]
          }
        } catch {
          return String(arg)
        }
        return safe
      }
    }

    if (typeof arg === 'function') return `[Function: ${arg.name || 'anonymous'}]`
    if (typeof arg === 'symbol') return arg.toString()
    if (typeof arg === 'bigint') return arg.toString()

    return String(arg)
  })
}

// ── Network helpers ──────────────────────────────────────────────────

let requestCounter = 0

/**
 *
 */
export function generateId(): string {
  return `req_${Date.now()}_${++requestCounter}`
}

/**
 *
 */
export function safeHeaders(headers: Headers | Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {}
  try {
    if (headers instanceof Headers) {
      headers.forEach((value, key) => {
        result[key] = value
      })
    } else if (typeof headers === 'object') {
      Object.entries(headers).forEach(([key, value]) => {
        result[key] = String(value)
      })
    }
  } catch {
    // Ignore header parsing errors
  }
  return result
}

/**
 *
 */
export function truncateBody(body: unknown, maxLength = MAX_BODY_SIZE): unknown {
  if (typeof body === 'string' && body.length > maxLength) {
    return `${body.slice(0, maxLength)}... [truncated ${body.length - maxLength} chars]`
  }
  return body
}

/**
 *
 */
export function parseResponseHeaders(rawHeaders: string): Record<string, string> {
  const headers: Record<string, string> = {}
  rawHeaders.split('\r\n').forEach((line) => {
    const idx = line.indexOf(':')
    if (idx > 0) {
      headers[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim()
    }
  })
  return headers
}
