import type { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { stateStore } from 'rn-devlens-shared'

import { NOT_RUNNING_MSG } from '../constants.js'
import type { ServerConnector, ToolContext, ToolDefinition } from '../types.js'
import { isRemoteMode, remoteIsAppConnected, remoteRequestSnapshot } from '../ws/remoteClient.js'

import { clearLogs } from './clearLogs.js'
import { diffWithBaseline } from './diffWithBaseline.js'
import { generateReport } from './generateReport.js'
import { getActionDetail } from './getActionDetail.js'
import { getMetroErrors } from './getMetroErrors.js'
import { getMetroLogs } from './getMetroLogs.js'
import { getMetroStatus } from './getMetroStatus.js'
import { getNavState } from './getNavState.js'
import { getSnapshotData } from './getSnapshotData.js'
import { listAnalyticsEvents } from './listAnalyticsEvents.js'
import { listNetworkRequests } from './listNetworkRequests.js'
import { listRecentActions } from './listRecentActions.js'
import { queryState } from './queryState.js'
import { saveBaseline } from './saveBaseline.js'
import { takeSnapshot } from './takeSnapshot.js'

const allTools: ToolDefinition[] = [
  takeSnapshot,
  saveBaseline,
  diffWithBaseline,
  generateReport,
  getSnapshotData,
  getMetroLogs,
  getMetroErrors,
  getMetroStatus,
  clearLogs,
  queryState,
  listRecentActions,
  listAnalyticsEvents,
  getActionDetail,
  getNavState,
  listNetworkRequests,
]

export function registerTools(server: Server, connector?: ServerConnector): void {
  const context: ToolContext = {
    requestSnapshot() {
      if (isRemoteMode()) return remoteRequestSnapshot()
      if (!connector) throw new Error('No server connector')
      return connector.requestSnapshot()
    },
    queryState(path: string) {
      if (isRemoteMode()) {
        const keys = path.split('.')
        let value: unknown = stateStore.currentState
        for (const key of keys) {
          if (value && typeof value === 'object') {
            value = (value as Record<string, unknown>)[key]
          } else {
            value = undefined
            break
          }
        }
        return Promise.resolve(value)
      }
      if (!connector) throw new Error('No server connector')
      return connector.queryState(path)
    },
    isAppConnected() {
      if (isRemoteMode()) return remoteIsAppConnected()
      return connector?.isAppConnected() ?? false
    },
  }

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: allTools.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
  }))

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: rawArgs = {} } = request.params
    const args = rawArgs as Record<string, unknown>

    // If not connected to a server, return instructions for all tools except get_metro_status
    if (!isRemoteMode() && name !== 'get_metro_status') {
      return { content: [{ type: 'text', text: NOT_RUNNING_MSG }] }
    }

    const tool = allTools.find((t) => t.name === name)
    if (!tool) {
      return { content: [{ type: 'text', text: `Unknown tool: ${name}` }] }
    }

    try {
      return await tool.handler(args, context)
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: `Error: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      }
    }
  })
}
