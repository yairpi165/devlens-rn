import { useCallback, useMemo, useState } from 'react'

import { MAX_PARAM_DISPLAY_LENGTH } from './constants'
import type { RouteParamsProps } from './types'

const truncate = (value: string) =>
  value.length > MAX_PARAM_DISPLAY_LENGTH
    ? value.slice(0, MAX_PARAM_DISPLAY_LENGTH) + '\u2026'
    : value

const formatParamValue = (val: unknown) => {
  const display = typeof val === 'string' ? val : (JSON.stringify(val) ?? 'undefined')
  return truncate(display)
}

/**
 *
 */
export const useRouteParams = ({ params }: RouteParamsProps) => {
  const [showParams, setShowParams] = useState(false)
  const handleChipClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    setShowParams((prev) => !prev)
  }, [])

  const formattedParams = useMemo(
    () => Object.keys(params).map((key) => ({ key, display: formatParamValue(params[key]) })),
    [params],
  )

  const chipLabel = `${formattedParams.length} param${formattedParams.length !== 1 ? 's' : ''}`

  return { showParams, formattedParams, chipLabel, handleChipClick }
}
