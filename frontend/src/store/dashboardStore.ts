import { create } from 'zustand'
import type { RankingItem, JobRole } from '../types'
import { scoringApi } from '../api/scoring'
import { rolesApi } from '../api/roles'

interface DashboardState {
  rankings: RankingItem[]
  shortlistedCount: number
  roles: JobRole[]
  selectedRoleId: number | undefined
  isCalculating: boolean
  isLoading: boolean

  fetchRoles: () => Promise<void>
  fetchRankings: (roleId?: number) => Promise<void>
  calculateScores: (roleId?: number) => Promise<string>
  setSelectedRole: (roleId: number | undefined) => void
}

export const useDashboardStore = create<DashboardState>((set, get) => ({
  rankings: [],
  shortlistedCount: 0,
  roles: [],
  selectedRoleId: undefined,
  isCalculating: false,
  isLoading: false,

  fetchRoles: async () => {
    const roles = await rolesApi.listAll()
    set({ roles })
  },

  fetchRankings: async (roleId) => {
    set({ isLoading: true })
    try {
      const res = await scoringApi.getRankings(roleId)
      set({ rankings: res.items, shortlistedCount: res.shortlisted_count })
    } finally {
      set({ isLoading: false })
    }
  },

  calculateScores: async (roleId) => {
    set({ isCalculating: true })
    try {
      const res = await scoringApi.calculate(roleId)
      await get().fetchRankings(roleId)
      return res.message
    } finally {
      set({ isCalculating: false })
    }
  },

  setSelectedRole: (roleId) => set({ selectedRoleId: roleId }),
}))
