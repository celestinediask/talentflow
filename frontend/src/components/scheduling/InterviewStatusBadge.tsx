import { Badge } from '../shared/Badge'

export function InterviewStatusBadge({ status }: { status: string }) {
  const variantMap: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'default'> = {
    pending: 'warning',
    scheduled: 'info',
    completed: 'success',
    cancelled: 'danger',
  }
  return <Badge label={status} variant={variantMap[status] || 'default'} />
}
