import React from 'react'

import BoltIcon from '@mui/icons-material/Bolt'
import SearchOffIcon from '@mui/icons-material/SearchOff'
import Box from '@mui/material/Box'
import List from '@mui/material/List'

import { EmptyState } from '../emptyState'

import { ActionItem } from './ActionItem'
import type { ActionListProps } from './types'
import { useActionList } from './useActionList'

/**
 *
 */
export const ActionList: React.FC<ActionListProps> = ({
  actions,
  selectedIndex,
  onSelect,
  isFiltered,
}) => {
  const { enrichedItems } = useActionList({ actions })

  return (
    <Box sx={styles.box}>
      {actions.length === 0 ? (
        isFiltered ? (
          <EmptyState icon={<SearchOffIcon sx={styles.icon} />} title="No matching actions" />
        ) : (
          <EmptyState icon={<BoltIcon sx={styles.icon} />} title="Waiting for actions..." />
        )
      ) : (
        <List disablePadding dense>
          {enrichedItems.map(({ action, index, key }) => {
            return (
              <ActionItem
                key={key}
                action={action}
                index={index}
                isSelected={index === selectedIndex}
                onSelect={onSelect}
              />
            )
          })}
        </List>
      )}
    </Box>
  )
}

const styles = {
  box: {
    overflowY: 'auto',
    height: '100%',
  },
  icon: {
    fontSize: 40,
  },
}
