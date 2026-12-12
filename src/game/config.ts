import type { LocationId } from './types'
export const LOCATIONS: Record<LocationId, string> = { earth_freight_port: '地球側貨物港', selene_central: 'セレネ中央基地' }
export const ROCKET_PRICE = 1800
export const ROCKET_MODELS = [
  { id: 'standard_comet' as const, name: 'コメット級', price: 1800, capacityCP: 8, failureProbability: .08, travelSeconds: 180, trustRequired: 0, operatingCostBase: 110, description: '扱いやすい標準輸送機。最初の増備に最適。' },
  { id: 'swift' as const, name: 'スイフト級', price: 3600, capacityCP: 8, failureProbability: .045, travelSeconds: 135, trustRequired: 3, operatingCostBase: 125, description: '高速・低事故率。急ぎの小〜中型契約向け。' },
  { id: 'hauler' as const, name: 'ヘビーホーラー級', price: 5200, capacityCP: 14, failureProbability: .09, travelSeconds: 210, trustRequired: 6, operatingCostBase: 165, description: '大容量貨物に対応。大型契約を受注できる。' },
  { id: 'atlas' as const, name: 'アトラス級', price: 9000, capacityCP: 18, failureProbability: .035, travelSeconds: 150, trustRequired: 12, operatingCostBase: 210, description: '高信頼・大容量の主力機。高額契約に最適。' },
]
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
