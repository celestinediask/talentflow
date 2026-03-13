import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Lock, Trash2, ChevronUp, ChevronDown, Plus, Save, GripVertical, Timer, ArrowDown,
} from 'lucide-react'
import { useInterviewConfigStore } from '../store/interviewConfigStore'
import type { StageConfig, StageFieldConfig } from '../types'

const ENTITY_TYPES = [
  'text', 'email', 'phone', 'date', 'year', 'number',
  'salary', 'boolean', 'skills_list', 'notice_period',
]

const FIELD_COLLECTION_STAGES = new Set([
  'personal_details', 'education', 'work_experience', 'compensation', 'career_stability',
])

const FIXED_STAGES = new Set(['greeting', 'role_specific', 'closing', 'feedback'])

// ── Local state shapes ──────────────────────────────────────────────────────

interface LocalField extends StageFieldConfig { _dirty?: boolean }

interface DocEntry { key: string; label: string; is_enabled: boolean }

interface LocalConfig {
  stage: string
  label: string
  stage_type: string
  is_system: boolean
  order_index: number
  is_enabled: boolean
  settings: Record<string, unknown>
  fields: LocalField[]
}

function configToLocal(c: StageConfig): LocalConfig {
  return {
    stage: c.stage,
    label: c.label,
    stage_type: c.stage_type,
    is_system: c.is_system,
    order_index: c.order_index,
    is_enabled: c.is_enabled,
    settings: { ...c.settings },
    fields: c.fields.map((f) => ({ ...f })),
  }
}

function isFieldCollection(lc: LocalConfig) {
  return FIELD_COLLECTION_STAGES.has(lc.stage) || lc.stage_type === 'field_collection'
}

// ── Shared intro-message textarea ────────────────────────────────────────────

function IntroMessageField({ local, onChange, hint }: {
  local: LocalConfig
  onChange: (l: LocalConfig) => void
  hint?: string
}) {
  return (
    <div className="mb-5 pb-5 border-b border-gray-100 dark:border-gray-700">
      <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">
        Stage Intro Message <span className="font-normal text-gray-400">(optional)</span>
      </label>
      <textarea
        value={(local.settings.intro_message as string) || ''}
        onChange={(e) => onChange({ ...local, settings: { ...local.settings, intro_message: e.target.value } })}
        rows={2}
        placeholder="Optional — shown before the stage begins."
        className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none"
      />
      {hint && <p className="text-xs text-gray-400 mt-0.5">{hint}</p>}
    </div>
  )
}

// ── Field row ───────────────────────────────────────────────────────────────

function FieldRow({
  field, index, total, onChange, onMove, onDelete,
}: {
  field: LocalField; index: number; total: number
  onChange: (u: Partial<LocalField>) => void
  onMove: (d: -1 | 1) => void
  onDelete: () => void
}) {
  return (
    <div className="flex items-start gap-2 p-3 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg">
      <div className="pt-1.5">
        <input
          type="checkbox" checked={field.is_enabled}
          onChange={(e) => onChange({ is_enabled: e.target.checked })}
          className="w-4 h-4 accent-primary-600" title="Enable / disable field"
        />
      </div>
      <div className="flex-1">
        <input
          type="text" value={field.label}
          onChange={(e) => onChange({ label: e.target.value })}
          className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-gray-100 rounded px-2 py-1 focus:ring-1 focus:ring-primary-500 focus:outline-none"
          placeholder="Question text…"
        />
        <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
          <span className="font-mono bg-gray-100 dark:bg-gray-600 dark:text-gray-300 px-1 rounded">{field.field_key}</span>
          <select
            value={field.entity_type}
            onChange={(e) => onChange({ entity_type: e.target.value })}
            className="border border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-gray-200 rounded px-1 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary-500"
          >
            {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>
      <div className="flex flex-col gap-0.5 pt-1">
        <button onClick={() => onMove(-1)} disabled={index === 0}
          className="p-0.5 text-gray-400 hover:text-gray-600 disabled:opacity-30"><ChevronUp size={14} /></button>
        <button onClick={() => onMove(1)} disabled={index === total - 1}
          className="p-0.5 text-gray-400 hover:text-gray-600 disabled:opacity-30"><ChevronDown size={14} /></button>
      </div>
      {field.is_system
        ? <span title="System field — cannot be deleted" className="pt-1.5 p-1 text-gray-300"><Lock size={14} /></span>
        : <button onClick={onDelete} className="pt-1.5 p-1 text-red-400 hover:text-red-600" title="Delete field"><Trash2 size={14} /></button>}
    </div>
  )
}

// ── Field collection panel ──────────────────────────────────────────────────

function FieldCollectionPanel({ local, onChange }: { local: LocalConfig; onChange: (l: LocalConfig) => void }) {
  const [newKey, setNewKey] = useState(''); const [newLabel, setNewLabel] = useState(''); const [newType, setNewType] = useState('text')

  function updateField(idx: number, updates: Partial<LocalField>) {
    onChange({ ...local, fields: local.fields.map((f, i) => (i === idx ? { ...f, ...updates } : f)) })
  }
  function moveField(idx: number, dir: -1 | 1) {
    const arr = [...local.fields]; const t = idx + dir
    if (t < 0 || t >= arr.length) return
    ;[arr[idx], arr[t]] = [arr[t], arr[idx]]
    onChange({ ...local, fields: arr.map((f, i) => ({ ...f, order_index: i })) })
  }
  function deleteField(idx: number) {
    onChange({ ...local, fields: local.fields.filter((_, i) => i !== idx).map((f, i) => ({ ...f, order_index: i })) })
  }
  function addField() {
    const key = newKey.trim().replace(/\s+/g, '_').toLowerCase()
    if (!key || !newLabel.trim()) { toast.error('Key and label are required'); return }
    if (local.fields.some((f) => f.field_key === key)) { toast.error(`Key "${key}" already exists`); return }
    onChange({ ...local, fields: [...local.fields, { id: Date.now(), stage: local.stage, field_key: key, label: newLabel.trim(), entity_type: newType, order_index: local.fields.length, is_enabled: true, is_system: false }] })
    setNewKey(''); setNewLabel(''); setNewType('text')
  }

  return (
    <div>
      <IntroMessageField local={local} onChange={onChange} hint="Optional — shown before the first field question." />
      <div className="space-y-2 mb-4">
        {local.fields.length === 0 && <p className="text-sm text-gray-400 italic py-2">No fields. Add one below.</p>}
        {local.fields.map((f, idx) => (
          <FieldRow key={f.field_key} field={f} index={idx} total={local.fields.length}
            onChange={(u) => updateField(idx, u)} onMove={(d) => moveField(idx, d)} onDelete={() => deleteField(idx)} />
        ))}
      </div>
      <div className="border border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-3 bg-gray-50 dark:bg-gray-700/50">
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">Add Custom Field</p>
        <div className="flex flex-wrap gap-2">
          <input type="text" placeholder="field_key" value={newKey} onChange={(e) => setNewKey(e.target.value)}
            className="text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1 w-36 focus:outline-none focus:ring-1 focus:ring-primary-500" />
          <input type="text" placeholder="Question text" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addField()}
            className="text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1 flex-1 min-w-48 focus:outline-none focus:ring-1 focus:ring-primary-500" />
          <select value={newType} onChange={(e) => setNewType(e.target.value)}
            className="text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-500">
            {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button onClick={addField} className="flex items-center gap-1 px-3 py-1 bg-primary-600 text-white text-sm rounded hover:bg-primary-700">
            <Plus size={14} /> Add
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Typing test panel ───────────────────────────────────────────────────────

function TypingTestPanel({ local, onChange }: { local: LocalConfig; onChange: (l: LocalConfig) => void }) {
  const samples: string[] = (local.settings.sample_texts as string[]) || []
  const durationSeconds = typeof local.settings.duration_seconds === 'number' ? local.settings.duration_seconds : 60

  function updateSample(idx: number, text: string) {
    onChange({ ...local, settings: { ...local.settings, sample_texts: samples.map((s, i) => (i === idx ? text : s)) } })
  }
  function deleteSample(idx: number) {
    onChange({ ...local, settings: { ...local.settings, sample_texts: samples.filter((_, i) => i !== idx) } })
  }
  function setDuration(val: number) {
    onChange({ ...local, settings: { ...local.settings, duration_seconds: Math.max(10, val) } })
  }

  return (
    <div>
      <IntroMessageField local={local} onChange={onChange} hint="Optional — shown before the typing test widget appears." />
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">One sample text is chosen at random for each candidate.</p>
      {/* Timer duration */}
      <div className="flex items-center gap-3 mb-4">
        <label className="text-sm text-gray-600 dark:text-gray-300 shrink-0">Timer duration (seconds)</label>
        <input
          type="number" min={10} max={300} value={durationSeconds}
          onChange={(e) => setDuration(parseInt(e.target.value) || 60)}
          className="w-24 text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-500"
        />
        <span className="text-xs text-gray-400">min 10s</span>
      </div>
      <div className="space-y-2 mb-3">
        {samples.map((s, idx) => (
          <div key={idx} className="flex gap-2">
            <textarea value={s} onChange={(e) => updateSample(idx, e.target.value)} rows={2}
              className="flex-1 text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100" />
            <button onClick={() => deleteSample(idx)} className="mt-1 p-1 text-red-400 hover:text-red-600"><Trash2 size={14} /></button>
          </div>
        ))}
        {samples.length === 0 && <p className="text-sm text-gray-400 italic">No samples — built-in defaults will be used.</p>}
      </div>
      <button onClick={() => onChange({ ...local, settings: { ...local.settings, sample_texts: [...samples, ''] } })}
        className="flex items-center gap-1 px-3 py-1.5 border border-dashed border-gray-400 text-gray-600 text-sm rounded hover:bg-gray-50">
        <Plus size={14} /> Add Sample Text
      </button>
    </div>
  )
}

// ── Document upload panel ───────────────────────────────────────────────────

function DocumentUploadPanel({ local, onChange }: { local: LocalConfig; onChange: (l: LocalConfig) => void }) {
  const raw = local.settings.documents
  const docs: DocEntry[] = Array.isArray(raw) && raw.length > 0
    ? (raw as DocEntry[]).map((d) => ({ ...d, is_enabled: d.is_enabled ?? true }))
    : [{ key: 'resume', label: 'Resume', is_enabled: true }]

  const [newKey, setNewKey] = useState(''); const [newLabel, setNewLabel] = useState('')

  function setDocs(updated: DocEntry[]) {
    onChange({ ...local, settings: { ...local.settings, documents: updated } })
  }
  function moveDoc(idx: number, dir: -1 | 1) {
    const arr = [...docs]; const t = idx + dir
    if (t < 0 || t >= arr.length) return
    ;[arr[idx], arr[t]] = [arr[t], arr[idx]]; setDocs(arr)
  }
  function addDoc() {
    const key = newKey.trim().replace(/\s+/g, '_').toLowerCase()
    if (!key || !newLabel.trim()) { toast.error('Key and label are required'); return }
    if (docs.some((d) => d.key === key)) { toast.error(`Key "${key}" already exists`); return }
    setDocs([...docs, { key, label: newLabel.trim(), is_enabled: true }])
    setNewKey(''); setNewLabel('')
  }

  const maxSizeMb = typeof local.settings.max_size_mb === 'number' ? local.settings.max_size_mb : 2

  function setMaxSize(mb: number) {
    onChange({ ...local, settings: { ...local.settings, max_size_mb: mb } })
  }

  return (
    <div>
      <IntroMessageField local={local} onChange={onChange} hint="Optional — shown before the document upload prompt." />
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">Candidates upload each enabled document in sequence.</p>
      {/* Size limit */}
      <div className="flex items-center gap-3 mb-4">
        <label className="text-sm text-gray-600 dark:text-gray-300 shrink-0">Max file size (MB)</label>
        <input
          type="number" min={1} max={100} value={maxSizeMb}
          onChange={(e) => setMaxSize(Math.max(1, parseInt(e.target.value) || 1))}
          className="w-24 text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-500"
        />
        <span className="text-xs text-gray-400">PDF only</span>
      </div>
      <div className="space-y-2 mb-4">
        {docs.map((doc, idx) => (
          <div key={doc.key} className="flex items-center gap-2 p-3 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg">
            <input type="checkbox" checked={doc.is_enabled}
              onChange={(e) => setDocs(docs.map((d, i) => i === idx ? { ...d, is_enabled: e.target.checked } : d))}
              className="w-4 h-4 accent-primary-600 shrink-0" title="Enable / disable this document" />
            <input type="text" value={doc.label}
              onChange={(e) => setDocs(docs.map((d, i) => i === idx ? { ...d, label: e.target.value } : d))}
              className="flex-1 text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-600 dark:text-gray-100 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            <span className="shrink-0 text-xs text-gray-400 font-mono bg-gray-100 dark:bg-gray-600 dark:text-gray-300 px-1.5 py-0.5 rounded">{doc.key}</span>
            <div className="flex flex-col gap-0.5">
              <button onClick={() => moveDoc(idx, -1)} disabled={idx === 0}
                className="p-0.5 text-gray-400 hover:text-gray-600 disabled:opacity-30"><ChevronUp size={14} /></button>
              <button onClick={() => moveDoc(idx, 1)} disabled={idx === docs.length - 1}
                className="p-0.5 text-gray-400 hover:text-gray-600 disabled:opacity-30"><ChevronDown size={14} /></button>
            </div>
            <button onClick={() => { if (docs.length === 1) return; setDocs(docs.filter((_, i) => i !== idx)) }}
              disabled={docs.length === 1}
              className="p-1 text-red-400 hover:text-red-600 disabled:opacity-30" title="Remove"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
      <div className="border border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-3 bg-gray-50 dark:bg-gray-700/50">
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">Add Document</p>
        <div className="flex flex-wrap gap-2">
          <input type="text" placeholder="key (e.g. cover_letter)" value={newKey} onChange={(e) => setNewKey(e.target.value)}
            className="text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1 w-44 focus:outline-none focus:ring-1 focus:ring-primary-500" />
          <input type="text" placeholder="Label (e.g. Cover Letter)" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addDoc()}
            className="text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1 flex-1 min-w-40 focus:outline-none focus:ring-1 focus:ring-primary-500" />
          <button onClick={addDoc} className="flex items-center gap-1 px-3 py-1 bg-primary-600 text-white text-sm rounded hover:bg-primary-700">
            <Plus size={14} /> Add
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Greeting panel ──────────────────────────────────────────────────────────

function GreetingPanel({ local, onChange }: { local: LocalConfig; onChange: (l: LocalConfig) => void }) {
  function set(key: string, val: string) {
    onChange({ ...local, settings: { ...local.settings, [key]: val } })
  }
  const welcome = (local.settings.welcome as string) || ''
  const roleSelect = (local.settings.role_select as string) || ''
  const roleConfirm = (local.settings.role_confirm as string) || ''

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">These messages are shown when a candidate first starts their interview.</p>

      <div>
        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Welcome Message</label>
        <textarea
          value={welcome} onChange={(e) => set('welcome', e.target.value)}
          rows={3}
          className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Role Selection Prompt</label>
        <textarea
          value={roleSelect} onChange={(e) => set('role_select', e.target.value)}
          rows={3}
          className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none"
        />
        <p className="text-xs text-gray-400 mt-0.5">Variable: <code className="bg-gray-100 dark:bg-gray-700 dark:text-gray-300 px-1 rounded">{'{roles_list}'}</code></p>
      </div>

      <div>
        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Role Confirmation</label>
        <textarea
          value={roleConfirm} onChange={(e) => set('role_confirm', e.target.value)}
          rows={2}
          className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none"
        />
        <p className="text-xs text-gray-400 mt-0.5">Variable: <code className="bg-gray-100 dark:bg-gray-700 dark:text-gray-300 px-1 rounded">{'{role_name}'}</code></p>
      </div>
    </div>
  )
}

// ── Closing panel ───────────────────────────────────────────────────────────

function ClosingPanel({ local, onChange }: { local: LocalConfig; onChange: (l: LocalConfig) => void }) {
  function set(key: string, val: string) {
    onChange({ ...local, settings: { ...local.settings, [key]: val } })
  }
  const complete = (local.settings.complete as string) || ''
  const farewell = (local.settings.farewell as string) || ''

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">These messages are shown at the end of the interview.</p>

      <div>
        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Completion Message</label>
        <textarea
          value={complete} onChange={(e) => set('complete', e.target.value)}
          rows={4}
          className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none"
        />
        <p className="text-xs text-gray-400 mt-0.5">Variables: <code className="bg-gray-100 dark:bg-gray-700 dark:text-gray-300 px-1 rounded">{'{name}'}</code> <code className="bg-gray-100 dark:bg-gray-700 dark:text-gray-300 px-1 rounded">{'{role_name}'}</code></p>
      </div>

      <div>
        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Farewell Message</label>
        <textarea
          value={farewell} onChange={(e) => set('farewell', e.target.value)}
          rows={2}
          className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none"
        />
      </div>
    </div>
  )
}

// ── Role-specific panel ─────────────────────────────────────────────────────

function RoleSpecificPanel({ local, onChange }: { local: LocalConfig; onChange: (l: LocalConfig) => void }) {
  const introMsg = (local.settings.intro_message as string) || ''

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Shown at the start of the role-specific question section. The questions themselves are
        managed on the <strong>Roles</strong> page.
      </p>

      <div>
        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Section Intro Message</label>
        <textarea
          value={introMsg}
          onChange={(e) => onChange({ ...local, settings: { ...local.settings, intro_message: e.target.value } })}
          rows={3}
          className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none"
        />
        <p className="text-xs text-gray-400 mt-0.5">Variable: <code className="bg-gray-100 dark:bg-gray-700 dark:text-gray-300 px-1 rounded">{'{role_name}'}</code></p>
      </div>
    </div>
  )
}

// ── Feedback panel ──────────────────────────────────────────────────────────

function FeedbackPanel({ local, onChange }: { local: LocalConfig; onChange: (l: LocalConfig) => void }) {
  const afterMessage = (local.settings.after_message as string) || ''
  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        The final message shown at the end of the interview, after the closing message.
      </p>
      <div>
        <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Final Message</label>
        <textarea
          value={afterMessage}
          onChange={(e) => onChange({ ...local, settings: { ...local.settings, after_message: e.target.value } })}
          rows={3}
          className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500 resize-none"
        />
        <p className="text-xs text-gray-400 mt-0.5">Falls back to the Closing farewell message if left empty.</p>
      </div>
    </div>
  )
}

// ── Interview timer panel ───────────────────────────────────────────────────

function InterviewTimerPanel({ local, onChange }: { local: LocalConfig; onChange: (l: LocalConfig) => void }) {
  const durationSeconds = typeof local.settings.duration_seconds === 'number' ? local.settings.duration_seconds : 10
  const totalMinutes = typeof local.settings.total_duration_minutes === 'number' ? local.settings.total_duration_minutes : 30

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        When enabled, a countdown timer is shown between the screening questions and the role-specific interview.
      </p>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Countdown (seconds)</label>
          <input
            type="number" min={3} max={300} value={durationSeconds}
            onChange={(e) => onChange({ ...local, settings: { ...local.settings, duration_seconds: Math.max(3, parseInt(e.target.value) || 10) } })}
            className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
          <p className="text-xs text-gray-400 mt-0.5">Length of the countdown before role questions begin</p>
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide block mb-1">Total Interview (minutes)</label>
          <input
            type="number" min={1} max={180} value={totalMinutes}
            onChange={(e) => onChange({ ...local, settings: { ...local.settings, total_duration_minutes: Math.max(1, parseInt(e.target.value) || 30) } })}
            className="w-full text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
          <p className="text-xs text-gray-400 mt-0.5">Displayed as total time on the timer screen</p>
        </div>
      </div>
    </div>
  )
}

// ── Flow arrow ──────────────────────────────────────────────────────────────

function FlowArrow() {
  return (
    <div className="flex justify-center py-0.5">
      <ArrowDown size={14} className="text-gray-300" />
    </div>
  )
}

// ── Toggle switch ───────────────────────────────────────────────────────────

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch" aria-checked={checked}
      onClick={(e) => { e.stopPropagation(); onChange(!checked) }}
      className={`shrink-0 relative inline-flex h-4 w-7 items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${checked ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}
      title={checked ? 'Disable' : 'Enable'}
    >
      <span className={`inline-block h-3 w-3 rounded-full bg-white shadow transition-transform duration-200 ${checked ? 'translate-x-3' : 'translate-x-0'}`} />
    </button>
  )
}

// ── Main page ───────────────────────────────────────────────────────────────

export default function InterviewConfigPage() {
  const { configs, isLoading, isSaving, fetchConfigs, updateStage, reorderStages, createStage, deleteStage } =
    useInterviewConfigStore()

  const [selectedStage, setSelectedStage] = useState<string | null>(null)
  const [localConfigs, setLocalConfigs] = useState<LocalConfig[]>([])
  const [newStageName, setNewStageName] = useState('')
  const [showAddStage, setShowAddStage] = useState(false)

  useEffect(() => { fetchConfigs() }, [])

  useEffect(() => {
    const locals = configs.map(configToLocal)
    setLocalConfigs(locals)
    if (!selectedStage) {
      const greeting = locals.find((c) => c.stage === 'greeting')
      const first = locals.find((c) => c.stage_type !== 'timer' && !FIXED_STAGES.has(c.stage) && c.stage !== 'interview_ready')
      setSelectedStage(greeting?.stage ?? first?.stage ?? null)
    }
  }, [configs])

  // Derived slices
  const timerConfig    = localConfigs.find((c) => c.stage_type === 'timer') ?? null
  const greetingConfig = localConfigs.find((c) => c.stage === 'greeting') ?? null
  const roleSpecConfig = localConfigs.find((c) => c.stage === 'role_specific') ?? null
  const closingConfig  = localConfigs.find((c) => c.stage === 'closing') ?? null
  const feedbackConfig = localConfigs.find((c) => c.stage === 'feedback') ?? null
  const stageList      = localConfigs.filter(
    (c) => c.stage_type !== 'timer' && !FIXED_STAGES.has(c.stage) && c.stage !== 'interview_ready'
  )

  const selectedLocal = localConfigs.find((c) => c.stage === selectedStage) ?? null

  function updateLocal(updated: LocalConfig) {
    setLocalConfigs((prev) => prev.map((c) => (c.stage === updated.stage ? updated : c)))
  }

  async function toggleEnable(stage: string, enabled: boolean) {
    setLocalConfigs((prev) => prev.map((c) => (c.stage === stage ? { ...c, is_enabled: enabled } : c)))
    try {
      await updateStage(stage, { is_enabled: enabled })
    } catch {
      setLocalConfigs((prev) => prev.map((c) => (c.stage === stage ? { ...c, is_enabled: !enabled } : c)))
      toast.error('Failed to save')
    }
  }

  function moveStage(idx: number, dir: -1 | 1) {
    const arr = [...stageList]
    const target = idx + dir
    if (target < 0 || target >= arr.length) return
    ;[arr[idx], arr[target]] = [arr[target], arr[idx]]
    const reindexed = arr.map((c, i) => ({ ...c, order_index: i }))
    setLocalConfigs([
      ...localConfigs.filter((c) => c.stage_type === 'timer' || FIXED_STAGES.has(c.stage) || c.stage === 'interview_ready'),
      ...reindexed,
    ])
    reorderStages(reindexed).catch(() => toast.error('Reorder failed'))
  }

  async function handleAddStage() {
    const name = newStageName.trim()
    if (!name) { toast.error('Stage name is required'); return }
    try {
      const created = await createStage(name)
      setSelectedStage(created.stage)
      setNewStageName('')
      setShowAddStage(false)
      toast.success(`Stage "${name}" created`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create stage'
      toast.error(msg)
    }
  }

  async function handleDeleteStage(stage: string) {
    if (!confirm('Delete this stage? This cannot be undone.')) return
    try {
      await deleteStage(stage)
      if (selectedStage === stage) setSelectedStage(greetingConfig?.stage ?? stageList[0]?.stage ?? null)
      toast.success('Stage deleted')
    } catch {
      toast.error('Failed to delete stage')
    }
  }

  async function handleSave() {
    if (!selectedLocal) return
    const { stage, label, is_enabled, settings, fields, stage_type } = selectedLocal
    const isFixed = FIXED_STAGES.has(stage)
    const isTimer = stage_type === 'timer'

    const payload: Record<string, unknown> = {}

    if (isFixed) {
      payload.settings = settings
    } else if (isTimer) {
      payload.is_enabled = is_enabled
      payload.settings = settings
    } else if (stage_type === 'typing_test' || stage_type === 'document_upload') {
      payload.label = label
      payload.is_enabled = is_enabled
      payload.settings = settings
    } else {
      // field_collection (incl. custom stages)
      payload.label = label
      payload.is_enabled = is_enabled
      payload.settings = settings  // includes intro_message
      payload.fields = fields.map((f, idx) => ({
        field_key: f.field_key, label: f.label, entity_type: f.entity_type,
        order_index: idx, is_enabled: f.is_enabled, is_system: f.is_system,
      }))
    }

    try {
      await updateStage(stage, payload)
      toast.success(`${selectedLocal.label} saved`)
    } catch {
      toast.error('Failed to save')
    }
  }

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-gray-400 dark:text-gray-500">Loading stage configuration…</div>
  }

  const isSelectedFixed = selectedLocal ? FIXED_STAGES.has(selectedLocal.stage) : false
  const isSelectedTimer = selectedLocal?.stage_type === 'timer'

  return (
    <div className="flex gap-6 min-h-[600px]">

      {/* ── Sidebar (visual flow) ── */}
      <div className="w-60 shrink-0 flex flex-col">
        <h2 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Interview Flow</h2>

        {/* Greeting — fixed */}
        {greetingConfig && (
          <>
            <button
              onClick={() => setSelectedStage('greeting')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors border ${
                selectedStage === 'greeting'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
              }`}
            >
              <Lock size={11} className="shrink-0 opacity-70" />
              <span className="flex-1 truncate">{greetingConfig.label}</span>
            </button>
            <FlowArrow />
          </>
        )}

        {/* Configurable stages */}
        <div className="space-y-0">
          {stageList.map((lc, idx) => (
            <div key={lc.stage}>
              <div
                onClick={() => setSelectedStage(lc.stage)}
                className={`group flex items-center gap-1 px-2 py-2 rounded-lg cursor-pointer text-xs transition-colors border ${
                  selectedStage === lc.stage ? 'bg-primary-700 text-white border-primary-700' : 'text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
              >
                <div className="flex flex-col gap-0 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button onClick={(e) => { e.stopPropagation(); moveStage(idx, -1) }} disabled={idx === 0}
                    className="p-0 leading-none text-gray-400 hover:text-gray-700 disabled:opacity-20"><ChevronUp size={11} /></button>
                  <button onClick={(e) => { e.stopPropagation(); moveStage(idx, 1) }} disabled={idx === stageList.length - 1}
                    className="p-0 leading-none text-gray-400 hover:text-gray-700 disabled:opacity-20"><ChevronDown size={11} /></button>
                </div>
                <GripVertical size={11} className="shrink-0 text-gray-300 group-hover:text-gray-400" />
                <span className="flex-1 font-medium truncate">{lc.label}</span>
                {!lc.is_system && (
                  <button onClick={(e) => { e.stopPropagation(); handleDeleteStage(lc.stage) }}
                    className="shrink-0 p-0.5 text-red-400 hover:text-red-600"><Trash2 size={11} /></button>
                )}
                <Toggle checked={lc.is_enabled} onChange={(v) => toggleEnable(lc.stage, v)} />
              </div>
              <FlowArrow />
            </div>
          ))}
        </div>

        {/* Interview Timer — fixed position */}
        {timerConfig && (
          <>
            <button
              onClick={() => setSelectedStage(timerConfig.stage)}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors border ${
                selectedStage === timerConfig.stage
                  ? 'bg-amber-500 text-white border-amber-500'
                  : 'bg-amber-50 dark:bg-amber-900/20 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/30'
              }`}
            >
              <Timer size={11} className="shrink-0 opacity-70" />
              <span className="flex-1 truncate">{timerConfig.label}</span>
              <Toggle checked={timerConfig.is_enabled} onChange={(v) => toggleEnable(timerConfig.stage, v)} />
            </button>
            <FlowArrow />
          </>
        )}

        {/* Role Interview — fixed */}
        {roleSpecConfig && (
          <>
            <button
              onClick={() => setSelectedStage('role_specific')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors border ${
                selectedStage === 'role_specific'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
              }`}
            >
              <Lock size={11} className="shrink-0 opacity-70" />
              <span className="flex-1 truncate">{roleSpecConfig.label}</span>
            </button>
            <FlowArrow />
          </>
        )}

        {/* Closing — fixed */}
        {closingConfig && (
          <>
            <button
              onClick={() => setSelectedStage('closing')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors border ${
                selectedStage === 'closing'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
              }`}
            >
              <Lock size={11} className="shrink-0 opacity-70" />
              <span className="flex-1 truncate">{closingConfig.label}</span>
            </button>
            {feedbackConfig && <FlowArrow />}
          </>
        )}

        {/* Feedback — fixed */}
        {feedbackConfig && (
          <button
            onClick={() => setSelectedStage('feedback')}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors border ${
              selectedStage === 'feedback'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
            }`}
          >
            <Lock size={11} className="shrink-0 opacity-70" />
            <span className="flex-1 truncate">{feedbackConfig.label}</span>
          </button>
        )}

        {/* Add Stage */}
        <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700">
          {showAddStage ? (
            <div className="space-y-1.5">
              <input type="text" autoFocus placeholder="Stage name" value={newStageName}
                onChange={(e) => setNewStageName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleAddStage(); if (e.key === 'Escape') setShowAddStage(false) }}
                className="w-full text-xs border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-500" />
              <div className="flex gap-1">
                <button onClick={handleAddStage} disabled={isSaving}
                  className="flex-1 text-xs py-1 bg-primary-600 text-white rounded hover:bg-primary-700 disabled:opacity-50">
                  Add
                </button>
                <button onClick={() => { setShowAddStage(false); setNewStageName('') }}
                  className="flex-1 text-xs py-1 border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 rounded hover:bg-gray-50 dark:hover:bg-gray-700">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setShowAddStage(true)}
              className="w-full flex items-center justify-center gap-1 text-xs text-gray-500 dark:text-gray-400 py-1.5 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-700 dark:hover:text-gray-200">
              <Plus size={12} /> Add Stage
            </button>
          )}
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 shadow-sm">
        {!selectedLocal ? (
          <p className="text-gray-400 dark:text-gray-500 text-sm">Select a stage from the sidebar.</p>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-start justify-between mb-5 gap-4">
              <div className="flex-1">
                {isSelectedFixed ? (
                  <div className="flex items-center gap-2 pb-0.5">
                    <Lock size={15} className="text-indigo-400 shrink-0" />
                    <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">{selectedLocal.label}</h2>
                    <span className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded">fixed</span>
                  </div>
                ) : isSelectedTimer ? (
                  <div className="flex items-center gap-2 pb-0.5">
                    <Timer size={15} className="text-amber-500 shrink-0" />
                    <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">{selectedLocal.label}</h2>
                    <span className={`text-xs px-1.5 py-0.5 rounded ${selectedLocal.is_enabled ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400' : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'}`}>
                      {selectedLocal.is_enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                ) : (
                  <input
                    type="text" value={selectedLocal.label}
                    onChange={(e) => updateLocal({ ...selectedLocal, label: e.target.value })}
                    className="text-lg font-semibold text-gray-800 dark:text-gray-100 border-b border-transparent hover:border-gray-300 dark:hover:border-gray-600 focus:border-primary-500 focus:outline-none bg-transparent dark:bg-transparent w-full pb-0.5"
                    title="Click to rename stage"
                  />
                )}
                {!isSelectedFixed && !isSelectedTimer && (
                  <p className="text-xs text-gray-400 mt-1">
                    <span className="font-mono">{selectedLocal.stage}</span>
                    {' · '}
                    <span className={selectedLocal.is_enabled ? 'text-green-600 dark:text-green-400' : 'text-red-400'}>
                      {selectedLocal.is_enabled ? 'Enabled' : 'Disabled'}
                    </span>
                    {!selectedLocal.is_system && (
                      <span className="ml-2 bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-400 text-xs px-1.5 py-0.5 rounded">custom</span>
                    )}
                  </p>
                )}
              </div>
              <button onClick={handleSave} disabled={isSaving}
                className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 shrink-0">
                <Save size={15} />
                {isSaving ? 'Saving…' : 'Save'}
              </button>
            </div>

            {/* Stage content */}
            {selectedLocal.stage === 'greeting' && (
              <GreetingPanel local={selectedLocal} onChange={updateLocal} />
            )}
            {selectedLocal.stage === 'closing' && (
              <ClosingPanel local={selectedLocal} onChange={updateLocal} />
            )}
            {selectedLocal.stage === 'role_specific' && (
              <RoleSpecificPanel local={selectedLocal} onChange={updateLocal} />
            )}
            {selectedLocal.stage === 'feedback' && (
              <FeedbackPanel local={selectedLocal} onChange={updateLocal} />
            )}
            {isSelectedTimer && (
              <InterviewTimerPanel local={selectedLocal} onChange={updateLocal} />
            )}
            {!isSelectedFixed && !isSelectedTimer && isFieldCollection(selectedLocal) && (
              <FieldCollectionPanel local={selectedLocal} onChange={updateLocal} />
            )}
            {!isSelectedFixed && !isSelectedTimer && selectedLocal.stage_type === 'typing_test' && (
              <TypingTestPanel local={selectedLocal} onChange={updateLocal} />
            )}
            {!isSelectedFixed && !isSelectedTimer && selectedLocal.stage_type === 'document_upload' && (
              <DocumentUploadPanel local={selectedLocal} onChange={updateLocal} />
            )}
          </>
        )}
      </div>
    </div>
  )
}
