import {
  COLOR_NUMBER,
  COLOR_NUMBER_BG,
  COLOR_PRIMARY_BG_SUBTLE_2,
  COLOR_PRIMARY_HOVER,
  COLOR_SUCCESS,
  COLOR_SUCCESS_BG,
  COLOR_SUCCESS_BG_MEDIUM,
  COLOR_SUCCESS_HOVER,
  COLOR_SURFACE_DARK,
  MONO_FONT,
} from '../../constants'

export const rootSx = { display: 'flex', height: '100%' }

export const transitionsHeaderSx = {
  px: 2,
  py: 1,
  borderBottom: 1,
  borderColor: 'divider',
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  cursor: 'pointer',
  bgcolor: COLOR_PRIMARY_BG_SUBTLE_2,
  '&:hover': { bgcolor: COLOR_PRIMARY_HOVER },
  userSelect: 'none',
}

export const transitionsLabelSx = {
  color: COLOR_NUMBER,
  fontWeight: 700,
  letterSpacing: 1,
}

export const transitionsCountChipSx = {
  height: 18,
  fontSize: '0.6rem',
  fontWeight: 700,
  bgcolor: COLOR_NUMBER_BG,
  color: COLOR_NUMBER,
  ml: 'auto',
}

export const swapHorizIconSx = { fontSize: 16, color: COLOR_NUMBER }

export const transitionsListExpandedSx = {
  overflowY: 'auto',
  flex: '0 1 auto',
  maxHeight: '45%',
}

export const transitionsListFullSx = {
  overflowY: 'auto',
  flex: 1,
}

export const emptyStateCenterSx = { py: 3, textAlign: 'center' }

export const routeStackHeaderSx = {
  px: 2,
  py: 1,
  borderTop: 2,
  borderBottom: 1,
  borderColor: 'divider',
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  cursor: 'pointer',
  bgcolor: COLOR_SUCCESS_BG,
  '&:hover': { bgcolor: COLOR_SUCCESS_HOVER },
  userSelect: 'none',
}

export const routeStackLabelSx = {
  color: COLOR_SUCCESS,
  fontWeight: 700,
  letterSpacing: 1,
}

export const routeStackCountChipSx = {
  height: 18,
  fontSize: '0.6rem',
  fontWeight: 700,
  bgcolor: COLOR_SUCCESS_BG_MEDIUM,
  color: COLOR_SUCCESS,
  ml: 'auto',
}

export const routeIconSx = { fontSize: 16, color: COLOR_SUCCESS }
export const routeListSx = { overflowY: 'auto', flex: 1 }

export const centerPanelSx = {
  flex: 1,
  overflowY: 'auto',
  p: 3,
  display: 'flex',
  flexDirection: 'column',
}

export const centerPanelContentSx = { flex: 1 }

export const currentRouteHeaderSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 2,
  mb: 3,
}

export const currentRouteChipSx = { fontFamily: MONO_FONT }
export const rawToggleContainerSx = { ml: 'auto' }

/**
 *
 */
export const getRawToggleIconSx = (isOpen: boolean) => ({
  color: isOpen ? 'primary.main' : 'text.disabled',
})

export const navTreePaperSx = { p: 2, bgcolor: COLOR_SURFACE_DARK }

export const rawPanelHeaderSx = {
  px: 2,
  py: 1,
  borderBottom: 1,
  borderColor: 'divider',
  display: 'flex',
  alignItems: 'center',
  gap: 1,
}

export const rawPanelIconSx = { fontSize: 16, color: 'text.secondary' }
export const rawPanelPinContainerSx = { ml: 'auto' }

/**
 *
 */
export const getRawPanelPinIconSx = (isPinned: boolean) => ({
  color: isPinned ? 'primary.main' : 'text.disabled',
})

export const rawSearchBarSx = {
  px: 2,
  py: 0.75,
  borderBottom: 1,
  borderColor: 'divider',
  display: 'flex',
  alignItems: 'center',
  gap: 1,
}

export const rawSearchChipSx = {
  height: 20,
  fontSize: '0.65rem',
  fontFamily: MONO_FONT,
}

export const rawPanelContentSx = { flex: 1, overflowY: 'auto', p: 1.5 }
export const rawPanelPaperSx = { p: 1.5, bgcolor: COLOR_SURFACE_DARK }
