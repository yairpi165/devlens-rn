import React from 'react'

import ClearIcon from '@mui/icons-material/Clear'
import SearchIcon from '@mui/icons-material/Search'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'

import type { SearchFieldProps } from './types'
import { useSearchField } from './useSearchField'

/**
 *
 */
export const SearchField: React.FC<SearchFieldProps> = ({
  value,
  onChange,
  placeholder,
  fullWidth = true,
  sx,
}) => {
  const { handleChange, handleClear } = useSearchField(onChange)

  return (
    <TextField
      fullWidth={fullWidth}
      placeholder={placeholder}
      value={value}
      onChange={handleChange}
      sx={sx}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <SearchIcon sx={styles.searchIcon} />
          </InputAdornment>
        ),
        endAdornment: value ? (
          <InputAdornment position="end">
            <IconButton size="small" onClick={handleClear} edge="end" sx={styles.clearButton}>
              <ClearIcon sx={styles.clearIcon} />
            </IconButton>
          </InputAdornment>
        ) : null,
      }}
    />
  )
}

const styles = {
  searchIcon: { fontSize: 18, color: 'text.disabled' },
  clearButton: { p: 0.25 },
  clearIcon: { fontSize: 16, color: 'text.disabled' },
} as const
