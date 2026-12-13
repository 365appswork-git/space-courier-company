import type { CargoMarketState, ContractOffer, GameState, LocationId, LunarOffer, Rocket, RocketModel } from './types'
import { CARGO, CONTRACT_REFRESH_MS, INITIAL_ROCKET_MARKET, LUNAR_REFRESH_MS, LUNAR_ROUTES } from './config'

const id = () => crypto.randomUUID()
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const cargoBasePrice = (trust: number) => {
  const score = Math.max(0, Math.floor(trust))
  return 50 + score * 3 + Math.floor(Math.random() * (Math.floor(score / 3) + 1))
}
export const lunarBasePrice = (trust: number) => {
  const score = Math.max(0, Math.floor(trust))
  return 50 + score * 2 + Math.floor(Math.random() * (Math.floor(score / 3) + 1))
}
export const cargoUnitPrice = (base: number, demand: number) => Math.round(base * (0.25 + 1.5 * clamp(demand, 0, 100) / 100))
const rocketTrustRequirement = (generation: number) => generation <= 0 ? 0 : Math.round(6 * Math.pow(generation, 2))
const markets = (): CargoMarketState[] => (['selene_central','earth_freight_port'] as LocationId[]).flatMap(locationId => CARGO.map(c => ({ locationId, cargo: c.id, demand: locationId === 'selene_central' ? (c.demand === 'high' ? 75 : c.demand === 'low' ? 25 : 50) : 50, updatedAt: Date.now() })))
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
    return {id:`gen${generation}_${index}_${id()}`,name:`${pick(nameA)}級 ${pick(nameB)}`,generation,price,capacityCP,failureProbability,travelSeconds,trustRequired:rocketTrustRequirement(generation),operatingCostBase,description:`第${generation}世代・${style.label}。設計ごとに性能が異なる。`}
  })
}
function ensureRocketGenerations(state:GameState) {
  const target=trustTier(state.companyTrust)
  if(!Array.isArray(state.rocketMarket)) state.rocketMarket=[...INITIAL_ROCKET_MARKET]
  if(typeof state.unlockedRocketGeneration!=='number') state.unlockedRocketGeneration=0
  // 世代解放は信用度3ptごとの従来ルールを維持し、購入条件のみ世代に応じて引き上げる。
  state.rocketMarket = state.rocketMarket.map(model => ({ ...model, trustRequired: rocketTrustRequirement(model.generation) }))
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
  const demand = state?.cargoMarkets.find(m => m.locationId === destination && m.cargo === cargo.id)?.demand ?? 50
  const priceTrust = state?.companyTrust ?? 0
  const baseUnitPrice = cargoBasePrice(priceTrust) * (cargo.base / 130)
  return { id:id(), origin, destination, cargo:cargo.id, baseUnitPrice, priceTrust, unitPrice:cargoUnitPrice(baseUnitPrice,demand), demand, cargoCP:0, total:0, advance:0, remaining:0, durationSeconds:180, isTutorial:tutorial, generatedAt:Date.now() }
}
const makeLunarOffer = (state: GameState, recovery: boolean, _guaranteed = false): LunarOffer => {
  const route = LUNAR_ROUTES[Math.floor(Math.random() * LUNAR_ROUTES.length)]
  const cargo = CARGO[Math.floor(Math.random() * CARGO.length)]
  const packages = recovery ? 1 : 1 + Math.floor(Math.random() * 2)
  const market = state.cargoMarkets.find(m => m.locationId === 'selene_central' && m.cargo === cargo.id)
  const factor = market ? cargoUnitPrice(cargo.base, market.demand) / cargo.base : 1
  const routeScale = route.seconds === 30 ? 1 : route.seconds === 45 ? 1.05 : 1.1
  const trustBase = lunarBasePrice(state.companyTrust)
  const baseReward = Math.max(recovery ? 50 : 1, Math.round(trustBase * packages * factor * routeScale))
  const reward = baseReward
  return { id: id(), origin: route.origin, destination: route.destination, cargo: cargo.name, packages, baseReward, priceTrust: state.companyTrust, reward, durationSeconds: recovery ? 30 : route.seconds, generatedAt: Date.now() }
}
export function createNewGame(): GameState {
  const now = Date.now()
  const state: GameState = { credits: 300, companyTrust: 0, rockets: [makeRocket()], rocketMarket: [...INITIAL_ROCKET_MARKET], unlockedRocketGeneration: 0, lunarAutoDispatch: true, contractOffers: [], lunarOffers: [], voyages: [], lunarDelivery: null, cargoMarkets: markets(), nextContractRefreshAt: { earth_freight_port: now + CONTRACT_REFRESH_MS, selene_central: now + CONTRACT_REFRESH_MS }, nextLunarRefreshAt: now + LUNAR_REFRESH_MS, hasCompletedFirstVoyage: false, lastSimulatedAt: now }
  state.contractOffers = (['earth_freight_port','selene_central'] as LocationId[]).flatMap(origin => CARGO.map(c => makeContract(origin, origin === 'earth_freight_port' && c.id === 'living_supplies', state)))
  state.lunarOffers = Array.from({length:3}, (_,i) => makeLunarOffer(state, false, i === 0))
  return state
}
const oldestIndex = <T extends {generatedAt:number}>(items:T[]) => items.reduce((oldest,item,i,all) => item.generatedAt < all[oldest].generatedAt ? i : oldest,0)
function refreshOffers(state: GameState, now: number) {
  // 契約候補は全物資を常時表示し、価格は最新の届け先需要から都度更新する。
  const expected = 2 * CARGO.length
  const uniqueKeys = Array.isArray(state.contractOffers) ? new Set(state.contractOffers.map(o => `${o.origin}:${o.cargo}`)) : new Set<string>()
  if (!Array.isArray(state.contractOffers) || state.contractOffers.length !== expected || uniqueKeys.size !== expected || state.contractOffers.some(o => typeof o.unitPrice !== 'number' || typeof o.demand !== 'number')) {
    state.contractOffers = (['earth_freight_port','selene_central'] as LocationId[]).flatMap(origin => CARGO.map(c => makeContract(origin, origin === 'earth_freight_port' && c.id === 'living_supplies', state)))
  } else {
    const unique = new Map<string, ContractOffer>()
    for (const offer of state.contractOffers) {
      const key = `${offer.origin}:${offer.cargo}`
      if (!unique.has(key)) unique.set(key, offer)
    }
    state.contractOffers = (['earth_freight_port','selene_central'] as LocationId[]).flatMap(origin => CARGO.map(cargo => {
      const key = `${origin}:${cargo.id}`
      const existing = unique.get(key)
      if (!existing) return makeContract(origin, origin === 'earth_freight_port' && cargo.id === 'living_supplies', state)
      const destination: LocationId = origin === 'earth_freight_port' ? 'selene_central' : 'earth_freight_port'
      const demand = state.cargoMarkets.find(m => m.locationId === destination && m.cargo === cargo.id)?.demand ?? 50
      const priceTrust = existing.priceTrust ?? -1
      const baseUnitPrice = priceTrust === state.companyTrust && typeof existing.baseUnitPrice === 'number'
        ? existing.baseUnitPrice
        : cargoBasePrice(state.companyTrust) * (cargo.base / 130)
      return { ...existing, destination, demand, priceTrust: state.companyTrust, baseUnitPrice, unitPrice: cargoUnitPrice(baseUnitPrice, demand) }
    }))
  }
  // 信用度が変化した時だけ、未受注の小口配送の基本報酬を再抽選する。
  updateLunarOfferPrices(state)
  while (now >= state.nextLunarRefreshAt) {
    if (state.lunarOffers.length) state.lunarOffers.splice(oldestIndex(state.lunarOffers),1)
    state.lunarOffers.push(makeLunarOffer(state, state.rockets.length === 0, state.rockets.length === 0))
    state.nextLunarRefreshAt += LUNAR_REFRESH_MS
  }
}
function applyCargoArrival(state: GameState, locationId: LocationId, cargoId: string, amount: number) {
  const cargo = CARGO.find(item => item.id === cargoId)
  if (!cargo) return
  const recovery = clamp(Math.ceil(amount * 0.2), 2, 10)
  for (const market of state.cargoMarkets) {
    if (market.locationId !== locationId) continue
    if (market.cargo === cargoId) market.demand = clamp(market.demand - cargo.impact * amount, 0, 100)
    else market.demand = clamp(market.demand + recovery, 0, 100)
  }
}
function updateLunarOfferPrices(state: GameState) {
  state.lunarOffers = state.lunarOffers.map(offer => {
    if (offer.priceTrust === state.companyTrust && typeof offer.baseReward === 'number') return offer
    const cargo = CARGO.find(item => item.name === offer.cargo)
    const market = cargo ? state.cargoMarkets.find(m => m.locationId === 'selene_central' && m.cargo === cargo.id) : undefined
    const factor = cargo && market ? cargoUnitPrice(cargo.base, market.demand) / cargo.base : 1
    const routeScale = offer.durationSeconds <= 30 ? 1 : offer.durationSeconds <= 45 ? 1.05 : 1.1
    const trustBase = lunarBasePrice(state.companyTrust)
    const baseReward = Math.max(50, Math.round(trustBase * offer.packages * factor * routeScale))
    return { ...offer, baseReward, priceTrust: state.companyTrust, reward: baseReward }
  })
}
function updateMarkets(state:GameState, now:number) {
  for (const market of state.cargoMarkets) {
    if (typeof market.demand !== 'number' || !Number.isFinite(market.demand)) market.demand = typeof (market as any).supplyIndex === 'number' ? clamp(100 - (market as any).supplyIndex, 0, 100) : 50
    const hours = Math.max(0, now - market.updatedAt) / 3600000
    market.demand = clamp(market.demand + 4 * hours, 0, 100)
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
        applyCargoArrival(next, voyage.offer.destination, voyage.offer.cargo, voyage.offer.cargoCP)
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
    updateLunarOfferPrices(next)
    const lunarCargo = CARGO.find(c => c.name === completed.offer.cargo)
    if (lunarCargo) applyCargoArrival(next, 'selene_central', lunarCargo.id, 2 * completed.offer.packages)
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
  const cargoCP = rocket.capacityCP
  const total = offer.unitPrice * cargoCP
  const cost = operatingCost(rocket, cargoCP)
  const advance = Math.round(total / 3)
  const remaining = total - advance
  if (next.credits + advance < cost) return state
  next.credits += advance - cost
  const isTutorial = !next.hasCompletedFirstVoyage && !next.voyages.some(v => v.offer.isTutorial)
  const voyageOffer = { ...offer, cargoCP, total, remaining, advance, isTutorial, durationSeconds: rocket.travelSeconds }
  const success = isTutorial || Math.random() >= rocket.failureProbability
  next.voyages.push({id:id(),rocketId,offer:voyageOffer,arrivesAt:Date.now()+rocket.travelSeconds*1000,success,resolved:false})
  rocket.status='in_flight'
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

export const ROCKET_RESALE_PER_CP = 100
export const rocketSalePrice = (rocket: Rocket) => rocket.capacityCP * ROCKET_RESALE_PER_CP
export function sellRocket(state: GameState, rocketId: string): GameState {
  const next = structuredClone(state)
  const rocket = next.rockets.find(r => r.id === rocketId)
  if (!rocket || rocket.status !== 'idle') return state
  next.credits += rocketSalePrice(rocket)
  next.rockets = next.rockets.filter(r => r.id !== rocketId)
  return next
}
