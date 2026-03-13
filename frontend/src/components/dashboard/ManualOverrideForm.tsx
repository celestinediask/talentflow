import { useState } from 'react'
import type { CandidateScore, ScoreOverrideRequest } from '../../types'
import { scoringApi } from '../../api/scoring'
import toast from 'react-hot-toast'

interface ManualOverrideFormProps {
  candidateId: number
  currentScore?: CandidateScore
  onOverridden: () => void
}

export function ManualOverrideForm({ candidateId, currentScore, onOverridden }: ManualOverrideFormProps) {
  const [values, setValues] = useState({
    experience_score: currentScore?.experience_score ?? '',
    skills_score: currentScore?.skills_score ?? '',
    stability_score: currentScore?.stability_score ?? '',
    communication_score: currentScore?.communication_score ?? '',
    role_fit_score: currentScore?.role_fit_score ?? '',
    override_reason: '',
  })
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!values.override_reason.trim()) {
      toast.error('Please provide a reason for the override')
      return
    }
    setSaving(true)
    try {
      const payload: ScoreOverrideRequest = {
        experience_score: values.experience_score !== '' ? Number(values.experience_score) : undefined,
        skills_score: values.skills_score !== '' ? Number(values.skills_score) : undefined,
        stability_score: values.stability_score !== '' ? Number(values.stability_score) : undefined,
        communication_score: values.communication_score !== '' ? Number(values.communication_score) : undefined,
        role_fit_score: values.role_fit_score !== '' ? Number(values.role_fit_score) : undefined,
        override_reason: values.override_reason,
      }
      await scoringApi.overrideScore(candidateId, payload)
      toast.success('Score overridden and rankings updated')
      onOverridden()
    } finally {
      setSaving(false)
    }
  }

  const fields: Array<{ key: keyof typeof values; label: string; max: number }> = [
    { key: 'experience_score', label: 'Experience', max: 25 },
    { key: 'skills_score', label: 'Skills', max: 25 },
    { key: 'stability_score', label: 'Stability', max: 20 },
    { key: 'communication_score', label: 'Communication', max: 15 },
    { key: 'role_fit_score', label: 'Role Fit', max: 15 },
  ]

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {fields.map(({ key, label, max }) => (
          <div key={key}>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">{label} (/{max})</label>
            <input
              type="number"
              min={0}
              max={max}
              step={0.1}
              value={values[key]}
              onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
              className="input text-sm"
              placeholder={`Max ${max}`}
            />
          </div>
        ))}
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">Reason for Override *</label>
        <textarea
          value={values.override_reason}
          onChange={(e) => setValues((v) => ({ ...v, override_reason: e.target.value }))}
          className="input text-sm resize-none"
          rows={2}
          placeholder="Explain why you're overriding the score..."
          required
        />
      </div>

      <button type="submit" disabled={saving} className="w-full btn-primary py-2">
        {saving ? 'Saving...' : 'Apply Override'}
      </button>
    </form>
  )
}
