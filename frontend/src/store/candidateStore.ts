import { create } from 'zustand'
import type { Candidate, CandidateListItem, CandidateListResponse } from '../types'
import { candidatesApi, type ListCandidatesParams } from '../api/candidates'

interface CandidateState {
  candidates: CandidateListItem[]
  selectedCandidate: Candidate | null
  total: number
  page: number
  pages: number
  isLoading: boolean
  filters: ListCandidatesParams

  fetchCandidates: (params?: ListCandidatesParams) => Promise<void>
  fetchCandidate: (id: number) => Promise<void>
  setFilters: (filters: Partial<ListCandidatesParams>) => void
  deleteCandidate: (id: number) => Promise<void>
  bulkDeleteCandidates: (ids: number[]) => Promise<void>
  clearSelected: () => void
}

export const useCandidateStore = create<CandidateState>((set, get) => ({
  candidates: [],
  selectedCandidate: null,
  total: 0,
  page: 1,
  pages: 1,
  isLoading: false,
  filters: { page: 1, per_page: 20 },

  fetchCandidates: async (params) => {
    const mergedParams = { ...get().filters, ...params }
    set({ isLoading: true, filters: mergedParams })
    try {
      const res = await candidatesApi.list(mergedParams)
      set({ candidates: res.items, total: res.total, page: res.page, pages: res.pages })
    } finally {
      set({ isLoading: false })
    }
  },

  fetchCandidate: async (id) => {
    set({ isLoading: true })
    try {
      const c = await candidatesApi.get(id)
      set({ selectedCandidate: c })
    } finally {
      set({ isLoading: false })
    }
  },

  setFilters: (filters) => {
    set((s) => ({ filters: { ...s.filters, ...filters } }))
  },

  deleteCandidate: async (id) => {
    await candidatesApi.delete(id)
    set((s) => ({ candidates: s.candidates.filter((c) => c.id !== id) }))
  },

  bulkDeleteCandidates: async (ids) => {
    await candidatesApi.bulkDelete(ids)
    const idSet = new Set(ids)
    set((s) => ({ candidates: s.candidates.filter((c) => !idSet.has(c.id)) }))
  },

  clearSelected: () => set({ selectedCandidate: null }),
}))
