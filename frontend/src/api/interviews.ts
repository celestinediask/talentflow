import client from './client'
import type { Interview } from '../types'

export const interviewsApi = {
  create: async (data: { candidate_id: number; scheduled_at?: string; notes?: string; calendly_event_uri?: string }): Promise<Interview> => {
    const { data: res } = await client.post('/interviews', data)
    return res
  },

  getByCandidateId: async (candidateId: number): Promise<Interview[]> => {
    const { data } = await client.get(`/interviews/candidate/${candidateId}`)
    return data
  },

  update: async (id: number, data: { status?: string; notes?: string; scheduled_at?: string }): Promise<Interview> => {
    const { data: res } = await client.put(`/interviews/${id}`, data)
    return res
  },

  sendConfirmation: async (id: number) => {
    const { data } = await client.post(`/interviews/${id}/send-confirmation`)
    return data
  },

  sendReminder: async (id: number) => {
    const { data } = await client.post(`/interviews/${id}/send-reminder`)
    return data
  },

  delete: async (id: number) => {
    const { data } = await client.delete(`/interviews/${id}`)
    return data
  },
}
