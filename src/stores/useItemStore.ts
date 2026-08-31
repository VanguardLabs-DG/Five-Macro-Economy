import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Item, Recipe } from '@/types/economy'
import { OFFICIAL_PRESETS } from '@/core/presets'
import { uid } from '@/lib/utils'

interface ItemState {
  items: Item[]
  recipes: Recipe[]
  addItem: (item: Omit<Item, 'id'> & { id?: string }) => string
  updateItem: (id: string, patch: Partial<Item>) => void
  removeItem: (id: string) => void
  addRecipe: (recipe: Omit<Recipe, 'id'> & { id?: string }) => string
  updateRecipe: (id: string, patch: Partial<Recipe>) => void
  removeRecipe: (id: string) => void
  loadPreset: (presetId: string) => void
}

const firstPreset = OFFICIAL_PRESETS[0]!

export const useItemStore = create<ItemState>()(
  persist(
    (set) => ({
      items: firstPreset.items,
      recipes: firstPreset.recipes,
      addItem: (item) => {
        const id = item.id ?? uid('item')
        set((s) => ({ items: [...s.items, { ...item, id }] }))
        return id
      },
      updateItem: (id, patch) =>
        set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      removeItem: (id) =>
        set((s) => ({
          items: s.items.filter((i) => i.id !== id),
          recipes: s.recipes.filter((r) => r.outputItemId !== id),
        })),
      addRecipe: (recipe) => {
        const id = recipe.id ?? uid('recipe')
        set((s) => ({ recipes: [...s.recipes, { ...recipe, id }] }))
        return id
      },
      updateRecipe: (id, patch) =>
        set((s) => ({ recipes: s.recipes.map((r) => (r.id === id ? { ...r, ...patch } : r)) })),
      removeRecipe: (id) => set((s) => ({ recipes: s.recipes.filter((r) => r.id !== id) })),
      loadPreset: (presetId) => {
        const preset = OFFICIAL_PRESETS.find((p) => p.profile.id === presetId)
        if (preset) set({ items: preset.items, recipes: preset.recipes })
      },
    }),
    { name: 'fee-os-items', storage: createJSONStorage(() => localStorage) },
  ),
)
