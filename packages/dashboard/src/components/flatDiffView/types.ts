import type { FlatDiffEntry, StateDiff } from '../../types'

export type { FlatDiffEntry } from '../../types'

export type FlatDiffViewProps = {
  stateDiff: StateDiff
  search?: string
}

export type DiffRowProps = {
  entry: FlatDiffEntry
}
