import { useEffect, useRef, useState } from 'react'
import { useChatStore } from '../../store/chatStore'
import { MessageList } from './MessageList'
import { InputBar } from './InputBar'
import { TypingTest } from './TypingTest'
import { FileUpload } from './FileUpload'
import { Spinner } from '../shared/Spinner'
import { rolesApi } from '../../api/roles'
import { stageConfigApi } from '../../api/stageConfig'
import type { JobRole } from '../../types'
import { CheckCircle, RefreshCw, Timer } from 'lucide-react'

function InterviewTimerCountdown({ durationSeconds, onComplete }: { durationSeconds: number; onComplete: () => void }) {
  const [remaining, setRemaining] = useState(durationSeconds)
  const doneRef = useRef(false)

  useEffect(() => {
    if (remaining <= 0) {
      if (!doneRef.current) { doneRef.current = true; onComplete() }
      return
    }
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000)
    return () => clearTimeout(t)
  }, [remaining])

  return (
    <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl p-6 text-center">
      <div className="flex items-center justify-center gap-2 text-primary-600 dark:text-primary-400 mb-3">
        <Timer size={18} />
        <span className="text-sm font-semibold">Interview starting in</span>
      </div>
      <div className="text-6xl font-bold text-primary-700 dark:text-primary-400 tabular-nums mb-2">{remaining}</div>
      <p className="text-xs text-primary-400 dark:text-primary-500">Get ready…</p>
    </div>
  )
}

export function ChatWidget() {
  const {
    sessionId, messages, specialAction, isLoading, isComplete,
    startSession, sendMessage, reset,
  } = useChatStore()

  const [roles, setRoles] = useState<JobRole[]>([])
  const [rolesLoading, setRolesLoading] = useState(true)
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null)
  const [timerStarted, setTimerStarted] = useState(false)
  const [countdownDone, setCountdownDone] = useState(false)
  const [timerFlash, setTimerFlash] = useState<'start' | 'freeze' | 'frozen' | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const totalSecondsRef = useRef(30 * 60)

  useEffect(() => {
    rolesApi.list().then(setRoles).finally(() => setRolesLoading(false))
    stageConfigApi.list().then((configs) => {
      const timer = configs.find((c) => c.stage_type === 'timer')
      if (timer) {
        const mins = typeof timer.settings.total_duration_minutes === 'number'
          ? timer.settings.total_duration_minutes : 30
        totalSecondsRef.current = mins * 60
      }
    }).catch(() => {})
  }, [])

  // Freeze timer as soon as a closing/completed stage message arrives
  const inClosing = isComplete || messages.some(
    (m) => m.role === 'bot' && (m.stage === 'closing' || m.stage === 'completed')
  )

  // Start/stop header countdown — only begins after 3s countdown ends
  useEffect(() => {
    if (countdownDone && !inClosing) {
      setElapsed(totalSecondsRef.current)
      elapsedRef.current = setInterval(() => setElapsed((s) => Math.max(0, s - 1)), 1000)
      // Flash green to signal timer has started
      setTimerFlash('start')
      const t = setTimeout(() => setTimerFlash(null), 1800)
      return () => { clearTimeout(t); if (elapsedRef.current) clearInterval(elapsedRef.current) }
    } else {
      if (elapsedRef.current) { clearInterval(elapsedRef.current); elapsedRef.current = null }
    }
    return () => { if (elapsedRef.current) clearInterval(elapsedRef.current) }
  }, [countdownDone, inClosing])

  // Flash amber 3 times when timer freezes at closing, then stay static amber
  useEffect(() => {
    if (inClosing && countdownDone) {
      setTimerFlash('freeze')
      const t = setTimeout(() => setTimerFlash('frozen'), 1500) // ~3 pulse cycles
      return () => clearTimeout(t)
    }
  }, [inClosing])

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0')
    const sec = (s % 60).toString().padStart(2, '0')
    return `${m}:${sec}`
  }

  const handleStart = (roleId?: number) => {
    startSession(roleId)
  }

  const handleTypingComplete = async (wpm: number, accuracy: number) => {
    await sendMessage(
      `Typing test completed — ${wpm} WPM, ${Math.round(accuracy * 100)}% accuracy`,
      'typing_result',
      { wpm, accuracy }
    )
  }

  const handleFileUploaded = (botReply: string, specialAction: unknown, isComplete: boolean) => {
    const { sessionId } = useChatStore.getState()
    if (!sessionId) return
    // The upload endpoint already processed the message; add bot reply to UI
    useChatStore.setState((s) => ({
      messages: [...s.messages, {
        id: Date.now(),
        session_id: sessionId,
        role: 'bot' as const,
        content: botReply,
        created_at: new Date().toISOString(),
      }],
      specialAction: null,
      isComplete: isComplete,
    }))
  }

  const handleNewInterview = () => {
    if (elapsedRef.current) clearInterval(elapsedRef.current)
    setElapsed(0)
    reset()
    setSelectedRoleId(null)
    setTimerStarted(false)
    setCountdownDone(false)
    setTimerFlash(null)
    setElapsed(0)
  }

  // Pre-session: role selector
  if (!sessionId) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="card text-center">
          <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900/40 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">🤖</span>
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-1">HR Interview Chatbot</h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">Start your automated first-round interview. Select a role and click Begin.</p>

          {rolesLoading ? (
            <Spinner className="mx-auto" />
          ) : (
            <div className="space-y-4">
              <div className="text-left">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Select Role</label>
                <div className="grid grid-cols-1 gap-2">
                  {roles.map((role) => (
                    <button
                      key={role.id}
                      onClick={() => setSelectedRoleId(role.id)}
                      className={`text-left p-3 rounded-lg border-2 transition-colors ${
                        selectedRoleId === role.id
                          ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30'
                          : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 bg-white dark:bg-gray-700'
                      }`}
                    >
                      <div className="font-medium text-gray-900 dark:text-gray-100 text-sm">{role.name}</div>
                      {role.description && <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{role.description}</div>}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => handleStart(selectedRoleId || undefined)}
                disabled={isLoading}
                className="w-full btn-primary py-3 flex items-center justify-center gap-2"
              >
                {isLoading ? <Spinner size="sm" /> : null}
                {selectedRoleId ? 'Begin Interview' : 'Begin (Select role during chat)'}
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col" style={{ height: 'calc(100vh - 140px)', minHeight: '500px' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-400 rounded-full" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">HR Interview in Progress</span>
          </div>
          <div className="flex items-center gap-3">
            {countdownDone && (
              <div className={`flex items-center gap-1.5 text-sm font-mono font-medium px-2.5 py-1 rounded-lg transition-all duration-300 ${
                timerFlash === 'start'
                  ? 'animate-pulse bg-green-100 text-green-700 ring-2 ring-green-400 scale-110'
                  : timerFlash === 'freeze'
                  ? 'animate-pulse bg-amber-100 text-amber-700 ring-2 ring-amber-400 scale-110'
                  : timerFlash === 'frozen'
                  ? 'bg-amber-100 text-amber-700 ring-1 ring-amber-300'
                  : 'bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400'
              }`}>
                <Timer size={13} />
                <span>{formatTime(elapsed)}</span>
                <span className={`text-xs font-sans font-normal ${timerFlash === 'freeze' || timerFlash === 'frozen' ? 'text-amber-500' : timerFlash === 'start' ? 'text-green-500' : 'text-primary-400 dark:text-primary-500'}`}>
                  {timerFlash === 'freeze' || timerFlash === 'frozen' ? 'frozen' : 'left'}
                </span>
              </div>
            )}
            <button onClick={handleNewInterview} className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 flex items-center gap-1">
              <RefreshCw size={12} /> New Interview
            </button>
          </div>
        </div>

        {/* Messages */}
        <MessageList messages={messages} isLoading={isLoading} />

        {/* Special Actions */}
        {!isComplete && specialAction && (
          <div className="px-4 pb-2 flex-shrink-0">
            {specialAction.type === 'interview_timer' && (
              timerStarted ? (
                <InterviewTimerCountdown
                  durationSeconds={(specialAction.payload?.duration_seconds as number) ?? 10}
                  onComplete={() => { setCountdownDone(true); sendMessage('[ready]', 'timer_complete') }}
                />
              ) : (
                <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl p-6 text-center">
                  <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900/40 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Timer size={22} className="text-primary-600 dark:text-primary-400" />
                  </div>
                  <h3 className="text-base font-semibold text-gray-800 dark:text-gray-200 mb-1">Pre-screening Complete!</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                    You're about to begin the role-specific interview. Click below when you're ready.
                  </p>
                  <button
                    onClick={() => setTimerStarted(true)}
                    className="btn-primary px-8 py-2.5 text-sm font-semibold"
                  >
                    Start Interview
                  </button>
                </div>
              )
            )}
            {specialAction.type === 'typing_test' && specialAction.payload?.sample_text && (
              <TypingTest
                sampleText={specialAction.payload.sample_text as string}
                durationSeconds={(specialAction.payload.duration_seconds as number) ?? 60}
                onComplete={handleTypingComplete}
              />
            )}
            {specialAction.type === 'file_upload' && (
              <FileUpload
                sessionId={sessionId}
                maxSizeMb={(specialAction.payload?.max_size_mb as number) ?? 2}
                onUploaded={handleFileUploaded}
              />
            )}
          </div>
        )}

        {/* Completion */}
        {isComplete ? (
          <div className="px-4 pb-4 flex-shrink-0">
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="text-green-500" size={20} />
                <span className="text-sm font-medium text-green-800 dark:text-green-300">Interview Complete!</span>
              </div>
              <button onClick={handleNewInterview} className="btn-secondary text-xs py-1.5 px-3">
                Start New
              </button>
            </div>
          </div>
        ) : (
          !specialAction ? (
            <InputBar
              onSend={(content) => sendMessage(content)}
              disabled={isLoading}
            />
          ) : null
        )}
      </div>
    </div>
  )
}
