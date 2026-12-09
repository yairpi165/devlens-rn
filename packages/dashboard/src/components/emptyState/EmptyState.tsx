import React from 'react'

import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import type { EmptyStateProps } from './types'

/**
 *
 */
export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, children }) => (
  <Box sx={styles.container}>
    <Box sx={styles.icon}>{icon}</Box>
    <Typography variant="body2" color="text.secondary" fontWeight={500}>
      {title}
    </Typography>
    {description && (
      <Typography variant="caption" color="text.disabled" sx={styles.description}>
        {description}
      </Typography>
    )}
    {children}
  </Box>
)

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: 1.5,
    textAlign: 'center',
    p: 4,
  },
  icon: {
    color: 'text.disabled',
    opacity: 0.5,
    fontSize: 48,
  },
  description: {
    maxWidth: 280,
  },
} as const
