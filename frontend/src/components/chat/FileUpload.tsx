import { useState, useRef } from 'react'
import { Upload, File, CheckCircle, X } from 'lucide-react'
import { chatApi } from '../../api/chat'

interface FileUploadProps {
  sessionId: string
  maxSizeMb?: number
  onUploaded: (botReply: string, specialAction: unknown, isComplete: boolean) => void
}

export function FileUpload({ sessionId, maxSizeMb = 2, onUploaded }: FileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploaded, setUploaded] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')

    const ext = file.name.split('.').pop()?.toLowerCase()
    if (ext !== 'pdf') {
      setError('Only PDF files are allowed')
      return
    }
    if (file.size > maxSizeMb * 1024 * 1024) {
      setError(`File size must be under ${maxSizeMb}MB`)
      return
    }
    setSelectedFile(file)
  }

  const handleUpload = async () => {
    if (!selectedFile || !sessionId) return
    setUploading(true)
    setError('')
    try {
      const res = await chatApi.uploadResume(selectedFile, sessionId)
      setUploaded(true)
      onUploaded(res.bot_reply || 'Resume uploaded successfully!', res.special_action, res.session_complete)
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } }
      setError(err.response?.data?.detail || 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  if (uploaded) {
    return (
      <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4 flex items-center gap-3">
        <CheckCircle className="text-green-500 flex-shrink-0" size={20} />
        <div>
          <p className="text-sm font-medium text-green-800 dark:text-green-300">Resume uploaded successfully!</p>
          <p className="text-xs text-green-600 dark:text-green-500">{selectedFile?.name}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl p-4 space-y-3">
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Upload Resume</h3>

      {!selectedFile ? (
        <div
          onClick={() => inputRef.current?.click()}
          className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center cursor-pointer hover:border-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors"
        >
          <Upload className="mx-auto text-gray-400 dark:text-gray-500 mb-2" size={24} />
          <p className="text-sm text-gray-600 dark:text-gray-300">Click to upload or drag and drop</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">PDF only — max {maxSizeMb}MB</p>
          <input ref={inputRef} type="file" accept=".pdf" onChange={handleFileSelect} className="hidden" />
        </div>
      ) : (
        <div className="flex items-center gap-3 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg p-3">
          <File className="text-primary-500 flex-shrink-0" size={20} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{selectedFile.name}</p>
            <p className="text-xs text-gray-400 dark:text-gray-500">{(selectedFile.size / 1024).toFixed(1)} KB</p>
          </div>
          <button onClick={() => setSelectedFile(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <X size={16} />
          </button>
        </div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}

      {selectedFile && (
        <button
          onClick={handleUpload}
          disabled={uploading}
          className="w-full btn-primary py-2.5 flex items-center justify-center gap-2"
        >
          {uploading ? (
            <><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Uploading...</>
          ) : (
            <><Upload size={16} /> Upload Resume</>
          )}
        </button>
      )}
    </div>
  )
}
