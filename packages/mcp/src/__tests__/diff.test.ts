import type { DiffEntry } from 'rn-devlens-shared'

import { diffSnapshots, formatDiffResults } from '../store/diff'

describe('diffSnapshots', () => {
  describe('identical snapshots', () => {
    it('returns no diffs for two identical primitive values', () => {
      expect(diffSnapshots(42, 42)).toEqual([])
    })

    it('returns no diffs for two identical objects', () => {
      const obj = { a: 1, b: { c: 2 } }
      expect(diffSnapshots(obj, { ...obj, b: { c: 2 } })).toEqual([])
    })

    it('returns no diffs for two identical nested structures', () => {
      const state = {
        user: { name: 'Alice', prefs: { theme: 'dark' } },
        items: [1, 2, 3],
      }
      expect(diffSnapshots(state, JSON.parse(JSON.stringify(state)))).toEqual([])
    })
  })

  describe('primitive differences', () => {
    it('detects a top-level primitive change', () => {
      const diffs = diffSnapshots({ count: 1 }, { count: 2 })
      expect(diffs).toEqual([
        {
          path: 'count',
          type: 'changed',
          expected: false,
          oldValue: 1,
          newValue: 2,
        },
      ])
    })

    it('detects string to number type change', () => {
      const diffs = diffSnapshots({ val: 'hello' }, { val: 42 })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'val',
        type: 'changed',
        oldValue: 'hello',
        newValue: 42,
      })
    })

    it('detects change from value to null', () => {
      const diffs = diffSnapshots({ val: 'something' }, { val: null })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'val',
        type: 'changed',
        oldValue: 'something',
        newValue: null,
      })
    })

    it('detects change from null to value', () => {
      const diffs = diffSnapshots({ val: null }, { val: 'something' })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'val',
        type: 'changed',
        oldValue: null,
        newValue: 'something',
      })
    })

    it('detects boolean changes', () => {
      const diffs = diffSnapshots({ flag: true }, { flag: false })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({ type: 'changed', oldValue: true, newValue: false })
    })
  })

  describe('added and removed keys', () => {
    it('detects an added top-level key', () => {
      const diffs = diffSnapshots({}, { newKey: 'value' })
      expect(diffs).toEqual([
        {
          path: 'newKey',
          type: 'added',
          expected: false,
          newValue: 'value',
        },
      ])
    })

    it('detects a removed top-level key', () => {
      const diffs = diffSnapshots({ oldKey: 'value' }, {})
      expect(diffs).toEqual([
        {
          path: 'oldKey',
          type: 'removed',
          expected: false,
          oldValue: 'value',
        },
      ])
    })

    it('detects added nested key', () => {
      const a = { user: { name: 'Alice' } }
      const b = { user: { name: 'Alice', age: 30 } }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toEqual([
        {
          path: 'user.age',
          type: 'added',
          expected: false,
          newValue: 30,
        },
      ])
    })

    it('detects removed nested key', () => {
      const a = { user: { name: 'Alice', age: 30 } }
      const b = { user: { name: 'Alice' } }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toEqual([
        {
          path: 'user.age',
          type: 'removed',
          expected: false,
          oldValue: 30,
        },
      ])
    })

    it('detects simultaneous additions and removals', () => {
      const a = { keep: 1, remove: 2 }
      const b = { keep: 1, add: 3 }
      const diffs = diffSnapshots(a, b)
      const types = diffs.map((d) => d.type).sort()
      expect(types).toEqual(['added', 'removed'])
      expect(diffs.find((d) => d.type === 'removed')?.path).toBe('remove')
      expect(diffs.find((d) => d.type === 'added')?.path).toBe('add')
    })

    it('reports added key with complex object value', () => {
      const a = {}
      const b = { config: { nested: { deep: true } } }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'config',
        type: 'added',
        newValue: { nested: { deep: true } },
      })
    })
  })

  describe('deep nested differences', () => {
    it('detects a change three levels deep', () => {
      const a = { level1: { level2: { level3: 'old' } } }
      const b = { level1: { level2: { level3: 'new' } } }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toEqual([
        {
          path: 'level1.level2.level3',
          type: 'changed',
          expected: false,
          oldValue: 'old',
          newValue: 'new',
        },
      ])
    })

    it('handles mixed additions, removals, and changes at different depths', () => {
      const a = {
        auth: { token: 'abc', user: { id: 1, name: 'Alice' } },
        settings: { theme: 'dark' },
      }
      const b = {
        auth: { token: 'xyz', user: { id: 1, email: 'alice@test.com' } },
        settings: { theme: 'dark', language: 'en' },
      }
      const diffs = diffSnapshots(a, b)

      const pathMap = new Map(diffs.map((d) => [d.path, d]))
      expect(pathMap.get('auth.token')).toMatchObject({
        type: 'changed',
        oldValue: 'abc',
        newValue: 'xyz',
      })
      expect(pathMap.get('auth.user.name')).toMatchObject({ type: 'removed', oldValue: 'Alice' })
      expect(pathMap.get('auth.user.email')).toMatchObject({
        type: 'added',
        newValue: 'alice@test.com',
      })
      expect(pathMap.get('settings.language')).toMatchObject({ type: 'added', newValue: 'en' })
      expect(diffs).toHaveLength(4)
    })
  })

  describe('array handling', () => {
    it('reports no diff for identical arrays', () => {
      const diffs = diffSnapshots({ arr: [1, 2, 3] }, { arr: [1, 2, 3] })
      expect(diffs).toEqual([])
    })

    it('detects element-level changes within arrays', () => {
      const diffs = diffSnapshots({ arr: [1, 2, 3] }, { arr: [1, 99, 3] })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'arr[1]',
        type: 'changed',
        oldValue: 2,
        newValue: 99,
      })
    })

    it('reports added elements when array grows', () => {
      const diffs = diffSnapshots({ arr: [1, 2] }, { arr: [1, 2, 3] })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'arr[2]',
        type: 'added',
        newValue: 3,
      })
    })

    it('reports removed elements and changed shared indices', () => {
      const diffs = diffSnapshots({ arr: [1, 'old', 3] }, { arr: [1, 'new'] })
      const pathMap = new Map(diffs.map((d) => [d.path, d]))
      expect(pathMap.get('arr[1]')).toMatchObject({
        type: 'changed',
        oldValue: 'old',
        newValue: 'new',
      })
      expect(pathMap.get('arr[2]')).toMatchObject({
        type: 'removed',
        oldValue: 3,
      })
    })

    it('recurses into objects within arrays', () => {
      const a = { items: [{ id: 1, name: 'A' }] }
      const b = { items: [{ id: 1, name: 'B' }] }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toEqual([
        {
          path: 'items[0].name',
          type: 'changed',
          expected: false,
          oldValue: 'A',
          newValue: 'B',
        },
      ])
    })

    it('detects empty array vs non-empty array', () => {
      const diffs = diffSnapshots({ arr: [] }, { arr: [1] })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'arr[0]',
        type: 'added',
        newValue: 1,
      })
    })
  })

  describe('type mismatch (object vs primitive, array vs object)', () => {
    it('detects change from object to primitive', () => {
      const diffs = diffSnapshots({ val: { nested: true } }, { val: 'flat' })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'val',
        type: 'changed',
        oldValue: { nested: true },
        newValue: 'flat',
      })
    })

    it('detects change from primitive to object', () => {
      const diffs = diffSnapshots({ val: 'flat' }, { val: { nested: true } })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'val',
        type: 'changed',
        oldValue: 'flat',
        newValue: { nested: true },
      })
    })

    it('detects change from array to object', () => {
      const diffs = diffSnapshots({ val: [1, 2] }, { val: { a: 1 } })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'val',
        type: 'changed',
        oldValue: [1, 2],
        newValue: { a: 1 },
      })
    })

    it('detects change from object to array', () => {
      const diffs = diffSnapshots({ val: { a: 1 } }, { val: [1, 2] })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'val',
        type: 'changed',
        oldValue: { a: 1 },
        newValue: [1, 2],
      })
    })
  })

  describe('empty objects', () => {
    it('returns no diffs when both are empty objects', () => {
      expect(diffSnapshots({}, {})).toEqual([])
    })

    it('returns no diffs when both are the same reference', () => {
      const obj = { a: 1 }
      expect(diffSnapshots(obj, obj)).toEqual([])
    })
  })

  describe('volatility filtering', () => {
    it('filters out .fulfilledTimeStamp changes', () => {
      const a = { api: { query: { fulfilledTimeStamp: 1000 } } }
      const b = { api: { query: { fulfilledTimeStamp: 2000 } } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters out .startedTimeStamp changes', () => {
      const a = { api: { query: { startedTimeStamp: 1000 } } }
      const b = { api: { query: { startedTimeStamp: 2000 } } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters out .requestId changes', () => {
      const a = { api: { query: { requestId: 'req-1' } } }
      const b = { api: { query: { requestId: 'req-2' } } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters out .queries[].status changes', () => {
      const a = { api: { queries: { ['getUser(1)']: { status: 'pending' } } } }
      const b = { api: { queries: { ['getUser(1)']: { status: 'fulfilled' } } } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters out .mutations[].status changes', () => {
      const a = { api: { mutations: { ['updateUser(1)']: { status: 'pending' } } } }
      const b = { api: { mutations: { ['updateUser(1)']: { status: 'fulfilled' } } } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('does NOT filter .status outside RTK Query paths', () => {
      const a = { api: { query: { status: 'pending' } } }
      const b = { api: { query: { status: 'fulfilled' } } }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toHaveLength(1)
      expect(diffs[0].path).toBe('api.query.status')
    })

    it('filters out .subscriptions.* changes (nested under subscriptions)', () => {
      const a = { api: { subscriptions: { 'sub-1': { status: 'active' } } } }
      const b = { api: { subscriptions: { 'sub-1': { status: 'inactive' } } } }
      // The path "api.subscriptions.sub-1.status" matches /\.subscriptions\./
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters out subscriptions additions', () => {
      const a = { api: { subscriptions: {} } }
      const b = { api: { subscriptions: { 'new-sub': { status: 'active' } } } }
      // "api.subscriptions.new-sub" matches /\.subscriptions\./
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters out subscriptions removals', () => {
      const a = { api: { subscriptions: { 'old-sub': { status: 'active' } } } }
      const b = { api: { subscriptions: {} } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters out .queries[].timestamp changes', () => {
      const a = { api: { queries: { ['getUser(1)']: { timestamp: '2024-01-01' } } } }
      const b = { api: { queries: { ['getUser(1)']: { timestamp: '2024-01-02' } } } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('does NOT filter .timestamp outside RTK Query paths', () => {
      const a = { data: { timestamp: '2024-01-01' } }
      const b = { data: { timestamp: '2024-01-02' } }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toHaveLength(1)
      expect(diffs[0].path).toBe('data.timestamp')
    })

    it('filters out .lastUpdated changes', () => {
      const a = { cache: { lastUpdated: 100 } }
      const b = { cache: { lastUpdated: 200 } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters out .isLoading changes', () => {
      const a = { ui: { isLoading: true } }
      const b = { ui: { isLoading: false } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters out .isUninitialized changes', () => {
      const a = { query: { isUninitialized: true } }
      const b = { query: { isUninitialized: false } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('does NOT filter non-volatile keys that look similar', () => {
      // "myTimestamp" should not match /\.timestamp$/
      const a = { data: { myTimestamp: 100 } }
      const b = { data: { myTimestamp: 200 } }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toHaveLength(1)
      expect(diffs[0].path).toBe('data.myTimestamp')
    })

    it('does NOT filter a key named "timestamps" (plural)', () => {
      const a = { data: { timestamps: [1] } }
      const b = { data: { timestamps: [2] } }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toHaveLength(1)
    })

    it('filters volatile keys when they are added', () => {
      const a = { api: { query: {} } }
      const b = { api: { query: { fulfilledTimeStamp: 123 } } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters volatile keys when they are removed', () => {
      const a = { api: { query: { requestId: 'req-1' } } }
      const b = { api: { query: {} } }
      expect(diffSnapshots(a, b)).toEqual([])
    })

    it('filters volatile changes but keeps non-volatile siblings', () => {
      const a = {
        api: {
          queries: {
            ['getUser(1)']: {
              data: { name: 'Alice' },
              fulfilledTimeStamp: 1000,
              status: 'pending',
            },
          },
        },
      }
      const b = {
        api: {
          queries: {
            ['getUser(1)']: {
              data: { name: 'Bob' },
              fulfilledTimeStamp: 2000,
              status: 'fulfilled',
            },
          },
        },
      }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'api.queries.getUser(1).data.name',
        type: 'changed',
        oldValue: 'Alice',
        newValue: 'Bob',
      })
    })

    it('filters volatile at array-level path for length change', () => {
      // If an array sits at a volatile path, its length change should be filtered
      const a = { api: { subscriptions: { items: [1] } } }
      const b = { api: { subscriptions: { items: [1, 2] } } }
      // path "api.subscriptions.items" matches /\.subscriptions\./
      expect(diffSnapshots(a, b)).toEqual([])
    })
  })

  describe('expectedKeys', () => {
    it('marks diffs under an expected top-level key as expected: true', () => {
      const a = { auth: { token: 'old' }, ui: { theme: 'dark' } }
      const b = { auth: { token: 'new' }, ui: { theme: 'light' } }
      const diffs = diffSnapshots(a, b, ['auth'])

      const authDiff = diffs.find((d) => d.path === 'auth.token')
      const uiDiff = diffs.find((d) => d.path === 'ui.theme')

      expect(authDiff?.expected).toBe(true)
      expect(uiDiff?.expected).toBe(false)
    })

    it('uses the first segment of the path for expectedKeys matching', () => {
      const a = { data: { nested: { deep: 'old' } } }
      const b = { data: { nested: { deep: 'new' } } }
      const diffs = diffSnapshots(a, b, ['data'])
      expect(diffs[0].expected).toBe(true)
    })

    it('marks added keys under expected top-level as expected', () => {
      const a = { auth: {} }
      const b = { auth: { newField: 42 } }
      const diffs = diffSnapshots(a, b, ['auth'])
      expect(diffs[0].expected).toBe(true)
    })

    it('marks removed keys under expected top-level as expected', () => {
      const a = { auth: { oldField: 42 } }
      const b = { auth: {} }
      const diffs = diffSnapshots(a, b, ['auth'])
      expect(diffs[0].expected).toBe(true)
    })

    it('handles multiple expected keys', () => {
      const a = { auth: { x: 1 }, cache: { y: 2 }, ui: { z: 3 } }
      const b = { auth: { x: 10 }, cache: { y: 20 }, ui: { z: 30 } }
      const diffs = diffSnapshots(a, b, ['auth', 'cache'])

      expect(diffs.find((d) => d.path === 'auth.x')?.expected).toBe(true)
      expect(diffs.find((d) => d.path === 'cache.y')?.expected).toBe(true)
      expect(diffs.find((d) => d.path === 'ui.z')?.expected).toBe(false)
    })

    it('defaults to expected: false when no expectedKeys provided', () => {
      const diffs = diffSnapshots({ a: 1 }, { a: 2 })
      expect(diffs[0].expected).toBe(false)
    })
  })

  describe('max depth behavior', () => {
    it('stops recursing at max depth and silently drops differences beyond it', () => {
      // Default maxDepth is 10. Build a structure 12 levels deep.
      let a: Record<string, unknown> = { leaf: 'old' }
      let b: Record<string, unknown> = { leaf: 'new' }
      for (let i = 0; i < 11; i++) {
        a = { level: a }
        b = { level: b }
      }
      // Now the leaf is at depth 12 (level.level...level.leaf)
      const diffs = diffSnapshots(a, b)
      // At depth 10, deepDiff stops recursing. The sub-objects at depth 10
      // are compared by reference, which will differ, yielding a 'changed' for
      // the object at depth 10 rather than the leaf at depth 12.
      // However, since both sides are objects, the function will try to recurse
      // but maxDepth will be 0, so it returns silently.
      // The difference beyond depth 10 is simply not reported.

      // Let's verify: build a path that is exactly at depth 10
      const pathAtDepth10 = Array(10).fill('level').join('.')
      const diffAtDepth10 = diffs.find((d) => d.path === pathAtDepth10)
      // At depth 10, the code calls deepDiff with maxDepth=0, which returns immediately.
      // Since the objects differ but recursion stops, no diff is recorded for depth >= 10.
      // But at depth 9, both a[path] and b[path] are objects, so deepDiff recurses to depth 10.
      // At depth 10, maxDepth <= 0 so it returns. The leaf at depth 12 is unreachable.
      expect(diffs.filter((d) => d.path.includes('leaf'))).toHaveLength(0)
    })

    it('reports diffs right at the depth boundary', () => {
      // Build structure exactly 9 levels deep (within the default maxDepth of 10)
      let a: Record<string, unknown> = { leaf: 'old' }
      let b: Record<string, unknown> = { leaf: 'new' }
      for (let i = 0; i < 9; i++) {
        a = { level: a }
        b = { level: b }
      }
      // leaf is at depth 10 (9 levels of 'level' + 'leaf')
      // deepDiff starts with maxDepth=10, each recursion decrements by 1
      // At depth 9 (9 recursions), maxDepth=1, it recurses into 'level' with maxDepth=0 -> returns
      // So the leaf at depth 10 is NOT found either.

      // Actually let's test depth 8 to make sure within-boundary works
      let a2: Record<string, unknown> = { leaf: 'old' }
      let b2: Record<string, unknown> = { leaf: 'new' }
      for (let i = 0; i < 8; i++) {
        a2 = { level: a2 }
        b2 = { level: b2 }
      }
      // leaf is at depth 9. deepDiff maxDepth starts at 10.
      // After 8 recursions: maxDepth=2, enters objects with leaf
      // After 9 recursions (leaf): maxDepth=1, leaf is a primitive, so it compares and records.
      const diffs = diffSnapshots(a2, b2)
      const leafPath = Array(8).fill('level').join('.') + '.leaf'
      expect(diffs.find((d) => d.path === leafPath)).toMatchObject({
        type: 'changed',
        oldValue: 'old',
        newValue: 'new',
      })
    })
  })

  describe('edge cases', () => {
    it('handles both inputs being null', () => {
      expect(diffSnapshots(null, null)).toEqual([])
    })

    it('handles both inputs being undefined', () => {
      expect(diffSnapshots(undefined, undefined)).toEqual([])
    })

    it('handles null vs object', () => {
      // null and {} are not === but null is not typeof 'object' with !Array.isArray guard
      // Actually null IS typeof 'object' but the code checks a !== null && b !== null
      // So if a is null and b is {}, the object-recurse branch is skipped -> falls through to primitive diff
      const diffs = diffSnapshots(null, { key: 'value' })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: '',
        type: 'changed',
        oldValue: null,
        newValue: { key: 'value' },
      })
    })

    it('handles undefined vs object at root level', () => {
      const diffs = diffSnapshots(undefined, { key: 'value' })
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: '',
        type: 'changed',
      })
    })

    it('handles deeply nested null values', () => {
      const a = { data: { value: null } }
      const b = { data: { value: { nested: true } } }
      const diffs = diffSnapshots(a, b)
      expect(diffs).toHaveLength(1)
      expect(diffs[0]).toMatchObject({
        path: 'data.value',
        type: 'changed',
        oldValue: null,
        newValue: { nested: true },
      })
    })

    it('handles objects with many keys', () => {
      const a: Record<string, number> = {}
      const b: Record<string, number> = {}
      for (let i = 0; i < 100; i++) {
        a[`key${i}`] = i
        b[`key${i}`] = i
      }
      b['key50'] = 999
      b['newKey'] = 100
      delete (a as Record<string, unknown>)['key99']

      const diffs = diffSnapshots({ data: a }, { data: b })
      expect(diffs).toHaveLength(3)

      const pathMap = new Map(diffs.map((d) => [d.path, d]))
      expect(pathMap.get('data.key50')?.type).toBe('changed')
      expect(pathMap.get('data.newKey')?.type).toBe('added')
      expect(pathMap.get('data.key99')?.type).toBe('added') // present in b but not a
    })
  })
})

describe('formatDiffResults', () => {
  it('returns "No differences found." for empty array', () => {
    expect(formatDiffResults([])).toBe('No differences found.')
  })

  it('formats unexpected changes with UPPERCASE type', () => {
    const diffs: DiffEntry[] = [
      { path: 'user.name', type: 'changed', expected: false, oldValue: 'Alice', newValue: 'Bob' },
    ]
    const result = formatDiffResults(diffs)
    expect(result).toContain('UNEXPECTED CHANGES (1)')
    expect(result).toContain('CHANGED user.name')
    expect(result).toContain('before: "Alice"')
    expect(result).toContain('after:  "Bob"')
  })

  it('formats expected changes separately', () => {
    const diffs: DiffEntry[] = [
      { path: 'auth.token', type: 'changed', expected: true, oldValue: 'old', newValue: 'new' },
    ]
    const result = formatDiffResults(diffs)
    expect(result).toContain('[EXPECTED] Expected changes (1)')
    expect(result).toContain('CHANGED auth.token')
    // Expected section does NOT include before/after values
    expect(result).not.toContain('before:')
    expect(result).not.toContain('after:')
  })

  it('separates unexpected and expected into distinct sections', () => {
    const diffs: DiffEntry[] = [
      { path: 'ui.theme', type: 'changed', expected: false, oldValue: 'dark', newValue: 'light' },
      { path: 'auth.token', type: 'changed', expected: true, oldValue: 'a', newValue: 'b' },
    ]
    const result = formatDiffResults(diffs)
    const unexpectedIdx = result.indexOf('UNEXPECTED CHANGES')
    const expectedIdx = result.indexOf('[EXPECTED]')
    expect(unexpectedIdx).toBeGreaterThanOrEqual(0)
    expect(expectedIdx).toBeGreaterThan(unexpectedIdx)
  })

  it('formats added entries without before/after in unexpected section', () => {
    const diffs: DiffEntry[] = [
      { path: 'newFeature.enabled', type: 'added', expected: false, newValue: true },
    ]
    const result = formatDiffResults(diffs)
    expect(result).toContain('ADDED newFeature.enabled')
    expect(result).toContain('after:')
    expect(result).not.toContain('before:')
  })

  it('formats removed entries with before value in unexpected section', () => {
    const diffs: DiffEntry[] = [
      { path: 'deprecated.flag', type: 'removed', expected: false, oldValue: 42 },
    ]
    const result = formatDiffResults(diffs)
    expect(result).toContain('REMOVED deprecated.flag')
    expect(result).toContain('before:')
    expect(result).not.toContain('after:')
  })

  it('serializes complex values with JSON.stringify', () => {
    const diffs: DiffEntry[] = [
      {
        path: 'data',
        type: 'changed',
        expected: false,
        oldValue: { a: 1 },
        newValue: [1, 2, 3],
      },
    ]
    const result = formatDiffResults(diffs)
    expect(result).toContain('before: {"a":1}')
    expect(result).toContain('after:  [1,2,3]')
  })

  it('handles many diffs and shows correct count', () => {
    const diffs: DiffEntry[] = []
    for (let i = 0; i < 5; i++) {
      diffs.push({
        path: `unexpected.key${i}`,
        type: 'changed',
        expected: false,
        oldValue: i,
        newValue: i + 10,
      })
    }
    for (let i = 0; i < 3; i++) {
      diffs.push({
        path: `expected.key${i}`,
        type: 'added',
        expected: true,
        newValue: i,
      })
    }
    const result = formatDiffResults(diffs)
    expect(result).toContain('UNEXPECTED CHANGES (5)')
    expect(result).toContain('Expected changes (3)')
  })

  it('omits unexpected section when all diffs are expected', () => {
    const diffs: DiffEntry[] = [
      { path: 'auth.session', type: 'changed', expected: true, oldValue: 1, newValue: 2 },
    ]
    const result = formatDiffResults(diffs)
    expect(result).not.toContain('UNEXPECTED')
    expect(result).toContain('[EXPECTED]')
  })

  it('omits expected section when all diffs are unexpected', () => {
    const diffs: DiffEntry[] = [
      { path: 'bug.field', type: 'changed', expected: false, oldValue: 'a', newValue: 'b' },
    ]
    const result = formatDiffResults(diffs)
    expect(result).toContain('UNEXPECTED')
    expect(result).not.toContain('[EXPECTED]')
  })
})

describe('integration: diffSnapshots + formatDiffResults', () => {
  it('produces a complete formatted report for a realistic Redux state diff', () => {
    const baseline = {
      auth: { user: { id: 1, name: 'Alice' }, token: 'tok-123' },
      api: {
        queries: {
          getUser: {
            data: { id: 1, name: 'Alice' },
            fulfilledTimeStamp: 1700000000,
            status: 'fulfilled',
            requestId: 'req-abc',
          },
        },
        subscriptions: {
          'getUser(1)': { pollingInterval: 0 },
        },
      },
      ui: { theme: 'dark', sidebar: true },
    }

    const snapshot = {
      auth: { user: { id: 1, name: 'Alice', role: 'admin' }, token: 'tok-456' },
      api: {
        queries: {
          getUser: {
            data: { id: 1, name: 'Alice' },
            fulfilledTimeStamp: 1700000999,
            status: 'fulfilled',
            requestId: 'req-xyz',
          },
        },
        subscriptions: {
          'getUser(1)': { pollingInterval: 30000 },
        },
      },
      ui: { theme: 'light', sidebar: true },
    }

    const diffs = diffSnapshots(baseline, snapshot, ['auth'])
    const report = formatDiffResults(diffs)

    // Volatile fields should be filtered
    expect(diffs.find((d) => d.path.includes('fulfilledTimeStamp'))).toBeUndefined()
    expect(diffs.find((d) => d.path.includes('status'))).toBeUndefined()
    expect(diffs.find((d) => d.path.includes('requestId'))).toBeUndefined()
    expect(diffs.find((d) => d.path.includes('subscriptions'))).toBeUndefined()

    // auth changes should be expected
    const authDiffs = diffs.filter((d) => d.path.startsWith('auth'))
    expect(authDiffs.length).toBeGreaterThan(0)
    authDiffs.forEach((d) => expect(d.expected).toBe(true))

    // ui.theme change should be unexpected
    const themeDiff = diffs.find((d) => d.path === 'ui.theme')
    expect(themeDiff).toMatchObject({ expected: false, oldValue: 'dark', newValue: 'light' })

    // Report should contain sections
    expect(report).toContain('UNEXPECTED')
    expect(report).toContain('[EXPECTED]')
  })
})
