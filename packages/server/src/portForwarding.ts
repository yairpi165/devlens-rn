import { spawn } from 'child_process'

import { DEVICE_DETECT_TIMEOUT, LOG_PREFIX, PORT_FORWARD_TIMEOUT } from './constants.js'

export type PortForwarding = {
  androidUdids: string[]
}

/**
 * Auto-sets up port forwarding for USB-connected Android devices so the app
 * can reach the DevLens server via `localhost:<port>`. Safe no-op when `adb`
 * is not on PATH.
 *
 * iOS USB is intentionally not handled: iproxy only forwards Mac → Device,
 * and iOS provides no standard tool for Device → Mac forwarding. iOS users
 * connect via Wi-Fi (scriptURL detection in the bridge handles the host).
 */
export async function setupPortForwarding(port: number): Promise<PortForwarding> {
  const androidUdids = await setupAndroidReverse(port)
  if (androidUdids.length > 0) {
    console.error(
      `${LOG_PREFIX} adb reverse set for ${androidUdids.length} device(s): ${androidUdids.join(', ')}`,
    )
  } else {
    console.error(`${LOG_PREFIX} No Android devices detected (adb reverse skipped)`)
  }
  return { androidUdids }
}

async function setupAndroidReverse(port: number): Promise<string[]> {
  const listOutput = await runCommand('adb', ['devices'], DEVICE_DETECT_TIMEOUT)
  if (listOutput === null) return []

  const udids = parseAdbDevicesOutput(listOutput)
  const successful: string[] = []

  for (const udid of udids) {
    const result = await runCommand(
      'adb',
      ['-s', udid, 'reverse', `tcp:${port}`, `tcp:${port}`],
      PORT_FORWARD_TIMEOUT,
    )
    if (result !== null) {
      successful.push(udid)
    }
  }

  return successful
}

function parseAdbDevicesOutput(output: string): string[] {
  // Format:
  //   List of devices attached
  //   <udid>\tdevice
  //   <udid>\tunauthorized   ← skip these
  return output
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.endsWith('\tdevice'))
    .map((line) => line.split('\t')[0])
    .filter((udid) => udid.length > 0)
}

/**
 * Runs a command and returns stdout on exit code 0, or null on any failure
 * (missing binary, non-zero exit, timeout). Never throws.
 */
async function runCommand(cmd: string, args: string[], timeoutMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    let settled = false
    let stdout = ''

    const settle = (value: string | null): void => {
      if (settled) return
      settled = true
      resolve(value)
    }

    try {
      const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] })
      const timer = setTimeout(() => {
        try {
          child.kill('SIGKILL')
        } catch {
          // ignore
        }
        settle(null)
      }, timeoutMs)

      child.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString()
      })
      child.on('error', () => {
        clearTimeout(timer)
        settle(null)
      })
      child.on('exit', (code) => {
        clearTimeout(timer)
        settle(code === 0 ? stdout : null)
      })
    } catch {
      settle(null)
    }
  })
}
