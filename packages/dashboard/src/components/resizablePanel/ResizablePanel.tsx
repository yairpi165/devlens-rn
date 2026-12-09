import React from 'react'

import Box from '@mui/material/Box'

import { DEFAULT_MAX_WIDTH, DEFAULT_MIN_WIDTH } from './constants'
import type { ResizablePanelProps } from './types'
import { useResizablePanel } from './useResizablePanel'

/**
 *
 */
export const ResizablePanel: React.FC<ResizablePanelProps> = ({
  defaultWidth,
  minWidth = DEFAULT_MIN_WIDTH,
  maxWidth = DEFAULT_MAX_WIDTH,
  side = 'left',
  children,
}) => {
  const { handleMouseDown, containerSx, contentSx, handleSx, indicatorSx } = useResizablePanel({
    defaultWidth,
    minWidth,
    maxWidth,
    side,
  })

  return (
    <Box sx={containerSx}>
      <Box sx={contentSx}>{children}</Box>
      <Box onMouseDown={handleMouseDown} sx={handleSx}>
        <Box sx={indicatorSx} />
      </Box>
    </Box>
  )
}
