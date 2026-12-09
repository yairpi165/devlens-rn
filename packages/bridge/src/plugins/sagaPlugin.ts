import type { Saga } from 'redux-saga'

import type { Transport } from '../transport'
import type { SagaMonitor } from '../types'

/**
 *
 */
export function createSagaMonitor(transport: Transport): SagaMonitor {
  return {
    rootSagaStarted({ saga }: { effectId: number; saga: Saga; args: unknown[] }) {
      transport.send({
        type: 'saga_effect',
        payload: {
          effectType: 'ROOT_SAGA_STARTED',
          label: saga?.name ?? 'rootSaga',
          parentId: undefined,
          timestamp: new Date().toISOString(),
        },
      })
    },

    effectTriggered({
      parentEffectId,
      label,
      effect,
    }: {
      effectId: number
      parentEffectId: number
      label: string
      effect: Record<string, unknown>
    }) {
      const effectObj = effect as { type?: string; payload?: { fn?: { name?: string } } }
      transport.send({
        type: 'saga_effect',
        payload: {
          effectType: effectObj?.type ?? 'UNKNOWN',
          label: label ?? effectObj?.payload?.fn?.name,
          parentId: parentEffectId,
          timestamp: new Date().toISOString(),
        },
      })
    },

    effectResolved(_effectId: number, _result: unknown) {
      // Intentionally not sending result to avoid large payloads
    },

    effectRejected(_effectId: number, error: unknown) {
      const err = error as { message?: string } | undefined
      transport.send({
        type: 'saga_effect',
        payload: {
          effectType: 'EFFECT_REJECTED',
          label: err?.message ?? 'Unknown error',
          timestamp: new Date().toISOString(),
        },
      })
    },

    effectCancelled(_effectId: number) {
      transport.send({
        type: 'saga_effect',
        payload: {
          effectType: 'EFFECT_CANCELLED',
          timestamp: new Date().toISOString(),
        },
      })
    },

    actionDispatched(_action: unknown) {
      // Actions already captured by the Redux enhancer — avoid duplicate
    },
  }
}
