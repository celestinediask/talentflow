import client from './client'
import type { Candidate, CandidateListResponse } from '../types'

export interface ListCandidatesParams {
  role_id?: number
  status?: string
  search?: string
  page?: number
  per_page?: number
}

export const candidatesApi = {
  list: async (params: ListCandidatesParams = {}): Promise<CandidateListResponse> => {
    const { data } = await client.get('/candidates', { params })
    return data
  },

  get: async (id: number): Promise<Candidate> => {
    const { data } = await client.get(`/candidates/${id}`)
    return data
  },

  delete: async (id: number) => {
    const { data } = await client.delete(`/candidates/${id}`)
    return data
  },

  bulkDelete: async (ids: number[]) => {
    const { data } = await client.post('/candidates/bulk-delete', { ids })
    return data
  },
}
