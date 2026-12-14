import type { GameState } from './types'
import { createNewGame, simulate } from './engine'
const KEY='space-courier-company-save-v1'
export function loadGame():GameState { try { const raw=localStorage.getItem(KEY); if(raw) { const saved=JSON.parse(raw) as GameState; return simulate({ ...saved, companyTrust: saved.companyTrust ?? 0 }) } } catch { /* Start a clean save if stored data is invalid. */ } return createNewGame() }
export function saveGame(state:GameState) { localStorage.setItem(KEY,JSON.stringify(state)) }
export function clearGameSave() { localStorage.removeItem(KEY) }

const TUTORIAL_KEY='space-courier-company-tutorial-seen-v1'
export function hasSavedGame():boolean { return localStorage.getItem(KEY)!==null }
export function tutorialWasSeen():boolean { return localStorage.getItem(TUTORIAL_KEY)==='1' }
export function markTutorialSeen() { localStorage.setItem(TUTORIAL_KEY,'1') }
