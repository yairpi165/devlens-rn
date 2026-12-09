import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { HANDLE_OFFSET, HANDLE_WIDTH, INDICATOR_WIDTH } from './constants'

/**
 *
 */
export const useResizablePanel = ({
  defaultWidth,
  minWidth,
  maxWidth,
  side,
}: {
  defaultWidth: number
  minWidth: number
  maxWidth: number
  side: 'left' | 'right'
}) => {
  const [width, setWidth] = useState(defaultWidth)
  const dragging = useRef(false)
  const startX = useRef(0)
  const startWidth = useRef(0)

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      dragging.current = true
      startX.current = e.clientX
      startWidth.current = width
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
    },
    [width],
  )

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragging.current) return
      const delta = e.clientX - startX.current
      const directedDelta = side === 'left' ? delta : -delta
      const newWidth = Math.min(maxWidth, Math.max(minWidth, startWidth.current + directedDelta))
      setWidth(newWidth)
    }

    const handleMouseUp = () => {
      if (!dragging.current) return
      dragging.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [minWidth, maxWidth, side])

  const containerSx = useMemo(
    () => ({ display: 'flex', flexShrink: 0, position: 'relative' as const, width }),
    [width],
  )

  const contentSx = useMemo(
    () => ({
      display: 'flex',
      flexDirection: 'column' as const,
      width: '100%',
      ...(side === 'left' ? { borderRight: 1 } : { borderLeft: 1 }),
      borderColor: 'divider',
      overflow: 'hidden',
    }),
    [side],
  )

  const handleSx = useMemo(
    () => ({
      position: 'absolute' as const,
      ...(side === 'left' ? { right: -HANDLE_OFFSET } : { left: -HANDLE_OFFSET }),
      top: 0,
      bottom: 0,
      width: HANDLE_WIDTH,
      cursor: 'col-resize',
      zIndex: 10,
      '&:hover': { '& > div': { opacity: 1 } },
    }),
    [side],
  )

  const indicatorSx = useMemo(
    () => ({
      position: 'absolute' as const,
      ...(side === 'left' ? { right: INDICATOR_WIDTH } : { left: INDICATOR_WIDTH }),
      top: 0,
      bottom: 0,
      width: INDICATOR_WIDTH,
      bgcolor: 'primary.main',
      opacity: 0,
      transition: 'opacity 0.15s',
      borderRadius: 1,
    }),
    [side],
  )

  return { width, handleMouseDown, containerSx, contentSx, handleSx, indicatorSx }
}
