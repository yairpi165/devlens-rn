import { useCallback } from 'react'

/**
 *
 */
export const useSearchField = (onChange: (value: string) => void) => {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    [onChange],
  )
  const handleClear = useCallback(() => onChange(''), [onChange])

  return { handleChange, handleClear }
}
