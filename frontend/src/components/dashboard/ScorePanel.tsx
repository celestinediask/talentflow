import type { CandidateScore } from '../../types'

interface ScorePanelProps {
  score: CandidateScore
}

function ScoreBar({ label, value, max, color = 'bg-primary-500' }: {
  label: string; value: number; max: number; color?: string
}) {
  const pct = Math.min(100, (value / max) * 100)
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-gray-600 dark:text-gray-300">{label}</span>
        <span className="font-medium text-gray-900 dark:text-gray-100">{value.toFixed(1)}/{max}</span>
      </div>
      <div className="h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function ScorePanel({ score }: ScorePanelProps) {
  const totalPct = score.total_score
  const grade = totalPct >= 80 ? 'Excellent' : totalPct >= 60 ? 'Good' : totalPct >= 40 ? 'Average' : 'Below Average'
  const gradeColor = totalPct >= 80 ? 'text-green-600' : totalPct >= 60 ? 'text-teal-600' : totalPct >= 40 ? 'text-yellow-600' : 'text-red-600'

  return (
    <div className="space-y-4">
      {/* Total Score */}
      <div className="text-center py-4 bg-gradient-to-b from-primary-50 to-white dark:from-primary-900/30 dark:to-gray-800 rounded-xl">
        <div className="text-4xl font-bold text-primary-700 dark:text-primary-400">{score.total_score.toFixed(1)}</div>
        <div className="text-gray-400 text-sm">out of 100</div>
        <div className={`text-sm font-medium mt-1 ${gradeColor}`}>{grade}</div>
        {score.rank && (
          <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Rank #{score.rank} {score.is_shortlisted && '· ✓ Shortlisted'}
          </div>
        )}
        {score.is_manual_override && (
          <div className="mt-1 text-xs text-orange-500">* Manual Override</div>
        )}
      </div>

      {/* Breakdown bars */}
      <div className="space-y-3">
        <ScoreBar label="Experience" value={score.experience_score} max={25} color="bg-teal-500" />
        <ScoreBar label="Skills" value={score.skills_score} max={25} color="bg-indigo-500" />
        <ScoreBar label="Stability" value={score.stability_score} max={20} color="bg-green-500" />
        <ScoreBar label="Communication" value={score.communication_score} max={15} color="bg-yellow-500" />
        <ScoreBar label="Role Fit" value={score.role_fit_score} max={15} color="bg-purple-500" />
      </div>
    </div>
  )
}
