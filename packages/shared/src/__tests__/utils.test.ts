import { stripAnsi } from '../utils'

describe('stripAnsi', () => {
  it('removes ANSI escape codes from a string', () => {
    expect(stripAnsi('\x1B[31mred\x1B[0m')).toBe('red')
  })

  it('removes multiple ANSI codes', () => {
    expect(stripAnsi('\x1B[1m\x1B[33mBold Yellow\x1B[0m')).toBe('Bold Yellow')
  })

  it('returns the same string when no ANSI codes are present', () => {
    expect(stripAnsi('hello world')).toBe('hello world')
  })

  it('handles empty strings', () => {
    expect(stripAnsi('')).toBe('')
  })

  it('removes cursor movement codes', () => {
    expect(stripAnsi('\x1B[2Aup two lines')).toBe('up two lines')
  })

  it('removes color reset codes', () => {
    expect(stripAnsi('before\x1B[0mafter')).toBe('beforeafter')
  })

  it('removes SGR (Select Graphic Rendition) sequences', () => {
    expect(stripAnsi('\x1B[38;5;196mExtended color\x1B[0m')).toBe('Extended color')
  })
})
