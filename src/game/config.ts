import type { LocationId } from './types'
export const LOCATIONS: Record<LocationId, string> = { earth_freight_port: '地球側貨物港', selene_central: 'セレネ中央基地' }
export const ROCKET_PRICE = 1800
export const LUNAR_REFRESH_MS = 60 * 60 * 1000
export const CONTRACT_REFRESH_MS = 15 * 60 * 1000
export const CARGO = [
  { id: 'living_supplies', name: '生活物資', base: 120, demand: 'high' as const, impact: 3 },
  { id: 'water_oxygen', name: '水・酸素補給', base: 130, demand: 'high' as const, impact: 3 },
  { id: 'maintenance_parts', name: '汎用整備部品', base: 130, demand: 'normal' as const, impact: 3 },
  { id: 'power_comms', name: '電力・通信制御ユニット', base: 150, demand: 'normal' as const, impact: 3 },
  { id: 'structure', name: 'モジュール構造材', base: 110, demand: 'low' as const, impact: 3 },
  { id: 'pipes', name: '配管・ケーブル資材', base: 115, demand: 'normal' as const, impact: 3 },
]
export const LUNAR_ROUTES = [
  { origin: 'セレネ中央基地', destination: 'シェクルトン南極基地', seconds: 30 },
  { origin: 'セレネ中央基地', destination: 'ダイダロス裏側研究基地', seconds: 45 },
  { origin: 'シェクルトン南極基地', destination: 'ダイダロス裏側研究基地', seconds: 60 },
]
