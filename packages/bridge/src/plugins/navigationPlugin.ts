import type { Transport } from '../transport'
import type { NavigationRef, NavState } from '../types'

function getCurrentRouteName(state: NavState | null | undefined): string {
  if (!state) return 'Unknown'

  const route = state.routes?.[state.index ?? 0]
  if (!route) return 'Unknown'

  if (route.state) {
    return getCurrentRouteName(route.state)
  }

  return route.name ?? 'Unknown'
}

function getRouteNames(state: NavState): string[] {
  return (state?.routes ?? []).map((r) => r.name)
}

function inferAction(prevState: NavState | null, nextState: NavState | null | undefined): string {
  if (!prevState) return 'Initial'

  const prevRoute = getCurrentRouteName(prevState)
  const nextRoute = getCurrentRouteName(nextState)

  if (prevRoute === nextRoute) return 'State Update'

  // Compare at the deepest changed navigator level
  return inferActionRecursive(prevState!, nextState!)
}

function inferActionRecursive(prev: NavState, next: NavState): string {
  if (!prev?.routes || !next?.routes) return 'Navigate'

  const prevIndex = prev.index ?? 0
  const nextIndex = next.index ?? 0
  const prevRoutes = prev.routes
  const nextRoutes = next.routes
  const navType = next.type ?? 'stack'

  // Tab/drawer: index changed
  if (navType === 'tab' || navType === 'drawer') {
    if (prevIndex !== nextIndex) {
      return `Switch Tab`
    }
  }

  // Stack navigator
  if (navType === 'stack') {
    if (nextRoutes.length > prevRoutes.length) {
      return 'Push'
    }
    if (nextRoutes.length < prevRoutes.length) {
      const popped = prevRoutes.length - nextRoutes.length
      return popped === 1 ? 'Go Back' : `Pop ${popped}`
    }
    // Same length but different routes → Reset/Replace
    const prevNames = getRouteNames(prev)
    const nextNames = getRouteNames(next)
    if (JSON.stringify(prevNames) !== JSON.stringify(nextNames)) {
      return 'Reset'
    }
  }

  // Check if a nested navigator changed
  const activeRoute = nextRoutes[nextIndex]
  const prevActiveRoute = prevRoutes[prevIndex]
  if (activeRoute?.state && prevActiveRoute?.state && activeRoute.name === prevActiveRoute.name) {
    return inferActionRecursive(prevActiveRoute.state, activeRoute.state)
  }

  return 'Navigate'
}

/**
 *
 */
export function installNavigationPlugin(
  transport: Transport,
  navigationRef: NavigationRef,
): () => void {
  let prevState: NavState | null = null

  const sendNavState = () => {
    try {
      const state = navigationRef.getRootState?.() as NavState | undefined
      const currentRoute = getCurrentRouteName(state)
      const action = inferAction(prevState, state)

      // Skip "State Update" — only send actual navigation changes
      if (action === 'State Update') {
        prevState = state ?? null
        return
      }

      transport.send({
        type: 'nav_state',
        payload: {
          state,
          currentRoute,
          action,
          timestamp: new Date().toISOString(),
        },
      })

      prevState = state ? JSON.parse(JSON.stringify(state)) : null
    } catch {
      // Ignore navigation state read errors
    }
  }

  // Send initial state
  sendNavState()

  // Listen for state changes
  const unsubscribe = navigationRef.addListener?.('state', sendNavState)

  return () => {
    unsubscribe?.()
  }
}
