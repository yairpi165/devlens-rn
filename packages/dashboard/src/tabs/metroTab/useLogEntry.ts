import { useMemo } from 'react'

import { getLevelLabelSx, getLogEntrySx, getTimestampSx, levelColor } from './utils'

const TIME_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = { hour12: false }

/**
 *
 */
export const useLogEntry = (timestamp: string, level: string, args: unknown[]) => {
  const time = new Date(timestamp).toLocaleTimeString('en-US', TIME_FORMAT_OPTIONS)
  const hasObjectArgs = args.some((a) => typeof a === 'object' && a !== null)

  const entrySx = useMemo(() => getLogEntrySx(level, hasObjectArgs), [level, hasObjectArgs])
  const timestampSx = useMemo(() => getTimestampSx(hasObjectArgs), [hasObjectArgs])
  const labelSx = useMemo(() => getLevelLabelSx(level, hasObjectArgs), [level, hasObjectArgs])
  const color = levelColor(level)

  return { time, entrySx, timestampSx, labelSx, color }
}
