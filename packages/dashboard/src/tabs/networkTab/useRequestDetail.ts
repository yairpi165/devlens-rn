import { useMemo } from 'react'

import type { NetworkEntry } from '../../types'

import { tryParseJson } from './utils'

/**
 *
 */
export const useRequestDetail = (entry: NetworkEntry) => {
  const { request, response } = entry
  const statusLabel = response ? `${response.status}` : undefined
  const durationLabel = response ? `${response.duration}ms` : undefined

  const parsedRequest = useMemo(
    () => ({
      ...request,
      body: request.body != null ? tryParseJson(request.body) : request.body,
    }),
    [request],
  )

  const parsedResponse = useMemo(
    () =>
      response
        ? {
            ...response,
            body: response.body != null ? tryParseJson(response.body) : response.body,
          }
        : null,
    [response],
  )

  return {
    request: parsedRequest,
    response: parsedResponse,
    statusLabel,
    durationLabel,
  }
}
