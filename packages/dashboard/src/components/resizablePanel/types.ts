export type ResizablePanelProps = {
  defaultWidth: number
  minWidth?: number
  maxWidth?: number
  /** Which side the panel is on — determines drag handle position and resize direction */
  side?: 'left' | 'right'
  children: React.ReactNode
}
