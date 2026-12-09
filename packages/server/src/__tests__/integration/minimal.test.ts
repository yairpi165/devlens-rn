import express from 'express'
import http from 'http'
import WebSocket from 'ws'

import { DevLensServer } from '../../ws/server'

jest.setTimeout(10_000)

it('dashboard init works after bridge connects', async () => {
  const httpServer = http.createServer(express())
  const devlens = new DevLensServer(httpServer)

  await new Promise<void>((resolve) => httpServer.listen(0, resolve))
  const port = (httpServer.address() as { port: number }).port

  // Connect bridge first
  const bridgeWs = new WebSocket(`ws://localhost:${port}/bridge`)
  await new Promise<void>((resolve, reject) => {
    bridgeWs.once('open', resolve)
    bridgeWs.once('error', reject)
  })

  // Send some data through bridge
  bridgeWs.send(
    JSON.stringify({
      type: 'action',
      payload: { type: 'TEST', timestamp: new Date().toISOString() },
    }),
  )

  await new Promise((r) => setTimeout(r, 200))

  // Now connect dashboard
  const dashboardWs = new WebSocket(`ws://localhost:${port}/dashboard`)
  const msg = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('No init')), 3000)
    dashboardWs.on('message', (data) => {
      clearTimeout(timer)
      resolve(data.toString())
    })
    dashboardWs.once('error', reject)
  })

  const parsed = JSON.parse(msg)
  expect(parsed.type).toBe('init')
  expect(parsed.payload.appConnected).toBe(true)
  expect(parsed.payload.actions).toHaveLength(1)

  bridgeWs.terminate()
  dashboardWs.terminate()
  devlens.close()
  await new Promise<void>((resolve) => httpServer.close(() => resolve()))
})
