export const BUSINESS_TIME_ZONE = 'America/Sao_Paulo'

export type TimeRelation = 'PAST' | 'PRESENT' | 'FUTURE'

export function parseInstant(value: string): number {
  const hasExplicitOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
  if (!hasExplicitOffset) {
    throw new Error(`ISO instant must include Z or an explicit offset: ${value}`)
  }
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) {
    throw new Error(`Invalid ISO instant: ${value}`)
  }
  return timestamp
}

export function compareWithNow(scheduledAt: string, now: string | number | Date): TimeRelation {
  const scheduledTimestamp = parseInstant(scheduledAt)
  const nowTimestamp = now instanceof Date ? now.getTime() : typeof now === 'number' ? now : parseInstant(now)

  if (!Number.isFinite(nowTimestamp)) {
    throw new Error('Invalid now instant')
  }
  if (scheduledTimestamp === nowTimestamp) return 'PRESENT'
  return scheduledTimestamp > nowTimestamp ? 'FUTURE' : 'PAST'
}
