export type LocationId = 'earth_freight_port' | 'selene_central'
export type RocketStatus = 'idle' | 'in_flight'
export type VoyageStatus = 'in_flight' | 'resolved'
export interface RocketModel { id: string; name: string; generation: number; price: number; capacityCP: number; failureProbability: number; travelSeconds: number; trustRequired: number; operatingCostBase: number; description: string; }
export interface Rocket { id: string; name: string; model: string; modelGeneration: number; purchasePrice: number; operatingCostBase: number; locationId: LocationId; capacityCP: number; failureProbability: number; travelSeconds: number; status: RocketStatus; }
export interface ContractOffer { id: string; origin: LocationId; destination: LocationId; cargo: string; baseUnitPrice?: number; priceTrust?: number; unitPrice: number; demand: number; cargoCP: number; total: number; advance: number; remaining: number; durationSeconds: number; isTutorial: boolean; generatedAt: number; }
export interface Voyage { id: string; rocketId: string; rocketName?: string; rocketGeneration?: number; rocketCapacityCP?: number; offer: ContractOffer; arrivesAt: number; success: boolean; resolved: boolean; }
export interface LunarOffer { id: string; origin: string; destination: string; cargo: string; packages?: number; baseReward?: number; priceTrust?: number; reward: number; durationSeconds: number; generatedAt: number; }
export interface LunarDelivery { id: string; offer: LunarOffer; arrivesAt: number; resolved: boolean; }
export interface CargoMarketState { locationId: string; cargo: string; demand: number; updatedAt: number; }
export interface GameState { credits: number; companyTrust: number; rockets: Rocket[]; rocketMarket: RocketModel[]; unlockedRocketGeneration: number; rocketMarketVersion?: number; lunarAutoDispatch: boolean; contractOffers: ContractOffer[]; lunarOffers: LunarOffer[]; voyages: Voyage[]; lunarDelivery: LunarDelivery | null; cargoMarkets: CargoMarketState[]; nextContractRefreshAt: Record<LocationId, number>; nextLunarRefreshAt: number; hasCompletedFirstVoyage: boolean; lastSimulatedAt: number; }
