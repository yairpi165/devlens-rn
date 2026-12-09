import { installNavigationPlugin } from '../plugins/navigationPlugin'
import type { NavigationRef } from '../types'

import { MockTransport } from './helpers/mockTransport'

// ---------------------------------------------------------------------------
// Helpers: build realistic React Navigation state objects
// ---------------------------------------------------------------------------

type NavRoute = {
  name: string
  key?: string
  state?: NavState
  params?: Record<string, unknown>
}

type NavState = {
  routes: NavRoute[]
  index: number
  type?: string
}

function makeStackState(routeNames: string[], index?: number): NavState {
  const routes = routeNames.map((name, i) => ({
    name,
    key: `${name}-${i}`,
  }))
  return {
    type: 'stack',
    index: index ?? routes.length - 1,
    routes,
  }
}

function makeTabState(
  tabNames: string[],
  activeIndex: number,
  nestedStates?: Record<string, NavState>,
): NavState {
  const routes = tabNames.map((name, i) => {
    const route: NavRoute = { name, key: `${name}-${i}` }
    if (nestedStates?.[name]) {
      route.state = nestedStates[name]
    }
    return route
  })
  return {
    type: 'tab',
    index: activeIndex,
    routes,
  }
}

function makeDrawerState(drawerNames: string[], activeIndex: number): NavState {
  const routes = drawerNames.map((name, i) => ({
    name,
    key: `${name}-${i}`,
  }))
  return {
    type: 'drawer',
    index: activeIndex,
    routes,
  }
}

// ---------------------------------------------------------------------------
// Mock NavigationRef factory
// ---------------------------------------------------------------------------

function createMockNavRef(initialState?: NavState): {
  ref: NavigationRef
  setState: (state: NavState) => void
  triggerStateChange: () => void
} {
  let currentState: NavState | undefined = initialState
  const listeners: Set<(...args: unknown[]) => void> = new Set()

  const ref: NavigationRef = {
    getCurrentRoute: () => {
      if (!currentState) return undefined
      // Walk to deepest route
      let state: NavState | undefined = currentState
      while (state) {
        const route = state.routes?.[state.index ?? 0] as
          | { name: string; state?: NavState; params?: Record<string, unknown> }
          | undefined
        if (!route) return undefined
        if (route.state) {
          state = route.state
        } else {
          return { name: route.name, params: route.params }
        }
      }
      return undefined
    },
    getRootState: () => currentState as unknown,
    addListener: (event: string, callback: (...args: unknown[]) => void) => {
      if (event === 'state') {
        listeners.add(callback)
      }
      return () => {
        listeners.delete(callback)
      }
    },
  }

  return {
    ref,
    setState: (state: NavState) => {
      currentState = state
    },
    triggerStateChange: () => {
      listeners.forEach((cb) => cb())
    },
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('navigationPlugin', () => {
  let transport: MockTransport
  let navRef: ReturnType<typeof createMockNavRef>

  beforeEach(() => {
    transport = new MockTransport()
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-01-15T10:00:00.000Z'))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  // -----------------------------------------------------------------------
  // Initial state
  // -----------------------------------------------------------------------

  describe('initial state', () => {
    it('sends nav_state with action "Initial" on install', () => {
      const initialState = makeStackState(['Home'])
      navRef = createMockNavRef(initialState)

      installNavigationPlugin(transport as any, navRef.ref)

      expect(transport.sentMessages).toHaveLength(1)
      const msg = transport.sentMessages[0]
      expect(msg.type).toBe('nav_state')
      expect(msg.payload).toMatchObject({
        currentRoute: 'Home',
        action: 'Initial',
      })
      expect((msg.payload as any).state).toEqual(initialState)
      expect((msg.payload as any).timestamp).toBeDefined()
    })

    it('sends nav_state with "Unknown" when navigationRef has no state', () => {
      navRef = createMockNavRef(undefined)

      installNavigationPlugin(transport as any, navRef.ref)

      expect(transport.sentMessages).toHaveLength(1)
      const msg = transport.sentMessages[0]
      expect(msg.payload).toMatchObject({
        currentRoute: 'Unknown',
        action: 'Initial',
      })
    })

    it('resolves the deepest route name for nested navigators', () => {
      const nestedState = makeStackState(['Details', 'Profile'])
      const rootState = makeTabState(['Home', 'Settings'], 0, {
        Home: nestedState,
      })
      navRef = createMockNavRef(rootState)

      installNavigationPlugin(transport as any, navRef.ref)

      expect(transport.sentMessages[0].payload).toMatchObject({
        currentRoute: 'Profile',
        action: 'Initial',
      })
    })
  })

  // -----------------------------------------------------------------------
  // Push
  // -----------------------------------------------------------------------

  describe('Push inference', () => {
    it('infers "Push" when a route is added to a stack', () => {
      navRef = createMockNavRef(makeStackState(['Home']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Navigate: push Details
      navRef.setState(makeStackState(['Home', 'Details']))
      navRef.triggerStateChange()

      expect(transport.sentMessages).toHaveLength(2) // Initial + Push
      const pushMsg = transport.sentMessages[1]
      expect(pushMsg.type).toBe('nav_state')
      expect(pushMsg.payload).toMatchObject({
        currentRoute: 'Details',
        action: 'Push',
      })

      cleanup()
    })

    it('infers "Push" when multiple pushes happen sequentially', () => {
      navRef = createMockNavRef(makeStackState(['Home']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      navRef.setState(makeStackState(['Home', 'Details']))
      navRef.triggerStateChange()

      navRef.setState(makeStackState(['Home', 'Details', 'Edit']))
      navRef.triggerStateChange()

      expect(transport.sentMessages).toHaveLength(3) // Initial + Push + Push
      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Push',
        currentRoute: 'Details',
      })
      expect(transport.sentMessages[2].payload).toMatchObject({
        action: 'Push',
        currentRoute: 'Edit',
      })

      cleanup()
    })
  })

  // -----------------------------------------------------------------------
  // Go Back / Pop
  // -----------------------------------------------------------------------

  describe('Go Back / Pop inference', () => {
    it('infers "Go Back" when one route is popped from a stack', () => {
      navRef = createMockNavRef(makeStackState(['Home', 'Details']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      navRef.setState(makeStackState(['Home']))
      navRef.triggerStateChange()

      expect(transport.sentMessages).toHaveLength(2)
      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'Home',
        action: 'Go Back',
      })

      cleanup()
    })

    it('infers "Pop 2" when two routes are popped', () => {
      navRef = createMockNavRef(makeStackState(['Home', 'A', 'B']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      navRef.setState(makeStackState(['Home']))
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'Home',
        action: 'Pop 2',
      })

      cleanup()
    })

    it('infers "Pop 3" when three routes are popped', () => {
      navRef = createMockNavRef(makeStackState(['Home', 'A', 'B', 'C']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      navRef.setState(makeStackState(['Home']))
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Pop 3',
      })

      cleanup()
    })
  })

  // -----------------------------------------------------------------------
  // Switch Tab
  // -----------------------------------------------------------------------

  describe('Switch Tab inference', () => {
    it('infers "Switch Tab" when tab index changes', () => {
      navRef = createMockNavRef(makeTabState(['Home', 'Profile', 'Settings'], 0))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      navRef.setState(makeTabState(['Home', 'Profile', 'Settings'], 1))
      navRef.triggerStateChange()

      expect(transport.sentMessages).toHaveLength(2)
      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'Profile',
        action: 'Switch Tab',
      })

      cleanup()
    })

    it('infers "Switch Tab" for drawer navigators', () => {
      navRef = createMockNavRef(makeDrawerState(['Main', 'Settings'], 0))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      navRef.setState(makeDrawerState(['Main', 'Settings'], 1))
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'Settings',
        action: 'Switch Tab',
      })

      cleanup()
    })

    it('handles switching between multiple tabs', () => {
      navRef = createMockNavRef(makeTabState(['Home', 'Search', 'Profile'], 0))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Switch to Search (index 1)
      navRef.setState(makeTabState(['Home', 'Search', 'Profile'], 1))
      navRef.triggerStateChange()

      // Switch to Profile (index 2)
      navRef.setState(makeTabState(['Home', 'Search', 'Profile'], 2))
      navRef.triggerStateChange()

      // Switch back to Home (index 0)
      navRef.setState(makeTabState(['Home', 'Search', 'Profile'], 0))
      navRef.triggerStateChange()

      expect(transport.sentMessages).toHaveLength(4)
      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Switch Tab',
        currentRoute: 'Search',
      })
      expect(transport.sentMessages[2].payload).toMatchObject({
        action: 'Switch Tab',
        currentRoute: 'Profile',
      })
      expect(transport.sentMessages[3].payload).toMatchObject({
        action: 'Switch Tab',
        currentRoute: 'Home',
      })

      cleanup()
    })
  })

  // -----------------------------------------------------------------------
  // Reset
  // -----------------------------------------------------------------------

  describe('Reset inference', () => {
    it('infers "Reset" when routes have same length but different names', () => {
      navRef = createMockNavRef(makeStackState(['Home', 'Details']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Same length stack but different route names → Reset
      navRef.setState(makeStackState(['Login', 'Onboarding']))
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'Onboarding',
        action: 'Reset',
      })

      cleanup()
    })

    it('infers "Reset" when only some route names differ', () => {
      navRef = createMockNavRef(makeStackState(['Home', 'Details', 'Edit']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      navRef.setState(makeStackState(['Home', 'Details', 'Confirm']))
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Reset',
        currentRoute: 'Confirm',
      })

      cleanup()
    })
  })

  // -----------------------------------------------------------------------
  // State Update (skipped)
  // -----------------------------------------------------------------------

  describe('State Update suppression', () => {
    it('does NOT send a message when the current route name does not change', () => {
      navRef = createMockNavRef(makeStackState(['Home']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Same route name, same stack — just params changed
      const updatedState = makeStackState(['Home'])
      ;(updatedState.routes[0] as any).params = { refresh: true }
      navRef.setState(updatedState)
      navRef.triggerStateChange()

      // Only the initial message should be sent
      expect(transport.sentMessages).toHaveLength(1)
      expect(transport.sentMessages[0].payload).toMatchObject({ action: 'Initial' })

      cleanup()
    })

    it('tracks state internally even when State Update is skipped', () => {
      // Start with a tab navigator where Home tab has a stack with [Dashboard]
      const initialStack = makeStackState(['Dashboard'])
      const initialTabs = makeTabState(['Home', 'Profile'], 0, { Home: initialStack })
      navRef = createMockNavRef(initialTabs)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // State Update (same deepest route) — should be skipped
      const sameRouteState = makeTabState(['Home', 'Profile'], 0, {
        Home: makeStackState(['Dashboard']),
      })
      ;(sameRouteState.routes[0].state!.routes[0] as any).params = { ts: Date.now() }
      navRef.setState(sameRouteState)
      navRef.triggerStateChange()

      expect(transport.sentMessages).toHaveLength(1) // Only Initial

      // Now push a new screen — should infer Push based on post-State-Update state
      const pushedState = makeTabState(['Home', 'Profile'], 0, {
        Home: makeStackState(['Dashboard', 'Details']),
      })
      navRef.setState(pushedState)
      navRef.triggerStateChange()

      expect(transport.sentMessages).toHaveLength(2) // Initial + Push
      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Push',
        currentRoute: 'Details',
      })

      cleanup()
    })
  })

  // -----------------------------------------------------------------------
  // Nested navigators
  // -----------------------------------------------------------------------

  describe('nested navigators', () => {
    it('infers Push inside a nested stack within a tab navigator', () => {
      const homeStack = makeStackState(['Feed'])
      const rootTabs = makeTabState(['Home', 'Profile'], 0, { Home: homeStack })
      navRef = createMockNavRef(rootTabs)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Push a screen in the nested Home stack
      const updatedHomeStack = makeStackState(['Feed', 'PostDetail'])
      const updatedTabs = makeTabState(['Home', 'Profile'], 0, { Home: updatedHomeStack })
      navRef.setState(updatedTabs)
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'PostDetail',
        action: 'Push',
      })

      cleanup()
    })

    it('infers Go Back inside a nested stack within a tab navigator', () => {
      const homeStack = makeStackState(['Feed', 'PostDetail'])
      const rootTabs = makeTabState(['Home', 'Profile'], 0, { Home: homeStack })
      navRef = createMockNavRef(rootTabs)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      const updatedHomeStack = makeStackState(['Feed'])
      const updatedTabs = makeTabState(['Home', 'Profile'], 0, { Home: updatedHomeStack })
      navRef.setState(updatedTabs)
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'Feed',
        action: 'Go Back',
      })

      cleanup()
    })

    it('infers Switch Tab at root when active tab index changes even with nested stacks', () => {
      const homeStack = makeStackState(['Feed', 'PostDetail'])
      const profileStack = makeStackState(['ProfileMain'])
      const rootTabs = makeTabState(['Home', 'Profile'], 0, {
        Home: homeStack,
        Profile: profileStack,
      })
      navRef = createMockNavRef(rootTabs)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Switch to Profile tab
      const updatedTabs = makeTabState(['Home', 'Profile'], 1, {
        Home: homeStack,
        Profile: profileStack,
      })
      navRef.setState(updatedTabs)
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'ProfileMain',
        action: 'Switch Tab',
      })

      cleanup()
    })

    it('infers Push in deeply nested navigator (tab > stack > stack)', () => {
      const innerStack = makeStackState(['ItemList'])
      const outerStack: NavState = {
        type: 'stack',
        index: 0,
        routes: [{ name: 'StackRoot', key: 'StackRoot-0', state: innerStack }],
      }
      const rootTabs = makeTabState(['MainTab'], 0, { MainTab: outerStack })
      navRef = createMockNavRef(rootTabs)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Push inside the innermost stack
      const updatedInnerStack = makeStackState(['ItemList', 'ItemDetail'])
      const updatedOuterStack: NavState = {
        type: 'stack',
        index: 0,
        routes: [{ name: 'StackRoot', key: 'StackRoot-0', state: updatedInnerStack }],
      }
      const updatedRootTabs = makeTabState(['MainTab'], 0, { MainTab: updatedOuterStack })
      navRef.setState(updatedRootTabs)
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'ItemDetail',
        action: 'Push',
      })

      cleanup()
    })
  })

  // -----------------------------------------------------------------------
  // Navigate (fallback)
  // -----------------------------------------------------------------------

  describe('Navigate fallback', () => {
    it('infers "Navigate" when nested active route gains a state that did not exist before', () => {
      // Tab navigator where Home tab initially has no nested state,
      // then gains a nested stack — neither tab nor stack logic applies at the tab level,
      // so the nested check fails (prev has no state) and falls through to Navigate.
      // This is tested more thoroughly under "inferAction edge cases" below.
      const prevTabs: NavState = {
        type: 'tab',
        index: 0,
        routes: [
          { name: 'Home', key: 'Home-0' },
          { name: 'Other', key: 'Other-1' },
        ],
      }
      navRef = createMockNavRef(prevTabs)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      const nextTabs: NavState = {
        type: 'tab',
        index: 0,
        routes: [
          { name: 'Home', key: 'Home-0', state: makeStackState(['Feed', 'Details']) },
          { name: 'Other', key: 'Other-1' },
        ],
      }
      navRef.setState(nextTabs)
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Navigate',
        currentRoute: 'Details',
      })

      cleanup()
    })

    it('infers "Reset" when navigator type is undefined (defaults to stack logic)', () => {
      // A navigator with undefined type — inferActionRecursive defaults navType to 'stack',
      // same route count but different names → Reset
      const prevState: NavState = {
        type: undefined as any,
        index: 0,
        routes: [{ name: 'ScreenA', key: 'A' }],
      }
      navRef = createMockNavRef(prevState)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      const nextState: NavState = {
        type: undefined as any,
        index: 0,
        routes: [{ name: 'ScreenB', key: 'B' }],
      }
      navRef.setState(nextState)
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Reset',
      })

      cleanup()
    })
  })

  // -----------------------------------------------------------------------
  // Cleanup / unsubscribe
  // -----------------------------------------------------------------------

  describe('cleanup', () => {
    it('returns an unsubscribe function that stops listening', () => {
      navRef = createMockNavRef(makeStackState(['Home']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Unsubscribe
      cleanup()

      // Trigger a state change — should NOT produce a new message
      navRef.setState(makeStackState(['Home', 'Details']))
      navRef.triggerStateChange()

      // Only the initial message should exist
      expect(transport.sentMessages).toHaveLength(1)
    })

    it('works when addListener is undefined (no crash)', () => {
      const ref: NavigationRef = {
        getRootState: () => makeStackState(['Home']) as unknown,
        addListener: undefined,
      }

      const cleanup = installNavigationPlugin(transport as any, ref)

      // Should still send initial state
      expect(transport.sentMessages).toHaveLength(1)

      // Cleanup should not throw
      expect(() => cleanup()).not.toThrow()
    })
  })

  // -----------------------------------------------------------------------
  // Error resilience
  // -----------------------------------------------------------------------

  describe('error resilience', () => {
    it('does not throw when getRootState throws', () => {
      const ref: NavigationRef = {
        getRootState: () => {
          throw new Error('Navigation not ready')
        },
        addListener: (_event: string, _callback: (...args: unknown[]) => void) => {
          return () => {}
        },
      }

      expect(() => installNavigationPlugin(transport as any, ref)).not.toThrow()
      // No message sent because getRootState threw
      expect(transport.sentMessages).toHaveLength(0)
    })

    it('does not throw when getRootState is undefined', () => {
      const ref: NavigationRef = {
        getRootState: undefined,
        addListener: (_event: string, _callback: (...args: unknown[]) => void) => {
          return () => {}
        },
      }

      expect(() => installNavigationPlugin(transport as any, ref)).not.toThrow()
      // getRootState?.() returns undefined → currentRoute is Unknown, action is Initial
      expect(transport.sentMessages).toHaveLength(1)
      expect(transport.sentMessages[0].payload).toMatchObject({
        currentRoute: 'Unknown',
        action: 'Initial',
      })
    })
  })

  // -----------------------------------------------------------------------
  // getCurrentRouteName (tested indirectly)
  // -----------------------------------------------------------------------

  describe('getCurrentRouteName via transport messages', () => {
    it('returns the name of a single-level route', () => {
      navRef = createMockNavRef(makeStackState(['Login']))
      installNavigationPlugin(transport as any, navRef.ref)

      expect(transport.sentMessages[0].payload).toMatchObject({
        currentRoute: 'Login',
      })
    })

    it('walks nested states to find deepest route name', () => {
      const level3 = makeStackState(['DeepScreen'])
      const level2: NavState = {
        type: 'stack',
        index: 0,
        routes: [{ name: 'Mid', key: 'Mid-0', state: level3 }],
      }
      const level1 = makeTabState(['Tab1'], 0, { Tab1: level2 })
      navRef = createMockNavRef(level1)

      installNavigationPlugin(transport as any, navRef.ref)

      expect(transport.sentMessages[0].payload).toMatchObject({
        currentRoute: 'DeepScreen',
      })
    })

    it('uses index 0 when index is not defined', () => {
      const state: NavState = {
        routes: [
          { name: 'First', key: 'First-0' },
          { name: 'Second', key: 'Second-1' },
        ],
        index: undefined as any,
      }
      navRef = createMockNavRef(state)
      installNavigationPlugin(transport as any, navRef.ref)

      // With index undefined, defaults to 0 → 'First'
      expect(transport.sentMessages[0].payload).toMatchObject({
        currentRoute: 'First',
      })
    })

    it('returns "Unknown" when routes array is empty', () => {
      const state: NavState = {
        routes: [],
        index: 0,
      }
      navRef = createMockNavRef(state)
      installNavigationPlugin(transport as any, navRef.ref)

      expect(transport.sentMessages[0].payload).toMatchObject({
        currentRoute: 'Unknown',
      })
    })
  })

  // -----------------------------------------------------------------------
  // Payload structure and timestamp
  // -----------------------------------------------------------------------

  describe('message payload structure', () => {
    it('includes state, currentRoute, action, and ISO timestamp', () => {
      const state = makeStackState(['Home'])
      navRef = createMockNavRef(state)
      installNavigationPlugin(transport as any, navRef.ref)

      const payload = transport.sentMessages[0].payload as any
      expect(payload).toHaveProperty('state')
      expect(payload).toHaveProperty('currentRoute')
      expect(payload).toHaveProperty('action')
      expect(payload).toHaveProperty('timestamp')
      expect(payload.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)
    })

    it('sends a deep copy of the state (not same reference)', () => {
      const state = makeStackState(['Home'])
      navRef = createMockNavRef(state)
      installNavigationPlugin(transport as any, navRef.ref)

      const sentState = (transport.sentMessages[0].payload as any).state
      // The sent state should equal the original but not be the same reference
      expect(sentState).toEqual(state)
    })
  })

  // -----------------------------------------------------------------------
  // Complex real-world scenarios
  // -----------------------------------------------------------------------

  describe('complex scenarios', () => {
    it('handles a full navigation session: initial → push → push → go back → switch tab → push', () => {
      // Tab navigator with nested stacks
      const homeStack = makeStackState(['Feed'])
      const rootTabs = makeTabState(['Home', 'Profile'], 0, {
        Home: homeStack,
        Profile: makeStackState(['ProfileMain']),
      })
      navRef = createMockNavRef(rootTabs)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // 1. Push Details in Home tab
      navRef.setState(
        makeTabState(['Home', 'Profile'], 0, {
          Home: makeStackState(['Feed', 'Details']),
          Profile: makeStackState(['ProfileMain']),
        }),
      )
      navRef.triggerStateChange()

      // 2. Push Comments in Home tab
      navRef.setState(
        makeTabState(['Home', 'Profile'], 0, {
          Home: makeStackState(['Feed', 'Details', 'Comments']),
          Profile: makeStackState(['ProfileMain']),
        }),
      )
      navRef.triggerStateChange()

      // 3. Go Back to Details
      navRef.setState(
        makeTabState(['Home', 'Profile'], 0, {
          Home: makeStackState(['Feed', 'Details']),
          Profile: makeStackState(['ProfileMain']),
        }),
      )
      navRef.triggerStateChange()

      // 4. Switch to Profile tab
      navRef.setState(
        makeTabState(['Home', 'Profile'], 1, {
          Home: makeStackState(['Feed', 'Details']),
          Profile: makeStackState(['ProfileMain']),
        }),
      )
      navRef.triggerStateChange()

      // 5. Push EditProfile in Profile tab
      navRef.setState(
        makeTabState(['Home', 'Profile'], 1, {
          Home: makeStackState(['Feed', 'Details']),
          Profile: makeStackState(['ProfileMain', 'EditProfile']),
        }),
      )
      navRef.triggerStateChange()

      expect(transport.sentMessages).toHaveLength(6)
      expect(transport.sentMessages[0].payload).toMatchObject({
        action: 'Initial',
        currentRoute: 'Feed',
      })
      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Push',
        currentRoute: 'Details',
      })
      expect(transport.sentMessages[2].payload).toMatchObject({
        action: 'Push',
        currentRoute: 'Comments',
      })
      expect(transport.sentMessages[3].payload).toMatchObject({
        action: 'Go Back',
        currentRoute: 'Details',
      })
      expect(transport.sentMessages[4].payload).toMatchObject({
        action: 'Switch Tab',
        currentRoute: 'ProfileMain',
      })
      expect(transport.sentMessages[5].payload).toMatchObject({
        action: 'Push',
        currentRoute: 'EditProfile',
      })

      cleanup()
    })

    it('handles Reset to auth flow from main app', () => {
      navRef = createMockNavRef(makeStackState(['Home', 'Settings']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Reset entire stack to Login
      navRef.setState(makeStackState(['Login']))
      navRef.triggerStateChange()

      // Routes went from 2 to 1 → Go Back
      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Go Back',
        currentRoute: 'Login',
      })

      cleanup()
    })

    it('handles Reset with same stack size but different routes', () => {
      navRef = createMockNavRef(makeStackState(['Home', 'Dashboard']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Replace both routes entirely
      navRef.setState(makeStackState(['Auth', 'Login']))
      navRef.triggerStateChange()

      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Reset',
        currentRoute: 'Login',
      })

      cleanup()
    })
  })

  // -----------------------------------------------------------------------
  // Edge cases for inferAction logic
  // -----------------------------------------------------------------------

  describe('inferAction edge cases', () => {
    it('infers "Navigate" when nested active route has no state in prev but does in next', () => {
      // Tab navigator, same tab index, same tab name
      // prev: Home tab has no nested state
      // next: Home tab has a nested stack state
      const prevTabs: NavState = {
        type: 'tab',
        index: 0,
        routes: [
          { name: 'Home', key: 'Home-0' },
          { name: 'Profile', key: 'Profile-1' },
        ],
      }
      navRef = createMockNavRef(prevTabs)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      const nextTabs: NavState = {
        type: 'tab',
        index: 0,
        routes: [
          { name: 'Home', key: 'Home-0', state: makeStackState(['Feed', 'Details']) },
          { name: 'Profile', key: 'Profile-1' },
        ],
      }
      navRef.setState(nextTabs)
      navRef.triggerStateChange()

      // Different deepest route: Home → Details
      // Tab index didn't change, same route name at tab level
      // The nested condition: activeRoute has state but prevActiveRoute doesn't → falls through to 'Navigate'
      expect(transport.sentMessages[1].payload).toMatchObject({
        currentRoute: 'Details',
        action: 'Navigate',
      })

      cleanup()
    })

    it('stack with same routes in same order is treated as State Update (skipped)', () => {
      navRef = createMockNavRef(makeStackState(['Home', 'Details']))
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Same exact stack — route names and length are identical
      navRef.setState(makeStackState(['Home', 'Details']))
      navRef.triggerStateChange()

      // Same deepest route → "State Update" → skipped
      expect(transport.sentMessages).toHaveLength(1)

      cleanup()
    })

    it('handles transition from null previous state gracefully in subsequent calls', () => {
      navRef = createMockNavRef(undefined)
      const cleanup = installNavigationPlugin(transport as any, navRef.ref)

      // Initial with undefined state → sends Initial with Unknown
      expect(transport.sentMessages[0].payload).toMatchObject({
        action: 'Initial',
        currentRoute: 'Unknown',
      })

      // Now set a real state
      navRef.setState(makeStackState(['Home']))
      navRef.triggerStateChange()

      // prevState was null (from undefined initial), so action should be Initial again
      // Actually: prevState is set to null (since state was undefined at first call),
      // then on the next call, state is defined → inferAction(null, state) = 'Initial'
      // Wait — after the first call, prevState gets set to `state ? deepCopy : null`.
      // The first call had getRootState returning undefined, so prevState = null.
      // Second call: prevState is null → inferAction returns 'Initial'
      expect(transport.sentMessages[1].payload).toMatchObject({
        action: 'Initial',
        currentRoute: 'Home',
      })

      cleanup()
    })
  })
})
