import { useState } from 'react'

import type { ActionDetailProps } from './types'

/**
 *
 */
export const useActionDetail = ({ action }: ActionDetailProps) => {
  const [search, setSearch] = useState('')
  const timestampLabel = new Date(action.timestamp).toLocaleString()
  const searchTerm = search || undefined

  return { search, setSearch, timestampLabel, searchTerm }
}
