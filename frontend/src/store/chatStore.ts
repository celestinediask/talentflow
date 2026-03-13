import { create } from 'zustand'
import type { ChatMessage, SpecialAction, JobRole } from '../types'
import { chatApi } from '../api/chat'

interface ChatState {
  sessionId: string | null
  messages: ChatMessage[]
  specialAction: SpecialAction | null
  isLoading: boolean
  isComplete: boolean
  availableRoles: Array<{ id: number; name: string; slug: string }>
  selectedRoleId: number | null

  startSession: (roleId?: number) => Promise<void>
  sendMessage: (content: string, type?: string, metadata?: Record<string, unknown>) => Promise<void>
  setSpecialAction: (action: SpecialAction | null) => void
  selectRole: (roleId: number) => void
  reset: () => void
}

export const useChatStore = create<ChatState>((set, get) => ({
  sessionId: null,
  messages: [],
  specialAction: null,
  isLoading: false,
  isComplete: false,
  availableRoles: [],
  selectedRoleId: null,

  startSession: async (roleId?: number) => {
    set({ isLoading: true })
    try {
      const res = await chatApi.start(roleId)
      set({
        sessionId: res.session_id,
        messages: [res.message],
        availableRoles: res.available_roles || [],
        isComplete: false,
        specialAction: res.special_action || null,
      })
    } finally {
      set({ isLoading: false })
    }
  },

  sendMessage: async (content, type = 'text', metadata) => {
    const { sessionId } = get()
    if (!sessionId) return

    // Add user message optimistically
    const userMsg: ChatMessage = {
      id: Date.now(),
      session_id: sessionId,
      role: 'user',
      content,
      stage: undefined,
      created_at: new Date().toISOString(),
    }
    set((s) => ({ messages: [...s.messages, userMsg], isLoading: true, specialAction: null }))

    try {
      const res = await chatApi.sendMessage(sessionId, content, type, metadata)
      set((s) => ({
        messages: [...s.messages, res.message],
        specialAction: res.special_action || null,
        isComplete: res.session_complete,
        isLoading: false,
      }))
    } catch {
      set({ isLoading: false })
    }
  },

  setSpecialAction: (action) => set({ specialAction: action }),
  selectRole: (roleId) => set({ selectedRoleId: roleId }),

  reset: () => set({
    sessionId: null,
    messages: [],
    specialAction: null,
    isLoading: false,
    isComplete: false,
    availableRoles: [],
    selectedRoleId: null,
  }),
}))
