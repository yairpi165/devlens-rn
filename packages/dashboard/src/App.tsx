import React, { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'

import BoltIcon from '@mui/icons-material/Bolt'
import ExploreIcon from '@mui/icons-material/Explore'
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord'
import InsightsIcon from '@mui/icons-material/Insights'
import PublicIcon from '@mui/icons-material/Public'
import StorageIcon from '@mui/icons-material/Storage'
import TerminalIcon from '@mui/icons-material/Terminal'
import UpgradeIcon from '@mui/icons-material/Upgrade'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import { useWebSocketConnection } from './hooks/useWebSocket'
import { useDevToolsStore } from './store'
import { AnalyticsTab, MetroTab, MMKVTab, NavigationTab, NetworkTab, StateTab } from './tabs'

const TABS = [
  { path: '/state', label: 'State', icon: <BoltIcon fontSize="small" /> },
  { path: '/storage', label: 'Storage', icon: <StorageIcon fontSize="small" /> },
  { path: '/network', label: 'Network', icon: <PublicIcon fontSize="small" /> },
  { path: '/navigation', label: 'Navigation', icon: <ExploreIcon fontSize="small" /> },
  { path: '/console', label: 'Console', icon: <TerminalIcon fontSize="small" /> },
  { path: '/analytics', label: 'Analytics', icon: <InsightsIcon fontSize="small" /> },
] as const

type VersionInfo = {
  current: string
  latest: string | null
  updateAvailable: boolean
}

const useVersionCheck = (): VersionInfo | null => {
  const [info, setInfo] = useState<VersionInfo | null>(null)
  useEffect(() => {
    fetch('/api/version')
      .then((r) => r.json())
      .then((data: VersionInfo) => setInfo(data))
      .catch(() => {})
  }, [])
  return info
}

const Layout: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const status = useDevToolsStore((s) => s.status)
  const appConnected = useDevToolsStore((s) => s.appConnected)
  const versionInfo = useVersionCheck()

  useWebSocketConnection()

  const currentTab = TABS.findIndex((t) => location.pathname.startsWith(t.path))
  const tabValue = currentTab >= 0 ? currentTab : 0

  const handleTabChange = useCallback(
    (_: React.SyntheticEvent, idx: number) => navigate(TABS[idx].path),
    [navigate],
  )

  const serverStatusIconSx =
    status === 'connecting' ? styles.statusIconConnecting : styles.statusIconDisconnected

  return (
    <Box sx={styles.root}>
      {/* Header */}
      <Box component="header" sx={styles.header}>
        <Box sx={styles.logoArea}>
          <Typography variant="body2" sx={styles.title}>
            DevTools
          </Typography>
        </Box>

        <Tabs value={tabValue} onChange={handleTabChange} sx={styles.tabs}>
          {TABS.map((tab) => (
            <Tab
              key={tab.path}
              icon={tab.icon}
              iconPosition="start"
              label={tab.label}
              sx={styles.tab}
            />
          ))}
        </Tabs>

        <Box sx={styles.statusArea}>
          {/* Version update badge */}
          {versionInfo?.updateAvailable && (
            <Tooltip title={`Update: ${versionInfo.current} → ${versionInfo.latest}`}>
              <Chip
                size="small"
                icon={<UpgradeIcon sx={styles.upgradeIcon} />}
                label={`v${versionInfo.latest} available`}
                color="info"
                variant="outlined"
                sx={styles.chip}
              />
            </Tooltip>
          )}
          {/* Server connection status */}
          {status !== 'connected' && (
            <Chip
              size="small"
              icon={<FiberManualRecordIcon sx={serverStatusIconSx} />}
              label={status === 'connecting' ? 'Connecting to server...' : 'Server Disconnected'}
              color={status === 'connecting' ? 'warning' : 'error'}
              variant="outlined"
              sx={styles.chip}
            />
          )}
          {/* App connection status */}
          <Chip
            size="small"
            icon={<FiberManualRecordIcon sx={styles.statusDot} />}
            label={appConnected ? 'App Connected' : 'App Disconnected'}
            color={appConnected ? 'success' : 'default'}
            variant="outlined"
            sx={styles.chip}
          />
        </Box>
      </Box>

      {/* Tab Content */}
      <Box sx={styles.content}>
        <Routes>
          <Route path="/state" element={<StateTab />} />
          <Route path="/storage" element={<MMKVTab />} />
          <Route path="/network" element={<NetworkTab />} />
          <Route path="/navigation" element={<NavigationTab />} />
          <Route path="/console" element={<MetroTab />} />
          <Route path="/analytics" element={<AnalyticsTab />} />
          <Route path="*" element={<Navigate to="/state" replace />} />
        </Routes>
      </Box>
    </Box>
  )
}

/**
 *
 */
export const App: React.FC = () => (
  <BrowserRouter>
    <Layout />
  </BrowserRouter>
)

const styles = {
  root: {
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    bgcolor: 'background.default',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    bgcolor: 'background.paper',
    borderBottom: 1,
    borderColor: 'divider',
    height: 48,
    flexShrink: 0,
  },
  logoArea: {
    display: 'flex',
    alignItems: 'center',
    px: 2.5,
    borderRight: 1,
    borderColor: 'divider',
    height: '100%',
  },
  title: { color: 'primary.main', fontWeight: 600, letterSpacing: 0.5 },
  tabs: { height: '100%', '& .MuiTabs-flexContainer': { height: '100%' } },
  tab: { gap: 0.5 },
  statusArea: { ml: 'auto', px: 2, display: 'flex', gap: 1 },
  statusIconConnecting: {
    fontSize: 8,
    animation: 'pulse 2s infinite',
    '@keyframes pulse': {
      '0%, 100%': { opacity: 1 },
      '50%': { opacity: 0.4 },
    },
  },
  statusIconDisconnected: { fontSize: 8, animation: 'none' },
  upgradeIcon: { fontSize: 16 },
  statusDot: { fontSize: 8 },
  chip: { borderRadius: 4 },
  content: { flex: 1, overflow: 'hidden' },
} as const
