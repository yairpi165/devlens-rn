export type JsonTreeProps = {
  data: unknown
  depth?: number
  label?: string
  search?: string
  /** Like search but shows all branches — only auto-expands the path to the match */
  focus?: string
  /** Set of dot-separated paths to auto-expand. All other branches stay collapsed. */
  expandPaths?: Set<string>
  /** Current path prefix (internal — used by recursive calls) */
  _pathPrefix?: string
}

export type HighlightTextProps = {
  text: string
  search: string
  color: string
}

export type LeafProps = {
  label?: string
  value: string
  color: string
  search?: string
}

export type UseJsonTreeResult = {
  term: string
  isFocusMode: boolean
  currentPath: string
  hasMatch: boolean
  expanded: boolean
  handleToggle: () => void
  chevronSx: Record<string, unknown>
}
