import { useState, useEffect, useRef, useCallback } from 'react'
import { Timer, CheckCircle } from 'lucide-react'

interface TypingTestProps {
  sampleText: string
  durationSeconds?: number
  onComplete: (wpm: number, accuracy: number) => void
}

export function TypingTest({ sampleText, durationSeconds = 60, onComplete }: TypingTestProps) {
  const [started, setStarted] = useState(false)
  const [finished, setFinished] = useState(false)
  const [typedText, setTypedText] = useState('')
  const [timeLeft, setTimeLeft] = useState(durationSeconds)
  const [wpm, setWpm] = useState(0)
  const [accuracy, setAccuracy] = useState(0)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const startTimeRef = useRef<number>(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const calculateStats = useCallback((typed: string, elapsed: number) => {
    const words = typed.trim().split(/\s+/).filter(Boolean).length
    const minutes = elapsed / 60
    const calcWpm = minutes > 0 ? Math.round(words / minutes) : 0

    const sampleChars = sampleText.slice(0, typed.length)
    let correct = 0
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === sampleChars[i]) correct++
    }
    const calcAccuracy = typed.length > 0 ? correct / typed.length : 0

    return { wpm: calcWpm, accuracy: calcAccuracy }
  }, [sampleText])

  const finish = useCallback((typed: string) => {
    if (finished) return
    setFinished(true)
    if (timerRef.current) clearInterval(timerRef.current)
    const elapsed = (Date.now() - startTimeRef.current) / 1000
    const { wpm: w, accuracy: a } = calculateStats(typed, elapsed)
    setWpm(w)
    setAccuracy(a)
    onComplete(w, a)
  }, [finished, calculateStats, onComplete])

  useEffect(() => {
    if (!started || finished) return
    startTimeRef.current = Date.now()
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          finish(typedText)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [started]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleStart = () => {
    setStarted(true)
    setTypedText('')
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!started || finished) return
    const val = e.target.value
    setTypedText(val)
    if (val.length >= sampleText.length) {
      finish(val)
    }
  }

  const renderSample = () => {
    return sampleText.split('').map((char, i) => {
      let cls = 'text-gray-400 dark:text-gray-500'
      if (i < typedText.length) {
        cls = typedText[i] === char ? 'text-green-600 dark:text-green-400' : 'text-red-500 bg-red-50 dark:bg-red-900/30'
      } else if (i === typedText.length) {
        cls = 'text-gray-800 dark:text-gray-200 border-b-2 border-primary-500'
      }
      return <span key={i} className={cls}>{char}</span>
    })
  }

  if (finished) {
    return (
      <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-5 text-center">
        <CheckCircle className="text-green-500 mx-auto mb-2" size={32} />
        <h3 className="font-semibold text-green-800 dark:text-green-300 mb-1">Test Complete!</h3>
        <div className="flex justify-center gap-6 mt-3">
          <div>
            <p className="text-2xl font-bold text-green-700 dark:text-green-400">{wpm}</p>
            <p className="text-xs text-green-600 dark:text-green-500">WPM</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-green-700 dark:text-green-400">{Math.round(accuracy * 100)}%</p>
            <p className="text-xs text-green-600 dark:text-green-500">Accuracy</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Typing Test</h3>
        {started && (
          <div className="flex items-center gap-1.5 text-sm font-mono text-primary-600 dark:text-primary-400">
            <Timer size={14} />
            <span>{timeLeft}s</span>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg p-3 font-mono text-sm leading-relaxed min-h-[60px]">
        {renderSample()}
      </div>

      {!started ? (
        <button
          onClick={handleStart}
          className="w-full btn-primary py-2.5"
        >
          Start Test
        </button>
      ) : (
        <textarea
          ref={inputRef}
          value={typedText}
          onChange={handleInput}
          rows={3}
          className="w-full border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded-lg p-3 font-mono text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-500"
          placeholder="Start typing here..."
        />
      )}
    </div>
  )
}
