import type { SnapshotData } from 'rn-devlens-shared'

export type ServerConnector = {
  requestSnapshot: () => Promise<SnapshotData>
  queryState: (path: string) => Promise<unknown>
  isAppConnected: () => boolean
}

export type ToolContext = ServerConnector

export type ToolResult = {
  content: Array<{ type: string; text: string }>
  isError?: boolean
}

export type ToolDefinition = {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  handler: (args: Record<string, unknown>, context: ToolContext) => Promise<ToolResult>
}
