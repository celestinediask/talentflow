import { useState, useEffect, KeyboardEvent } from 'react'
import { Plus, Trash2, ChevronUp, ChevronDown, X } from 'lucide-react'
import { Modal } from '../shared/Modal'
import { useRolesStore } from '../../store/rolesStore'
import type { JobRole, RoleQuestion } from '../../types'
import toast from 'react-hot-toast'

interface QuestionDraft {
  question_text: string
  question_key: string
  order_index: number
}

interface Props {
  isOpen: boolean
  onClose: () => void
  role?: JobRole | null
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

export function RoleFormModal({ isOpen, onClose, role }: Props) {
  const { createRole, updateRole, isSaving } = useRolesStore()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [minExperience, setMinExperience] = useState(0)
  const [skills, setSkills] = useState<string[]>([])
  const [skillInput, setSkillInput] = useState('')
  const [questions, setQuestions] = useState<QuestionDraft[]>([])

  // Reset form when modal opens or role changes
  useEffect(() => {
    if (!isOpen) return
    if (role) {
      setName(role.name)
      setDescription(role.description)
      setMinExperience(role.min_experience)
      setSkills(role.required_skills)
      setQuestions(
        role.questions.map((q: RoleQuestion) => ({
          question_text: q.question_text,
          question_key: q.question_key,
          order_index: q.order_index,
        }))
      )
    } else {
      setName('')
      setDescription('')
      setMinExperience(0)
      setSkills([])
      setQuestions([])
    }
    setSkillInput('')
  }, [isOpen, role])

  // --- Skill tag helpers ---
  function addSkill() {
    const s = skillInput.trim()
    if (s && !skills.includes(s)) setSkills([...skills, s])
    setSkillInput('')
  }

  function onSkillKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') { e.preventDefault(); addSkill() }
  }

  function removeSkill(s: string) {
    setSkills(skills.filter((x) => x !== s))
  }

  // --- Question helpers ---
  function addQuestion() {
    setQuestions([...questions, { question_text: '', question_key: '', order_index: questions.length }])
  }

  function removeQuestion(idx: number) {
    setQuestions(questions.filter((_, i) => i !== idx).map((q, i) => ({ ...q, order_index: i })))
  }

  function moveQuestion(idx: number, dir: -1 | 1) {
    const next = idx + dir
    if (next < 0 || next >= questions.length) return
    const arr = [...questions]
    ;[arr[idx], arr[next]] = [arr[next], arr[idx]]
    setQuestions(arr.map((q, i) => ({ ...q, order_index: i })))
  }

  function updateQuestionText(idx: number, text: string) {
    setQuestions(questions.map((q, i) =>
      i === idx ? { ...q, question_text: text, question_key: q.question_key || slugify(text) } : q
    ))
  }

  function updateQuestionKey(idx: number, key: string) {
    setQuestions(questions.map((q, i) => (i === idx ? { ...q, question_key: key } : q)))
  }

  // --- Submit ---
  async function handleSubmit() {
    if (!name.trim()) { toast.error('Role name is required'); return }

    const payload = {
      name: name.trim(),
      slug: role ? role.slug : slugify(name.trim()),
      description,
      min_experience: minExperience,
      required_skills: skills,
      is_active: role ? role.is_active : true,
      questions,
    }

    try {
      if (role) {
        await updateRole(role.id, payload as unknown as Partial<JobRole>)
        toast.success('Role updated')
      } else {
        await createRole(payload as unknown as Partial<JobRole>)
        toast.success('Role created')
      }
      onClose()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Save failed'
      toast.error(msg)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={role ? 'Edit Role' : 'New Role'} size="xl">
      <div className="space-y-5">
        {/* Name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            placeholder="e.g. Senior Software Engineer"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
            placeholder="Brief description of the role..."
          />
        </div>

        {/* Min Experience */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Minimum Experience (years)</label>
          <input
            type="number"
            min={0}
            value={minExperience}
            onChange={(e) => setMinExperience(Number(e.target.value))}
            className="w-32 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Required Skills */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Required Skills</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {skills.map((s) => (
              <span key={s} className="inline-flex items-center gap-1 bg-primary-100 dark:bg-primary-900/40 text-primary-800 dark:text-primary-300 text-sm px-2 py-1 rounded-full">
                {s}
                <button onClick={() => removeSkill(s)} className="hover:text-primary-600 dark:hover:text-primary-200">
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={onSkillKeyDown}
              className="flex-1 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Type a skill and press Enter"
            />
            <button
              onClick={addSkill}
              className="px-3 py-2 bg-gray-100 dark:bg-gray-600 hover:bg-gray-200 dark:hover:bg-gray-500 text-gray-700 dark:text-gray-200 rounded-lg text-sm transition-colors"
            >
              Add
            </button>
          </div>
        </div>

        {/* Interview Questions */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Interview Questions</label>
            <button
              onClick={addQuestion}
              className="flex items-center gap-1 text-sm text-primary-600 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-300 transition-colors"
            >
              <Plus size={14} /> Add Question
            </button>
          </div>

          <div className="space-y-3">
            {questions.map((q, idx) => (
              <div key={idx} className="border border-gray-200 dark:border-gray-600 rounded-lg p-3 bg-gray-50 dark:bg-gray-700/50">
                <div className="flex items-start gap-2">
                  {/* Order controls */}
                  <div className="flex flex-col gap-0.5 pt-1">
                    <button
                      onClick={() => moveQuestion(idx, -1)}
                      disabled={idx === 0}
                      className="p-0.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded disabled:opacity-30"
                    >
                      <ChevronUp size={14} className="dark:text-gray-300" />
                    </button>
                    <button
                      onClick={() => moveQuestion(idx, 1)}
                      disabled={idx === questions.length - 1}
                      className="p-0.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded disabled:opacity-30"
                    >
                      <ChevronDown size={14} className="dark:text-gray-300" />
                    </button>
                  </div>

                  {/* Fields */}
                  <div className="flex-1 space-y-2">
                    <textarea
                      value={q.question_text}
                      onChange={(e) => updateQuestionText(idx, e.target.value)}
                      rows={2}
                      className="w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                      placeholder="Question text..."
                    />
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0">Key:</span>
                      <input
                        type="text"
                        value={q.question_key}
                        onChange={(e) => updateQuestionKey(idx, e.target.value)}
                        className="flex-1 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono"
                        placeholder="auto_generated_key"
                      />
                    </div>
                  </div>

                  {/* Delete */}
                  <button
                    onClick={() => removeQuestion(idx)}
                    className="p-1 text-gray-400 hover:text-red-500 transition-colors mt-1"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}

            {questions.length === 0 && (
              <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-4 border border-dashed border-gray-200 dark:border-gray-600 rounded-lg">
                No questions yet — click "Add Question" to add one
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100 dark:border-gray-700">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSaving}
            className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : role ? 'Save Changes' : 'Create Role'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
