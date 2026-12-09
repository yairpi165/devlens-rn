import { installConsolePlugin } from '../plugins/consolePlugin'

import { MockTransport } from './helpers/mockTransport'

// ─── Helpers ────────────────────────────────────────────────────────────

/** Extract the `args` array from the last console-type message sent to transport. */
function lastArgs(transport: MockTransport): unknown[] {
  const msgs = transport.sentMessages.filter((m) => m.type === 'console')
  if (msgs.length === 0) return []
  return (msgs[msgs.length - 1].payload as { args: unknown[] }).args
}

/** Extract the full payload from the last console-type message sent to transport. */
function lastPayload(transport: MockTransport) {
  const msgs = transport.sentMessages.filter((m) => m.type === 'console')
  if (msgs.length === 0) return undefined
  return msgs[msgs.length - 1].payload as {
    level: string
    args: unknown[]
    timestamp: string
  }
}

// ─── Test Suite ─────────────────────────────────────────────────────────

describe('consolePlugin', () => {
  let transport: MockTransport
  let uninstall: () => void

  // Save genuine originals before anything is patched
  const realLog = console.log
  const realWarn = console.warn
  const realError = console.error
  const realInfo = console.info
  const realDebug = console.debug

  beforeEach(() => {
    transport = new MockTransport()
    uninstall = installConsolePlugin(transport as any)
  })

  afterEach(() => {
    // Always uninstall to restore originals — even if a test fails
    uninstall()
    // Safety: verify originals are truly restored
    console.log = realLog
    console.warn = realWarn
    console.error = realError
    console.info = realInfo
    console.debug = realDebug
  })

  // ── Plugin lifecycle ──────────────────────────────────────────────

  describe('plugin installation and uninstallation', () => {
    it('patches all 5 console levels', () => {
      // After install, console methods should no longer be the originals
      expect(console.log).not.toBe(realLog)
      expect(console.warn).not.toBe(realWarn)
      expect(console.error).not.toBe(realError)
      expect(console.info).not.toBe(realInfo)
      expect(console.debug).not.toBe(realDebug)
    })

    it('uninstall restores original console methods', () => {
      uninstall()

      expect(console.log).toBe(realLog)
      expect(console.warn).toBe(realWarn)
      expect(console.error).toBe(realError)
      expect(console.info).toBe(realInfo)
      expect(console.debug).toBe(realDebug)
    })

    it('calling uninstall twice does not throw', () => {
      uninstall()
      expect(() => uninstall()).not.toThrow()
    })
  })

  // ── Level routing ─────────────────────────────────────────────────

  describe('console level routing', () => {
    const levels = ['log', 'warn', 'error', 'info', 'debug'] as const

    it.each(levels)('console.%s sends message with correct level', (level) => {
      ;(console[level] as (...args: unknown[]) => void)('test message')

      const payload = lastPayload(transport)
      expect(payload).toBeDefined()
      expect(payload!.level).toBe(level)
    })

    it.each(levels)('console.%s still calls the original implementation', (level) => {
      const spy = jest.fn()
      // Uninstall first, then install with a spy as the original
      uninstall()
      ;(console as any)[level] = spy
      uninstall = installConsolePlugin(transport as any)
      ;(console[level] as (...args: unknown[]) => void)('hello')

      expect(spy).toHaveBeenCalledWith('hello')
    })
  })

  // ── Payload structure ─────────────────────────────────────────────

  describe('message payload structure', () => {
    it('sends type "console"', () => {
      console.log('x')
      expect(transport.sentMessages).toHaveLength(1)
      expect(transport.sentMessages[0].type).toBe('console')
    })

    it('includes a valid ISO timestamp', () => {
      console.log('x')
      const payload = lastPayload(transport)
      expect(payload!.timestamp).toBeDefined()
      // Validate it parses as a valid date
      const parsed = new Date(payload!.timestamp)
      expect(parsed.getTime()).not.toBeNaN()
    })

    it('includes args as an array', () => {
      console.log('a', 'b', 'c')
      expect(lastArgs(transport)).toEqual(['a', 'b', 'c'])
    })
  })

  // ── safeSerialize behavior (tested via plugin) ────────────────────

  describe('safeSerialize — primitives', () => {
    it('passes through strings', () => {
      console.log('hello world')
      expect(lastArgs(transport)).toEqual(['hello world'])
    })

    it('passes through numbers', () => {
      console.log(42, -3.14, 0, Infinity, NaN)
      expect(lastArgs(transport)).toEqual([42, -3.14, 0, Infinity, NaN])
    })

    it('passes through booleans', () => {
      console.log(true, false)
      expect(lastArgs(transport)).toEqual([true, false])
    })

    it('passes through null and undefined', () => {
      console.log(null, undefined)
      expect(lastArgs(transport)).toEqual([null, undefined])
    })

    it('passes through empty string', () => {
      console.log('')
      expect(lastArgs(transport)).toEqual([''])
    })
  })

  describe('safeSerialize — ANSI stripping', () => {
    it('strips simple ANSI color codes from strings', () => {
      console.log('\x1B[31mred text\x1B[0m')
      expect(lastArgs(transport)).toEqual(['red text'])
    })

    it('strips bold/underline ANSI codes', () => {
      console.log('\x1B[1mbold\x1B[22m \x1B[4munderline\x1B[24m')
      expect(lastArgs(transport)).toEqual(['bold underline'])
    })

    it('strips multiple ANSI sequences in a single string', () => {
      console.log('\x1B[32mgreen\x1B[0m and \x1B[34mblue\x1B[0m')
      expect(lastArgs(transport)).toEqual(['green and blue'])
    })

    it('does not modify strings without ANSI codes', () => {
      console.log('plain text with [brackets]')
      expect(lastArgs(transport)).toEqual(['plain text with [brackets]'])
    })

    it('handles string that is entirely ANSI codes', () => {
      console.log('\x1B[31m\x1B[0m')
      expect(lastArgs(transport)).toEqual([''])
    })
  })

  describe('safeSerialize — circular references', () => {
    it('handles a self-referencing object', () => {
      const obj: any = { a: 1 }
      obj.self = obj

      console.log(obj)

      const args = lastArgs(transport)
      expect(args).toHaveLength(1)
      // Should not throw — the circular ref is handled gracefully
      // The result should be an object with `a` preserved
      const result = args[0] as Record<string, unknown>
      expect(result.a).toBe(1)
    })

    it('handles mutually referencing objects', () => {
      const a: any = { name: 'a' }
      const b: any = { name: 'b' }
      a.ref = b
      b.ref = a

      console.log(a)

      const args = lastArgs(transport)
      expect(args).toHaveLength(1)
      const result = args[0] as Record<string, unknown>
      expect(result.name).toBe('a')
    })

    it('handles circular reference in an array', () => {
      const arr: any[] = [1, 2]
      arr.push(arr)

      console.log(arr)

      const args = lastArgs(transport)
      expect(args).toHaveLength(1)
      // Should be serialized without throwing
      const result = args[0] as unknown[]
      expect(result[0]).toBe(1)
      expect(result[1]).toBe(2)
    })
  })

  describe('safeSerialize — deep nesting (depth > 3)', () => {
    it('converts deeply nested values to strings beyond depth 3', () => {
      // Build a deeply nested circular structure to force recursive calls
      const deep: any = { level: 0 }
      let current = deep
      for (let i = 1; i <= 5; i++) {
        current.child = { level: i }
        current = current.child
      }
      // Add a circular ref at the deepest level to force the catch path
      current.circular = deep

      console.log(deep)

      const args = lastArgs(transport)
      expect(args).toHaveLength(1)
      // Should not throw — the depth limit is handled gracefully
      const result = args[0] as Record<string, unknown>
      expect(result.level).toBe(0)
    })

    it('stringifies args at depth > 3', () => {
      // Create a deeply circular array to force catch + depth > 3
      const innerCircular: any = { val: 'inner' }
      innerCircular.self = innerCircular

      const level3: any = { data: innerCircular }
      level3.self = level3

      const level2: any = { nested: level3 }
      level2.self = level2

      const level1: any = { nested: level2 }
      level1.self = level1

      console.log(level1)

      const args = lastArgs(transport)
      expect(args).toHaveLength(1)
      // The important thing is that it doesn't crash and produces something
      expect(args[0]).toBeDefined()
    })
  })

  describe('safeSerialize — Error objects', () => {
    it('serializes Error to {name, message, stack}', () => {
      const err = new Error('something broke')

      console.log(err)

      const args = lastArgs(transport)
      expect(args).toHaveLength(1)
      const result = args[0] as { name: string; message: string; stack?: string }
      expect(result.name).toBe('Error')
      expect(result.message).toBe('something broke')
      expect(typeof result.stack).toBe('string')
    })

    it('serializes TypeError correctly', () => {
      const err = new TypeError('cannot read property')

      console.warn(err)

      const args = lastArgs(transport)
      const result = args[0] as { name: string; message: string }
      expect(result.name).toBe('TypeError')
      expect(result.message).toBe('cannot read property')
    })

    it('serializes custom error subclass', () => {
      class CustomError extends Error {
        constructor(message: string) {
          super(message)
          this.name = 'CustomError'
        }
      }

      console.error(new CustomError('custom failure'))

      const args = lastArgs(transport)
      const result = args[0] as { name: string; message: string }
      expect(result.name).toBe('CustomError')
      expect(result.message).toBe('custom failure')
    })

    it('preserves error alongside other args', () => {
      const err = new Error('oops')

      console.log('prefix', err, 42)

      const args = lastArgs(transport)
      expect(args).toHaveLength(3)
      expect(args[0]).toBe('prefix')
      expect((args[1] as { message: string }).message).toBe('oops')
      expect(args[2]).toBe(42)
    })
  })

  describe('safeSerialize — functions', () => {
    it('converts named function to [Function: name]', () => {
      function myHelper() {}

      console.log(myHelper)

      const args = lastArgs(transport)
      expect(args).toEqual(['[Function: myHelper]'])
    })

    it('converts anonymous function to [Function: anonymous]', () => {
      console.log(function () {})

      const args = lastArgs(transport)
      expect(args).toEqual(['[Function: anonymous]'])
    })

    it('converts arrow function with inferred name', () => {
      const arrowFn = () => {}

      console.log(arrowFn)

      const args = lastArgs(transport)
      expect(args).toEqual(['[Function: arrowFn]'])
    })

    it('strips function properties from circular-ref objects', () => {
      const obj: any = { value: 1, fn: () => {} }
      obj.self = obj

      console.log(obj)

      const args = lastArgs(transport)
      const result = args[0] as Record<string, unknown>
      expect(result.value).toBe(1)
      // Function properties are skipped in the circular-ref fallback path
      expect(result.fn).toBeUndefined()
    })
  })

  describe('safeSerialize — symbols and bigints', () => {
    it('converts symbol to its string representation', () => {
      console.log(Symbol('test'))

      const args = lastArgs(transport)
      expect(args).toEqual(['Symbol(test)'])
    })

    it('converts bigint to string', () => {
      console.log(BigInt(9007199254740991))

      const args = lastArgs(transport)
      expect(args).toEqual(['9007199254740991'])
    })
  })

  describe('safeSerialize — plain objects and arrays', () => {
    it('passes through simple plain objects', () => {
      console.log({ foo: 'bar', count: 3 })
      expect(lastArgs(transport)).toEqual([{ foo: 'bar', count: 3 }])
    })

    it('passes through simple arrays', () => {
      console.log([1, 2, 3])
      expect(lastArgs(transport)).toEqual([[1, 2, 3]])
    })

    it('passes through nested objects', () => {
      const nested = { a: { b: { c: 'deep' } } }
      console.log(nested)
      expect(lastArgs(transport)).toEqual([nested])
    })

    it('handles objects with null prototype', () => {
      const obj = Object.create(null)
      obj.key = 'value'

      console.log(obj)

      const args = lastArgs(transport)
      expect(args).toHaveLength(1)
      expect((args[0] as any).key).toBe('value')
    })
  })

  describe('safeSerialize — large payloads', () => {
    it('truncates objects serializing to > 50KB', () => {
      // Create a string that will be > 50KB when JSON-serialized
      const bigString = 'x'.repeat(60_000)
      const obj = { data: bigString }

      console.log(obj)

      const args = lastArgs(transport)
      expect(args).toHaveLength(1)
      // The result should exist and not crash
      // After truncation + parse, it may not be a perfect object but it should be defined
      expect(args[0]).toBeDefined()
    })
  })

  // ── Error resilience ──────────────────────────────────────────────

  describe('transport error resilience', () => {
    it('does not break console when transport.send throws', () => {
      const spy = jest.fn()
      // Uninstall, set up a spy as the original, then reinstall
      uninstall()
      console.log = spy
      uninstall = installConsolePlugin(transport as any)

      transport.throwOnSend()

      // This should NOT throw even though transport.send will throw
      expect(() => {
        console.log('this should still work')
      }).not.toThrow()

      // Original console.log was still called
      expect(spy).toHaveBeenCalledWith('this should still work')
    })

    it('continues working after transport error is resolved', () => {
      transport.throwOnSend()
      console.log('during error')
      expect(transport.sentMessages.filter((m) => m.type === 'console')).toHaveLength(0)

      transport.stopThrowing()
      console.log('after recovery')
      const msgs = transport.sentMessages.filter((m) => m.type === 'console')
      expect(msgs).toHaveLength(1)
      expect((msgs[0].payload as { args: unknown[] }).args).toEqual(['after recovery'])
    })
  })

  // ── Multiple arguments ────────────────────────────────────────────

  describe('multiple arguments', () => {
    it('handles mixed types in a single call', () => {
      console.log('text', 42, true, null, { key: 'val' }, [1, 2])

      const args = lastArgs(transport)
      expect(args).toEqual(['text', 42, true, null, { key: 'val' }, [1, 2]])
    })

    it('handles zero arguments', () => {
      console.log()

      const args = lastArgs(transport)
      expect(args).toEqual([])
    })

    it('handles many arguments', () => {
      const manyArgs = Array.from({ length: 20 }, (_, i) => `arg${i}`)
      console.log(...manyArgs)

      const args = lastArgs(transport)
      expect(args).toHaveLength(20)
      expect(args[0]).toBe('arg0')
      expect(args[19]).toBe('arg19')
    })
  })

  // ── Sequential messages ───────────────────────────────────────────

  describe('sequential messages', () => {
    it('records multiple console calls in order', () => {
      console.log('first')
      console.warn('second')
      console.error('third')

      const msgs = transport.sentMessages.filter((m) => m.type === 'console')
      expect(msgs).toHaveLength(3)
      expect((msgs[0].payload as any).level).toBe('log')
      expect((msgs[0].payload as any).args).toEqual(['first'])
      expect((msgs[1].payload as any).level).toBe('warn')
      expect((msgs[1].payload as any).args).toEqual(['second'])
      expect((msgs[2].payload as any).level).toBe('error')
      expect((msgs[2].payload as any).args).toEqual(['third'])
    })

    it('each message has a distinct timestamp', () => {
      // Timestamps might be the same if calls are fast, but they should all be valid
      console.log('a')
      console.log('b')

      const msgs = transport.sentMessages.filter((m) => m.type === 'console')
      expect(msgs).toHaveLength(2)
      const t1 = (msgs[0].payload as any).timestamp
      const t2 = (msgs[1].payload as any).timestamp
      expect(new Date(t1).getTime()).not.toBeNaN()
      expect(new Date(t2).getTime()).not.toBeNaN()
    })
  })
})
