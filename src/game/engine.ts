import type { CargoMarketState, ContractOffer, GameState, LocationId, LunarOffer, Rocket, RocketModel } from './types'
import { CARGO, CONTRACT_REFRESH_MS, INITIAL_ROCKET_MARKET, LUNAR_REFRESH_MS, LUNAR_ROUTES } from './config'

const id = () => crypto.randomUUID()
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const demandFactor = (m: CargoMarketState) => clamp(({ high: 1.2, normal: 1, low: .85 }[m.demand]) * clamp(1.35 - .007 * m.supplyIndex, .75, 1.35), .75, 1.35)
const markets = (): CargoMarketState[] => (['selene_central','earth_freight_port'] as LocationId[]).flatMap(locationId => CARGO.map(c => ({ locationId, cargo: c.id, demand: locationId === 'selene_central' ? c.demand : 'normal' as const, supplyIndex: 50, updatedAt: Date.now() })))
const makeRocket = (): Rocket => ({ id: id(), name: 'コメット 01', model: 'old_comet', modelGeneration: 0, purchasePrice: 0, operatingCostBase: 90, locationId: 'earth_freight_port', capacityCP: 6, failureProbability: .18, travelSeconds: 180, status: 'idle' })
const trustTier = (trust: number) => Math.floor(Math.max(0, trust) / 3)
const nameA = ['オリオン','ペガサス','ノヴァ','ミネルヴァ','カシオペア','アルタイル','ヘリオス','アーク','ルミナ','ポラリス','セレス','アステリア']
const nameB = ['ランナー','キャリア','ホッパー','トランスポーター','フレイター','エクスプレス','ワゴン','クルーザー']
const pick = <T,>(items:T[]) => items[Math.floor(Math.random()*items.length)]
function generateRocketGeneration(generation:number):RocketModel[] {
  const baseCapacity = 8 * Math.pow(2.1,generation)
  const styles = [
    { label:'大型貨物型', capacity:1.16, risk:.035, speed:1.18, cost:1.28 },
    { label:'高速輸送型', capacity:.86, risk:-.025, speed:.78, cost:1.12 },
    { label:'汎用輸送型', capacity:1, risk:0, speed:1, cost:1 },
  ]
  return styles.map((style,index)=>{
    const capacityCP=Math.max(8,Math.round(baseCapacity*style.capacity*(.9+Math.random()*.2)))
    const failureProbability=clamp(.09+Math.random()*.08+style.risk-generation*.003,.015,.32)
    const travelSeconds=Math.max(55,Math.round(180*Math.pow(.96,generation)*style.speed*(.88+Math.random()*.24)))
    const quality=.9+Math.random()*.2
    const price=Math.round(1800*Math.pow(capacityCP/8,1.65)*quality)
    const operatingCostBase=Math.round(110*Math.pow(capacityCP/8,1.25)*style.cost*quality)
    return {id:`gen${generation}_${index}_${id()}`,name:`${pick(nameA)}級 ${pick(nameB)}`,generation,price,capacityCP,failureProbability,travelSeconds,trustRequired:generation*3,operatingCostBase,description:`第${generation}世代・${style.label}。設計ごとに性能が異なる。`}
  })
}
function ensureRocketGenerations(state:GameState) {
  const target=trustTier(state.companyTrust)
  if(!Array.isArray(state.rocketMarket)) state.rocketMarket=[...INITIAL_ROCKET_MARKET]
  if(typeof state.unlockedRocketGeneration!=='number') state.unlockedRocketGeneration=0
  while(state.unlockedRocketGeneration<target) {
    const generation=state.unlockedRocketGeneration+1
    state.rocketMarket.push(...generateRocketGeneration(generation))
    state.unlockedRocketGeneration=generation
  }
}
export const operatingCost = (rocket: Rocket, cargoCP: number) => (rocket.operatingCostBase ?? (rocket.model==='old_comet'?90:110)) + 20*cargoCP
const makeContract = (origin: LocationId, tutorial = false, state?: GameState): ContractOffer => {
  const destination: LocationId = origin === 'earth_freight_port' ? 'selene_central' : 'earth_freight_port'
  const cargo = tutorial ? CARGO.find(item => item.id === 'living_supplies')! : CARGO[Math.floor(Math.random() * CARGO.length)]
  const market = state?.cargoMarkets.find(m => m.locationId === destination && m.cargo === cargo.id)
  const tier = state ? trustTier(state.companyTrust) : 0
  // 信頼度で大口契約の上限を広げる。小口契約も常に残し、少積載機が仕事を失わないようにする。
  const unlockedMax = Math.max(6,Math.round(6*Math.pow(2.1,tier)))
  const maxSingleRocketCapacity = state?.rockets.reduce((max, rocket) => Math.max(max, rocket.capacityCP), 6) ?? 6
  const upperCargo = Math.min(unlockedMax, maxSingleRocketCapacity)
  const lowerCargo = Math.min(tier===0?3:3+Math.floor(tier*.8),upperCargo)
  const qty = tutorial ? 3 : lowerCargo + Math.floor(Math.random() * (upperCargo - lowerCargo + 1))
  const random = .9 + Math.random() * .2
  const marketMultiplier = market ? demandFactor(market) : 1
  const trustMultiplier = 1 + tier * .08
  const urgencyMultiplier = 1
  const total = Math.round(cargo.base * qty * marketMultiplier * trustMultiplier * urgencyMultiplier * random)
  const advance = Math.round(total / 3)
  return { id: id(), origin, destination, cargo: cargo.id, cargoCP: qty, total, advance, remaining: total - advance, durationSeconds: 180, isTutorial: tutorial, generatedAt: Date.now() }
}
const makeLunarOffer = (state: GameState, recovery: boolean, guaranteed = false): LunarOffer => {
  const route = LUNAR_ROUTES[Math.floor(Math.random() * LUNAR_ROUTES.length)]
  const cargo = CARGO[Math.floor(Math.random() * CARGO.length)]
  const packages = recovery ? 1 : 1 + Math.floor(Math.random() * 2)
  const market = state.cargoMarkets.find(m => m.locationId === 'selene_central' && m.cargo === cargo.id)
  const factor = market ? demandFactor(market) : 1
  const random = .9 + Math.random() * .2
  const trustTierNow = Math.min(3,trustTier(state.companyTrust))
  const financialTier = Math.min(3, Math.floor(Math.max(0, state.credits - 300) / 2500))
  const scale = 1 + trustTierNow * .18 + financialTier * .12
  const reward = guaranteed ? Math.max(70, Math.round(70 * factor * random)) : Math.round((40 + packages * 20) * factor * random * (route.seconds === 30 ? 1 : route.seconds === 45 ? 1.05 : 1.1) * scale)
  return { id: id(), origin: route.origin, destination: route.destination, cargo: cargo.name, packages, reward: recovery ? Math.max(70, reward) : reward, durationSeconds: recovery ? 30 : route.seconds, generatedAt: Date.now() }
}
export function createNewGame(): GameState {
  const now = Date.now()
  const state: GameState = { credits: 300, companyTrust: 0, rockets: [makeRocket()], rocketMarket: [...INITIAL_ROCKET_MARKET], unlockedRocketGeneration: 0, lunarAutoDispatch: true, contractOffers: [], lunarOffers: [], voyages: [], lunarDelivery: null, cargoMarkets: markets(), nextContractRefreshAt: { earth_freight_port: now + CONTRACT_REFRESH_MS, selene_central: now + CONTRACT_REFRESH_MS }, nextLunarRefreshAt: now + LUNAR_REFRESH_MS, hasCompletedFirstVoyage: false, lastSimulatedAt: now }
  state.contractOffers = [makeContract('earth_freight_port', true, state), ...Array.from({length:2}, () => makeContract('earth_freight_port', false, state)), ...Array.from({length:3}, () => makeContract('selene_central', false, state))]
  state.lunarOffers = Array.from({length:3}, (_,i) => makeLunarOffer(state, false, i === 0))
  return state
}
const oldestIndex = <T extends {generatedAt:number}>(items:T[]) => items.reduce((oldest,item,i,all) => item.generatedAt < all[oldest].generatedAt ? i : oldest,0)
function refreshOffers(state: GameState, now: number) {
  for (const origin of ['earth_freight_port','selene_central'] as LocationId[]) {
    while (now >= state.nextContractRefreshAt[origin]) {
      const items = state.contractOffers.filter(o => o.origin === origin)
      if (items.length) { const target = items[oldestIndex(items)]; state.contractOffers = state.contractOffers.filter(o => o.id !== target.id) }
      state.contractOffers.push(makeContract(origin, false, state))
      state.nextContractRefreshAt[origin] += CONTRACT_REFRESH_MS
    }
  }
  while (now >= state.nextLunarRefreshAt) {
    if (state.lunarOffers.length) state.lunarOffers.splice(oldestIndex(state.lunarOffers),1)
    state.lunarOffers.push(makeLunarOffer(state, state.rockets.length === 0, state.rockets.length === 0))
    state.nextLunarRefreshAt += LUNAR_REFRESH_MS
  }
}
function updateMarkets(state:GameState, now:number) {
  for (const market of state.cargoMarkets) {
    const hours = Math.max(0, now - market.updatedAt) / 3600000
    const rate = market.demand === 'high' ? 6 : market.demand === 'normal' ? 4 : 2
    market.supplyIndex = clamp(market.supplyIndex - rate * hours, 0, 100)
    market.updatedAt = now
  }
}
export function simulate(state:GameState, now=Date.now()): GameState {
  const next = structuredClone(state)
  if (typeof next.lunarAutoDispatch !== 'boolean') next.lunarAutoDispatch = true
  ensureRocketGenerations(next)
  updateMarkets(next, now)
  refreshOffers(next, now)
  for (const voyage of next.voyages) {
    if (!voyage.resolved && now >= voyage.arrivesAt) {
      voyage.resolved = true
      const rocket = next.rockets.find(r => r.id === voyage.rocketId)
      if (voyage.success && rocket) {
        rocket.locationId = voyage.offer.destination
        rocket.status = 'idle'
        next.credits += voyage.offer.remaining
        next.companyTrust += 1
        const market = next.cargoMarkets.find(m => m.locationId === voyage.offer.destination && m.cargo === voyage.offer.cargo)
        const cargo = CARGO.find(c => c.id === voyage.offer.cargo)
        if (market && cargo) market.supplyIndex = clamp(market.supplyIndex + cargo.impact * voyage.offer.cargoCP, 0, 100)
      } else if (rocket) {
        next.rockets = next.rockets.filter(r => r.id !== rocket.id)
        if (next.rockets.length === 0) next.lunarOffers = Array.from({length:3},(_,i)=>makeLunarOffer(next,true,i===0))
      }
      if (voyage.offer.isTutorial) next.hasCompletedFirstVoyage = true
    }
  }
  while (next.lunarDelivery && !next.lunarDelivery.resolved && now >= next.lunarDelivery.arrivesAt) {
    const completed = next.lunarDelivery
    const completedAt = completed.arrivesAt
    completed.resolved = true
    next.credits += completed.offer.reward
    next.companyTrust += 1
    const market = next.cargoMarkets.find(m => m.locationId === 'selene_central' && m.cargo === CARGO.find(c => c.name === completed.offer.cargo)?.id)
    if (market) market.supplyIndex = clamp(market.supplyIndex + 2 * completed.offer.packages,0,100)
    ensureRocketGenerations(next)
    if (!next.lunarAutoDispatch) break
    const best = [...next.lunarOffers].sort((a,b)=>(b.reward-a.reward)||(a.durationSeconds-b.durationSeconds))[0]
    if (!best) break
    next.lunarOffers = next.lunarOffers.filter(o=>o.id!==best.id)
    next.lunarOffers.push(makeLunarOffer(next,next.rockets.length===0))
    next.lunarDelivery = {id:id(),offer:best,arrivesAt:completedAt+best.durationSeconds*1000,resolved:false}
  }
  ensureRocketGenerations(next)
  next.lastSimulatedAt = now
  return next
}
export function launchContract(state:GameState, offerId:string, rocketId:string):GameState {
  const next=structuredClone(state); const offer=next.contractOffers.find(o=>o.id===offerId); const rocket=next.rockets.find(r=>r.id===rocketId)
  if (!offer || !rocket || rocket.status!=='idle' || rocket.locationId!==offer.origin || rocket.capacityCP<offer.cargoCP) return state
  const cost = operatingCost(rocket, offer.cargoCP)
  if (next.credits + offer.advance < cost) return state
  next.credits += offer.advance - cost
  const voyageOffer = { ...offer, durationSeconds: rocket.travelSeconds }
  const success = offer.isTutorial || Math.random() >= rocket.failureProbability
  next.voyages.push({id:id(),rocketId,offer:voyageOffer,arrivesAt:Date.now()+rocket.travelSeconds*1000,success,resolved:false})
  rocket.status='in_flight'; next.contractOffers=next.contractOffers.filter(o=>o.id!==offerId)
  next.contractOffers.push(makeContract(offer.origin,false,next))
  return next
}
export function startLunarDelivery(state:GameState, offerId:string):GameState {
  if (state.lunarDelivery && !state.lunarDelivery.resolved) return state
  const next=structuredClone(state); const offer=next.lunarOffers.find(o=>o.id===offerId); if(!offer) return state
  next.lunarDelivery={id:id(),offer,arrivesAt:Date.now()+offer.durationSeconds*1000,resolved:false}
  next.lunarOffers=next.lunarOffers.filter(o=>o.id!==offerId); next.lunarOffers.push(makeLunarOffer(next,next.rockets.length===0))
  return next
}
export function setLunarAutoDispatch(state:GameState, enabled:boolean):GameState {
  const next=structuredClone(state)
  next.lunarAutoDispatch=enabled
  if(enabled && (!next.lunarDelivery || next.lunarDelivery.resolved)) {
    const best=[...next.lunarOffers].sort((a,b)=>(b.reward-a.reward)||(a.durationSeconds-b.durationSeconds))[0]
    if(best) {
      next.lunarOffers=next.lunarOffers.filter(o=>o.id!==best.id)
      next.lunarOffers.push(makeLunarOffer(next,next.rockets.length===0))
      next.lunarDelivery={id:id(),offer:best,arrivesAt:Date.now()+best.durationSeconds*1000,resolved:false}
    }
  }
  return next
}
export function buyRocket(state:GameState, location:LocationId, modelId:string):GameState {
  const next=structuredClone(state)
  ensureRocketGenerations(next)
  const model=next.rocketMarket.find(item=>item.id===modelId)
  if(!model || next.credits<model.price || next.companyTrust<model.trustRequired) return state
  next.credits-=model.price
  const number=next.rockets.length+1
  next.rockets.push({id:id(),name:`${model.name} ${String(number).padStart(2,'0')}`,model:model.id,modelGeneration:model.generation,purchasePrice:model.price,operatingCostBase:model.operatingCostBase,locationId:location,capacityCP:model.capacityCP,failureProbability:model.failureProbability,travelSeconds:model.travelSeconds,status:'idle'})
  return next
}
