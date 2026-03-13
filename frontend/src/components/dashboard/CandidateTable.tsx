import { useState } from 'react'
import type { CandidateListItem } from '../../types'
import { Badge, statusBadgeVariant } from '../shared/Badge'
import { Spinner } from '../shared/Spinner'
import { Eye, Trash2 } from 'lucide-react'
import { useCandidateStore } from '../../store/candidateStore'
import toast from 'react-hot-toast'

interface CandidateTableProps {
  onViewCandidate: (id: number) => void
}

export function CandidateTable({ onViewCandidate }: CandidateTableProps) {
  const { candidates, isLoading, deleteCandidate, bulkDeleteCandidates } = useCandidateStore()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

  const allSelected = candidates.length > 0 && selected.size === candidates.length
  const someSelected = selected.size > 0 && !allSelected

  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(candidates.map((c) => c.id)))
  }

  const toggleOne = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const handleDelete = async (id: number, name?: string) => {
    if (!confirm(`Delete candidate "${name || id}"? This cannot be undone.`)) return
    await deleteCandidate(id)
    setSelected((prev) => { const next = new Set(prev); next.delete(id); return next })
    toast.success('Candidate deleted')
  }

  const handleBulkDelete = async () => {
    const ids = Array.from(selected)
    if (!confirm(`Delete ${ids.length} selected candidate(s)? This cannot be undone.`)) return
    setIsBulkDeleting(true)
    try {
      await bulkDeleteCandidates(ids)
      setSelected(new Set())
      toast.success(`${ids.length} candidate(s) deleted`)
    } finally {
      setIsBulkDeleting(false)
    }
  }

  if (isLoading && candidates.length === 0) {
    return <div className="flex justify-center py-12"><Spinner size="lg" /></div>
  }

  if (!candidates.length) {
    return (
      <div className="text-center py-12 text-gray-400 dark:text-gray-500">
        <p className="text-lg">No candidates found</p>
        <p className="text-sm mt-1">Complete interviews will appear here</p>
      </div>
    )
  }

  return (
    <div>
      {selected.size > 0 && (
        <div className="flex items-center gap-3 mb-3 px-1">
          <span className="text-sm text-gray-600 dark:text-gray-300">
            {selected.size} selected
          </span>
          <button
            onClick={handleBulkDelete}
            disabled={isBulkDeleting}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors disabled:opacity-50"
          >
            {isBulkDeleting ? <Spinner size="sm" /> : <Trash2 size={14} />}
            Delete Selected
          </button>
          <button
            onClick={() => setSelected(new Set())}
            className="text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            Clear
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 dark:border-gray-700">
              <th className="py-3 px-3 w-8">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(el) => { if (el) el.indeterminate = someSelected }}
                  onChange={toggleAll}
                  className="rounded border-gray-300 dark:border-gray-600 text-primary-600 cursor-pointer"
                />
              </th>
              {['Name', 'Role', 'Experience', 'Location', 'Status', 'Score', 'Rank', 'Actions'].map((h) => (
                <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
            {candidates.map((c) => (
              <tr
                key={c.id}
                className={`group transition-colors ${selected.has(c.id) ? 'bg-primary-50/50 dark:bg-primary-900/10' : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'}`}
              >
                <td className="py-3 px-3">
                  <input
                    type="checkbox"
                    checked={selected.has(c.id)}
                    onChange={() => toggleOne(c.id)}
                    className="rounded border-gray-300 dark:border-gray-600 text-primary-600 cursor-pointer"
                  />
                </td>
                <td className="py-3 px-3">
                  <div className="font-medium text-gray-900 dark:text-gray-100">{c.full_name || '—'}</div>
                  <div className="text-xs text-gray-400 dark:text-gray-500">{c.email}</div>
                </td>
                <td className="py-3 px-3 text-gray-600 dark:text-gray-300">{c.role_name || '—'}</td>
                <td className="py-3 px-3 text-gray-600 dark:text-gray-300">{c.total_experience_years ? `${c.total_experience_years}y` : '—'}</td>
                <td className="py-3 px-3 text-gray-600 dark:text-gray-300">{c.location || '—'}</td>
                <td className="py-3 px-3">
                  <Badge label={c.status} variant={statusBadgeVariant(c.status)} />
                </td>
                <td className="py-3 px-3">
                  {c.total_score !== undefined && c.total_score !== null ? (
                    <span className={`font-semibold ${c.total_score >= 70 ? 'text-green-600' : c.total_score >= 50 ? 'text-yellow-600' : 'text-red-500'}`}>
                      {c.total_score.toFixed(1)}
                    </span>
                  ) : '—'}
                </td>
                <td className="py-3 px-3">
                  {c.rank ? (
                    <span className={`font-medium ${c.is_shortlisted ? 'text-purple-600 dark:text-purple-400' : 'text-gray-600 dark:text-gray-300'}`}>
                      #{c.rank} {c.is_shortlisted ? '✓' : ''}
                    </span>
                  ) : '—'}
                </td>
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onViewCandidate(c.id)}
                      className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-400 dark:text-gray-300 hover:text-gray-600 dark:hover:text-gray-100 rounded-lg transition-colors"
                      title="View profile"
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      onClick={() => handleDelete(c.id, c.full_name || undefined)}
                      className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/30 text-gray-400 dark:text-gray-300 hover:text-red-500 dark:hover:text-red-400 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
