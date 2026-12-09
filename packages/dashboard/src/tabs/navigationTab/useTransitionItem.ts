import { useCallback, useMemo } from 'react'

import {
  COLOR_PRIMARY,
  COLOR_PRIMARY_BG_STRONG,
  COLOR_PRIMARY_BG_SUBTLE,
  COLOR_PRIMARY_HOVER,
  FONT_SIZE_SM,
  FONT_SIZE_XXS,
  MONO_FONT,
} from '../../constants'

import {
  ACTION_CHIP_FONT_SIZE,
  ACTION_CHIP_HEIGHT,
  LATEST_CHIP_FONT_SIZE,
  LATEST_CHIP_HEIGHT,
} from './constants'
import type { TransitionItemProps } from './types'
import { getActionColor, TIME_FORMAT_OPTIONS } from './utils'

// ── Styles ──────────────────────────────────────────────────────────

const getRootSx = (isLatest: boolean) => ({
  px: 1.5,
  py: 1,
  borderBottom: 1,
  borderColor: 'divider',
  bgcolor: isLatest ? COLOR_PRIMARY_BG_SUBTLE : 'transparent',
  cursor: 'pointer',
  '&:hover': { bgcolor: COLOR_PRIMARY_HOVER },
})

const getActionChipSx = (actionColor: string) => ({
  height: ACTION_CHIP_HEIGHT,
  fontSize: ACTION_CHIP_FONT_SIZE,
  fontWeight: 700,
  bgcolor: `${actionColor}18`,
  color: actionColor,
  border: `1px solid ${actionColor}40`,
})

const latestChipSx = {
  height: LATEST_CHIP_HEIGHT,
  fontSize: LATEST_CHIP_FONT_SIZE,
  fontWeight: 700,
  bgcolor: COLOR_PRIMARY_BG_STRONG,
  color: COLOR_PRIMARY,
}

const timeSx = {
  fontVariantNumeric: 'tabular-nums',
  color: 'text.disabled',
  fontSize: FONT_SIZE_XXS,
  fontFamily: MONO_FONT,
}

const fromTextSx = {
  fontFamily: MONO_FONT,
  fontSize: FONT_SIZE_SM,
  color: 'text.secondary',
}

const toTextSx = {
  fontFamily: MONO_FONT,
  fontSize: FONT_SIZE_SM,
  color: 'primary.main',
  fontWeight: 600,
}

// ── Hook ────────────────────────────────────────────────────────────

/**
 *
 */
export const useTransitionItem = ({
  timestamp,
  onClick,
  to,
  isLatest: isLatestProp,
  action,
}: TransitionItemProps) => {
  const time = new Date(timestamp).toLocaleTimeString('en-US', TIME_FORMAT_OPTIONS)
  const actionColor = getActionColor(action)
  const handleClick = useCallback(() => onClick?.(to), [onClick, to])
  const isLatest = isLatestProp ?? false

  const rootSx = useMemo(() => getRootSx(isLatest), [isLatest])
  const actionChipSx = useMemo(() => getActionChipSx(actionColor), [actionColor])

  return {
    time,
    actionColor,
    handleClick,
    isLatest,
    rootSx,
    actionChipSx,
    latestChipSx,
    timeSx,
    fromTextSx,
    toTextSx,
  }
}
