import { useEffect, useState } from 'react'
import { useCandidateStore } from '../store/candidateStore'
import { useDashboardStore } from '../store/dashboardStore'
import { CalendlyWidget } from '../components/scheduling/CalendlyWidget'
import { InterviewStatusBadge } from '../components/scheduling/InterviewStatusBadge'
import { interviewsApi } from '../api/interviews'
import { Spinner } from '../components/shared/Spinner'
import { Calendar, Mail, Bell, ChevronDown } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import type { Interview } from '../types'
interface CandidateInterviewEntry {
  candidateId: number
  candidateName: string
  candidateEmail: string
  interviews: Interview[]
}

export default function SchedulingPage() {
  const { candidates, fetchCandidates } = useCandidateStore()
  const { roles, fetchRoles } = useDashboardStore()
  const [entries, setEntries] = useState<CandidateInterviewEntry[]>([])
  const [selectedEntry, setSelectedEntry] = useState<CandidateInterviewEntry | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [calendlyUrl, setCalendlyUrl] = useState('https://calendly.com/your-org/interview')

  useEffect(() => {
    fetchRoles()
    loadData()
  }, [])

  const loadData = async () => {
    setIsLoading(true)
    try {
      await fetchCandidates({ status: 'shortlisted', per_page: 50 })
    } finally {
      setIsLoading(false)
    }
  }

  const handleEventScheduled = async (candidateId: number, eventUri: string) => {
    try {
      await interviewsApi.create({ candidate_id: candidateId, calendly_event_uri: eventUri })
      toast.success('Interview scheduled!')
      loadData()
    } catch (e) {
      toast.error('Failed to save interview')
    }
  }

  const handleSendConfirmation = async (interviewId: number) => {
    await interviewsApi.sendConfirmation(interviewId)
    toast.success('Confirmation email sent')
  }

  const handleSendReminder = async (interviewId: number) => {
    await interviewsApi.sendReminder(interviewId)
    toast.success('Reminder email sent')
  }

  if (isLoading) {
    return <div className="flex justify-center py-12"><Spinner size="lg" /></div>
  }

  const shortlistedCandidates = candidates.filter((c) => c.status === 'shortlisted')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Interview Scheduling</h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Schedule interviews for shortlisted candidates</p>
      </div>

      {/* Calendly URL config */}
      <div className="card">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Calendly Meeting URL</label>
        <div className="flex gap-3">
          <input
            type="url"
            value={calendlyUrl}
            onChange={(e) => setCalendlyUrl(e.target.value)}
            className="input flex-1"
            placeholder="https://calendly.com/your-org/interview"
          />
        </div>
        <p className="text-xs text-gray-400 mt-1">Set your Calendly interview event URL above</p>
      </div>

      {shortlistedCandidates.length === 0 ? (
        <div className="card text-center py-12">
          <Calendar className="mx-auto text-gray-300 mb-3" size={48} />
          <p className="text-gray-500">No shortlisted candidates yet.</p>
          <p className="text-sm text-gray-400 mt-1">Calculate scores and rank candidates first.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {shortlistedCandidates.map((candidate) => (
            <div key={candidate.id} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-gray-900 dark:text-gray-100">{candidate.full_name || 'Unknown'}</h3>
                    {candidate.rank && (
                      <span className="text-xs bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-400 px-2 py-0.5 rounded-full">
                        Rank #{candidate.rank}
                      </span>
                    )}
                    {candidate.total_score !== undefined && (
                      <span className="text-xs text-gray-400 dark:text-gray-500">Score: {candidate.total_score?.toFixed(1)}</span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{candidate.email} · {candidate.role_name}</p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedEntry(
                      selectedEntry?.candidateId === candidate.id ? null : {
                        candidateId: candidate.id,
                        candidateName: candidate.full_name || '',
                        candidateEmail: candidate.email || '',
                        interviews: [],
                      }
                    )}
                    className="btn-primary text-sm flex items-center gap-1.5"
                  >
                    <Calendar size={14} />
                    {selectedEntry?.candidateId === candidate.id ? 'Hide Calendar' : 'Schedule Interview'}
                  </button>
                </div>
              </div>

              {/* Calendly widget */}
              {selectedEntry?.candidateId === candidate.id && (
                <div className="mt-4 border-t border-gray-100 dark:border-gray-700 pt-4">
                  <CalendlyWidget
                    url={calendlyUrl}
                    candidateId={candidate.id}
                    candidateName={candidate.full_name || ''}
                    candidateEmail={candidate.email || ''}
                    onEventScheduled={(uri) => handleEventScheduled(candidate.id, uri)}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
