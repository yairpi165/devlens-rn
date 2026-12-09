import { stateStore } from '../store/stateStore.js'
import type { AppToServerMessage, ServerToDashboardMessage, SnapshotData } from '../types.js'

type MessageHandlerCallbacks = {
  broadcastToDashboards: (message: ServerToDashboardMessage) => void
  onSnapshotResult: (data: SnapshotData) => void
  onQueryStateResult: (requestId: string, value: unknown) => void
}

/**
 *
 */
export function handleAppMessage(raw: string, callbacks: MessageHandlerCallbacks): void {
  let message: AppToServerMessage
  try {
    message = JSON.parse(raw)
  } catch {
    return
  }

  switch (message.type) {
    case 'action':
      stateStore.pushAction(message.payload)
      callbacks.broadcastToDashboards({ type: 'action', payload: message.payload })
      break

    case 'full_state':
      stateStore.setCurrentState(message.payload.state)
      callbacks.broadcastToDashboards({ type: 'full_state', payload: message.payload })
      break

    case 'network_request':
      stateStore.pushNetworkRequest(message.payload)
      callbacks.broadcastToDashboards({ type: 'network_request', payload: message.payload })
      break

    case 'network_response':
      stateStore.pushNetworkResponse(message.payload)
      callbacks.broadcastToDashboards({ type: 'network_response', payload: message.payload })
      break

    case 'nav_state':
      stateStore.setNavState(message.payload)
      callbacks.broadcastToDashboards({ type: 'nav_state', payload: message.payload })
      break

    case 'console':
      stateStore.pushConsole(message.payload)
      callbacks.broadcastToDashboards({ type: 'console', payload: message.payload })
      break

    case 'analytics':
      stateStore.pushAnalyticsEvent(message.payload)
      callbacks.broadcastToDashboards({ type: 'analytics', payload: message.payload })
      break

    case 'saga_effect':
      stateStore.pushSagaEffect(message.payload)
      callbacks.broadcastToDashboards({ type: 'saga_effect', payload: message.payload })
      break

    case 'snapshot_result':
      stateStore.setSnapshot(message.payload)
      callbacks.broadcastToDashboards({ type: 'snapshot_result', payload: message.payload })
      callbacks.onSnapshotResult(message.payload)
      break

    case 'query_state_result':
      callbacks.onQueryStateResult(message.payload.requestId, message.payload.value)
      break
  }
}
