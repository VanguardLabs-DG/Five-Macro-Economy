import { create } from 'zustand'
import { temporal } from 'zundo'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { EconomyProfile } from '@/types/economy'
import { OFFICIAL_PRESETS } from '@/core/presets'
import { economyProfileSchema } from '@/lib/validators'
import { uid } from '@/lib/utils'

interface EconomyState {
  profile: EconomyProfile
  selectedPresetId: string
  setProfile: (p: Partial<EconomyProfile>) => void
  loadPreset: (presetId: string) => void
  reset: () => void
}

const firstPreset = OFFICIAL_PRESETS[0]!

export const useEconomyStore = create<EconomyState>()(
  temporal(
    persist(
      (set) => ({
        profile: firstPreset.profile,
        selectedPresetId: firstPreset.profile.id,
        setProfile: (patch) => {
          set((s) => {
            const next = { ...s.profile, ...patch }
            const parsed = economyProfileSchema.safeParse(next)
            return parsed.success ? { profile: parsed.data as EconomyProfile } : {}
          })
        },
        loadPreset: (presetId) => {
          const preset = OFFICIAL_PRESETS.find((p) => p.profile.id === presetId)
          if (preset) set({ profile: { ...preset.profile, id: uid('profile') }, selectedPresetId: presetId })
        },
        reset: () => set({ profile: firstPreset.profile, selectedPresetId: firstPreset.profile.id }),
      }),
      { name: 'fee-os-economy', storage: createJSONStorage(() => localStorage) },
    ),
    { limit: 50 },
  ),
)
