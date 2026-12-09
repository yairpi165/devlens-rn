import { useEffect } from 'react'

import { DASHBOARD_WS_PATH, DEVLENS_PORT } from 'rn-devlens-shared'

import { WS_RECONNECT_INTERVAL } from '../constants'
import { useDevToolsStore } from '../store'

const WS_URL = `ws://${window.location.hostname}:${DEVLENS_PORT}${DASHBOARD_WS_PATH}`

// Singleton WebSocket reference for sending messages from anywhere
let activeWs: WebSocket | null = null

/**
 *
 */
export function sendToDashboardServer(message: { type: string; [key: string]: unknown }): void {
  if (activeWs && activeWs.readyState === WebSocket.OPEN) {
    activeWs.send(JSON.stringify(message))
  }
}

/**
 *
 */
export function useWebSocketConnection(): void {
  useEffect(() => {
    let ws: WebSocket
    let reconnectTimer: ReturnType<typeof setTimeout>

    function connect() {
      ws = new WebSocket(WS_URL)
      useDevToolsStore.getState().setStatus('connecting')

      ws.onopen = () => {
        activeWs = ws
        useDevToolsStore.getState().setStatus('connected')
      }

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          const state = useDevToolsStore.getState()

          switch (message.type) {
            case 'init':
              // Reset all state before applying init to avoid stale values
              state.clearSession()
              state.setActions(message.payload.actions ?? [])
              state.setNetworkEntries(message.payload.requests ?? [])
              state.setConsoleEntries(message.payload.consoleEntries ?? [])
              state.setAnalyticsEvents(message.payload.analyticsEvents ?? [])
              state.setAppConnected(message.payload.appConnected ?? false)
              if (message.payload.navState) {
                state.setNavState(message.payload.navState)
              }
              if (message.payload.currentState) {
                state.setCurrentState(message.payload.currentState)
              }
              if (message.payload.snapshot) {
                state.setSnapshot(message.payload.snapshot)
              }
              break

            case 'session_start':
              // App reconnected — clear everything and start fresh
              state.clearSession()
              break

            case 'app_status':
              state.setAppConnected(message.payload.connected)
              break

            case 'action':
              state.pushAction(message.payload)
              break

            case 'full_state':
              state.setCurrentState(message.payload.state)
              break

            case 'network_request':
              state.pushNetworkRequest(message.payload)
              break

            case 'network_response':
              state.pushNetworkResponse(message.payload)
              break

            case 'nav_state':
              state.setNavState(message.payload)
              break

            case 'console':
              state.pushConsole(message.payload)
              break

            case 'analytics':
              state.pushAnalyticsEvent(message.payload)
              break

            case 'snapshot_result':
              state.setSnapshot(message.payload)
              break
          }
        } catch {
          // Ignore
        }
      }

      ws.onclose = () => {
        if (activeWs === ws) activeWs = null
        useDevToolsStore.getState().setStatus('disconnected')
        reconnectTimer = setTimeout(connect, WS_RECONNECT_INTERVAL)
      }

      ws.onerror = () => {
        ws.close()
      }
    }

    connect()

    return () => {
      clearTimeout(reconnectTimer)
      if (activeWs === ws) activeWs = null
      if (ws) {
        ws.onclose = null
        ws.close()
      }
    }
  }, [])
}
