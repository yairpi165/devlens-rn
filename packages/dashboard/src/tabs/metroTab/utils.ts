import React from 'react'

import type { SxProps, Theme } from '@mui/material/styles'
import { stripAnsi } from 'rn-devlens-shared'

import {
  COLOR_BOOL,
  COLOR_DEFAULT_TEXT,
  COLOR_ERROR,
  COLOR_ERROR_BG,
  COLOR_INFO,
  COLOR_MUTED,
  COLOR_NUMBER,
  COLOR_PRIMARY,
  COLOR_SUCCESS,
  COLOR_WARNING,
  COLOR_WARNING_BG,
  FONT_SIZE_XXS,
} from '../../constants'

// ── Level helpers ───────────────────────────────────────────────────

/**
 *
 */
export function levelColor(level: string): string {
  switch (level) {
    case 'error':
      return COLOR_ERROR
    case 'warn':
    case 'warning':
      return COLOR_WARNING
    case 'info':
      return COLOR_INFO
    case 'debug':
      return COLOR_MUTED
    default:
      return COLOR_DEFAULT_TEXT
  }
}

/**
 *
 */
export function levelBgColor(level: string): string {
  switch (level) {
    case 'error':
      return COLOR_ERROR_BG
    case 'warn':
    case 'warning':
      return COLOR_WARNING_BG
    default:
      return 'transparent'
  }
}

export { stripAnsi }

// ── Type guards ─────────────────────────────────────────────────────

/**
 *
 */
export function isErrorLike(
  value: unknown,
): value is { message: string; stack?: string; name?: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'message' in value &&
    typeof (value as { message: unknown }).message === 'string'
  )
}

// ── JSON formatting ─────────────────────────────────────────────────

/**
 *
 */
export function formatJson(obj: unknown): string {
  try {
    const json = JSON.stringify(obj, null, 2)
    return json.length > 500 ? JSON.stringify(obj, null, 1) : json
  } catch {
    return String(obj)
  }
}

/**
 *
 */
export function syntaxHighlight(json: string): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  const regex =
    /("(?:\\.|[^"\\])*")\s*:|("(?:\\.|[^"\\])*")|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(\btrue\b|\bfalse\b)|(\bnull\b)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = regex.exec(json)) !== null) {
    if (match.index > lastIndex) {
      parts.push(json.slice(lastIndex, match.index))
    }
    if (match[1]) {
      parts.push(
        React.createElement(
          'span',
          { key: match.index, style: { color: COLOR_PRIMARY } },
          match[1],
        ),
      )
      parts.push(': ')
      lastIndex = match.index + match[0].length
      continue
    }
    if (match[2]) {
      parts.push(
        React.createElement(
          'span',
          { key: match.index, style: { color: COLOR_SUCCESS } },
          match[2],
        ),
      )
    } else if (match[3]) {
      parts.push(
        React.createElement('span', { key: match.index, style: { color: COLOR_NUMBER } }, match[3]),
      )
    } else if (match[4]) {
      parts.push(
        React.createElement('span', { key: match.index, style: { color: COLOR_BOOL } }, match[4]),
      )
    } else if (match[5]) {
      parts.push(
        React.createElement('span', { key: match.index, style: { color: COLOR_MUTED } }, match[5]),
      )
    }
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < json.length) {
    parts.push(json.slice(lastIndex))
  }
  return parts
}

// ── Per-entry sx builders ───────────────────────────────────────────

/**
 *
 */
export function getLogEntrySx(level: string, hasObjectArgs: boolean): SxProps<Theme> {
  return {
    px: 2,
    py: 0.375,
    borderBottom: '1px solid',
    borderColor: 'rgba(46, 49, 72, 0.5)',
    bgcolor: levelBgColor(level),
    display: 'flex',
    alignItems: hasObjectArgs ? 'flex-start' : 'baseline',
    gap: 1.5,
    '&:hover': { bgcolor: 'action.hover' },
  }
}

/**
 *
 */
export function getTimestampSx(hasObjectArgs: boolean): SxProps<Theme> {
  return {
    fontSize: FONT_SIZE_XXS,
    color: 'text.disabled',
    flexShrink: 0,
    fontVariantNumeric: 'tabular-nums',
    fontFamily: 'inherit',
    pt: hasObjectArgs ? 0.25 : 0,
  }
}

/**
 *
 */
export function getLevelLabelSx(level: string, hasObjectArgs: boolean): SxProps<Theme> {
  return {
    fontSize: FONT_SIZE_XXS,
    fontWeight: 700,
    textTransform: 'uppercase',
    width: 40,
    flexShrink: 0,
    color: levelColor(level),
    fontFamily: 'inherit',
    pt: hasObjectArgs ? 0.25 : 0,
  }
}
