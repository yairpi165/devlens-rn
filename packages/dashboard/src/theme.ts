import { createTheme } from '@mui/material/styles'

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#7c8fff',
      light: '#a5b4fc',
      dark: '#5c6bc0',
    },
    secondary: {
      main: '#f0a875',
    },
    error: {
      main: '#f87171',
    },
    warning: {
      main: '#fbbf24',
    },
    success: {
      main: '#4ade80',
    },
    info: {
      main: '#67e8f9',
    },
    background: {
      default: '#0f1117',
      paper: '#161822',
    },
    text: {
      primary: '#e4e5ed',
      secondary: '#7e819a',
      disabled: '#565972',
    },
    divider: '#2e3148',
  },
  typography: {
    fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
    fontSize: 13,
    h6: {
      fontWeight: 600,
      fontSize: '0.95rem',
    },
    body2: {
      fontSize: '0.8rem',
    },
    caption: {
      fontSize: '0.7rem',
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          margin: 0,
          overflow: 'hidden',
          '&::-webkit-scrollbar': {
            width: 6,
            height: 6,
          },
          '&::-webkit-scrollbar-track': {
            background: 'transparent',
          },
          '&::-webkit-scrollbar-thumb': {
            background: '#2e3148',
            borderRadius: 3,
          },
          '&::-webkit-scrollbar-thumb:hover': {
            background: '#3d4060',
          },
        },
        '*::-webkit-scrollbar': {
          width: 6,
          height: 6,
        },
        '*::-webkit-scrollbar-track': {
          background: 'transparent',
        },
        '*::-webkit-scrollbar-thumb': {
          background: '#2e3148',
          borderRadius: 3,
        },
        '*::-webkit-scrollbar-thumb:hover': {
          background: '#3d4060',
        },
        '::selection': {
          background: 'rgba(124, 143, 255, 0.3)',
        },
      },
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          minHeight: 48,
          fontSize: '0.8rem',
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: {
          height: 2,
          borderRadius: 1,
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          '&.Mui-selected': {
            backgroundColor: 'rgba(124, 143, 255, 0.08)',
            borderLeft: '2px solid #7c8fff',
            '&:hover': {
              backgroundColor: 'rgba(124, 143, 255, 0.15)',
            },
          },
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        size: 'small',
        variant: 'outlined',
      },
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            fontSize: '0.8rem',
            backgroundColor: '#1e2030',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 500,
          fontSize: '0.7rem',
        },
      },
    },
    MuiButton: {
      defaultProps: {
        size: 'small',
      },
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
        },
      },
    },
  },
})

// Syntax highlight colors for JSON viewer
export const syntaxColors = {
  key: '#7c8fff',
  string: '#f0a875',
  number: '#4ade80',
  boolean: '#67e8f9',
  null: '#565972',
}
