import type { Transport } from '../../transport'

import { installFetchInterceptor } from './fetch'
import { installXHRInterceptor } from './xhr'

export function installNetworkPlugin(transport: Transport): () => void {
  const uninstallFetch = installFetchInterceptor(transport)
  const uninstallXHR = installXHRInterceptor(transport)

  return () => {
    uninstallFetch()
    uninstallXHR()
  }
}
