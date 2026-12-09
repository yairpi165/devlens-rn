import React from 'react'

import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'

import {
  COLOR_BOOL,
  COLOR_ERROR,
  COLOR_MUTED,
  COLOR_NUMBER,
  COMPACT_JSON_MAX_LENGTH,
  FONT_SIZE_SM,
  FONT_SIZE_XS,
  FONT_SIZE_XXS,
} from '../../constants'

import type { LogArgProps } from './types'
import { useLogArg } from './useLogArg'
import { formatJson, isErrorLike, stripAnsi, syntaxHighlight } from './utils'

// ── Sx constants ────────────────────────────────────────────────────

const numberSx: SxProps<Theme> = {
  fontSize: FONT_SIZE_SM,
  color: COLOR_NUMBER,
  fontFamily: 'inherit',
}

const boolSx: SxProps<Theme> = {
  fontSize: FONT_SIZE_SM,
  color: COLOR_BOOL,
  fontFamily: 'inherit',
}

const nullSx: SxProps<Theme> = {
  fontSize: FONT_SIZE_SM,
  color: COLOR_MUTED,
  fontFamily: 'inherit',
}

const errorContainerSx: SxProps<Theme> = { display: 'inline' }

const errorMessageSx: SxProps<Theme> = {
  fontSize: FONT_SIZE_SM,
  color: COLOR_ERROR,
  fontWeight: 600,
  fontFamily: 'inherit',
}

const errorStackSx: SxProps<Theme> = {
  m: 0,
  mt: 0.25,
  fontSize: FONT_SIZE_XXS,
  color: COLOR_MUTED,
  fontFamily: 'inherit',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
}

const compactJsonSx: SxProps<Theme> = {
  fontSize: FONT_SIZE_SM,
  fontFamily: 'inherit',
}

const expandedJsonSx: SxProps<Theme> = {
  m: 0,
  my: 0.25,
  fontSize: FONT_SIZE_XS,
  fontFamily: 'inherit',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  lineHeight: 1.4,
}

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const LogArg: React.FC<LogArgProps> = (props) => {
  const { arg } = props
  const { coloredPreSx, coloredInlineSx } = useLogArg(props)

  if (typeof arg === 'string') {
    const clean = stripAnsi(arg)
    const hasNewlines = clean.includes('\n')
    if (hasNewlines) {
      return (
        <Box component="pre" sx={coloredPreSx}>
          {clean}
        </Box>
      )
    }
    return (
      <Typography component="span" sx={coloredInlineSx}>
        {clean}{' '}
      </Typography>
    )
  }

  if (typeof arg === 'number') {
    return (
      <Typography component="span" sx={numberSx}>
        {String(arg)}{' '}
      </Typography>
    )
  }

  if (typeof arg === 'boolean') {
    return (
      <Typography component="span" sx={boolSx}>
        {String(arg)}{' '}
      </Typography>
    )
  }

  if (arg === null || arg === undefined) {
    return (
      <Typography component="span" sx={nullSx}>
        {String(arg)}{' '}
      </Typography>
    )
  }

  if (isErrorLike(arg)) {
    return (
      <Box component="span" sx={errorContainerSx}>
        <Typography component="span" sx={errorMessageSx}>
          {arg.name ?? 'Error'}: {arg.message}
        </Typography>
        {arg.stack && (
          <Box component="pre" sx={errorStackSx}>
            {arg.stack}
          </Box>
        )}
      </Box>
    )
  }

  const json = formatJson(arg)
  const isCompact = json.length < COMPACT_JSON_MAX_LENGTH && !json.includes('\n')

  if (isCompact) {
    return (
      <Typography component="span" sx={compactJsonSx}>
        {syntaxHighlight(json)}{' '}
      </Typography>
    )
  }

  return (
    <Box component="pre" sx={expandedJsonSx}>
      {syntaxHighlight(json)}
    </Box>
  )
}
