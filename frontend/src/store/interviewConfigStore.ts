import { create } from 'zustand'
import type { StageConfig, StageConfigUpdate } from '../types'
import { stageConfigApi } from '../api/stageConfig'

interface InterviewConfigState {
  configs: StageConfig[]
  isLoading: boolean
  isSaving: boolean

  fetchConfigs: () => Promise<void>
  updateStage: (stage: string, payload: StageConfigUpdate) => Promise<StageConfig>
  reorderStages: (ordered: StageConfig[]) => Promise<void>
  createStage: (label: string) => Promise<StageConfig>
  deleteStage: (stage: string) => Promise<void>
}

export const useInterviewConfigStore = create<InterviewConfigState>((set, get) => ({
  configs: [],
  isLoading: false,
  isSaving: false,

  fetchConfigs: async () => {
    set({ isLoading: true })
    try {
      const configs = await stageConfigApi.list()
      set({ configs })
    } finally {
      set({ isLoading: false })
    }
  },

  updateStage: async (stage, payload) => {
    set({ isSaving: true })
    try {
      const updated = await stageConfigApi.update(stage, payload)
      set({ configs: get().configs.map((c) => (c.stage === stage ? updated : c)) })
      return updated
    } finally {
      set({ isSaving: false })
    }
  },

  reorderStages: async (ordered) => {
    set({ isSaving: true })
    // Optimistic update
    set({ configs: ordered })
    try {
      const items = ordered.map((c, i) => ({ stage: c.stage, order_index: i }))
      const updated = await stageConfigApi.reorder(items)
      set({ configs: updated })
    } finally {
      set({ isSaving: false })
    }
  },

  createStage: async (label) => {
    set({ isSaving: true })
    try {
      const created = await stageConfigApi.create(label)
      set({ configs: [...get().configs, created] })
      return created
    } finally {
      set({ isSaving: false })
    }
  },

  deleteStage: async (stage) => {
    set({ isSaving: true })
    try {
      await stageConfigApi.delete(stage)
      set({ configs: get().configs.filter((c) => c.stage !== stage) })
    } finally {
      set({ isSaving: false })
    }
  },
}))
