import express from 'express'
import { existsSync } from 'fs'
import type { ServerResponse as HttpServerResponse } from 'http'
import { createProxyMiddleware } from 'http-proxy-middleware'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

import {
  DEFAULT_ACTIONS_LIMIT,
  DEFAULT_CONSOLE_LIMIT,
  DEFAULT_REQUESTS_LIMIT,
  LOG_PREFIX,
  REGISTRY_URL,
  SERVER_PACKAGE_NAME,
  VITE_DEV_PORT,
} from '../constants.js'
import { stateStore } from '../store/stateStore.js'
import { checkLatestVersion } from '../utils/versionCheck.js'

function isViteRunning(): boolean {
  return !!process.env.DEVLENS_DEV
}

/**
 *
 */
export function createDashboardApp(): express.Express {
  const app = express()

  // Version check endpoint
  app.get('/api/version', async (_req, res) => {
    const result = await checkLatestVersion(SERVER_PACKAGE_NAME, REGISTRY_URL)
    res.json(result)
  })

  // REST API for dashboard (fallback when WebSocket isn't available)
  app.get('/api/state', (_req, res) => {
    res.json({
      actions: stateStore.actions,
      requests: stateStore.requests,
      navState: stateStore.navState,
      consoleEntries: stateStore.consoleEntries,
      snapshot: stateStore.latestSnapshot,
    })
  })

  app.get('/api/actions', (req, res) => {
    const limit = Number(req.query.limit) || DEFAULT_ACTIONS_LIMIT
    res.json(stateStore.actions.slice(-limit))
  })

  app.get('/api/requests', (req, res) => {
    const limit = Number(req.query.limit) || DEFAULT_REQUESTS_LIMIT
    res.json(stateStore.requests.slice(-limit))
  })

  app.get('/api/nav', (_req, res) => {
    res.json(stateStore.navState)
  })

  app.get('/api/console', (req, res) => {
    const limit = Number(req.query.limit) || DEFAULT_CONSOLE_LIMIT
    res.json(stateStore.consoleEntries.slice(-limit))
  })

  // In dev mode, proxy to Vite dev server for hot reload
  if (isViteRunning()) {
    console.error(`${LOG_PREFIX} Dev mode — proxying dashboard to Vite on port ${VITE_DEV_PORT}`)
    const viteProxy = createProxyMiddleware({
      target: `http://localhost:${VITE_DEV_PORT}`,
      changeOrigin: true,
      on: {
        error: (_err, _req, res) => {
          if ('writeHead' in res) {
            const httpRes = res as HttpServerResponse
            httpRes.writeHead(503, { 'Content-Type': 'text/html' })
            httpRes.end(
              '<html><body style="font-family:monospace;background:#1e1e1e;color:#d4d4d4;padding:40px;text-align:center">' +
                '<h1>Waiting for Vite...</h1><p>Dashboard dev server is starting. Refresh in a moment.</p></body></html>',
            )
          }
        },
      },
    })
    app.use(viteProxy)
    return app
  }

  // Serve dashboard static files
  const serverRoot = join(dirname(fileURLToPath(import.meta.url)), '../..')
  const bundledDashboard = join(serverRoot, 'public')
  const monorepoFallback = join(serverRoot, '../dashboard/dist')
  const dashboardDist = existsSync(bundledDashboard) ? bundledDashboard : monorepoFallback

  if (existsSync(dashboardDist)) {
    app.use(express.static(dashboardDist))
    app.get('*', (_req, res) => {
      res.sendFile(join(dashboardDist, 'index.html'))
    })
  } else {
    app.get('/', (_req, res) => {
      res.send(`
        <html>
          <body style="font-family: monospace; background: #1e1e1e; color: #d4d4d4; padding: 40px; text-align: center;">
            <h1>RN DevLens</h1>
            <p>Dashboard not built yet. Run <code>yarn build:dashboard</code> first.</p>
            <p>Or run <code>yarn workspace rn-devlens-dashboard dev</code> for development.</p>
            <hr style="border-color: #333; margin: 20px 0;" />
            <p>API endpoints available:</p>
            <ul style="list-style: none;">
              <li><a href="/api/state" style="color: #569cd6;">/api/state</a></li>
              <li><a href="/api/actions" style="color: #569cd6;">/api/actions</a></li>
              <li><a href="/api/requests" style="color: #569cd6;">/api/requests</a></li>
              <li><a href="/api/nav" style="color: #569cd6;">/api/nav</a></li>
              <li><a href="/api/console" style="color: #569cd6;">/api/console</a></li>
            </ul>
          </body>
        </html>
      `)
    })
  }

  return app
}
