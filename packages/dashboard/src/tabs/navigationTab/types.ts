// ── Navigation domain types ──────────────────────────────────────────

export type NavType = 'stack' | 'tab' | 'drawer' | string

export type NavRoute = {
  key?: string
  name: string
  params?: Record<string, unknown>
  state?: NavStateObj
}

export type NavStateObj = {
  type?: string
  index?: number
  routes?: NavRoute[]
  routeNames?: string[]
  stale?: boolean
}

export type ActionColors = Record<string, string>

// ── Component props ──────────────────────────────────────────────────

export type NavTreeNodeProps = {
  state: NavStateObj
  depth?: number
  onRouteClick?: (routeName: string) => void
}

export type NavTreeRouteProps = {
  route: NonNullable<NavStateObj['routes']>[number]
  isActive: boolean
  onRouteClick?: (routeName: string) => void
}

export type RouteParamsProps = {
  params: Record<string, unknown>
}

export type TransitionItemProps = {
  from: string | null
  to: string
  action: string
  timestamp: string
  isLatest?: boolean
  onClick?: (route: string) => void
}

export type RouteStackItemProps = {
  entry: { to: string; timestamp: string }
  isFirst: boolean
  onRouteClick: (routeName: string) => void
}

export type NavTypeConfig = {
  icon: React.ReactElement
  color: string
  label: string
}
