import client from './client'
import type { JobRole } from '../types'

export const rolesApi = {
  list: async (): Promise<JobRole[]> => {
    const { data } = await client.get('/roles')
    return data
  },

  listAll: async (): Promise<JobRole[]> => {
    const { data } = await client.get('/roles/all')
    return data
  },

  get: async (id: number): Promise<JobRole> => {
    const { data } = await client.get(`/roles/${id}`)
    return data
  },

  create: async (role: Partial<JobRole>): Promise<JobRole> => {
    const { data } = await client.post('/roles', role)
    return data
  },

  update: async (id: number, role: Partial<JobRole>): Promise<JobRole> => {
    const { data } = await client.put(`/roles/${id}`, role)
    return data
  },

  delete: async (id: number) => {
    const { data } = await client.delete(`/roles/${id}`)
    return data
  },
}
