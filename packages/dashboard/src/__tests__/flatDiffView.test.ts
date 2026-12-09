import type { StateDiff } from '../types'
import {
  type FlatDiffEntry,
  flattenChanges,
  flattenStateDiff,
  hasRealChanges,
} from '../utils/diffUtils'

// ── Helpers ──────────────────────────────────────────────────────────

/** Build a StateDiff with sensible defaults */
function makeDiff(overrides: Partial<StateDiff> = {}): StateDiff {
  return {
    added: {},
    removed: {},
    changed: {},
    ...overrides,
  }
}

// ═════════════════════════════════════════════════════════════════════
// hasRealChanges
// ═════════════════════════════════════════════════════════════════════

describe('hasRealChanges', () => {
  it('returns false for a completely empty diff', () => {
    expect(hasRealChanges(makeDiff())).toBe(false)
  })

  it('returns true when there are added keys', () => {
    expect(hasRealChanges(makeDiff({ added: { newKey: 'value' } }))).toBe(true)
  })

  it('returns true when there is a single added key with falsy value', () => {
    expect(hasRealChanges(makeDiff({ added: { zero: 0 } }))).toBe(true)
  })

  it('returns true when there are removed keys', () => {
    expect(hasRealChanges(makeDiff({ removed: { oldKey: 42 } }))).toBe(true)
  })

  it('returns false when changed values are deep-equal (same reference)', () => {
    const obj = { a: 1, b: 2 }
    expect(hasRealChanges(makeDiff({ changed: { key: { before: obj, after: obj } } }))).toBe(false)
  })

  it('returns false when changed values are structurally equal objects', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            settings: {
              before: { theme: 'dark', lang: 'en' },
              after: { theme: 'dark', lang: 'en' },
            },
          },
        }),
      ),
    ).toBe(false)
  })

  it('returns false when changed values are structurally equal nested objects', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            deep: {
              before: { a: { b: { c: 1 } } },
              after: { a: { b: { c: 1 } } },
            },
          },
        }),
      ),
    ).toBe(false)
  })

  it('returns false when changed values are structurally equal arrays', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            items: { before: [1, 2, 3], after: [1, 2, 3] },
          },
        }),
      ),
    ).toBe(false)
  })

  it('returns true when changed values have different primitives', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: { count: { before: 1, after: 2 } },
        }),
      ),
    ).toBe(true)
  })

  it('returns true when changed values have different nested values', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            settings: {
              before: { theme: 'dark', lang: 'en' },
              after: { theme: 'light', lang: 'en' },
            },
          },
        }),
      ),
    ).toBe(true)
  })

  it('returns true when changed objects have different keys', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            data: {
              before: { a: 1 },
              after: { a: 1, b: 2 },
            },
          },
        }),
      ),
    ).toBe(true)
  })

  it('returns true when changed arrays have different lengths', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            list: { before: [1, 2], after: [1, 2, 3] },
          },
        }),
      ),
    ).toBe(true)
  })

  it('returns true when changed arrays have different values at same index', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            list: { before: [1, 2, 3], after: [1, 99, 3] },
          },
        }),
      ),
    ).toBe(true)
  })

  it('returns true when one side is null and the other is an object', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            user: { before: null, after: { name: 'Alice' } },
          },
        }),
      ),
    ).toBe(true)
  })

  it('returns true when type changes from number to string', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: { val: { before: 42, after: '42' } },
        }),
      ),
    ).toBe(true)
  })

  it('handles multiple changed keys, returns true if any differ', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            stable: { before: { x: 1 }, after: { x: 1 } },
            unstable: { before: 'a', after: 'b' },
          },
        }),
      ),
    ).toBe(true)
  })

  it('returns false when all changed keys are structurally equal', () => {
    expect(
      hasRealChanges(
        makeDiff({
          changed: {
            a: { before: { x: 1 }, after: { x: 1 } },
            b: { before: [1, 2], after: [1, 2] },
            c: { before: 'hello', after: 'hello' },
          },
        }),
      ),
    ).toBe(false)
  })
})

// ═════════════════════════════════════════════════════════════════════
// flattenStateDiff
// ═════════════════════════════════════════════════════════════════════

describe('flattenStateDiff', () => {
  it('returns an empty array for an empty diff', () => {
    expect(flattenStateDiff(makeDiff())).toEqual([])
  })

  // ── Added ─────────────────────────────────────────────────────────

  describe('added keys', () => {
    it('flattens a primitive added value to a single entry', () => {
      const result = flattenStateDiff(makeDiff({ added: { count: 5 } }))
      expect(result).toEqual([{ path: 'count', type: 'add', newValue: 5 }])
    })

    it('flattens added objects to leaf-level entries', () => {
      const result = flattenStateDiff(
        makeDiff({
          added: {
            user: { name: 'Alice', age: 30 },
          },
        }),
      )
      expect(result).toEqual([
        { path: 'user.name', type: 'add', newValue: 'Alice' },
        { path: 'user.age', type: 'add', newValue: 30 },
      ])
    })

    it('flattens deeply nested added objects', () => {
      const result = flattenStateDiff(
        makeDiff({
          added: {
            config: { db: { host: 'localhost', port: 5432 } },
          },
        }),
      )
      expect(result).toEqual([
        { path: 'config.db.host', type: 'add', newValue: 'localhost' },
        { path: 'config.db.port', type: 'add', newValue: 5432 },
      ])
    })

    it('flattens added arrays to indexed entries', () => {
      const result = flattenStateDiff(
        makeDiff({
          added: { tags: ['a', 'b', 'c'] },
        }),
      )
      expect(result).toEqual([
        { path: 'tags[0]', type: 'add', newValue: 'a' },
        { path: 'tags[1]', type: 'add', newValue: 'b' },
        { path: 'tags[2]', type: 'add', newValue: 'c' },
      ])
    })

    it('handles added empty object as a single entry', () => {
      const result = flattenStateDiff(makeDiff({ added: { empty: {} } }))
      expect(result).toEqual([{ path: 'empty', type: 'add', newValue: {} }])
    })

    it('handles added empty array as a single entry', () => {
      const result = flattenStateDiff(makeDiff({ added: { list: [] } }))
      expect(result).toEqual([{ path: 'list', type: 'add', newValue: [] }])
    })

    it('handles added null value', () => {
      const result = flattenStateDiff(makeDiff({ added: { nothing: null } }))
      expect(result).toEqual([{ path: 'nothing', type: 'add', newValue: null }])
    })

    it('handles added boolean value', () => {
      const result = flattenStateDiff(makeDiff({ added: { flag: false } }))
      expect(result).toEqual([{ path: 'flag', type: 'add', newValue: false }])
    })
  })

  // ── Removed ───────────────────────────────────────────────────────

  describe('removed keys', () => {
    it('flattens a primitive removed value', () => {
      const result = flattenStateDiff(makeDiff({ removed: { old: 'gone' } }))
      expect(result).toEqual([{ path: 'old', type: 'remove', oldValue: 'gone' }])
    })

    it('flattens removed objects to leaf-level entries', () => {
      const result = flattenStateDiff(
        makeDiff({
          removed: { user: { name: 'Bob', age: 25 } },
        }),
      )
      expect(result).toEqual([
        { path: 'user.name', type: 'remove', oldValue: 'Bob' },
        { path: 'user.age', type: 'remove', oldValue: 25 },
      ])
    })

    it('flattens removed arrays to indexed entries', () => {
      const result = flattenStateDiff(
        makeDiff({
          removed: { items: [10, 20] },
        }),
      )
      expect(result).toEqual([
        { path: 'items[0]', type: 'remove', oldValue: 10 },
        { path: 'items[1]', type: 'remove', oldValue: 20 },
      ])
    })
  })

  // ── Changed ───────────────────────────────────────────────────────

  describe('changed keys', () => {
    it('produces a leaf change for primitive value change', () => {
      const result = flattenStateDiff(
        makeDiff({
          changed: { count: { before: 1, after: 2 } },
        }),
      )
      expect(result).toEqual([{ path: 'count', type: 'change', oldValue: 1, newValue: 2 }])
    })

    it('deep-diffs changed objects to find leaf differences', () => {
      const result = flattenStateDiff(
        makeDiff({
          changed: {
            user: {
              before: { name: 'Alice', age: 30, email: 'a@b.com' },
              after: { name: 'Alice', age: 31, email: 'a@b.com' },
            },
          },
        }),
      )
      // Only age changed; name and email are the same (same reference check fails,
      // but string comparison picks them up as equal)
      expect(result).toEqual([{ path: 'user.age', type: 'change', oldValue: 30, newValue: 31 }])
    })

    it('detects added nested keys in changed objects', () => {
      const result = flattenStateDiff(
        makeDiff({
          changed: {
            settings: {
              before: { theme: 'dark' },
              after: { theme: 'dark', lang: 'en' },
            },
          },
        }),
      )
      expect(result).toEqual([{ path: 'settings.lang', type: 'add', newValue: 'en' }])
    })

    it('detects removed nested keys in changed objects', () => {
      const result = flattenStateDiff(
        makeDiff({
          changed: {
            settings: {
              before: { theme: 'dark', lang: 'en' },
              after: { theme: 'dark' },
            },
          },
        }),
      )
      expect(result).toEqual([{ path: 'settings.lang', type: 'remove', oldValue: 'en' }])
    })

    it('returns empty for changed key with identical values', () => {
      const result = flattenStateDiff(
        makeDiff({
          changed: {
            stable: { before: { x: 1, y: 2 }, after: { x: 1, y: 2 } },
          },
        }),
      )
      expect(result).toEqual([])
    })

    it('deep-diffs nested array changes within objects', () => {
      const result = flattenStateDiff(
        makeDiff({
          changed: {
            data: {
              before: { items: [1, 2, 3] },
              after: { items: [1, 99, 3] },
            },
          },
        }),
      )
      expect(result).toEqual([{ path: 'data.items[1]', type: 'change', oldValue: 2, newValue: 99 }])
    })
  })

  // ── Combined ──────────────────────────────────────────────────────

  it('combines added, removed, and changed entries', () => {
    const result = flattenStateDiff(
      makeDiff({
        added: { newFlag: true },
        removed: { oldFlag: false },
        changed: { count: { before: 1, after: 2 } },
      }),
    )
    expect(result).toHaveLength(3)

    const paths = result.map((e) => e.path)
    expect(paths).toContain('newFlag')
    expect(paths).toContain('oldFlag')
    expect(paths).toContain('count')

    expect(result.find((e) => e.path === 'newFlag')).toMatchObject({
      type: 'add',
      newValue: true,
    })
    expect(result.find((e) => e.path === 'oldFlag')).toMatchObject({
      type: 'remove',
      oldValue: false,
    })
    expect(result.find((e) => e.path === 'count')).toMatchObject({
      type: 'change',
      oldValue: 1,
      newValue: 2,
    })
  })

  it('emits entries in order: added, removed, changed', () => {
    const result = flattenStateDiff(
      makeDiff({
        added: { a: 1 },
        removed: { b: 2 },
        changed: { c: { before: 3, after: 4 } },
      }),
    )
    expect(result[0]).toMatchObject({ path: 'a', type: 'add' })
    expect(result[1]).toMatchObject({ path: 'b', type: 'remove' })
    expect(result[2]).toMatchObject({ path: 'c', type: 'change' })
  })
})

// ═════════════════════════════════════════════════════════════════════
// flattenChanges
// ═════════════════════════════════════════════════════════════════════

describe('flattenChanges', () => {
  it('returns empty array when before and after are the same reference', () => {
    const obj = { a: 1 }
    expect(flattenChanges(obj, obj, 'root')).toEqual([])
  })

  it('returns empty array when before and after are identical primitives', () => {
    expect(flattenChanges(42, 42, 'val')).toEqual([])
  })

  it('returns a single change entry for primitive value change', () => {
    expect(flattenChanges(1, 2, 'count')).toEqual([
      { path: 'count', type: 'change', oldValue: 1, newValue: 2 },
    ])
  })

  it('returns a single change for string to number type mismatch', () => {
    expect(flattenChanges('hello', 42, 'val')).toEqual([
      { path: 'val', type: 'change', oldValue: 'hello', newValue: 42 },
    ])
  })

  // ── Objects ───────────────────────────────────────────────────────

  describe('objects', () => {
    it('detects added keys in objects', () => {
      const result = flattenChanges({ a: 1 }, { a: 1, b: 2 }, 'obj')
      expect(result).toEqual([{ path: 'obj.b', type: 'add', newValue: 2 }])
    })

    it('detects removed keys in objects', () => {
      const result = flattenChanges({ a: 1, b: 2 }, { a: 1 }, 'obj')
      expect(result).toEqual([{ path: 'obj.b', type: 'remove', oldValue: 2 }])
    })

    it('detects changed primitive values in objects', () => {
      const result = flattenChanges({ a: 1, b: 'old' }, { a: 1, b: 'new' }, 'obj')
      expect(result).toEqual([{ path: 'obj.b', type: 'change', oldValue: 'old', newValue: 'new' }])
    })

    it('recurses into nested objects', () => {
      const result = flattenChanges(
        { nested: { deep: { value: 1 } } },
        { nested: { deep: { value: 2 } } },
        'root',
      )
      expect(result).toEqual([
        { path: 'root.nested.deep.value', type: 'change', oldValue: 1, newValue: 2 },
      ])
    })

    it('returns empty when objects are structurally equal', () => {
      const result = flattenChanges({ a: 1, b: { c: 2 } }, { a: 1, b: { c: 2 } }, 'root')
      expect(result).toEqual([])
    })

    it('handles empty before object to populated after object', () => {
      const result = flattenChanges({}, { x: 10, y: 20 }, 'obj')
      expect(result).toEqual([
        { path: 'obj.x', type: 'add', newValue: 10 },
        { path: 'obj.y', type: 'add', newValue: 20 },
      ])
    })

    it('handles populated before object to empty after object', () => {
      const result = flattenChanges({ x: 10 }, {}, 'obj')
      expect(result).toEqual([{ path: 'obj.x', type: 'remove', oldValue: 10 }])
    })
  })

  // ── Arrays ────────────────────────────────────────────────────────

  describe('arrays', () => {
    it('detects added elements (after is longer)', () => {
      const result = flattenChanges([1, 2], [1, 2, 3], 'arr')
      expect(result).toContainEqual({ path: 'arr[2]', type: 'add', newValue: 3 })
      // Also emits a .length change
      expect(result).toContainEqual({
        path: 'arr.length',
        type: 'change',
        oldValue: 2,
        newValue: 3,
      })
    })

    it('detects removed elements (after is shorter)', () => {
      const result = flattenChanges([1, 2, 3], [1, 2], 'arr')
      expect(result).toContainEqual({ path: 'arr[2]', type: 'remove', oldValue: 3 })
      expect(result).toContainEqual({
        path: 'arr.length',
        type: 'change',
        oldValue: 3,
        newValue: 2,
      })
    })

    it('detects changed values at same index', () => {
      const result = flattenChanges([1, 2, 3], [1, 99, 3], 'arr')
      expect(result).toEqual([{ path: 'arr[1]', type: 'change', oldValue: 2, newValue: 99 }])
    })

    it('returns empty when arrays are identical', () => {
      expect(flattenChanges([1, 2, 3], [1, 2, 3], 'arr')).toEqual([])
    })

    it('handles arrays of objects', () => {
      const result = flattenChanges([{ id: 1, name: 'Alice' }], [{ id: 1, name: 'Bob' }], 'users')
      expect(result).toEqual([
        { path: 'users[0].name', type: 'change', oldValue: 'Alice', newValue: 'Bob' },
      ])
    })

    it('handles empty array to non-empty array', () => {
      const result = flattenChanges([], [42], 'arr')
      expect(result).toContainEqual({ path: 'arr[0]', type: 'add', newValue: 42 })
      expect(result).toContainEqual({
        path: 'arr.length',
        type: 'change',
        oldValue: 0,
        newValue: 1,
      })
    })
  })

  // ── Type mismatches ───────────────────────────────────────────────

  describe('type mismatches', () => {
    it('treats object → array as leaf change', () => {
      const result = flattenChanges({ a: 1 }, [1, 2], 'val')
      expect(result).toEqual([
        { path: 'val', type: 'change', oldValue: { a: 1 }, newValue: [1, 2] },
      ])
    })

    it('treats array → object as leaf change', () => {
      const result = flattenChanges([1], { a: 1 }, 'val')
      expect(result).toEqual([{ path: 'val', type: 'change', oldValue: [1], newValue: { a: 1 } }])
    })

    it('treats null → object as leaf change', () => {
      const result = flattenChanges(null, { a: 1 }, 'val')
      expect(result).toEqual([{ path: 'val', type: 'change', oldValue: null, newValue: { a: 1 } }])
    })

    it('treats object → null as leaf change', () => {
      const result = flattenChanges({ a: 1 }, null, 'val')
      expect(result).toEqual([{ path: 'val', type: 'change', oldValue: { a: 1 }, newValue: null }])
    })

    it('treats string → boolean as leaf change', () => {
      const result = flattenChanges('yes', true, 'flag')
      expect(result).toEqual([{ path: 'flag', type: 'change', oldValue: 'yes', newValue: true }])
    })
  })

  // ── Max depth ─────────────────────────────────────────────────────

  describe('max depth handling', () => {
    it('stops recursing past MAX_DEPTH (15) and emits a leaf change', () => {
      // Build objects nested 20 levels deep
      let before: unknown = 'old'
      let after: unknown = 'new'
      for (let i = 0; i < 20; i++) {
        before = { next: before }
        after = { next: after }
      }

      const result = flattenChanges(before, after, 'deep')

      // Should not have infinite entries — at some point depth limit fires
      expect(result.length).toBeGreaterThanOrEqual(1)

      // The deepest entry should be a 'change' type, capped by max depth
      const deepest = result[result.length - 1]
      expect(deepest.type).toBe('change')

      // The path should contain 'next' repeated, but stop at MAX_DEPTH+1 segments
      const segments = deepest.path.split('.').filter((s) => s === 'next')
      // depth starts at 0, so MAX_DEPTH=15 means we go 16 levels of "next" in path
      // (prefix = "deep", then 15 more ".next" before the cap triggers at depth 15+1=16)
      expect(segments.length).toBeLessThanOrEqual(16)
    })
  })

  // ── Edge cases ────────────────────────────────────────────────────

  describe('edge cases', () => {
    it('handles undefined values', () => {
      const result = flattenChanges(undefined, 'hello', 'val')
      expect(result).toEqual([
        { path: 'val', type: 'change', oldValue: undefined, newValue: 'hello' },
      ])
    })

    it('handles both undefined → returns empty', () => {
      expect(flattenChanges(undefined, undefined, 'val')).toEqual([])
    })

    it('handles boolean change', () => {
      expect(flattenChanges(true, false, 'flag')).toEqual([
        { path: 'flag', type: 'change', oldValue: true, newValue: false },
      ])
    })

    it('handles complex mixed nested structure', () => {
      const before = {
        users: [
          { id: 1, settings: { notifications: true } },
          { id: 2, settings: { notifications: false } },
        ],
        meta: { version: 1 },
      }
      const after = {
        users: [
          { id: 1, settings: { notifications: false } },
          { id: 2, settings: { notifications: false } },
        ],
        meta: { version: 2 },
      }

      const result = flattenChanges(before, after, 'state')
      const paths = result.map((e) => e.path)

      expect(paths).toContain('state.users[0].settings.notifications')
      expect(paths).toContain('state.meta.version')
      // user[1] is unchanged
      expect(paths).not.toContain('state.users[1].settings.notifications')

      expect(result.find((e) => e.path === 'state.users[0].settings.notifications')).toMatchObject({
        type: 'change',
        oldValue: true,
        newValue: false,
      })
      expect(result.find((e) => e.path === 'state.meta.version')).toMatchObject({
        type: 'change',
        oldValue: 1,
        newValue: 2,
      })
    })
  })
})
