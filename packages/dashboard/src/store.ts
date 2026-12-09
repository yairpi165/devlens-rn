import { create } from 'zustand'

import {
  MAX_ACTIONS,
  MAX_ANALYTICS_EVENTS,
  MAX_CONSOLE_ENTRIES,
  MAX_NAV_HISTORY,
  MAX_REQUESTS,
} from './constants'
import type { DevToolsState } from './types'

export type {
  Action,
  AnalyticsEvent,
  ConnectionStatus,
  ConsoleEntry,
  DevToolsState,
  NavState,
  NetworkEntry,
  NetworkRequest,
  NetworkResponse,
  SnapshotData,
  StateDiff,
} from './types'

export const useDevToolsStore = create<DevToolsState>((set) => ({
  // Connection
  status: 'connecting',
  appConnected: false,
  setStatus: (status) => set({ status }),
  setAppConnected: (appConnected) => set({ appConnected }),
  clearSession: () =>
    set({
      actions: [],
      currentState: null,
      networkEntries: [],
      navState: null,
      navHistory: [],
      consoleEntries: [],
      analyticsEvents: [],
      snapshot: null,
      appConnected: true,
    }),

  // Redux State
  actions: [],
  currentState: null,
  pushAction: (action) =>
    set((s) => ({
      actions: [...s.actions.slice(-(MAX_ACTIONS - 1)), action],
    })),
  setActions: (actions) => set({ actions }),
  setCurrentState: (currentState) => set({ currentState }),

  // Network
  networkEntries: [],
  pushNetworkRequest: (req) =>
    set((s) => ({
      networkEntries: [...s.networkEntries.slice(-(MAX_REQUESTS - 1)), { request: req }],
    })),
  pushNetworkResponse: (res) =>
    set((s) => {
      const found = s.networkEntries.some((e) => e.request.id === res.id)
      if (found) {
        return {
          networkEntries: s.networkEntries.map((e) =>
            e.request.id === res.id ? { ...e, response: res } : e,
          ),
        }
      }
      // Create stub entry for unmatched responses (matches server behavior)
      const stub = {
        request: {
          id: res.id,
          url: '',
          method: '',
          headers: {},
          timestamp: '',
        },
        response: res,
      }
      return {
        networkEntries: [...s.networkEntries.slice(-(MAX_REQUESTS - 1)), stub],
      }
    }),
  setNetworkEntries: (networkEntries) => set({ networkEntries }),

  // Navigation
  navState: null,
  navHistory: [],
  setNavState: (navState) =>
    set((s) => {
      const prevRoute = s.navState?.currentRoute ?? null
      const newRoute = navState.currentRoute
      // Only add to history if the route actually changed
      const changed = prevRoute !== newRoute
      return {
        navState,
        navHistory: changed
          ? [
              ...s.navHistory.slice(-(MAX_NAV_HISTORY - 1)),
              {
                from: prevRoute,
                to: newRoute,
                action: navState.action ?? 'Navigate',
                timestamp: navState.timestamp,
              },
            ]
          : s.navHistory,
      }
    }),

  // Console
  consoleEntries: [],
  pushConsole: (entry) =>
    set((s) => ({
      consoleEntries: [...s.consoleEntries.slice(-(MAX_CONSOLE_ENTRIES - 1)), entry],
    })),
  setConsoleEntries: (consoleEntries) => set({ consoleEntries }),
  clearConsole: () => set({ consoleEntries: [] }),

  // Analytics
  analyticsEvents: [],
  pushAnalyticsEvent: (event) =>
    set((s) => ({
      analyticsEvents: [...s.analyticsEvents.slice(-(MAX_ANALYTICS_EVENTS - 1)), event],
    })),
  setAnalyticsEvents: (analyticsEvents) => set({ analyticsEvents }),

  // MMKV
  snapshot: null,
  setSnapshot: (snapshot) => set({ snapshot }),
}))
