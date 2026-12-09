import { createAnalyticsTracker } from './plugins/analyticsPlugin'
import { installConsolePlugin } from './plugins/consolePlugin'
import { installMMKVPlugin } from './plugins/mmkvPlugin'
import { installNavigationPlugin } from './plugins/navigationPlugin'
import { installNetworkPlugin } from './plugins/networkPlugin'
import { createReduxEnhancer } from './plugins/reduxPlugin'
import { createSagaMonitor } from './plugins/sagaPlugin'
import { DEFAULT_PORT } from './constants'
import { Transport } from './transport'
import type { ConnectOptions, DevToolsConfig, DevToolsInstance, NavigationRef } from './types'

function transportTargetDiffers(
  existing: Transport,
  options: { port?: number; host?: string },
): boolean {
  const optionsPort = options.port ?? DEFAULT_PORT
  if (existing.port !== optionsPort) return true
  if (options.host !== undefined && existing.host !== options.host) return true
  return false
}

let instance: DevToolsInstance | null = null
let earlyTransport: Transport | null = null
let earlyCleanups: Array<() => void> = []

/**
 * Early initialization — call as early as possible in the app lifecycle.
 * Patches console and network immediately so no logs are missed.
 * Returns a transport that will be reused by connectDevTools().
 */
export function initDevTools(options: DevToolsConfig = {}): void {
  if (typeof __DEV__ !== 'undefined' && !__DEV__) return
  if (earlyTransport || instance) return

  earlyTransport = new Transport(options.port, options.host)

  earlyCleanups.push(installConsolePlugin(earlyTransport))
  earlyCleanups.push(installNetworkPlugin(earlyTransport))
}

/**
 * Full initialization — call during store setup.
 * If initDevTools() was called earlier, reuses the same transport.
 * Otherwise creates a new one (backwards compatible).
 */
export function connectDevTools(options: ConnectOptions = {}): DevToolsInstance {
  if (typeof __DEV__ !== 'undefined' && !__DEV__) {
    // Return a no-op instance in production
    return {
      enhancer: ((cs: unknown) => cs) as DevToolsInstance['enhancer'],
      sagaMonitor: {} as DevToolsInstance['sagaMonitor'],
      trackNavigation: () => {},
      disconnect: () => {},
      wrapAnalytics: (fn) => fn,
    }
  }
  if (instance) return instance

  // Reuse early transport when its target matches; otherwise tear it down
  // and create a new one with the options passed to connectDevTools.
  if (earlyTransport && transportTargetDiffers(earlyTransport, options)) {
    earlyCleanups.forEach((fn) => fn())
    earlyCleanups = []
    earlyTransport.destroy()
    earlyTransport = null
  }

  const transport = earlyTransport ?? new Transport(options.port, options.host)
  const wasEarlyInit = earlyTransport !== null

  const enhancer = createReduxEnhancer(transport)
  const sagaMonitor = createSagaMonitor(transport)

  // Install global interceptors (only if not already installed in early init)
  if (!wasEarlyInit) {
    earlyCleanups.push(installNetworkPlugin(transport))
    earlyCleanups.push(installConsolePlugin(transport))
  }

  // Install MMKV snapshot support
  installMMKVPlugin(transport, () => ({
    state: options.getState?.() ?? {},
    stateKeys: options.getStateKeys?.() ?? [],
    mmkvPlain: options.mmkvPlain,
    mmkvEncrypted: options.mmkvEncrypted,
  }))

  const wrapAnalytics = createAnalyticsTracker(transport)

  let uninstallNav: (() => void) | null = null

  instance = {
    enhancer,
    sagaMonitor,

    trackNavigation(navigationRef: NavigationRef) {
      uninstallNav?.()
      uninstallNav = installNavigationPlugin(transport, navigationRef)
    },

    disconnect() {
      earlyCleanups.forEach((fn) => fn())
      earlyCleanups = []
      uninstallNav?.()
      transport.destroy()
      instance = null
      earlyTransport = null
    },

    wrapAnalytics,
  }

  return instance
}

export type {
  ConnectOptions,
  DevToolsConfig,
  DevToolsInstance,
  MMKVInstance,
  NavigationRef,
} from './types'
