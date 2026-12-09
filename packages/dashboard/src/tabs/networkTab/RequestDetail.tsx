import React from 'react'

import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'

import { JsonTree } from '../../components/jsonTree'
import { COLOR_SURFACE_DARK, MONO_FONT } from '../../constants'

import type { RequestDetailProps, SectionProps } from './types'
import { useRequestDetail } from './useRequestDetail'
import { statusChipColor } from './utils'

// ── Sx constants ────────────────────────────────────────────────────

const sectionRootSx = { mb: 3 } as const

const sectionTitleSx = { display: 'block', mb: 1 } as const

const sectionPaperSx = { p: 1.5, bgcolor: COLOR_SURFACE_DARK, overflow: 'hidden' } as const

const detailHeaderSx = { display: 'flex', alignItems: 'center', gap: 1, mb: 2 } as const

const detailUrlSx = {
  fontFamily: MONO_FONT,
  wordBreak: 'break-all',
  minWidth: 0,
} as const

const responseHeaderSx = { display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 } as const

// ── Section ─────────────────────────────────────────────────────────

const Section: React.FC<SectionProps> = ({ title, children }) => (
  <Box sx={sectionRootSx}>
    <Typography variant="overline" color="text.secondary" sx={sectionTitleSx}>
      {title}
    </Typography>
    <Paper sx={sectionPaperSx}>{children}</Paper>
  </Box>
)

// ── RequestDetail ───────────────────────────────────────────────────

/**
 *
 */
export const RequestDetail: React.FC<RequestDetailProps> = ({ entry }) => {
  const { request, response, statusLabel, durationLabel } = useRequestDetail(entry)

  return (
    <Box>
      <Box sx={detailHeaderSx}>
        <Chip label={request.method} size="small" color="primary" />
        <Typography variant="body2" sx={detailUrlSx}>
          {request.url}
        </Typography>
      </Box>

      <Section title="Request Headers">
        <JsonTree data={request.headers} />
      </Section>

      {request.body != null && (
        <Section title="Request Body">
          <JsonTree data={request.body} />
        </Section>
      )}

      {response && (
        <>
          <Box sx={responseHeaderSx}>
            <Chip label={statusLabel} size="small" color={statusChipColor(response.status)} />
            <Typography variant="caption" color="text.secondary">
              {durationLabel}
            </Typography>
          </Box>
          <Section title="Response Headers">
            <JsonTree data={response.headers} />
          </Section>
          {response.body != null && (
            <Section title="Response Body">
              <JsonTree data={response.body} />
            </Section>
          )}
        </>
      )}
    </Box>
  )
}
