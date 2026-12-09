import { useCallback, useState } from 'react'

/**
 *
 */
export const useCollapsible = (initialExpanded: boolean) => {
  const [expanded, setExpanded] = useState(initialExpanded)
  const handleToggle = useCallback(() => setExpanded((prev) => !prev), [])
  return { expanded, handleToggle }
}
