import type { SnapshotData } from 'rn-devlens-shared'

import { loadBaseline, loadSnapshot, saveBaseline, saveSnapshot } from '../store/snapshots'

jest.mock('fs', () => ({
  existsSync: jest.fn(),
  mkdirSync: jest.fn(),
  readFileSync: jest.fn(),
  writeFileSync: jest.fn(),
  readdirSync: jest.fn(() => []),
  unlinkSync: jest.fn(),
}))

jest.mock('os', () => ({
  homedir: () => '/mock-home',
}))

import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'

const mockedExistsSync = existsSync as jest.MockedFunction<typeof existsSync>
const mockedMkdirSync = mkdirSync as jest.MockedFunction<typeof mkdirSync>
const mockedReadFileSync = readFileSync as jest.MockedFunction<typeof readFileSync>
const mockedWriteFileSync = writeFileSync as jest.MockedFunction<typeof writeFileSync>
const mockedReaddirSync = readdirSync as jest.MockedFunction<typeof readdirSync>
const _mockedUnlinkSync = unlinkSync as jest.MockedFunction<typeof unlinkSync>

const DATA_DIR = join('/mock-home', '.rn-devlens', 'data')

function makeSnapshotData(overrides?: Partial<SnapshotData>): SnapshotData {
  return {
    meta: { timestamp: '2026-03-25T12:00:00.000Z', platform: 'ios' },
    stateKeys: ['auth', 'ui'],
    fullState: { auth: { token: 'abc' }, ui: { theme: 'dark' } },
    mmkv: {
      plain: { keys: ['key1'], data: { key1: 'value1' } },
      encrypted: { keys: [], data: {} },
    },
    ...overrides,
  }
}

beforeEach(() => {
  jest.clearAllMocks()
  // By default, pretend the data directory already exists
  mockedExistsSync.mockReturnValue(true)
})

// ---------------------------------------------------------------------------
// saveSnapshot
// ---------------------------------------------------------------------------
describe('saveSnapshot', () => {
  it('writes JSON to a timestamp-based path when no name is provided', () => {
    const data = makeSnapshotData()
    const now = 1711360000000
    jest.spyOn(Date, 'now').mockReturnValue(now)

    const result = saveSnapshot(data)

    const expectedPath = join(DATA_DIR, `snapshot-${now}.json`)
    expect(result).toBe(expectedPath)
    expect(mockedWriteFileSync).toHaveBeenCalledTimes(1)
    expect(mockedWriteFileSync).toHaveBeenCalledWith(expectedPath, JSON.stringify(data, null, 2))
    ;(Date.now as unknown as jest.SpyInstance).mockRestore()
  })

  it('writes JSON to a named path when a custom name is provided', () => {
    const data = makeSnapshotData()

    const result = saveSnapshot(data, 'my-test')

    const expectedPath = join(DATA_DIR, 'snapshot-my-test.json')
    expect(result).toBe(expectedPath)
    expect(mockedWriteFileSync).toHaveBeenCalledWith(expectedPath, JSON.stringify(data, null, 2))
  })

  it('creates the data directory when it does not exist', () => {
    mockedExistsSync.mockReturnValue(false)
    const data = makeSnapshotData()

    saveSnapshot(data, 'dir-test')

    expect(mockedMkdirSync).toHaveBeenCalledWith(DATA_DIR, { recursive: true })
  })

  it('does not create the data directory when it already exists', () => {
    mockedExistsSync.mockReturnValue(true)
    const data = makeSnapshotData()

    saveSnapshot(data, 'exists-test')

    // existsSync is called (to check) but mkdirSync should NOT be called
    expect(mockedExistsSync).toHaveBeenCalled()
    expect(mockedMkdirSync).not.toHaveBeenCalled()
  })

  it('serializes the full SnapshotData object as pretty-printed JSON', () => {
    const data = makeSnapshotData({
      fullState: { nested: { deep: { value: 42 } } },
    })

    saveSnapshot(data, 'pretty')

    const writtenContent = mockedWriteFileSync.mock.calls[0][1] as string
    expect(JSON.parse(writtenContent)).toEqual(data)
    // Verify pretty-printing (2-space indent)
    expect(writtenContent).toContain('\n')
    expect(writtenContent).toContain('  ')
  })

  it('returns the full file path', () => {
    const data = makeSnapshotData()
    const result = saveSnapshot(data, 'return-path')
    expect(result).toBe(join(DATA_DIR, 'snapshot-return-path.json'))
  })
})

// ---------------------------------------------------------------------------
// loadSnapshot
// ---------------------------------------------------------------------------
describe('loadSnapshot', () => {
  it('reads and parses a snapshot file that exists', () => {
    const data = makeSnapshotData()
    const expectedPath = join(DATA_DIR, 'snapshot-my-snap.json')

    // existsSync: first call for ensureDataDir (data dir exists), second for file check
    mockedExistsSync
      .mockReturnValueOnce(true) // data dir check
      .mockReturnValueOnce(true) // file existence check
    mockedReadFileSync.mockReturnValue(JSON.stringify(data))

    const result = loadSnapshot('my-snap')

    expect(result).toEqual(data)
    expect(mockedReadFileSync).toHaveBeenCalledWith(expectedPath, 'utf-8')
  })

  it('returns null when the snapshot file does not exist', () => {
    mockedExistsSync
      .mockReturnValueOnce(true) // data dir check
      .mockReturnValueOnce(false) // file does not exist

    const result = loadSnapshot('missing')

    expect(result).toBeNull()
    expect(mockedReadFileSync).not.toHaveBeenCalled()
  })

  it('creates the data directory if needed before checking for the file', () => {
    mockedExistsSync
      .mockReturnValueOnce(false) // data dir does not exist
      .mockReturnValueOnce(false) // file does not exist either

    loadSnapshot('no-dir')

    expect(mockedMkdirSync).toHaveBeenCalledWith(DATA_DIR, { recursive: true })
  })

  it('constructs the correct path using the provided name', () => {
    mockedExistsSync.mockReturnValue(true)
    mockedReadFileSync.mockReturnValue('{}')

    loadSnapshot('test-name')

    expect(mockedReadFileSync).toHaveBeenCalledWith(
      join(DATA_DIR, 'snapshot-test-name.json'),
      'utf-8',
    )
  })
})

// ---------------------------------------------------------------------------
// saveBaseline
// ---------------------------------------------------------------------------
describe('saveBaseline', () => {
  it('writes JSON to the default baseline path when no name is provided', () => {
    const data = makeSnapshotData()

    const result = saveBaseline(data)

    const expectedPath = join(DATA_DIR, 'baseline.json')
    expect(result).toBe(expectedPath)
    expect(mockedWriteFileSync).toHaveBeenCalledWith(expectedPath, JSON.stringify(data, null, 2))
  })

  it('writes JSON to a named baseline path when a name is provided', () => {
    const data = makeSnapshotData()

    const result = saveBaseline(data, 'v2')

    const expectedPath = join(DATA_DIR, 'baseline-v2.json')
    expect(result).toBe(expectedPath)
    expect(mockedWriteFileSync).toHaveBeenCalledWith(expectedPath, JSON.stringify(data, null, 2))
  })

  it('creates the data directory when it does not exist', () => {
    mockedExistsSync.mockReturnValue(false)
    const data = makeSnapshotData()

    saveBaseline(data)

    expect(mockedMkdirSync).toHaveBeenCalledWith(DATA_DIR, { recursive: true })
  })

  it('does not create the data directory when it already exists', () => {
    mockedExistsSync.mockReturnValue(true)
    const data = makeSnapshotData()

    saveBaseline(data, 'no-mkdir')

    expect(mockedMkdirSync).not.toHaveBeenCalled()
  })

  it('returns the full file path', () => {
    const data = makeSnapshotData()
    const result = saveBaseline(data, 'path-check')
    expect(result).toBe(join(DATA_DIR, 'baseline-path-check.json'))
  })

  it('serializes the data as pretty-printed JSON', () => {
    const data = makeSnapshotData()

    saveBaseline(data)

    const writtenContent = mockedWriteFileSync.mock.calls[0][1] as string
    expect(JSON.parse(writtenContent)).toEqual(data)
    expect(writtenContent).toContain('\n')
  })
})

// ---------------------------------------------------------------------------
// loadBaseline
// ---------------------------------------------------------------------------
describe('loadBaseline', () => {
  it('reads and parses the default baseline file when no name is provided', () => {
    const data = makeSnapshotData()
    const expectedPath = join(DATA_DIR, 'baseline.json')

    mockedExistsSync.mockReturnValue(true)
    mockedReadFileSync.mockReturnValue(JSON.stringify(data))

    const result = loadBaseline()

    expect(result).toEqual(data)
    expect(mockedReadFileSync).toHaveBeenCalledWith(expectedPath, 'utf-8')
  })

  it('reads and parses a named baseline file', () => {
    const data = makeSnapshotData()
    const expectedPath = join(DATA_DIR, 'baseline-v3.json')

    mockedExistsSync.mockReturnValue(true)
    mockedReadFileSync.mockReturnValue(JSON.stringify(data))

    const result = loadBaseline('v3')

    expect(result).toEqual(data)
    expect(mockedReadFileSync).toHaveBeenCalledWith(expectedPath, 'utf-8')
  })

  it('returns null when the default baseline file does not exist', () => {
    mockedExistsSync
      .mockReturnValueOnce(true) // data dir exists
      .mockReturnValueOnce(false) // file does not exist

    const result = loadBaseline()

    expect(result).toBeNull()
    expect(mockedReadFileSync).not.toHaveBeenCalled()
  })

  it('returns null when a named baseline file does not exist', () => {
    mockedExistsSync
      .mockReturnValueOnce(true) // data dir exists
      .mockReturnValueOnce(false) // file does not exist

    const result = loadBaseline('nonexistent')

    expect(result).toBeNull()
    expect(mockedReadFileSync).not.toHaveBeenCalled()
  })

  it('creates the data directory if needed', () => {
    mockedExistsSync
      .mockReturnValueOnce(false) // data dir does not exist
      .mockReturnValueOnce(false) // file also does not exist

    loadBaseline()

    expect(mockedMkdirSync).toHaveBeenCalledWith(DATA_DIR, { recursive: true })
  })

  it('correctly parses complex nested JSON data', () => {
    const data = makeSnapshotData({
      fullState: {
        deeply: { nested: { array: [1, { key: 'val' }], flag: true } },
      },
      mmkv: {
        plain: { keys: ['a', 'b'], data: { a: [1, 2], b: { x: null } } },
        encrypted: { keys: ['secret'], data: { secret: 'encrypted-value' } },
      },
    })

    mockedExistsSync.mockReturnValue(true)
    mockedReadFileSync.mockReturnValue(JSON.stringify(data))

    const result = loadBaseline('complex')

    expect(result).toEqual(data)
  })
})

// ---------------------------------------------------------------------------
// Cross-function integration
// ---------------------------------------------------------------------------
describe('integration: save then load round-trip', () => {
  it('saveSnapshot output path matches the path loadSnapshot reads from', () => {
    const data = makeSnapshotData()
    const name = 'roundtrip'

    const savedPath = saveSnapshot(data, name)
    const expectedPath = join(DATA_DIR, `snapshot-${name}.json`)
    expect(savedPath).toBe(expectedPath)

    // Now simulate loading what was saved
    mockedExistsSync.mockReturnValue(true)
    mockedReadFileSync.mockReturnValue(JSON.stringify(data))

    const loaded = loadSnapshot(name)
    expect(loaded).toEqual(data)

    // Verify both functions targeted the same path
    expect(mockedWriteFileSync.mock.calls[0][0]).toBe(mockedReadFileSync.mock.calls[0][0])
  })

  it('saveBaseline output path matches the path loadBaseline reads from', () => {
    const data = makeSnapshotData()

    const savedPath = saveBaseline(data)
    const expectedPath = join(DATA_DIR, 'baseline.json')
    expect(savedPath).toBe(expectedPath)

    mockedExistsSync.mockReturnValue(true)
    mockedReadFileSync.mockReturnValue(JSON.stringify(data))

    const loaded = loadBaseline()
    expect(loaded).toEqual(data)

    expect(mockedWriteFileSync.mock.calls[0][0]).toBe(mockedReadFileSync.mock.calls[0][0])
  })

  it('named baseline save/load targets the same path', () => {
    const data = makeSnapshotData()
    const name = 'named-rt'

    const savedPath = saveBaseline(data, name)
    expect(savedPath).toBe(join(DATA_DIR, `baseline-${name}.json`))

    mockedExistsSync.mockReturnValue(true)
    mockedReadFileSync.mockReturnValue(JSON.stringify(data))

    const loaded = loadBaseline(name)
    expect(loaded).toEqual(data)

    expect(mockedWriteFileSync.mock.calls[0][0]).toBe(mockedReadFileSync.mock.calls[0][0])
  })
})
