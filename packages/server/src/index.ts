import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import http, { createServer } from 'http'
import type { ServerConnector } from 'rn-devlens-mcp'
import { registerTools, setRemoteMode } from 'rn-devlens-mcp'

import { createDashboardApp } from './dashboard/serve.js'
import { createWebSocketServer, isAppConnected, queryState, requestSnapshot } from './ws/server.js'
import { DASHBOARD_PORT, LOG_PREFIX, SERVER_CHECK_TIMEOUT } from './constants.js'
import { setupPortForwarding } from './portForwarding.js'

function isServerRunning(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}/api/state`, (res) => {
      res.resume()
      resolve(res.statusCode === 200)
    })
    req.on('error', () => resolve(false))
    req.setTimeout(SERVER_CHECK_TIMEOUT, () => {
      req.destroy()
      resolve(false)
    })
  })
}

function startDashboardServer(options?: { noDashboard?: boolean }): Promise<void> {
  return new Promise((resolve, reject) => {
    const app = createDashboardApp()
    const httpServer = createServer(app)

    httpServer.once('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        reject(new Error(`Port ${DASHBOARD_PORT} already in use`))
      } else {
        reject(err)
      }
    })

    httpServer.listen(DASHBOARD_PORT, () => {
      createWebSocketServer(httpServer)

      console.error(`${LOG_PREFIX} Dashboard: http://localhost:${DASHBOARD_PORT}`)
      console.error(`${LOG_PREFIX} WebSocket: ws://localhost:${DASHBOARD_PORT}/bridge`)

      setupPortForwarding(DASHBOARD_PORT).catch(() => {
        // Port forwarding is best-effort; failure should not block startup
      })

      if (!options?.noDashboard) {
        import('open')
          .then(({ default: open }) => {
            open(`http://localhost:${DASHBOARD_PORT}`).catch(() => {})
          })
          .catch(() => {})
      }
      resolve()
    })
  })
}

async function startMcpClient(): Promise<void> {
  const running = await isServerRunning(DASHBOARD_PORT)

  if (running) {
    setRemoteMode(DASHBOARD_PORT)
    console.error(`${LOG_PREFIX} Connected to existing server`)
  } else {
    console.error(`${LOG_PREFIX} No server running — MCP tools will show instructions`)
  }

  const mcpServer = new Server(
    { name: 'rn-devlens', version: '0.1.0' },
    { capabilities: { tools: {} } },
  )

  const connector: ServerConnector = {
    requestSnapshot,
    queryState,
    isAppConnected,
  }

  registerTools(mcpServer, connector)

  const transport = new StdioServerTransport()
  await mcpServer.connect(transport)

  console.error(`${LOG_PREFIX} MCP server ready (stdio)`)
}

export async function startServer(options?: {
  mcpOnly?: boolean
  noDashboard?: boolean
}): Promise<void> {
  if (options?.mcpOnly) {
    await startMcpClient()
    return
  }

  await startDashboardServer(options)
  console.error(`${LOG_PREFIX} Server running`)
}

// Direct execution
const isDirectRun = process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js')
if (isDirectRun) {
  const mcpOnly = process.argv.includes('--mcp-only')
  const noDashboard = process.argv.includes('--no-dashboard')
  startServer({ mcpOnly, noDashboard }).catch((err) => {
    console.error('Failed to start rn-devlens:', err)
    process.exit(1)
  })
}
