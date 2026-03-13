// Chat types
export interface ChatMessage {
  id: number
  session_id: string
  role: 'bot' | 'user'
  content: string
  stage?: string
  message_metadata?: Record<string, unknown>
  created_at?: string
}

export interface SpecialAction {
  type: 'typing_test' | 'file_upload' | 'calendly_embed' | 'complete' | 'interview_timer'
  payload?: {
    sample_text?: string
    url?: string
    [key: string]: unknown
  }
}

export interface ChatResponse {
  message: ChatMessage
  special_action?: SpecialAction | null
  session_complete: boolean
}

export interface StartChatResponse {
  session_id: string
  message: ChatMessage
  special_action?: SpecialAction | null
  available_roles?: Array<{ id: number; name: string; slug: string }>
}

export interface SessionHistory {
  session_id: string
  role_id?: number
  current_stage: string
  is_complete: boolean
  messages: ChatMessage[]
}

// Candidate types
export interface CandidateScore {
  id: number
  total_score: number
  experience_score: number
  skills_score: number
  stability_score: number
  communication_score: number
  role_fit_score: number
  score_breakdown?: Record<string, unknown>
  is_manual_override: boolean
  rank?: number
  is_shortlisted: boolean
}

export interface CandidateProfile {
  id: number
  personal_summary?: string
  professional_summary?: string
  education_summary?: string
  experience_summary?: string
  ai_observations?: Record<string, unknown>
  role_specific_answers?: Record<string, { question: string; answer: string }>
  work_history?: unknown[]
}

export interface InterviewRecord {
  id: number
  status: string
  scheduled_at?: string
  confirmation_sent: boolean
  reminder_sent: boolean
}

export interface Candidate {
  id: number
  session_id?: string
  role_id?: number
  full_name?: string
  dob?: string
  email?: string
  phone?: string
  location?: string
  highest_qualification?: string
  institution?: string
  graduation_year?: string
  field_of_study?: string
  total_experience_years?: number
  current_company?: string
  current_role?: string
  current_role_duration?: string
  key_skills?: string[]
  last_ctc?: string
  in_hand_salary?: string
  expected_ctc?: string
  notice_period?: string
  num_job_switches?: number
  reason_for_leaving?: string
  had_career_change?: boolean
  typing_wpm?: number
  typing_accuracy?: number
  resume_path?: string
  status: string
  created_at?: string
  profile?: CandidateProfile
  score?: CandidateScore
  interviews?: InterviewRecord[]
}

export interface CandidateListItem {
  id: number
  full_name?: string
  email?: string
  phone?: string
  location?: string
  role_id?: number
  role_name?: string
  status: string
  total_experience_years?: number
  current_role?: string
  total_score?: number
  rank?: number
  is_shortlisted?: boolean
  created_at?: string
}

export interface CandidateListResponse {
  items: CandidateListItem[]
  total: number
  page: number
  per_page: number
  pages: number
}

// Scoring types
export interface RankingItem {
  rank: number
  candidate_id: number
  full_name?: string
  email?: string
  role_name?: string
  total_score: number
  experience_score: number
  skills_score: number
  stability_score: number
  communication_score: number
  role_fit_score: number
  is_shortlisted: boolean
  is_manual_override: boolean
}

export interface RankingsResponse {
  items: RankingItem[]
  total: number
  shortlisted_count: number
}

// Job Role types
export interface RoleQuestion {
  id: number
  question_text: string
  question_key: string
  order_index: number
}

export interface JobRole {
  id: number
  name: string
  slug: string
  required_skills: string[]
  min_experience: number
  description: string
  is_active: boolean
  questions: RoleQuestion[]
}

// Interview types
export interface Interview {
  id: number
  candidate_id: number
  calendly_event_uri?: string
  scheduled_at?: string
  status: string
  confirmation_sent: boolean
  reminder_sent: boolean
  created_at?: string
}

// Stage config types
export interface StageFieldConfig {
  id: number
  stage: string
  field_key: string
  label: string
  entity_type: string
  order_index: number
  is_enabled: boolean
  is_system: boolean
}

export interface StageConfig {
  stage: string
  label: string
  stage_type: string
  is_system: boolean
  order_index: number
  is_enabled: boolean
  settings: Record<string, unknown>
  fields: StageFieldConfig[]
}

export interface StageConfigUpdate {
  is_enabled?: boolean
  settings?: Record<string, unknown>
  fields?: Array<{
    field_key: string
    label: string
    entity_type: string
    order_index: number
    is_enabled: boolean
    is_system: boolean
  }>
}

// Score override request
export interface ScoreOverrideRequest {
  total_score?: number
  experience_score?: number
  skills_score?: number
  stability_score?: number
  communication_score?: number
  role_fit_score?: number
  override_reason: string
}
