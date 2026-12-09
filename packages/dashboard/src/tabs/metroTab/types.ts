export type LogArgProps = {
  arg: unknown
  color: string
}

export type LogEntryData = {
  timestamp: string
  level: string
  args: unknown[]
}

export type LogEntryProps = {
  entry: LogEntryData
  index: number
}
