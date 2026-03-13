import { create } from 'zustand'
import type { JobRole } from '../types'
import { rolesApi } from '../api/roles'

interface RolesState {
  roles: JobRole[]
  isLoading: boolean
  isSaving: boolean

  fetchRoles: () => Promise<void>
  createRole: (role: Partial<JobRole>) => Promise<JobRole>
  updateRole: (id: number, role: Partial<JobRole>) => Promise<JobRole>
  deleteRole: (id: number) => Promise<void>
}

export const useRolesStore = create<RolesState>((set, get) => ({
  roles: [],
  isLoading: false,
  isSaving: false,

  fetchRoles: async () => {
    set({ isLoading: true })
    try {
      const roles = await rolesApi.listAll()
      set({ roles })
    } finally {
      set({ isLoading: false })
    }
  },

  createRole: async (role) => {
    set({ isSaving: true })
    try {
      const created = await rolesApi.create(role)
      set({ roles: [...get().roles, created] })
      return created
    } finally {
      set({ isSaving: false })
    }
  },

  updateRole: async (id, role) => {
    set({ isSaving: true })
    try {
      const updated = await rolesApi.update(id, role)
      set({ roles: get().roles.map((r) => (r.id === id ? updated : r)) })
      return updated
    } finally {
      set({ isSaving: false })
    }
  },

  deleteRole: async (id) => {
    set({ isSaving: true })
    try {
      await rolesApi.delete(id)
      set({ roles: get().roles.map((r) => (r.id === id ? { ...r, is_active: false } : r)) })
    } finally {
      set({ isSaving: false })
    }
  },
}))
