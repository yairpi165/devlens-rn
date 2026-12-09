/**
 * Integration test helper: starts a REAL Express + WebSocket server on a random port.
 *
 * Uses the real DevLensServer class — no mocks. Each call returns a fully
 * isolated server instance that can be torn down cleanly.
 */

import express from 'express'
import http from 'http'

import { stateStore } from '../../../store/stateStore'
import { DevLensServer } from '../../../ws/server'

export type TestServer = {
  port: number
  httpServer: http.Server
  devlens: DevLensServer
  close: () => Promise<void>
}

function createTestApp(): express.Express {
  const app = express()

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
    const limit = parseInt(req.query.limit as string) || 50
    res.json(stateStore.actions.slice(-limit))
  })

  app.get('/api/requests', (req, res) => {
    const limit = parseInt(req.query.limit as string) || 50
    res.json(stateStore.requests.slice(-limit))
  })

  app.get('/api/nav', (_req, res) => {
    res.json(stateStore.navState)
  })

  app.get('/api/console', (req, res) => {
    const limit = parseInt(req.query.limit as string) || 100
    res.json(stateStore.consoleEntries.slice(-limit))
  })

  return app
}

export async function startTestServer(): Promise<TestServer> {
  const app = createTestApp()
  const httpServer = http.createServer(app)
  const devlens = new DevLensServer(httpServer)

  await new Promise<void>((resolve, reject) => {
    httpServer.on('error', reject)
    httpServer.listen(0, () => resolve())
  })

  const address = httpServer.address()
  if (!address || typeof address === 'string') {
    throw new Error('Failed to get server address')
  }

  return {
    port: address.port,
    httpServer,
    devlens,
    close: async () => {
      // DevLensServer.close() handles: timers, sockets, WSS, stateStore
      devlens.close()
      // Give async close events time to settle
      await new Promise((r) => setTimeout(r, 50))
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve())
      })
    },
  }
}
