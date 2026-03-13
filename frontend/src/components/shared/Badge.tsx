export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'purple'

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  success: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  warning: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400',
  danger: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
  info: 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-400',
  purple: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400',
}

export function Badge({
  label,
  variant = 'default',
  className = '',
}: {
  label: string
  variant?: BadgeVariant
  className?: string
}) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variantClasses[variant]} ${className}`}>
      {label}
    </span>
  )
}

export function statusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'completed': return 'success'
    case 'shortlisted': return 'purple'
    case 'rejected': return 'danger'
    case 'in_progress': return 'warning'
    case 'scheduled': return 'info'
    case 'cancelled': return 'danger'
    default: return 'default'
  }
}
