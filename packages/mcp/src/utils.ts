/**
 *
 */
export function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 *
 */
export function tryRegex(pattern: string): RegExp | { error: string } {
  try {
    return new RegExp(pattern, 'i')
  } catch {
    return { error: `Invalid regex pattern: "${pattern}"` }
  }
}
