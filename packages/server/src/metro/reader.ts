import { closeSync, existsSync, openSync, readSync, statSync, writeFileSync } from 'fs'
import { join } from 'path'

import type { MetroEvent } from '../types.js'

const ERROR_TYPES = new Set([
  'bundling_error',
  'bundle_build_failed',
  'initialize_failed',
  'cache_read_error',
  'transformer_load_failed',
  'hmr_client_error',
])

const WARNING_TYPES = new Set(['resolver_warning', 'worker_stderr_chunk'])

const MAX_CACHED_EVENTS = 5_000
const METRO_ACTIVITY_TIMEOUT = 60_000

function classifyLevel(type: string): MetroEvent['level'] {
  if (ERROR_TYPES.has(type)) return 'error'
  if (WARNING_TYPES.has(type)) return 'warning'
  return 'info'
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function formatEvent(raw: Record<string, any>): MetroEvent {
  const type: string = raw.type ?? 'unknown'
  const timestamp: string = raw.timestamp ?? new Date().toISOString()
  const level = classifyLevel(type)

  let message: string = type
  if (type === 'bundle_build_started') {
    message = `BUILD STARTED: ${raw.bundleDetails?.entryFile ?? '?'} (${raw.bundleDetails?.platform ?? '?'})`
  } else if (type === 'bundle_build_done') {
    message = `BUILD DONE (${raw.buildID ?? '?'})`
  } else if (type === 'bundling_error') {
    message = `BUNDLING ERROR: ${raw.error?.message ?? raw.message ?? 'Unknown error'}`
  } else if (type === 'client_log') {
    message = `${(raw.level ?? 'log').toUpperCase()}: ${raw.data?.join?.(' ') ?? String(raw.data ?? '')}`
  } else if (type === 'initialize_started') {
    message = `INITIALIZING on port ${raw.port ?? '?'}`
  } else if (type === 'initialize_done') {
    message = `INITIALIZED on port ${raw.port ?? '?'}`
  } else if (type === 'session_start') {
    message = '--- SESSION START ---'
  }

  return { type, timestamp, level, message, details: raw }
}

/**
 *
 */
export class MetroReader {
  private eventsPath: string
  private lastSize = 0
  private cache: MetroEvent[] = []

  /**
   *
   */
  constructor(dataDir?: string) {
    this.eventsPath = join(dataDir ?? join(process.cwd(), 'data'), 'metro-events.jsonl')
  }

  private readNewEvents(): MetroEvent[] {
    if (!existsSync(this.eventsPath)) return []

    const stat = statSync(this.eventsPath)
    if (stat.size === this.lastSize) return []

    // File was truncated — reset
    if (stat.size < this.lastSize) {
      this.lastSize = 0
      this.cache = []
    }

    const buffer = Buffer.alloc(stat.size - this.lastSize)
    const fd = openSync(this.eventsPath, 'r')
    readSync(fd, buffer, 0, buffer.length, this.lastSize)
    closeSync(fd)

    this.lastSize = stat.size

    const newEvents: MetroEvent[] = []
    const lines = buffer.toString('utf-8').split('\n')

    for (const line of lines) {
      if (!line.trim()) continue
      try {
        const raw = JSON.parse(line)
        newEvents.push(formatEvent(raw))
      } catch {
        // Skip malformed lines
      }
    }

    this.cache.push(...newEvents)

    // Keep max cached events
    if (this.cache.length > MAX_CACHED_EVENTS) {
      this.cache = this.cache.slice(-MAX_CACHED_EVENTS)
    }

    return newEvents
  }

  /**
   *
   */
  getEvents(options?: {
    level?: string
    pattern?: string
    limit?: number
    since?: string
  }): MetroEvent[] {
    this.readNewEvents()

    let events = this.getCurrentSessionEvents()

    if (options?.level) {
      events = events.filter((e) => e.level === options.level)
    }
    if (options?.pattern) {
      const regex = new RegExp(options.pattern, 'i')
      events = events.filter((e) => regex.test(e.message))
    }
    if (options?.since) {
      events = events.filter((e) => e.timestamp >= options.since!)
    }
    if (options?.limit) {
      events = events.slice(-options.limit)
    }

    return events
  }

  /**
   *
   */
  getErrors(): MetroEvent[] {
    this.readNewEvents()
    return this.getCurrentSessionEvents().filter((e) => e.level === 'error')
  }

  /**
   *
   */
  getStatus(): {
    running: boolean
    eventCount: number
    errorCount: number
    lastEvent: MetroEvent | null
    sessionStart: string | null
  } {
    this.readNewEvents()
    const session = this.getCurrentSessionEvents()
    const errors = session.filter((e) => e.level === 'error')
    const sessionStart = session.find((e) => e.type === 'session_start')

    return {
      running:
        session.length > 0 &&
        Date.now() - new Date(session[session.length - 1]?.timestamp ?? 0).getTime() <
          METRO_ACTIVITY_TIMEOUT,
      eventCount: session.length,
      errorCount: errors.length,
      lastEvent: session[session.length - 1] ?? null,
      sessionStart: sessionStart?.timestamp ?? null,
    }
  }

  /**
   *
   */
  clear(): void {
    this.cache = []
    this.lastSize = 0
    // Truncate the file
    try {
      writeFileSync(this.eventsPath, '')
    } catch {
      // File may not exist
    }
  }

  private getCurrentSessionEvents(): MetroEvent[] {
    let lastSessionIdx = -1
    for (let i = this.cache.length - 1; i >= 0; i--) {
      if (this.cache[i].type === 'session_start') {
        lastSessionIdx = i
        break
      }
    }
    return lastSessionIdx >= 0 ? this.cache.slice(lastSessionIdx) : this.cache
  }
}
