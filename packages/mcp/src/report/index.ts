import { execSync } from 'child_process'
import { writeFileSync } from 'fs'
import os from 'os'
import { join } from 'path'
import type { SnapshotData } from 'rn-devlens-shared'

import { diffSnapshots } from '../store/diff.js'
import { ensureDataDir } from '../store/snapshots.js'

import { renderDiffTab } from './renderDiffTab.js'
import { renderJsonTree } from './renderJsonTree.js'
import { REPORT_CSS, REPORT_SCRIPT } from './styles.js'

export function generateHtmlReport(
  baseline: SnapshotData,
  snapshot: SnapshotData,
  expectedKeys?: string[],
): string {
  const diffs = [
    ...diffSnapshots(baseline.fullState, snapshot.fullState, expectedKeys),
    ...diffSnapshots(baseline.mmkv, snapshot.mmkv, expectedKeys).map((d) => ({
      ...d,
      path: `mmkv.${d.path}`,
    })),
  ]

  const unexpectedCount = diffs.filter((d) => !d.expected).length

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Dev Tools — Snapshot Report</title>
<style>${REPORT_CSS}</style>
</head>
<body>
<div class="tabs">
  <div class="tab active" onclick="showTab(event, 'baseline')">Baseline</div>
  <div class="tab" onclick="showTab(event, 'snapshot')">Snapshot</div>
  <div class="tab" onclick="showTab(event, 'diff')">Diff (${unexpectedCount} unexpected)</div>
</div>
<div id="baseline" class="tab-content active">
  <div class="meta">Baseline — ${baseline.meta.timestamp} (${baseline.meta.platform})</div>
  ${renderJsonTree(baseline.fullState)}
</div>
<div id="snapshot" class="tab-content">
  <div class="meta">Snapshot — ${snapshot.meta.timestamp} (${snapshot.meta.platform})</div>
  ${renderJsonTree(snapshot.fullState)}
</div>
<div id="diff" class="tab-content">
  ${renderDiffTab(diffs)}
</div>
<script>${REPORT_SCRIPT}</script>
</body>
</html>`

  ensureDataDir()
  const reportPath = join(os.homedir(), '.rn-devlens', 'data', 'report.html')
  writeFileSync(reportPath, html)

  // Try to open in browser
  try {
    const platform = process.platform
    if (platform === 'darwin') execSync(`open "${reportPath}"`)
    else if (platform === 'linux') execSync(`xdg-open "${reportPath}"`)
    else if (platform === 'win32') execSync(`start "" "${reportPath}"`)
  } catch {
    // Ignore open errors
  }

  return reportPath
}
