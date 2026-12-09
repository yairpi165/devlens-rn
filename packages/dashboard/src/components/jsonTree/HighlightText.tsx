import React from 'react'

import Typography from '@mui/material/Typography'

import { HIGHLIGHT_BG } from './constants'
import type { HighlightTextProps } from './types'
import { useHighlightText } from './useHighlightText'

/**
 *
 */
export const HighlightText: React.FC<HighlightTextProps> = (props) => {
  const { text, search } = props
  const { textSx } = useHighlightText(props)

  if (!search)
    return (
      <Typography component="span" sx={textSx}>
        {text}
      </Typography>
    )

  const lowerText = text.toLowerCase()
  const lowerSearch = search.toLowerCase()
  const parts: React.ReactNode[] = []
  let lastIndex = 0

  let idx = lowerText.indexOf(lowerSearch)
  while (idx !== -1) {
    if (idx > lastIndex) {
      parts.push(<span key={`t${lastIndex}`}>{text.slice(lastIndex, idx)}</span>)
    }
    parts.push(
      <span key={`h${idx}`} style={styles.highlight}>
        {text.slice(idx, idx + search.length)}
      </span>,
    )
    lastIndex = idx + search.length
    idx = lowerText.indexOf(lowerSearch, lastIndex)
  }
  if (lastIndex < text.length) {
    parts.push(<span key={`t${lastIndex}`}>{text.slice(lastIndex)}</span>)
  }

  return (
    <Typography component="span" sx={textSx}>
      {parts}
    </Typography>
  )
}

const styles = {
  highlight: {
    backgroundColor: HIGHLIGHT_BG,
    borderRadius: 2,
    padding: '0 1px',
  },
}
