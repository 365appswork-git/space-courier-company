export type LocationId = 'earth_freight_port' | 'selene_central'
export type RocketStatus = 'idle' | 'in_flight'
export type VoyageStatus = 'in_flight' | 'resolved'
export interface Rocket { id: string; name: string; model: 'old_comet' | 'standard_comet' | 'swift' | 'hauler' | 'atlas'; locationId: LocationId; capacityCP: number; failureProbability: number; travelSeconds: number; status: RocketStatus; }
export interface ContractOffer { id: string; origin: LocationId; destination: LocationId; cargo: string; cargoCP: number; total: number; advance: number; remaining: number; fuelCost: number; durationSeconds: number; isTutorial: boolean; generatedAt: number; }
export interface Voyage { id: string; rocketId: string; offer: ContractOffer; arrivesAt: number; success: boolean; resolved: boolean; }
export interface LunarOffer { id: string; origin: string; destination: string; cargo: string; packages: number; reward: number; durationSeconds: number; generatedAt: number; }
export interface LunarDelivery { id: string; offer: LunarOffer; arrivesAt: number; resolved: boolean; }
export interface CargoMarketState { locationId: string; cargo: string; demand: 'high' | 'normal' | 'low'; supplyIndex: number; updatedAt: number; }
export interface GameState { credits: number; companyTrust: number; rockets: Rocket[]; contractOffers: ContractOffer[]; lunarOffers: LunarOffer[]; voyages: Voyage[]; lunarDelivery: LunarDelivery | null; cargoMarkets: CargoMarketState[]; nextContractRefreshAt: Record<LocationId, number>; nextLunarRefreshAt: number; hasCompletedFirstVoyage: boolean; lastSimulatedAt: number; }
