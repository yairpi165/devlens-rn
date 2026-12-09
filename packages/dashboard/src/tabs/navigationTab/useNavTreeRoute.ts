import { useCallback, useMemo } from 'react'

import {
  COLOR_PRIMARY,
  COLOR_PRIMARY_BG_LIGHT,
  COLOR_PRIMARY_BG_MEDIUM,
  COLOR_PRIMARY_BG_STRONG,
  MONO_FONT,
} from '../../constants'

import type { NavTreeRouteProps } from './types'

// ── Styles ──────────────────────────────────────────────────────────

const DOT_FONT_SIZE = 6
const ACTIVE_CHIP_HEIGHT = 16
const ROUTE_NAME_FONT_SIZE = '0.8rem'
const ACTIVE_CHIP_FONT_SIZE = '0.55rem'

const getRowSx = (isActive: boolean) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  py: 0.5,
  px: 0.5,
  borderRadius: 1,
  bgcolor: isActive ? COLOR_PRIMARY_BG_LIGHT : 'transparent',
})

const nameButtonSx = {
  borderRadius: 0.5,
  px: 0.5,
  py: 0.25,
  '&:hover': { bgcolor: COLOR_PRIMARY_BG_MEDIUM },
}

const getNameTextSx = (isActive: boolean) => ({
  fontFamily: MONO_FONT,
  fontSize: ROUTE_NAME_FONT_SIZE,
  fontWeight: isActive ? 600 : 400,
  color: isActive ? 'primary.main' : 'text.secondary',
})

const activeChipSx = {
  height: ACTIVE_CHIP_HEIGHT,
  fontSize: ACTIVE_CHIP_FONT_SIZE,
  fontWeight: 700,
  bgcolor: COLOR_PRIMARY_BG_STRONG,
  color: COLOR_PRIMARY,
}

// ── Hook ────────────────────────────────────────────────────────────

/**
 *
 */
export const useNavTreeRoute = ({ route, isActive, onRouteClick }: NavTreeRouteProps) => {
  const hasNestedState = route.state && route.state.routes && route.state.routes.length > 0
  const hasParams = route.params && Object.keys(route.params).length > 0

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      onRouteClick?.(route.name)
    },
    [onRouteClick, route.name],
  )

  const rowSx = useMemo(() => getRowSx(isActive), [isActive])
  const textSx = useMemo(() => getNameTextSx(isActive), [isActive])
  const dotColor = isActive ? COLOR_PRIMARY : 'transparent'
  const dotSx = useMemo(() => ({ fontSize: DOT_FONT_SIZE, color: dotColor }), [dotColor])

  return {
    hasNestedState,
    hasParams,
    handleClick,
    rowSx,
    textSx,
    dotSx,
    nameButtonSx,
    activeChipSx,
  }
}
