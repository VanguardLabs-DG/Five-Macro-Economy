export interface StochasticEvent {
  id: string
  day: number
  kind: 'POLICE_OPERATION' | 'FACTION_WAR' | 'MARKET_SHOCK' | 'TREASURY_INJECTION'
  /** faucets added (market shock / injection) */
  faucetDelta: number
  /** sinks added (seizures, destruction) */
  sinkDelta: number
  description: string
}

export interface EventOdds {
  policeOperationDaily: number
  factionWarDaily: number
  marketShockDaily: number
  treasuryInjectionDaily: number
}

export const DEFAULT_EVENT_ODDS: EventOdds = {
  policeOperationDaily: 0.12,
  factionWarDaily: 0.08,
  marketShockDaily: 0.05,
  treasuryInjectionDaily: 0.03,
}

/** Rolls the stochastic server-wide events for a given day. */
export function rollEvents(day: number, rng: () => number, odds: EventOdds = DEFAULT_EVENT_ODDS): StochasticEvent[] {
  const events: StochasticEvent[] = []
  if (rng() < odds.policeOperationDaily) {
    events.push({
      id: `day${day}-op`,
      day,
      kind: 'POLICE_OPERATION',
      faucetDelta: 0,
      sinkDelta: 15000 + rng() * 60000,
      description: 'Operação policial: apreensões de armas, drogas e capital sujo.',
    })
  }
  if (rng() < odds.factionWarDaily) {
    events.push({
      id: `day${day}-war`,
      day,
      kind: 'FACTION_WAR',
      faucetDelta: 0,
      sinkDelta: 30000 + rng() * 120000,
      description: 'Guerra de facções: queima intensa de munição, coletes e veículos.',
    })
  }
  if (rng() < odds.marketShockDaily) {
    events.push({
      id: `day${day}-shock`,
      day,
      kind: 'MARKET_SHOCK',
      faucetDelta: 20000 + rng() * 80000,
      sinkDelta: 0,
      description: 'Choque de mercado: evento pago injeta liquidez na cidade.',
    })
  }
  if (rng() < odds.treasuryInjectionDaily) {
    events.push({
      id: `day${day}-treasury`,
      day,
      kind: 'TREASURY_INJECTION',
      faucetDelta: 50000 + rng() * 150000,
      sinkDelta: 0,
      description: 'Injeção do Tesouro: subsídios e folha de pagamento ampliada.',
    })
  }
  return events
}
