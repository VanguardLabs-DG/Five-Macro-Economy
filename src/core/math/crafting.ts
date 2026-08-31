import type { Item, Recipe } from '../../types/economy'

export interface CraftingContext {
  items: Item[]
  recipes: Recipe[]
  /** base hourly wage used to price raw material gather time */
  baseHourlyWage: number
  /** default fee per use of a workbench */
  workbenchFee: number
}

export interface CostBreakdown {
  itemId: string
  /** theoretical production cost per unit */
  unitCost: number
  depth: number
  children: CostBreakdown[]
  /** true when cost fell back to gather-time valuation (raw material) */
  rawMaterial: boolean
  error?: string
}

/**
 * Recursive bottom-up cost resolution.
 * C(I) = (sum inputs qty*C(input) + labor + fee) / (outputQty * successRate)
 * Raw materials price as gatherHours * baseHourlyWage.
 * Cycles are guarded via a visiting set.
 */
export function resolveCost(itemId: string, ctx: CraftingContext, visiting: Set<string> = new Set()): CostBreakdown {
  const item = ctx.items.find((i) => i.id === itemId)
  if (!item) {
    return { itemId, unitCost: 0, depth: 0, children: [], rawMaterial: false, error: 'item not found' }
  }
  const recipe = ctx.recipes.find((r) => r.outputItemId === itemId)
  if (!recipe || recipe.inputs.length === 0) {
    const gather = item.gatherHours ?? 0
    return {
      itemId,
      unitCost: Math.max(item.basePrice, gather * ctx.baseHourlyWage),
      depth: 0,
      children: [],
      rawMaterial: true,
    }
  }
  if (visiting.has(itemId)) {
    return { itemId, unitCost: item.basePrice, depth: 0, children: [], rawMaterial: false, error: 'cycle detected' }
  }
  visiting.add(itemId)

  let inputsCost = 0
  const children: CostBreakdown[] = []
  for (const input of recipe.inputs) {
    const child = resolveCost(input.itemId, ctx, visiting)
    children.push(child)
    inputsCost += input.quantity * child.unitCost
  }
  visiting.delete(itemId)

  const childError = children.find((c) => c.error)?.error
  if (childError) {
    return { itemId, unitCost: item.basePrice, depth: 0, children, rawMaterial: false, error: childError }
  }

  const labor = recipe.laborCost * (recipe.craftingTimeSec / 60)
  const fee = recipe.workbenchFee ?? ctx.workbenchFee
  const outputFactor = Math.max(1, recipe.outputQuantity) * Math.max(0.01, recipe.successRatePct / 100)
  const unitCost = (inputsCost + labor + fee) / outputFactor

  const depth = children.reduce((m, c) => Math.max(m, c.depth), 0) + 1
  return { itemId, unitCost, depth, children, rawMaterial: false }
}

/** Suggested retail margin for a merchant/faction given craft cost. */
export function suggestedMargin(unitCost: number, basePrice: number): number {
  if (unitCost <= 0) return Number.POSITIVE_INFINITY
  return (basePrice - unitCost) / unitCost
}

/** Flattens a recipe tree into graph nodes/edges for React Flow rendering. */
export function flattenGraph(
  breakdown: CostBreakdown,
  ctx: CraftingContext,
): { nodes: { id: string; label: string; kind: 'raw' | 'intermediate' | 'final' }[]; edges: { source: string; target: string }[] } {
  const nodes = new Map<string, { id: string; label: string; kind: 'raw' | 'intermediate' | 'final' }>()
  const edges: { source: string; target: string }[] = []
  const walk = (b: CostBreakdown): void => {
    const item = ctx.items.find((i) => i.id === b.itemId)
    const kind: 'raw' | 'intermediate' | 'final' = b.rawMaterial
      ? 'raw'
      : item && (item.category === 'WEAPON' || item.category === 'AMMO' || item.category === 'PROTECTION')
        ? 'final'
        : 'intermediate'
    if (!nodes.has(b.itemId)) {
      nodes.set(b.itemId, { id: b.itemId, label: item?.label ?? b.itemId, kind })
    }
    for (const c of b.children) {
      edges.push({ source: c.itemId, target: b.itemId })
      walk(c)
    }
  }
  walk(breakdown)
  return { nodes: [...nodes.values()], edges }
}
