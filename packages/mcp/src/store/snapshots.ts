import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import os from 'os'
import { join, resolve } from 'path'
import type { SnapshotData } from 'rn-devlens-shared'

const DATA_DIR = join(os.homedir(), '.rn-devlens', 'data')
const MAX_UNNAMED_SNAPSHOTS = 10

/**
 *
 */
export function ensureDataDir(): void {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true })
  }
}

function safeName(name: string): string {
  return name.replace(/[/\\]/g, '_')
}

function snapshotPath(name?: string): string {
  ensureDataDir()
  const file = name ? `snapshot-${safeName(name)}.json` : `snapshot-${Date.now()}.json`
  const full = resolve(DATA_DIR, file)
  if (!full.startsWith(DATA_DIR)) throw new Error('Invalid snapshot name')
  return full
}

function baselinePath(name?: string): string {
  ensureDataDir()
  const file = name ? `baseline-${safeName(name)}.json` : 'baseline.json'
  const full = resolve(DATA_DIR, file)
  if (!full.startsWith(DATA_DIR)) throw new Error('Invalid baseline name')
  return full
}

/**
 *
 */
function pruneUnnamedSnapshots(): void {
  ensureDataDir()
  const unnamedPattern = /^snapshot-(\d+)\.json$/
  const files = readdirSync(DATA_DIR)
    .filter((f) => unnamedPattern.test(f))
    .sort()
  if (files.length > MAX_UNNAMED_SNAPSHOTS) {
    const toDelete = files.slice(0, files.length - MAX_UNNAMED_SNAPSHOTS)
    for (const file of toDelete) {
      unlinkSync(join(DATA_DIR, file))
    }
  }
}

/**
 *
 */
export function saveSnapshot(data: SnapshotData, name?: string): string {
  const path = snapshotPath(name)
  writeFileSync(path, JSON.stringify(data, null, 2))
  if (!name) pruneUnnamedSnapshots()
  return path
}

/**
 *
 */
export function loadSnapshot(name: string): SnapshotData | null {
  const path = snapshotPath(name)
  if (!existsSync(path)) return null
  return JSON.parse(readFileSync(path, 'utf-8'))
}

/**
 *
 */
export function saveBaseline(data: SnapshotData, name?: string): string {
  const path = baselinePath(name)
  writeFileSync(path, JSON.stringify(data, null, 2))
  return path
}

/**
 *
 */
export function loadBaseline(name?: string): SnapshotData | null {
  const path = baselinePath(name)
  if (!existsSync(path)) return null
  return JSON.parse(readFileSync(path, 'utf-8'))
}
