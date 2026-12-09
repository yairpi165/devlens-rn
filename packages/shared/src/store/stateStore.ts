import type {
  ActionPayload,
  AnalyticsEventPayload,
  ConsolePayload,
  NavStatePayload,
  NetworkEntry,
  NetworkRequestPayload,
  NetworkResponsePayload,
  SagaEffectPayload,
  SnapshotData,
} from '../types.js'

const MAX_ACTIONS = 500
const MAX_REQUESTS = 200
const MAX_CONSOLE = 500
const MAX_SAGA_EFFECTS = 200
const MAX_ANALYTICS = 500

type Listener = () => void

class StateStore {
  actions: ActionPayload[] = []
  requests: NetworkEntry[] = []
  navState: NavStatePayload | null = null
  consoleEntries: ConsolePayload[] = []
  sagaEffects: SagaEffectPayload[] = []
  analyticsEvents: AnalyticsEventPayload[] = []
  latestSnapshot: SnapshotData | null = null
  currentState: Record<string, unknown> | null = null

  private listeners: Set<Listener> = new Set()

  pushAction(action: ActionPayload): void {
    this.actions.push(action)
    if (this.actions.length > MAX_ACTIONS) {
      this.actions.shift()
    }
    this.notify()
  }

  pushNetworkRequest(req: NetworkRequestPayload): void {
    this.requests.push({ request: req })
    if (this.requests.length > MAX_REQUESTS) {
      this.requests.shift()
    }
    this.notify()
  }

  pushNetworkResponse(res: NetworkResponsePayload): void {
    const entry = this.requests.find((e) => e.request.id === res.id)
    if (entry) {
      entry.response = res
    } else {
      // Response without a matching request — store it anyway
      this.requests.push({
        request: {
          id: res.id,
          method: '?',
          url: '?',
          headers: {},
          timestamp: res.timestamp,
        },
        response: res,
      })
      if (this.requests.length > MAX_REQUESTS) {
        this.requests.shift()
      }
    }
    this.notify()
  }

  setNavState(nav: NavStatePayload): void {
    this.navState = nav
    this.notify()
  }

  pushConsole(entry: ConsolePayload): void {
    this.consoleEntries.push(entry)
    if (this.consoleEntries.length > MAX_CONSOLE) {
      this.consoleEntries.shift()
    }
    this.notify()
  }

  pushAnalyticsEvent(event: AnalyticsEventPayload): void {
    this.analyticsEvents.push(event)
    if (this.analyticsEvents.length > MAX_ANALYTICS) {
      this.analyticsEvents.shift()
    }
    this.notify()
  }

  pushSagaEffect(effect: SagaEffectPayload): void {
    this.sagaEffects.push(effect)
    if (this.sagaEffects.length > MAX_SAGA_EFFECTS) {
      this.sagaEffects.shift()
    }
    this.notify()
  }

  setCurrentState(state: Record<string, unknown>): void {
    this.currentState = state
    this.notify()
  }

  setSnapshot(snapshot: SnapshotData): void {
    this.latestSnapshot = snapshot
    this.notify()
  }

  clearConsole(): void {
    this.consoleEntries = []
    this.notify()
  }

  clear(): void {
    this.actions = []
    this.requests = []
    this.navState = null
    this.consoleEntries = []
    this.sagaEffects = []
    this.analyticsEvents = []
    this.latestSnapshot = null
    this.currentState = null
    this.notify()
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener()
      } catch {
        // Ignore listener errors
      }
    }
  }
}

export const stateStore = new StateStore()
