import { Platform } from 'react-native'

import type { Transport } from '../transport'
import type { MMKVInstance, SnapshotData, SnapshotProvider } from '../types'

function readMMKV(instance: MMKVInstance | undefined): {
  keys: string[]
  data: Record<string, unknown>
} {
  if (!instance) return { keys: [], data: {} }

  const keys = instance.getAllKeys()
  const data: Record<string, unknown> = {}

  for (const key of keys) {
    try {
      const raw = instance.getString(key)
      if (raw !== undefined) {
        try {
          data[key] = JSON.parse(raw)
        } catch {
          data[key] = raw
        }
      }
    } catch {
      data[key] = '[Error reading key]'
    }
  }

  return { keys, data }
}

/**
 *
 */
export function installMMKVPlugin(
  transport: Transport,
  getSnapshotSources: SnapshotProvider,
): void {
  transport.onMessage((message) => {
    if (message.type === 'snapshot') {
      try {
        const sources = getSnapshotSources()
        const plain = readMMKV(sources.mmkvPlain)
        const encrypted = readMMKV(sources.mmkvEncrypted)

        const snapshot: SnapshotData = {
          meta: {
            timestamp: new Date().toISOString(),
            platform: Platform.OS,
          },
          stateKeys: sources.stateKeys,
          fullState: sources.state,
          mmkv: { plain, encrypted },
        }

        transport.send({ type: 'snapshot_result', payload: snapshot })
      } catch (error) {
        transport.send({
          type: 'snapshot_result',
          payload: {
            meta: {
              timestamp: new Date().toISOString(),
              platform: 'unknown',
            },
            stateKeys: [],
            fullState: { error: error instanceof Error ? error.message : 'Snapshot failed' },
            mmkv: {
              plain: { keys: [], data: {} },
              encrypted: { keys: [], data: {} },
            },
          },
        })
      }
    }

    if (message.type === 'query_state') {
      try {
        const sources = getSnapshotSources()
        const path = message.path.split('.')
        let value: unknown = sources.state

        for (const segment of path) {
          if (value && typeof value === 'object' && segment in value) {
            value = (value as Record<string, unknown>)[segment]
          } else {
            value = undefined
            break
          }
        }

        transport.send({
          type: 'query_state_result',
          payload: { requestId: message.requestId, value },
        })
      } catch {
        transport.send({
          type: 'query_state_result',
          payload: { requestId: message.requestId, value: undefined },
        })
      }
    }
  })
}
