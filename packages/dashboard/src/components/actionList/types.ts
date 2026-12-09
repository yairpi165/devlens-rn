export type ActionListAction = {
  type: string
  payload?: unknown
  timestamp: string
  stateDiff?: unknown
}

export type ActionListProps = {
  actions: ActionListAction[]
  selectedIndex: number | null
  onSelect: (index: number) => void
  isFiltered?: boolean
}

export type ActionItemProps = {
  action: ActionListProps['actions'][number]
  index: number
  isSelected: boolean
  onSelect: (index: number) => void
}
