import { MAX_RESPONSE_SIZE } from '../../constants'
import type { Transport } from '../../transport'
import { generateId, safeHeaders, truncateBody } from '../../utils'

/**
 *
 */
export function installFetchInterceptor(transport: Transport): () => void {
  const originalFetch = global.fetch

  global.fetch = async function patchedFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const id = generateId()
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const method =
      init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')
    const startTime = Date.now()

    try {
      transport.send({
        type: 'network_request',
        payload: {
          id,
          method: method.toUpperCase(),
          url,
          headers: safeHeaders((init?.headers ?? {}) as Record<string, string>),
          body: truncateBody(init?.body),
          timestamp: new Date().toISOString(),
        },
      })
    } catch {
      // Never break the actual request
    }

    try {
      const response = await originalFetch(input, init)

      // Skip body capture for large responses
      const contentLength = parseInt(response.headers.get('content-length') ?? '0', 10)
      if (contentLength > MAX_RESPONSE_SIZE) {
        transport.send({
          type: 'network_response',
          payload: {
            id,
            status: response.status,
            headers: safeHeaders(response.headers),
            body: `[Response body too large (${contentLength} bytes)]`,
            duration: Date.now() - startTime,
            timestamp: new Date().toISOString(),
          },
        })
        return response
      }

      // Clone to avoid consuming the body
      const cloned = response.clone()
      cloned
        .text()
        .then((text) => {
          let body: unknown = truncateBody(text)
          if (typeof body === 'string' && body.length <= MAX_RESPONSE_SIZE) {
            try {
              body = JSON.parse(body)
            } catch {
              // Keep as string
            }
          }

          transport.send({
            type: 'network_response',
            payload: {
              id,
              status: response.status,
              headers: safeHeaders(response.headers),
              body,
              duration: Date.now() - startTime,
              timestamp: new Date().toISOString(),
            },
          })
        })
        .catch(() => {
          // Ignore body read errors
        })

      return response
    } catch (error) {
      transport.send({
        type: 'network_response',
        payload: {
          id,
          status: 0,
          headers: {},
          body: error instanceof Error ? error.message : 'Network error',
          duration: Date.now() - startTime,
          timestamp: new Date().toISOString(),
        },
      })
      throw error
    }
  }

  return () => {
    global.fetch = originalFetch
  }
}
