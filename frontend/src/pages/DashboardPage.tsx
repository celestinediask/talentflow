import { useEffect, useState } from 'react'
import { useCandidateStore } from '../store/candidateStore'
import { useDashboardStore } from '../store/dashboardStore'
import { CandidateTable } from '../components/dashboard/CandidateTable'
import { ProfileModal } from '../components/dashboard/ProfileModal'
import { ExportControls } from '../components/dashboard/ExportControls'
import { Pagination } from '../components/shared/Pagination'
import { Spinner } from '../components/shared/Spinner'
import { Users, Trophy, Calculator, Filter } from 'lucide-react'
import toast from 'react-hot-toast'

export default function DashboardPage() {
  const { candidates, total, page, pages, fetchCandidates, filters, setFilters } = useCandidateStore()
  const { roles, selectedRoleId, isCalculating, fetchRoles, calculateScores, setSelectedRole } = useDashboardStore()
  const [selectedCandidateId, setSelectedCandidateId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  useEffect(() => {
    fetchRoles()
    fetchCandidates()
  }, [])

  const handleCalculate = async () => {
    const msg = await calculateScores(selectedRoleId)
    toast.success(msg)
    fetchCandidates(filters)
  }

  const handleSearch = () => {
    fetchCandidates({ search, status: statusFilter || undefined, role_id: selectedRoleId, page: 1 })
  }

  const statCards = [
    { label: 'Total Candidates', value: total, icon: Users, color: 'bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400' },
    { label: 'Completed', value: candidates.filter((c) => c.status === 'completed').length, icon: Trophy, color: 'bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400' },
    { label: 'Shortlisted', value: candidates.filter((c) => c.is_shortlisted).length, icon: Trophy, color: 'bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">HR Dashboard</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Manage and score candidates</p>
        </div>
        <div className="flex items-center gap-3">
          <ExportControls roleId={selectedRoleId} />
          <button
            onClick={handleCalculate}
            disabled={isCalculating}
            className="btn-primary flex items-center gap-2"
          >
            {isCalculating ? <Spinner size="sm" /> : <Calculator size={16} />}
            Calculate Scores
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {statCards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center`}>
              <Icon size={22} />
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">{value}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400">{label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="flex flex-wrap gap-3 mb-4">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search name, email, company..."
            className="input flex-1 min-w-48"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input w-40"
          >
            <option value="">All Status</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="rejected">Rejected</option>
          </select>
          <select
            value={selectedRoleId || ''}
            onChange={(e) => setSelectedRole(e.target.value ? Number(e.target.value) : undefined)}
            className="input w-48"
          >
            <option value="">All Roles</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <button onClick={handleSearch} className="btn-primary flex items-center gap-1.5">
            <Filter size={15} /> Filter
          </button>
        </div>

        <CandidateTable onViewCandidate={(id) => setSelectedCandidateId(id)} />

        <Pagination
          page={page}
          pages={pages}
          total={total}
          onPageChange={(p) => fetchCandidates({ ...filters, page: p })}
        />
      </div>

      <ProfileModal
        candidateId={selectedCandidateId}
        onClose={() => setSelectedCandidateId(null)}
      />
    </div>
  )
}
