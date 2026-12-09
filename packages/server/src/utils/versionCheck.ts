import { createRequire } from 'module'

import { VERSION_CHECK_TIMEOUT } from '../constants.js'

type VersionInfo = {
  current: string
  latest: string | null
  updateAvailable: boolean
}

let cachedResult: VersionInfo | null = null

function getCurrentVersion(): string {
  const require = createRequire(import.meta.url)
  const pkg = require('../../package.json') as { version: string }
  return pkg.version
}

async function fetchLatestVersion(
  packageName: string,
  registryUrl: string,
): Promise<string | null> {
  try {
    const encoded = packageName.replace('/', '%2f')
    const url = `${registryUrl}/${encoded}`
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), VERSION_CHECK_TIMEOUT)

    const response = await fetch(url, { signal: controller.signal })
    clearTimeout(timeout)

    if (!response.ok) return null

    const data = (await response.json()) as { 'dist-tags'?: { latest?: string } }
    return data?.['dist-tags']?.latest ?? null
  } catch {
    return null
  }
}

function isNewer(latest: string, current: string): boolean {
  const [lMaj, lMin, lPatch] = latest.split('.').map(Number)
  const [cMaj, cMin, cPatch] = current.split('.').map(Number)
  if (lMaj !== cMaj) return lMaj > cMaj
  if (lMin !== cMin) return lMin > cMin
  return lPatch > cPatch
}

/**
 *
 */
export async function checkLatestVersion(
  packageName: string,
  registryUrl: string,
): Promise<VersionInfo> {
  if (cachedResult) return cachedResult

  const current = getCurrentVersion()
  const latest = await fetchLatestVersion(packageName, registryUrl)

  cachedResult = {
    current,
    latest,
    updateAvailable: latest !== null && isNewer(latest, current),
  }
  return cachedResult
}
