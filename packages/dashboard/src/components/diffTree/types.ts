export type DiffTreeProps = {
  before: unknown
  after: unknown
  depth?: number
  label?: string
  /** Hide unchanged keys to focus on what actually changed */
  hideUnchanged?: boolean
}

export type DiffKind = 'unchanged' | 'added' | 'removed' | 'modified'

export type PrimitiveDiffProps = {
  before: unknown
  after: unknown
  label?: string
}

export type ObjectDiffProps = {
  before: Record<string, unknown>
  after: Record<string, unknown>
  depth: number
  label?: string
  hideUnchanged: boolean
}

export type ArrayDiffProps = {
  before: unknown[]
  after: unknown[]
  depth: number
  label?: string
  hideUnchanged: boolean
}

export type DiffNodeProps = {
  entryKey: string
  kind: DiffKind
  before: unknown
  after: unknown
  depth: number
  hideUnchanged: boolean
}

export type LeafOrTreeProps = {
  value: unknown
  label: string
  depth: number
  prefix?: { symbol: string; color: string } | null
  hideUnchanged: boolean
}

export type DiffPrefixInfo = { symbol: string; color: string } | null

export type DiffLabelInfo = { text: string; color: 'success' | 'error' | 'warning' } | null

export type KeyEntry = { key: string; kind: DiffKind }

export type IndexEntry = { index: number; kind: DiffKind }
