import type { SxProps, Theme } from '@mui/material/styles'

export type SearchFieldProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  fullWidth?: boolean
  sx?: SxProps<Theme>
}
