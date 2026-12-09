import {
  COLOR_ERROR,
  COLOR_MUTED,
  COLOR_NUMBER,
  COLOR_PRIMARY,
  COLOR_SUCCESS,
} from '../../constants'

import type { ActionColors, NavStateObj } from './types'

// ── Action color helpers ────────────────────────────────────────────

const ACTION_COLORS: ActionColors = {
  Push: COLOR_PRIMARY,
  Navigate: COLOR_PRIMARY,
  'Go Back': COLOR_NUMBER,
  'Switch Tab': COLOR_SUCCESS,
  Reset: COLOR_ERROR,
  Initial: COLOR_MUTED,
  'State Update': COLOR_MUTED,
}

/**
 *
 */
export function getActionColor(action: string): string {
  return ACTION_COLORS[action] ?? (action.startsWith('Pop') ? COLOR_NUMBER : COLOR_PRIMARY)
}

// ── Type guard ──────────────────────────────────────────────────────

/**
 *
 */
export function isNavStateObj(value: unknown): value is NavStateObj {
  return typeof value === 'object' && value !== null && 'routes' in value
}

// ── Time formatting ─────────────────────────────────────────────────

export const TIME_FORMAT_OPTIONS: Intl.DateTimeFormatOptions = { hour12: false }
