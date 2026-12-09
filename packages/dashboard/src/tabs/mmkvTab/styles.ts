import type { SxProps, Theme } from '@mui/material/styles'

import { COLOR_SURFACE_DARK, FONT_SIZE_SM, FONT_SIZE_XXS } from '../../constants'

export const rootSx: SxProps<Theme> = { display: 'flex', height: '100%' }
export const tabsSx: SxProps<Theme> = { borderBottom: 1, borderColor: 'divider', minHeight: 40 }
export const tabItemSx: SxProps<Theme> = { minHeight: 40, fontSize: FONT_SIZE_SM }

export const metaBarSx: SxProps<Theme> = {
  px: 1.5,
  py: 0.5,
  borderBottom: 1,
  borderColor: 'divider',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
}

export const refreshButtonSx: SxProps<Theme> = { fontSize: FONT_SIZE_XXS, minHeight: 24, py: 0 }
export const searchContainerSx: SxProps<Theme> = { p: 1.5, borderBottom: 1, borderColor: 'divider' }
export const listSx: SxProps<Theme> = { overflowY: 'auto', flex: 1 }
export const detailPanelSx: SxProps<Theme> = { flex: 1, overflowY: 'auto', p: 3, minWidth: 0 }
export const detailHeaderSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 2,
  mb: 2,
}
export const selectedKeyTitleSx: SxProps<Theme> = { flexShrink: 0 }
export const valueSearchSx: SxProps<Theme> = { maxWidth: 280 }
export const jsonPaperSx: SxProps<Theme> = {
  p: 1.5,
  bgcolor: COLOR_SURFACE_DARK,
  overflow: 'hidden',
}
export const emptyStateButtonSx: SxProps<Theme> = { mt: 2 }
export const iconSmallSx: SxProps<Theme> = { fontSize: 16 }
export const iconLargeSx: SxProps<Theme> = { fontSize: 48 }
export const refreshIconSmallSx: SxProps<Theme> = { fontSize: 14 }

export const SMALL_SPINNER_SIZE = 12
export const EMPTY_STATE_SPINNER_SIZE = 16
export const RESIZABLE_PANEL_DEFAULT_WIDTH = 300
