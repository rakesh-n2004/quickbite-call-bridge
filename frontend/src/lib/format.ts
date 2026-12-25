import type { CallStatus } from '../types'

export function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0s'
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  if (mins === 0) return `${secs}s`
  return `${mins}m ${secs}s`
}

export function statusTone(
  status: CallStatus
): 'success' | 'info' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'completed':
      return 'success'
    case 'active':
      return 'info'
    case 'ringing':
      return 'warning'
    case 'failed':
    case 'rejected':
      return 'danger'
    default:
      return 'neutral'
  }
}