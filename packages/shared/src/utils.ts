import { ANSI_RE } from './constants.js'

/**
 *
 */
export function stripAnsi(str: string): string {
  return str.replace(ANSI_RE, '')
}
