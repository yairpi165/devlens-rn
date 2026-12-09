import { useCallback, useMemo } from 'react'

import { MONO_FONT } from '../../constants'

import { ROUTE_NAME_FONT_SIZE } from './constants'
import type { RouteStackItemProps } from './types'
import { TIME_FORMAT_OPTIONS } from './utils'

const getNavigateIconSx = (isFirst: boolean) => ({
  fontSize: 16,
  color: isFirst ? 'primary.main' : 'text.disabled',
})

const getPrimaryTextSx = (isFirst: boolean) => ({
  fontFamily: MONO_FONT,
  fontSize: ROUTE_NAME_FONT_SIZE,
  color: isFirst ? 'primary.main' : 'text.secondary',
  fontWeight: isFirst ? 600 : 400,
})

/**
 *
 */
export const useRouteStackItem = ({ entry, isFirst, onRouteClick }: RouteStackItemProps) => {
  const time = new Date(entry.timestamp).toLocaleTimeString('en-US', TIME_FORMAT_OPTIONS)
  const handleClick = useCallback(() => onRouteClick(entry.to), [onRouteClick, entry.to])

  const navigateIconSx = useMemo(() => getNavigateIconSx(isFirst), [isFirst])
  const primaryTextSx = useMemo(() => getPrimaryTextSx(isFirst), [isFirst])
  const primaryTypographyProps = useMemo(
    () => ({ variant: 'body2' as const, sx: primaryTextSx }),
    [primaryTextSx],
  )

  return { time, handleClick, navigateIconSx, primaryTypographyProps }
}
