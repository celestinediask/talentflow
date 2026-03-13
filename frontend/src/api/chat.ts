import client from './client'
import type { StartChatResponse, ChatResponse, SessionHistory } from '../types'

export const chatApi = {
  start: async (roleId?: number): Promise<StartChatResponse> => {
    const { data } = await client.post('/chat/start', { role_id: roleId || null })
    return data
  },

  sendMessage: async (
    sessionId: string,
    content: string,
    messageType = 'text',
    metadata?: Record<string, unknown>
  ): Promise<ChatResponse> => {
    const { data } = await client.post('/chat/message', {
      session_id: sessionId,
      content,
      message_type: messageType,
      message_metadata: metadata,
    })
    return data
  },

  getSession: async (sessionId: string): Promise<SessionHistory> => {
    const { data } = await client.get(`/chat/${sessionId}`)
    return data
  },

  uploadResume: async (file: File, sessionId: string) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('session_id', sessionId)
    const { data } = await client.post('/upload/resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },
}
