import { EventEmitter } from 'events'
import { PassThrough } from 'stream'

import { setupPortForwarding } from '../portForwarding.js'

type FakeChild = EventEmitter & {
  stdout: PassThrough
  stderr: PassThrough
  stdin: null
  kill: jest.Mock
}

type Behavior = (child: FakeChild) => void
type SpawnCall = { cmd: string; args: readonly string[] }

const spawnCalls: SpawnCall[] = []
let behaviorMap: Record<string, Behavior> = {}

jest.mock('child_process', () => ({
  spawn: jest.fn((cmd: string, args: readonly string[]) => {
    const call: SpawnCall = { cmd, args }
    spawnCalls.push(call)
    const child = makeFakeChild()

    const fullKey = `${cmd} ${args.join(' ')}`
    const behavior = behaviorMap[fullKey] ?? behaviorMap[cmd]
    if (behavior) {
      Promise.resolve().then(() => behavior(child))
    } else {
      process.nextTick(() => child.emit('error', new Error('ENOENT')))
    }
    return child
  }),
}))

function makeFakeChild(): FakeChild {
  const emitter = new EventEmitter() as FakeChild
  emitter.stdout = new PassThrough()
  emitter.stderr = new PassThrough()
  emitter.stdin = null
  emitter.kill = jest.fn()
  return emitter
}

function replyWith(stdout: string, code = 0): Behavior {
  return (child) => {
    child.stdout.write(stdout)
    child.stdout.end()
    process.nextTick(() => child.emit('exit', code))
  }
}

beforeEach(() => {
  spawnCalls.length = 0
  behaviorMap = {}
})

describe('setupPortForwarding', () => {
  it('returns empty results when adb is not installed', async () => {
    const result = await setupPortForwarding(8766)
    expect(result.androidUdids).toEqual([])
  })

  it('runs adb reverse for each connected Android device', async () => {
    behaviorMap = {
      'adb devices': replyWith(
        'List of devices attached\nemulator-5554\tdevice\nABCD1234\tdevice\n',
      ),
      'adb -s emulator-5554 reverse tcp:8766 tcp:8766': replyWith(''),
      'adb -s ABCD1234 reverse tcp:8766 tcp:8766': replyWith(''),
    }

    const result = await setupPortForwarding(8766)

    expect(result.androidUdids).toEqual(['emulator-5554', 'ABCD1234'])
    const adbReverseCalls = spawnCalls.filter((c) => c.cmd === 'adb' && c.args.includes('reverse'))
    expect(adbReverseCalls).toHaveLength(2)
  })

  it('skips unauthorized Android devices', async () => {
    behaviorMap = {
      'adb devices': replyWith(
        'List of devices attached\nABCD1234\tdevice\nBADDEV\tunauthorized\n',
      ),
      'adb -s ABCD1234 reverse tcp:8766 tcp:8766': replyWith(''),
    }

    const result = await setupPortForwarding(8766)

    expect(result.androidUdids).toEqual(['ABCD1234'])
    const adbReverseCalls = spawnCalls.filter((c) => c.cmd === 'adb' && c.args.includes('reverse'))
    expect(adbReverseCalls).toHaveLength(1)
  })

  it('returns empty list when adb shows no devices', async () => {
    behaviorMap = {
      'adb devices': replyWith('List of devices attached\n'),
    }

    const result = await setupPortForwarding(8766)

    expect(result.androidUdids).toEqual([])
  })

  it('skips a device when its reverse command fails', async () => {
    behaviorMap = {
      'adb devices': replyWith('List of devices attached\nGOOD\tdevice\nOFFLINE\tdevice\n'),
      'adb -s GOOD reverse tcp:8766 tcp:8766': replyWith(''),
      'adb -s OFFLINE reverse tcp:8766 tcp:8766': replyWith('', 1),
    }

    const result = await setupPortForwarding(8766)

    expect(result.androidUdids).toEqual(['GOOD'])
  })

  it('does not consult iOS tools (iproxy cannot forward device → Mac on iOS)', async () => {
    behaviorMap = {
      'adb devices': replyWith('List of devices attached\n'),
    }

    await setupPortForwarding(8766)

    expect(spawnCalls.find((c) => c.cmd === 'iproxy')).toBeUndefined()
    expect(spawnCalls.find((c) => c.cmd === 'idevice_id')).toBeUndefined()
    expect(spawnCalls.find((c) => c.cmd === 'which')).toBeUndefined()
  })

  it('handles command timeout by killing child and returning empty', async () => {
    behaviorMap = {
      'adb devices': (_child) => {
        // Never emit exit — let the timeout fire
      },
    }

    jest.useFakeTimers()
    const promise = setupPortForwarding(8766)
    jest.advanceTimersByTime(5_000)
    jest.useRealTimers()

    const result = await promise
    expect(result.androidUdids).toEqual([])
  })

  it('handles spawn throwing synchronously', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const cp = require('child_process') as { spawn: jest.Mock }
    cp.spawn.mockImplementationOnce(() => {
      throw new Error('spawn EACCES')
    })

    const result = await setupPortForwarding(8766)
    expect(result.androidUdids).toEqual([])
  })
})
