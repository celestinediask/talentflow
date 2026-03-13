import client from './client'
import type { RankingsResponse, ScoreOverrideRequest } from '../types'

export const scoringApi = {
  calculate: async (roleId?: number) => {
    const { data } = await client.post('/scoring/calculate', { role_id: roleId || null })
    return data
  },

  scoreCandidate: async (candidateId: number) => {
    const { data } = await client.post(`/scoring/candidate/${candidateId}`)
    return data
  },

  overrideScore: async (candidateId: number, override: ScoreOverrideRequest) => {
    const { data } = await client.put(`/scoring/candidate/${candidateId}/override`, override)
    return data
  },

  getRankings: async (roleId?: number): Promise<RankingsResponse> => {
    const { data } = await client.get('/scoring/rankings', { params: roleId ? { role_id: roleId } : {} })
    return data
  },
}
