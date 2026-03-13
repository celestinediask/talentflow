import { useEffect, useState } from 'react'
import { Modal } from '../shared/Modal'
import { Badge, statusBadgeVariant } from '../shared/Badge'
import { ScorePanel } from './ScorePanel'
import { ManualOverrideForm } from './ManualOverrideForm'
import { Spinner } from '../shared/Spinner'
import { useCandidateStore } from '../../store/candidateStore'
import { exportApi } from '../../api/export'
import { FileText, Download, Edit3, ChevronDown, ChevronUp } from 'lucide-react'

interface ProfileModalProps {
  candidateId: number | null
  onClose: () => void
}

export function ProfileModal({ candidateId, onClose }: ProfileModalProps) {
  const { selectedCandidate, fetchCandidate, isLoading, clearSelected } = useCandidateStore()
  const [showOverride, setShowOverride] = useState(false)
  const [activeTab, setActiveTab] = useState<'profile' | 'score' | 'override'>('profile')

  useEffect(() => {
    if (candidateId) {
      fetchCandidate(candidateId)
    }
    return () => clearSelected()
  }, [candidateId])

  const handleClose = () => {
    clearSelected()
    onClose()
  }

  const c = selectedCandidate

  return (
    <Modal
      isOpen={!!candidateId}
      onClose={handleClose}
      title={c?.full_name || 'Candidate Profile'}
      size="xl"
    >
      {isLoading && !c ? (
        <div className="flex justify-center py-12"><Spinner size="lg" /></div>
      ) : c ? (
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Badge label={c.status} variant={statusBadgeVariant(c.status)} />
                {c.score?.is_shortlisted && <Badge label="Shortlisted" variant="purple" />}
                {c.score?.rank && <Badge label={`Rank #${c.score.rank}`} variant="info" />}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{c.email} · {c.phone} · {c.location}</p>
            </div>
            <button
              onClick={() => exportApi.downloadCandidatePDF(c.id)}
              className="btn-secondary text-xs flex items-center gap-1.5"
            >
              <Download size={14} /> PDF
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 border-b border-gray-100 dark:border-gray-700">
            {(['profile', 'score', 'override'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors capitalize ${
                  activeTab === tab
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                }`}
              >
                {tab === 'override' ? 'Override Score' : tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>

          {activeTab === 'profile' && (
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-4">
                <Section title="Personal">
                  <Row label="DOB" value={c.dob} />
                  <Row label="Location" value={c.location} />
                </Section>
                <Section title="Education">
                  <Row label="Qualification" value={c.highest_qualification} />
                  <Row label="Institution" value={c.institution} />
                  <Row label="Year" value={c.graduation_year} />
                  <Row label="Field" value={c.field_of_study} />
                </Section>
                <Section title="Compensation">
                  <Row label="Last CTC" value={c.last_ctc} />
                  <Row label="Expected" value={c.expected_ctc} />
                  <Row label="Notice" value={c.notice_period} />
                </Section>
                {c.typing_wpm && (
                  <Section title="Typing Test">
                    <Row label="WPM" value={String(c.typing_wpm)} />
                    <Row label="Accuracy" value={c.typing_accuracy ? `${Math.round(c.typing_accuracy * 100)}%` : undefined} />
                  </Section>
                )}
              </div>
              <div className="space-y-4">
                <Section title="Experience">
                  <Row label="Total" value={c.total_experience_years ? `${c.total_experience_years} years` : undefined} />
                  <Row label="Company" value={c.current_company} />
                  <Row label="Role" value={c.current_role} />
                  <Row label="Duration" value={c.current_role_duration} />
                </Section>
                {c.key_skills?.length ? (
                  <Section title="Skills">
                    <div className="flex flex-wrap gap-1.5">
                      {c.key_skills.map((s) => (
                        <span key={s} className="px-2 py-0.5 bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 rounded text-xs">{s}</span>
                      ))}
                    </div>
                  </Section>
                ) : null}
                <Section title="Career">
                  <Row label="Job Switches" value={c.num_job_switches !== undefined ? String(c.num_job_switches) : undefined} />
                  <Row label="Career Change" value={c.had_career_change !== undefined ? (c.had_career_change ? 'Yes' : 'No') : undefined} />
                  <Row label="Reason for Leaving" value={c.reason_for_leaving} />
                </Section>
                {c.profile?.professional_summary && (
                  <Section title="AI Summary">
                    <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">{c.profile.professional_summary}</p>
                  </Section>
                )}
                {c.profile?.role_specific_answers && Object.keys(c.profile.role_specific_answers).length > 0 && (
                  <Section title="Role Q&A">
                    {Object.entries(c.profile.role_specific_answers).map(([key, qa]) => (
                      <div key={key} className="mb-2">
                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300">{qa.question}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{qa.answer}</p>
                      </div>
                    ))}
                  </Section>
                )}
              </div>
            </div>
          )}

          {activeTab === 'score' && (
            <div>
              {c.score ? (
                <ScorePanel score={c.score} />
              ) : (
                <div className="text-center py-8 text-gray-400 dark:text-gray-500">
                  <p>No score calculated yet.</p>
                  <p className="text-sm mt-1">Go to Dashboard and click "Calculate Scores".</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'override' && (
            <ManualOverrideForm
              candidateId={c.id}
              currentScore={c.score}
              onOverridden={() => fetchCandidate(c.id)}
            />
          )}
        </div>
      ) : null}
    </Modal>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">{title}</h4>
      <div className="space-y-1">{children}</div>
    </div>
  )
}

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div className="flex gap-2 text-sm">
      <span className="text-gray-400 dark:text-gray-500 w-24 flex-shrink-0">{label}</span>
      <span className="text-gray-800 dark:text-gray-200 flex-1">{value}</span>
    </div>
  )
}
