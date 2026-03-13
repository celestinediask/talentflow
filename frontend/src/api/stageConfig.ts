import client from './client'
import type { StageConfig, StageConfigUpdate } from '../types'

export const stageConfigApi = {
  list: async (): Promise<StageConfig[]> => {
    const { data } = await client.get('/stage-config')
    return data
  },

  update: async (stage: string, payload: StageConfigUpdate): Promise<StageConfig> => {
    const { data } = await client.put(`/stage-config/${stage}`, payload)
    return data
  },

  reorder: async (items: { stage: string; order_index: number }[]): Promise<StageConfig[]> => {
    const { data } = await client.put('/stage-config/reorder', items)
    return data
  },

  create: async (label: string): Promise<StageConfig> => {
    const { data } = await client.post('/stage-config', { label })
    return data
  },

  delete: async (stage: string): Promise<void> => {
    await client.delete(`/stage-config/${stage}`)
  },
}
