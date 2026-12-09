import { MAX_BODY_SIZE } from '../../constants'
import type { Transport } from '../../transport'
import type { DevToolsMeta } from '../../types'
import { generateId, parseResponseHeaders, truncateBody } from '../../utils'

/**
 *
 */
export function installXHRInterceptor(transport: Transport): () => void {
  const OriginalXHR = global.XMLHttpRequest
  const originalOpen = OriginalXHR.prototype.open
  const originalSend = OriginalXHR.prototype.send
  const originalSetRequestHeader = OriginalXHR.prototype.setRequestHeader

  OriginalXHR.prototype.open = function (
    method: string,
    url: string,
    async?: boolean,
    user?: string | null,
    password?: string | null,
  ) {
    ;(this as XMLHttpRequest & { __devTools?: DevToolsMeta }).__devTools = {
      id: generateId(),
      method: method.toUpperCase(),
      url,
      headers: {} as Record<string, string>,
      startTime: 0,
    }
    return originalOpen.call(this, method, url, async ?? true, user, password)
  }

  OriginalXHR.prototype.setRequestHeader = function (name: string, value: string) {
    if ((this as XMLHttpRequest & { __devTools?: DevToolsMeta }).__devTools) {
      ;(this as XMLHttpRequest & { __devTools?: DevToolsMeta }).__devTools!.headers[name] = value
    }
    return originalSetRequestHeader.apply(this, [name, value])
  }

  OriginalXHR.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
    const meta = (this as XMLHttpRequest & { __devTools?: DevToolsMeta }).__devTools
    if (!meta) {
      return originalSend.apply(this, [body])
    }

    meta.startTime = Date.now()

    try {
      transport.send({
        type: 'network_request',
        payload: {
          id: meta.id,
          method: meta.method,
          url: meta.url,
          headers: meta.headers,
          body: truncateBody(body),
          timestamp: new Date().toISOString(),
        },
      })
    } catch {
      // Never break the actual request
    }

    this.addEventListener(
      'loadend',
      () => {
        try {
          let responseBody: unknown = truncateBody(this.responseText)
          if (typeof responseBody === 'string' && responseBody.length <= MAX_BODY_SIZE) {
            try {
              responseBody = JSON.parse(responseBody)
            } catch {
              // Keep as string
            }
          }

          transport.send({
            type: 'network_response',
            payload: {
              id: meta.id,
              status: this.status,
              headers: parseResponseHeaders(this.getAllResponseHeaders()),
              body: responseBody,
              duration: Date.now() - meta.startTime,
              timestamp: new Date().toISOString(),
            },
          })
        } catch {
          // Never crash for dev tools
        }
      },
      { once: true },
    )

    return originalSend.apply(this, [body])
  }

  return () => {
    OriginalXHR.prototype.open = originalOpen
    OriginalXHR.prototype.send = originalSend
    OriginalXHR.prototype.setRequestHeader = originalSetRequestHeader
  }
}
