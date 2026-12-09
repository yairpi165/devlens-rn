/** Try to parse JSON strings into objects for display */
export function tryParseJson(data: unknown): unknown {
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      if (typeof parsed === 'object' && parsed !== null) return parsed
    } catch {
      /* not JSON */
    }
  }
  return data
}

/**
 *
 */
export function statusChipColor(status?: number): 'success' | 'error' | 'warning' | 'default' {
  if (!status) return 'default'
  if (status >= 200 && status < 300) return 'success'
  if (status >= 400) return 'error'
  return 'warning'
}

/**
 *
 */
export function getPathname(url: string): string {
  try {
    return new URL(url).pathname
  } catch {
    return url
  }
}

/**
 *
 */
export function formatTime(timestamp: string): string {
  return new Date(timestamp).toLocaleTimeString('en-US', { hour12: false })
}
