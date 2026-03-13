import type { RankingItem } from '../../types'
import { Spinner } from '../shared/Spinner'
import { Trophy, Star } from 'lucide-react'

interface RankingListProps {
  rankings: RankingItem[]
  isLoading: boolean
  onViewCandidate?: (id: number) => void
}

export function RankingList({ rankings, isLoading, onViewCandidate }: RankingListProps) {
  if (isLoading) {
    return <div className="flex justify-center py-12"><Spinner size="lg" /></div>
  }

  if (!rankings.length) {
    return (
      <div className="text-center py-12 text-gray-400">
        <Trophy size={40} className="mx-auto mb-3 opacity-30" />
        <p>No rankings yet. Calculate scores first.</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {rankings.map((item) => (
        <div
          key={item.candidate_id}
          onClick={() => onViewCandidate?.(item.candidate_id)}
          className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer hover:shadow-sm transition-all ${
            item.rank <= 3
              ? 'border-yellow-200 bg-yellow-50'
              : item.is_shortlisted
              ? 'border-purple-100 bg-purple-50'
              : 'border-gray-100 bg-white'
          }`}
        >
          {/* Rank */}
          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${
            item.rank === 1 ? 'bg-yellow-400 text-white' :
            item.rank === 2 ? 'bg-gray-300 text-gray-700' :
            item.rank === 3 ? 'bg-orange-300 text-white' :
            'bg-gray-100 text-gray-600'
          }`}>
            {item.rank}
          </div>

          {/* Name + role */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-gray-900 truncate">{item.full_name || 'Unknown'}</span>
              {item.is_shortlisted && <Star size={12} className="text-purple-500 flex-shrink-0" fill="currentColor" />}
              {item.is_manual_override && <span className="text-xs text-orange-400">*</span>}
            </div>
            <div className="text-xs text-gray-400">{item.email} · {item.role_name}</div>
          </div>

          {/* Score bars (mini) */}
          <div className="hidden md:flex gap-1 items-end h-8">
            {[
              { v: item.experience_score, m: 25, c: 'bg-teal-400' },
              { v: item.skills_score, m: 25, c: 'bg-indigo-400' },
              { v: item.stability_score, m: 20, c: 'bg-green-400' },
              { v: item.communication_score, m: 15, c: 'bg-yellow-400' },
              { v: item.role_fit_score, m: 15, c: 'bg-purple-400' },
            ].map(({ v, m, c }, i) => (
              <div key={i} className="w-3 bg-gray-100 rounded-sm overflow-hidden flex flex-col justify-end" style={{ height: '28px' }}>
                <div className={`${c} rounded-sm`} style={{ height: `${(v / m) * 100}%` }} />
              </div>
            ))}
          </div>

          {/* Total */}
          <div className="text-right flex-shrink-0">
            <div className={`text-xl font-bold ${item.total_score >= 70 ? 'text-green-600' : item.total_score >= 50 ? 'text-yellow-600' : 'text-red-500'}`}>
              {item.total_score.toFixed(1)}
            </div>
            <div className="text-xs text-gray-400">/ 100</div>
          </div>
        </div>
      ))}
    </div>
  )
}
