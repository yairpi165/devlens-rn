import { useMemo } from 'react'

import type { SxProps, Theme } from '@mui/material/styles'

import { FONT_SIZE_SM } from '../../constants'

import type { LogArgProps } from './types'

const preSx: SxProps<Theme> = {
  m: 0,
  my: 0.25,
  fontSize: FONT_SIZE_SM,
  fontFamily: 'inherit',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  overflowX: 'hidden',
}

const inlineTextSx: SxProps<Theme> = {
  fontSize: FONT_SIZE_SM,
  wordBreak: 'break-word',
  fontFamily: 'inherit',
}

/**
 *
 */
export const useLogArg = ({ color }: Pick<LogArgProps, 'color'>) => {
  const coloredPreSx = useMemo(() => ({ ...preSx, color }), [color])
  const coloredInlineSx = useMemo(() => ({ ...inlineTextSx, color }), [color])

  return { coloredPreSx, coloredInlineSx }
}
