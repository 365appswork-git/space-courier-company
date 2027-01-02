import { useEffect, useMemo, useState } from 'react'
import { buyRocket, createNewGame, launchContract, operatingCost, rocketSalePrice, sellAllIdleRockets, sellRocket, simulate } from './game/engine'
import { clearGameSave, hasSavedGame, loadGame, markTutorialSeen, saveGame, tutorialWasSeen } from './game/storage'
import { CARGO, LOCATIONS } from './game/config'
import type { GameState, LocationId, Voyage } from './game/types'

type Tab = 'contracts' | 'rockets' | 'lunar'
const money = (n: number) => new Intl.NumberFormat('ja-JP').format(n)
const remaining = (at: number) => Math.max(0, Math.ceil((at - Date.now()) / 1000))
const cargoNames: Record<string, string> = { living_supplies: '生活物資', water_oxygen: '水・酸素補給', maintenance_parts: '汎用整備部品', power_comms: '電力・通信制御ユニット', structure: 'モジュール構造材', pipes: '配管・ケーブル資材' }


function CargoMark({ cargoId }: { cargoId: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return <svg className={`cargo-mark cargo-mark-${cargoId}`} viewBox="0 0 64 64" role="img" aria-label={cargoNames[cargoId] ?? '輸送物資'}>
    <circle cx="32" cy="32" r="29" fill="currentColor" opacity=".09"/>
    {cargoId === 'water_oxygen' ? <g {...common}><path d="M32 10 C24 22 18 29 18 39a14 14 0 0 0 28 0c0-10-6-17-14-29Z"/><path d="M25 41c1 4 4 6 8 6"/></g>
      : cargoId === 'maintenance_parts' ? <g {...common}><path d="M39 13a13 13 0 0 0-15 17L12 42l10 10 12-12a13 13 0 0 0 17-15l-8 8-9-9Z"/><circle cx="22" cy="42" r="2"/></g>
      : cargoId === 'power_comms' ? <g {...common}><path d="M35 9 18 35h12l-2 20 19-29H35Z"/><path d="M12 17h7M45 13h7M48 47h6"/></g>
      : cargoId === 'structure' ? <g {...common}><path d="M13 23 32 12l19 11v20L32 54 13 43Z"/><path d="m13 23 19 11 19-11M32 34v20M22 18l20 11"/></g>
      : cargoId === 'pipes' ? <g {...common}><path d="M17 14v22a8 8 0 0 0 8 8h14a8 8 0 0 0 8-8V24"/><path d="M11 14h12M41 14h12M41 8v12M11 8v12"/><path d="M25 44v8M39 44v8"/></g>
      : <g {...common}><path d="M16 25 32 15l16 10v22L32 56 16 47Z"/><path d="m16 25 16 10 16-10M32 35v21M23 20l18 11"/></g>}
  </svg>
}


function RocketVisual({ capacity, generation = 1, compact = false }: { capacity: number; generation?: number; compact?: boolean }) {
  const scale = Math.max(0, Math.min(1, (capacity - 6) / 30))
  const body = 25 + scale * 5
  return <div className={compact ? "rocket-visual compact" : "rocket-visual"} aria-hidden="true">
    <svg viewBox="0 0 120 150" role="presentation">
      <defs><linearGradient id="rocketHull" x1="0" x2="1"><stop stopColor="#8799a7"/><stop offset=".48" stopColor="#f0e7d5"/><stop offset="1" stopColor="#9aa9b4"/></linearGradient><linearGradient id="rocketFlame" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#fff0b2"/><stop offset="1" stopColor="#d8874d" stopOpacity=".12"/></linearGradient></defs>
      <ellipse cx="60" cy="135" rx="30" ry="5" fill="#080f1a" opacity=".38"/>
      <path d="M60 8 C48 22 43 36 43 59 L43 105 Q60 116 77 105 L77 59 C77 36 72 22 60 8Z" fill="url(#rocketHull)" stroke="#f4d7a5" strokeWidth="1.5"/>
      <path d="M60 9 C52 23 53 37 53 48 L67 48 C67 37 68 23 60 9Z" fill="#d8a66d"/>
      <path d="M43 66 25 91 43 87M77 66 95 91 77 87" fill="#8b9ba7" stroke="#e6d7bd" strokeWidth="2"/>
      <path d="M43 91 34 113 48 107M77 91 86 113 72 107" fill="#bd8d55"/>
      <path d="M51 105 Q60 119 69 105 L65 137 Q60 145 55 137Z" fill="url(#rocketFlame)"/>
      <circle cx="60" cy="63" r={body/2.4} fill="#29465c" stroke="#f0d29a" strokeWidth="3"/>
      <circle cx="60" cy="63" r={body/3.6} fill="#7ca8b5"/>
      <path d="M46 84h28M48 96h24" stroke="#6c7f8e" strokeWidth="2"/>
      {Array.from({length:Math.min(5,Math.max(1,generation))}).map((_,i)=><path key={i} d={`M48 ${28+i*5}h24`} stroke="#6b7885" strokeWidth="1.2" opacity=".75"/>)}
      <path d="M17 35l5 0m-2.5-2.5v5M96 28l5 0m-2.5-2.5v5" stroke="#e9c78e" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
    <span>{capacity} CP</span>
  </div>
}

function ContractScene() {
  return <div className="contract-scene" aria-label="地球から月へ貨物を運ぶ定期輸送ルート">
    <svg viewBox="0 0 720 210" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <defs>
        <radialGradient id="routeEarth" cx="35%" cy="30%"><stop stopColor="#a7d2c7"/><stop offset=".58" stopColor="#54899a"/><stop offset="1" stopColor="#24465f"/></radialGradient>
        <radialGradient id="routeMoon" cx="35%" cy="28%"><stop stopColor="#f5e8cb"/><stop offset=".7" stopColor="#c4bcae"/><stop offset="1" stopColor="#777f89"/></radialGradient>
        <linearGradient id="routeRocket" x1="0" x2="1"><stop stopColor="#899ba6"/><stop offset=".5" stopColor="#f6ead3"/><stop offset="1" stopColor="#9baab2"/></linearGradient>
      </defs>
      <g fill="#f5d9a6" opacity=".75"><circle cx="108" cy="34" r="1.8"/><circle cx="210" cy="68" r="1.2"/><circle cx="312" cy="27" r="1.5"/><circle cx="452" cy="48" r="1.2"/><circle cx="575" cy="25" r="1.8"/><circle cx="390" cy="178" r="1.2"/><circle cx="690" cy="70" r="1.2"/></g>
      <path d="M112 112 C240 10 466 10 594 112" fill="none" stroke="#e5bd83" strokeWidth="2" strokeDasharray="3 9" opacity=".9"/>
      <path d="M112 112 C240 10 466 10 594 112" fill="none" stroke="#e5bd83" strokeWidth="8" opacity=".12"/>
      <g transform="translate(94 123)"><circle r="69" fill="url(#routeEarth)"/><path d="M-53-27q23-22 42-7l13 14-13 12-4 19-21 13-15-16 5-17Z" fill="#9ebd91"/><path d="M12-56 37-45 48-25 33-12 20-18 8-34Z" fill="#a8c39a"/><path d="M-64 24q31-18 54 2t63-2" fill="none" stroke="#d2e4d7" strokeWidth="5" opacity=".4"/><path d="M-65-13a68 68 0 0 1 130-17" fill="none" stroke="#d8eee1" strokeWidth="3" opacity=".32"/></g>
      <g transform="translate(625 123)"><circle r="51" fill="url(#routeMoon)"/><g fill="#858b91" opacity=".28"><circle cx="-17" cy="-16" r="10"/><circle cx="19" cy="10" r="14"/><circle cx="-6" cy="29" r="6"/><circle cx="28" cy="-27" r="5"/></g><path d="M-44-19a51 51 0 0 1 86-18" fill="none" stroke="#fff5dc" strokeWidth="3" opacity=".5"/></g>
      <g transform="translate(360 67) rotate(10)">
        <path d="M-28 4-47-13-42 8-50 24-26 17M28 4 47-13 42 8 50 24 26 17" fill="#718797" stroke="#d7e0df" strokeWidth="2"/>
        <path d="M0-32C-16-16-19 4-15 26Q0 36 15 26C19 4 16-16 0-32Z" fill="url(#routeRocket)" stroke="#fff0d5" strokeWidth="2"/>
        <path d="M0-31Q-12-12-8-2H8Q12-12 0-31Z" fill="#d9a56a"/><circle cy="10" r="8" fill="#34556b" stroke="#f4d9a9" strokeWidth="2"/>
        <path d="M-10 27Q0 42 10 27L6 45Q0 52-6 45Z" fill="#e6a45f"/><path d="M-4 34 0 49 4 34" fill="#fff0b8"/>
      </g>
      <g fill="#d7e0e7" fontFamily="sans-serif" fontSize="11" letterSpacing="1.6"><text x="94" y="204" textAnchor="middle">EARTH PORT</text><text x="625" y="190" textAnchor="middle">SELENE BASE</text></g>
      <g fill="#f1d19c"><circle cx="216" cy="60" r="3"/><circle cx="504" cy="61" r="3"/></g>
    </svg>
    <div className="contract-scene-caption"><span>EARTH FREIGHT PORT</span><b>地球 ⇄ 月面・定期輸送ルート</b><span>SELENE CENTRAL</span></div>
  </div>
}
function RocketFlight({ voyage, highlight = false }: { voyage: Voyage; highlight?: boolean }) {
  const seconds = remaining(voyage.arrivesAt)
  const total = Math.max(1, voyage.offer.durationSeconds)
  const progress = Math.min(1, Math.max(0, 1 - seconds / total))
  return <div className={`flight-visual ${highlight ? 'guided-target' : ''}`} aria-label="ロケットが航行中">
    <div className="flight-stars"><i/><i/><i/><i/><i/></div>
    <div className="flight-route"><span className="route-planet earth">地球</span><span className="route-planet moon">月</span></div>
    <svg className="flight-ship" style={{ left: `calc(8% + ${(voyage.offer.origin === 'selene_central' ? 1-progress : progress) * 84}%)`, transform: `translateX(-50%) rotate(${voyage.offer.origin === 'selene_central' ? '-90deg' : '90deg'})` }} viewBox="0 0 100 70" role="img" aria-label="航行中のロケット">
      <g className="ship-flame"><path d="M20 35 L2 27 L9 35 L2 43 Z" fill="#e9a75c"/><path d="M20 35 L9 31 L13 35 L9 39 Z" fill="#fff0b8"/></g>
      <g transform="translate(15 8)">
        <path d="M34 4 C48 15 51 38 34 54 C17 38 20 15 34 4Z" fill="#d8e0e5" stroke="#fff0d1" strokeWidth="2"/>
        <path d="M34 4 C42 14 43 22 34 27 C25 22 26 14 34 4Z" fill="#e8b56f"/>
        <circle cx="34" cy="31" r="7" fill="#52677c" stroke="#f3d7a4" strokeWidth="2"/>
        <path d="M22 39 L8 51 L26 49 M46 39 L60 51 L42 49" fill="#8797a4" stroke="#d8e0e5" strokeWidth="2"/>
      </g>
    </svg>
    <div className="flight-progress" role="progressbar" aria-label="輸送ミッションの進捗" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ width: progress * 100 + '%' }}/></div>
    <div className="flight-caption"><span>{LOCATIONS[voyage.offer.origin]}</span><b>到着まで {seconds} 秒 · 進捗 {Math.round(progress * 100)}%</b><span>{LOCATIONS[voyage.offer.destination]}</span></div>
  </div>
}

function RoverFlight({ delivery }: { delivery: NonNullable<GameState['lunarDelivery']> }) {
  const seconds = remaining(delivery.arrivesAt)
  const progress = Math.min(1, Math.max(0, 1 - seconds / Math.max(1, delivery.offer.durationSeconds)))
  return <div className="rover-visual" aria-label="月面ローバーが配送中">
    <div className="rover-sky"><i/><i/><i/></div><div className="rover-horizon"/>
    <svg className="rover-vehicle" style={{ left: `calc(8% + ${progress * 84}%)` }} viewBox="0 0 100 62" role="img" aria-label="貨物ローバー">
      <path d="M15 24 L75 24 L88 39 L10 39 Z" fill="#d7c49e" stroke="#f1dfbd" strokeWidth="2"/>
      <rect x="27" y="8" width="35" height="18" rx="4" fill="#8296a2" stroke="#e4d3b3" strokeWidth="2"/>
      <path d="M34 8 L40 2 L55 2 L61 8" fill="#c4a16e"/>
      <circle cx="25" cy="44" r="9" fill="#293b4b" stroke="#c5b28e" strokeWidth="3"/><circle cx="72" cy="44" r="9" fill="#293b4b" stroke="#c5b28e" strokeWidth="3"/>
      <circle cx="25" cy="44" r="3" fill="#d9c69f"/><circle cx="72" cy="44" r="3" fill="#d9c69f"/>
      <path d="M12 18 L4 13 M77 20 L86 15" stroke="#e8c88e" strokeWidth="2"/>
    </svg>
    <div className="rover-progress" role="progressbar" aria-label="月面配送の進捗" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress*100)}><span style={{width:progress*100+'%'}}/></div>
    <div className="flight-caption"><span>{delivery.offer.origin}</span><b>到着まで {seconds} 秒 · 進捗 {Math.round(progress*100)}%</b><span>{delivery.offer.destination}</span></div>
  </div>
}

function VoyageOutcome({ voyage }: { voyage: Voyage }) {
  const rocketName = voyage.rocketName ?? `機体ID：${voyage.rocketId.slice(-6)}`
  const cargoName = cargoNames[voyage.offer.cargo] ?? voyage.offer.cargo
  return <section key={voyage.id} className={`outcome-banner ${voyage.success ? 'outcome-success' : 'outcome-failure'}`} role="status" aria-live="polite">
    <span className="outcome-icon" aria-hidden="true">{voyage.success ? '✦' : '⚠'}</span>
    <div className="outcome-copy">
      <strong>{voyage.success ? '輸送ミッション成功！' : '緊急事故発生｜ロケットを喪失'}</strong>
      <p>{voyage.success ? `${cargoName}を無事に届けました。` : '航行中に事故が発生しました。対象の機体を確認してください。'}</p>      <div className="outcome-rocket">
        {voyage.rocketCapacityCP ? <RocketVisual capacity={voyage.rocketCapacityCP} generation={voyage.rocketGeneration ?? 1} compact/> : <span className="outcome-rocket-placeholder">🚀</span>}
        <div><span className="outcome-meta-label">対象ロケット</span><b>{rocketName}</b><span className="outcome-route">{LOCATIONS[voyage.offer.origin]} → {LOCATIONS[voyage.offer.destination]}</span><span className="outcome-cargo">輸送物資：{cargoName}</span></div>
      </div>
    </div>
  </section>
}

export default function App() {
  const [game, setGame] = useState<GameState>(() => loadGame())
  const [tutorialStep, setTutorialStep] = useState<number>(() => !hasSavedGame() && !tutorialWasSeen() ? 0 : -1)
  const [tab, setTab] = useState<Tab>('contracts')
  const [market, setMarket] = useState<LocationId>('earth_freight_port')
  const [contractSort, setContractSort] = useState<'reward' | 'demand' | 'unitPrice'>('reward')
  const [contractStep, setContractStep] = useState<'cargo' | 'rocket'>('cargo')
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null)
  const [selectedRocketId, setSelectedRocketId] = useState<string | null>(null)
  const [fleetLocation, setFleetLocation] = useState<'all' | LocationId>('all')
  const [rocketGenerationFilter, setRocketGenerationFilter] = useState<number | 'all'>('all')
  const [rocketSearch, setRocketSearch] = useState('')
  const [notice, setNotice] = useState('最初の便は成功が保証されています。')
  useEffect(() => { const timer = window.setInterval(() => setGame(g => simulate(g)), 1000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { saveGame(game) }, [game])
  useEffect(() => { if (tutorialStep === 3 && game.hasCompletedFirstVoyage) setTutorialStep(4) }, [game.hasCompletedFirstVoyage, tutorialStep])
  useEffect(() => { if (tutorialStep === 5) document.querySelector('.tutorial-purchase-target')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, [tutorialStep])
  useEffect(() => { if (tutorialStep === 1) { setTab('contracts'); setContractStep('cargo'); window.setTimeout(() => document.querySelector('.cargo-choice.guided-target')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120) } }, [tutorialStep])
  const activeVoyages = game.voyages.filter(v => !v.resolved)
  const activeLunar = game.lunarDelivery && !game.lunarDelivery.resolved ? game.lunarDelivery : null
  const readyRockets = game.rockets.filter(r => r.status === 'idle')
  const inFlightRockets = game.rockets.filter(r => r.status === 'in_flight')
  const latestOutcome = [...game.voyages].filter(v => v.resolved).sort((a, b) => b.arrivesAt - a.arrivesAt)[0]
  const offers = useMemo(() => game.contractOffers.filter(o => o.origin === market), [game.contractOffers, market])
  const act = (next: GameState, message: string) => { setGame(simulate(next)); setNotice(message) }
  const finishTutorial = () => { markTutorialSeen(); setTutorialStep(-1); setContractStep('cargo'); setSelectedOfferId(null); setSelectedRocketId(null) }
  const launch = (offerId: string, rocketId: string) => {
    const offer = game.contractOffers.find(item => item.id === offerId)
    const nextRocket = offer && game.rockets.find(rocket => rocket.id !== rocketId && rocket.status === 'idle' && rocket.locationId === offer.origin)
    act(launchContract(game, offerId, rocketId), '契約を受注し、ロケットが出発しました。')
    if (tutorialStep === 3) {
      // Close the rocket modal, then keep the guide visible while the first voyage is underway.
      setContractStep('cargo')
      setSelectedOfferId(null)
      setSelectedRocketId(null)
    } else {
      // Keep the cargo selection so a fleet can dispatch the same material in sequence.
      setContractStep('rocket')
      setSelectedRocketId(nextRocket?.id ?? null)
    }
  }
  const changeMarket = (location: LocationId) => { setMarket(location); setContractStep('cargo'); setSelectedOfferId(null); setSelectedRocketId(null) }
  const sell = (rocketId: string) => { const rocket = game.rockets.find(r => r.id === rocketId); if (!rocket) return; const price = rocketSalePrice(rocket); if (!window.confirm(`${rocket.name} を ${money(price)} CR で売却します。売却後は元に戻せません。よろしいですか？`)) return; act(sellRocket(game, rocketId), `${rocket.name} を ${money(price)} CR で売却しました。`) }
  const sellAllIdle = () => { const idle = game.rockets.filter(r => r.status === 'idle' && (fleetLocation === 'all' || r.locationId === fleetLocation)); if (!idle.length) return; const total = idle.reduce((sum, r) => sum + rocketSalePrice(r), 0); if (!window.confirm('待機中のロケット ' + idle.length + '機を一括売却し、合計 ' + money(total) + ' CR を受け取ります。運航中のロケットは対象外です。この操作は元に戻せません。よろしいですか？')) return; act(sellAllIdleRockets(game, idle.map(r => r.id)), '待機中のロケット ' + idle.length + '機を一括売却し、' + money(total) + ' CR を受け取りました。') }
  const purchase = (location: LocationId, modelId: import('./game/types').Rocket['model']) => { act(buyRocket(game, location, modelId), '新しいロケットを購入しました。'); if (tutorialStep === 5) setTutorialStep(6) }
  const formatLocation = (id: LocationId) => LOCATIONS[id]
  const resetSaveForDebug = () => {
    if (!window.confirm('保存データを削除して、最初からやり直します。資金・ロケット・信用・契約・進行状況はすべて初期化されます。よろしいですか？')) return
    clearGameSave()
    setTutorialStep(0)
    setGame(createNewGame())
    setMarket('earth_freight_port')
    setContractStep('cargo')
    setSelectedOfferId(null)
    setSelectedRocketId(null)
    setTab('contracts')
    setNotice('デバッグ操作：セーブデータを初期化しました。')
  }

  return <main className="app-shell">
    <header className="topbar"><div className="brand-mark">✦</div><div><p className="eyebrow">SPACE COURIER COMPANY</p><h1>宇宙運送会社、はじめました</h1></div></header>

    <section className="company-summary" aria-label="会社資金">
      <div><p className="eyebrow">COMPANY FUNDS</p><span className="funds-label">現在の会社資金</span></div>
      <strong>{money(game.credits)} <small>CR</small></strong>
    </section>

    <section className="dashboard dashboard-four" aria-label="会社の概要">
      <article className="metric-card"><span className="metric-icon">✦</span><span className="metric-label">会社の信用</span><strong>{Math.floor(game.companyTrust)}<small> pt</small></strong></article>
      <article className="metric-card"><span className="metric-icon">◈</span><span className="metric-label">保有ロケット</span><strong>{game.rockets.length}<small> 機</small></strong></article>
      <article className="metric-card"><span className="metric-icon">🚀</span><span className="metric-label">ロケット航行中</span><strong>{inFlightRockets.length}<small> 機</small></strong></article>
      <article className="metric-card"><span className="metric-icon">⌂</span><span className="metric-label">待機中</span><strong>{readyRockets.length}<small> 機</small></strong></article>
      <article className="metric-card"><span className="metric-icon">◉</span><span className="metric-label">月面小口配送</span><strong className="metric-word">{activeLunar ? '配送中' : '待機中'}</strong></article>
    </section>

    <nav className={`tabs ${tutorialStep===4 ? 'tutorial-tab-focus' : ''}`} aria-label="ゲームメニュー">
      <button className={tab === 'contracts' ? 'selected' : ''} onClick={() => setTab('contracts')}>契約市場</button>
      <button className={`${tab === 'rockets' ? 'selected' : '' } ${tutorialStep===4 ? 'guided-target' : ''}`} onClick={() => {setTab('rockets');if(tutorialStep===4)setTutorialStep(5)}}>ロケット購入</button>
      <button className={tab === 'lunar' ? 'selected' : ''} onClick={() => setTab('lunar')}>月面小口配送</button>
    </nav>
    <p className="notice" role="status">{notice}</p>
    <section className={`next-action-panel ${readyRockets.length ? 'is-ready' : activeVoyages.length ? 'is-waiting' : 'needs-rocket'}`} aria-label="次におすすめする操作">
      <div className="next-action-copy">
        <span className="next-action-kicker">NEXT ACTION · 次のおすすめ</span>
        <h2>{readyRockets.length ? 'ロケットを出発させましょう' : activeVoyages.length ? '運航中のロケットを確認しましょう' : 'ロケットを用意しましょう'}</h2>
        <p>{readyRockets.length ? `出発できるロケットが ${readyRockets.length} 機あります。契約を選んで次の輸送を始めましょう。` : activeVoyages.length ? `現在 ${activeVoyages.length} 機が航行中です。到着状況や残り時間を確認できます。` : '現在、出発できるロケットがありません。購入画面で新しい機体を用意しましょう。'}</p>
      </div>
      <button type="button" className="next-action-button" onClick={() => {
        if (readyRockets.length) {
          setMarket(readyRockets[0].locationId)
          setContractStep('cargo')
          setSelectedOfferId(null)
          setSelectedRocketId(null)
          setTab('contracts')
        } else if (activeVoyages.length) {
          document.querySelector('.operations-overview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        } else {
          setTab('rockets')
        }
      }}>{readyRockets.length ? '契約を選ぶ →' : activeVoyages.length ? '運航状況を見る ↓' : 'ロケットを購入 →'}</button>
    </section>
    {tutorialStep >= 0 && <div className="tutorial-click-blocker" aria-hidden="true"/>}
    {tutorialStep >= 0 && <aside className={`tutorial-guide tutorial-step-${tutorialStep} ${tutorialStep>=3 && tutorialStep!==4 ? 'tutorial-guide-launch' : ''}`} aria-live="polite">
      <div className="tutorial-guide-top"><span>FIRST FLIGHT GUIDE</span><span>{Math.min(tutorialStep + 1, 6)} / 6</span></div>
      <div className="tutorial-guide-progress" role="progressbar" aria-label="チュートリアルの進行" aria-valuemin={1} aria-valuemax={6} aria-valuenow={Math.min(tutorialStep + 1, 6)}><i style={{width: String(Math.min(tutorialStep + 1, 6) * (100/6)) + '%'}}/></div>
      {tutorialStep === 0 && <><h3>宇宙運送会社へようこそ！</h3><p>あなたは地球と月を結ぶ、新しい運送会社の社長です。まずは最初の輸送ミッションに挑戦しましょう。</p><button onClick={()=>setTutorialStep(1)}>案内を始める →</button></>}
      {tutorialStep === 1 && <><h3>1. 運ぶ物資を選ぼう</h3><p>物資カードには市場需要と単価が表示されています。まずはおすすめの「生活物資」を選びましょう。練習中は迷わないよう、このカードだけ選べる状態にしています。光っているカードを押してください。</p><button className="tutorial-skip" onClick={finishTutorial}>チュートリアルを終了</button></>}
      {tutorialStep === 2 && <><h3>2. ロケットを選ぼう</h3><p>待機中のロケットから1機を選びます。積載量だけでなく、事故率や運航費も確認しましょう。今回は操作を覚えやすいよう、最初の1機を選択対象にしています。光っている機体を押してください。</p><button className="tutorial-skip" onClick={finishTutorial}>チュートリアルを終了</button></>}
      {tutorialStep === 3 && <><h3>3. 月基地へ航行中</h3><p>ロケットは宇宙を航行し、到着すると荷物を月基地へ届けます。下の「現在の運航状況」で航行中の様子や残り時間を確認できます。到着を待たずに、次へ進んでも大丈夫です。</p><button onClick={()=>setTutorialStep(4)}>次へ →</button><button className="tutorial-skip" onClick={finishTutorial}>チュートリアルを終了</button></>}
      {tutorialStep === 4 && <><h3>4. ロケット購入タブへ進もう</h3><p>月基地に到着すると契約額の残り2/3が会社資金に加算されます。出発時の前金1/3と合わせ、契約額から運航費を引いた分が利益です。次は画面上部の「ロケット購入」タブを押して、新しい機体を見てみましょう。</p><p className="tutorial-hint">光っている「ロケット購入」を押してください。</p><button className="tutorial-skip" onClick={finishTutorial}>チュートリアルを終了</button></>}
      {tutorialStep === 5 && <><h3>5. ロケットを購入しよう</h3><p>ロケット購入欄には性能や価格の異なる機体が並びます。まずは表示されている機体の価格と積載量を確認し、「地球側に配置」を押しましょう。練習中は購入先を間違えないよう、地球側のボタンだけ選べます。機体が増えると、複数の輸送を同時に進められます。</p><button className="tutorial-skip" onClick={finishTutorial}>チュートリアルを終了</button></>}
      {tutorialStep === 6 && <><h3>チュートリアル完了！</h3><p>地球側にロケットが配置されましたので、先ほど行ったと同様に契約市場で物資を選択しロケットを飛ばしましょう。これでチュートリアルは終了です。</p><button onClick={finishTutorial}>チュートリアルを終了</button></>}      {tutorialStep !== 0 && <button className="tutorial-close" aria-label="チュートリアルを終了" onClick={finishTutorial}>×</button>}
    </aside>}

    {latestOutcome && <VoyageOutcome key={latestOutcome.id} voyage={latestOutcome}/>}



    {tab === 'contracts' && <section className="content-panel contract-wizard">
      <div className="section-heading"><div><p className="eyebrow">ROCKET CONTRACTS</p><h3>輸送ミッションを選ぶ</h3></div></div>
      <ContractScene />
      <div className="market-switch"><button className={market === 'earth_freight_port' ? 'active' : ''} onClick={() => changeMarket('earth_freight_port')}>地球側から出発</button><button className={market === 'selene_central' ? 'active' : ''} onClick={() => changeMarket('selene_central')}>月側から出発</button></div>
      <div className="wizard-progress" aria-label="契約手順"><div className={contractStep === 'cargo' ? 'current' : 'done'} aria-current={contractStep === 'cargo' ? 'step' : undefined}><b>1</b><span>物資を選ぶ</span></div><i/><div className={contractStep === 'rocket' ? 'current' : ''} aria-current={contractStep === 'rocket' ? 'step' : undefined}><b>2</b><span>ロケットを選ぶ</span></div></div>
      {contractStep === 'cargo' && <>
        <div className="wizard-intro"><strong>STEP 1｜届けたい物資を選ぶ</strong><p>物資カードを1つタップしてください。次に、出発させるロケットを選びます。</p></div>
        <div className="contract-list-toolbar"><span>{market === 'earth_freight_port' ? '地球発の輸送契約' : '月面発の輸送契約'}</span><label>並び替え<select value={contractSort} onChange={e=>setContractSort(e.target.value as typeof contractSort)}><option value="reward">推定報酬順</option><option value="demand">需要が高い順</option><option value="unitPrice">単価が高い順</option></select></label></div>
        <div className="cargo-choice-list">{[...offers].sort((a,b)=>contractSort==='demand'?b.demand-a.demand:contractSort==='unitPrice'?b.unitPrice-a.unitPrice:(b.unitPrice*Math.max(1,...readyRockets.filter(r=>r.locationId===b.origin).map(r=>r.capacityCP)))-(a.unitPrice*Math.max(1,...readyRockets.filter(r=>r.locationId===a.origin).map(r=>r.capacityCP)))).map(o => { const cargo=CARGO.find(c=>c.id===o.cargo); return <button className={`cargo-choice ${tutorialStep===1 && o.cargo==='living_supplies' ? 'guided-target' : ''}`} key={o.id} disabled={tutorialStep===1 && o.cargo!=='living_supplies'} onClick={()=>{setSelectedOfferId(o.id);setSelectedRocketId(null);setContractStep('rocket');if(tutorialStep===1)setTutorialStep(2)}}>
          <div className="cargo-choice-head"><span className="cargo-title"><CargoMark cargoId={o.cargo}/><strong>{cargo?.name ?? o.cargo}</strong></span><span className="cargo-choice-cta">この物資を選ぶ <b>→</b></span></div>
          <div className="demand-heading"><span>市場需要</span><strong className={o.demand>=70?'demand-high':o.demand<=30?'demand-low':''}>{Math.round(o.demand)} / 100</strong></div>
          <div className="demand-track" role="progressbar" aria-label="届け先の需要" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(o.demand)}><span style={{width:o.demand+'%'}}/></div>
          <div className="cargo-choice-metrics"><div><span>基準単価</span><b>{money(o.baseUnitPrice ?? (50 + game.companyTrust * 3))} CR</b></div><div><span>需要考慮単価</span><b>{money(o.unitPrice)} CR</b></div></div>
          <small>届け先：{formatLocation(o.destination)}</small>
        </button>})}</div>
      </>}
      {contractStep === 'rocket' && <div className="contract-modal-backdrop"><div className="contract-modal" role="dialog" aria-modal="true" aria-label="ロケット選択と出発">{(() => {
        const offer=offers.find(o=>o.id===selectedOfferId)
        if(!offer) return <div className="wizard-intro"><p>物資の選択情報がありません。</p><button className="secondary-button" onClick={()=>setContractStep('cargo')}>物資選択へ戻る</button></div>
        const cargo=CARGO.find(c=>c.id===offer.cargo)
        const candidates=readyRockets.filter(r=>r.locationId===offer.origin)
        const selected=game.rockets.find(r=>r.id===selectedRocketId && r.status==='idle' && r.locationId===offer.origin)
        const total=selected ? offer.unitPrice*selected.capacityCP : 0
        const cost=selected ? operatingCost(selected,selected.capacityCP) : 0
        const advance=Math.round(total/3)
        return <>
          <button className="back-link" disabled={tutorialStep===2 || tutorialStep===3} onClick={()=>{setContractStep('cargo');setSelectedRocketId(null);setSelectedOfferId(null)}}>× キャンセルして契約市場へ戻る</button>
          <div className="selected-cargo-summary"><span>選択中の物資</span><strong>{cargo?.name ?? offer.cargo}</strong><div className="selected-cargo-prices"><span>基準単価 <b>{money(offer.baseUnitPrice ?? (50 + game.companyTrust * 3))} CR</b></span><span>需要考慮単価 <b>{money(offer.unitPrice)} CR</b></span></div><div>届け先需要 {Math.round(offer.demand)}/100</div></div>
          <div className="wizard-intro"><strong>STEP 2｜出発させるロケットを選ぶ</strong><p>機体をタップして選択し、見込み利益を確認したら「このロケットを出発」を押してください。</p></div>
          {candidates.length ? <div className={selected ? 'rocket-choice-list has-selection' : 'rocket-choice-list'} aria-label="出発できるロケット">{(() => { const bestProfit=Math.max(...candidates.map(r=>offer.unitPrice*r.capacityCP-operatingCost(r,r.capacityCP))); return candidates.map(r=>{const amount=offer.unitPrice*r.capacityCP,fee=operatingCost(r,r.capacityCP),profit=amount-fee;return <button className={`${selectedRocketId===r.id?'rocket-select-card chosen':'rocket-select-card'} ${tutorialStep===2 && r.id===candidates[0]?.id ? 'guided-target' : ''}`} disabled={tutorialStep===2 ? r.id!==candidates[0]?.id : tutorialStep===3 ? r.id!==selectedRocketId : false} key={r.id} aria-pressed={selectedRocketId===r.id} onClick={()=>{setSelectedRocketId(r.id);if(tutorialStep===2)setTutorialStep(3)}}>
            <span className="rocket-choice-visual"><RocketVisual capacity={r.capacityCP} generation={r.modelGeneration} compact/></span>
            <span className="rocket-choice-details"><span className="rocket-choice-name"><strong>{r.name}</strong><b>{r.capacityCP} CP</b></span><span className="rocket-choice-values"><span>契約額 <b>{money(amount)} CR</b></span><span>運航費 <b>{money(fee)} CR</b></span><span>見込み利益 <b className="rocket-estimated-profit">{money(profit)} CR</b></span><span>事故率 <b>{Math.round(r.failureProbability*100)}%</b></span><span>片道 <b>{r.travelSeconds}秒</b></span></span>{profit===bestProfit && <span className="rocket-best-profit">利益見込みが最も高い機体</span>}<span className="rocket-card-select">{selectedRocketId===r.id?'選択中':'機体を選択'}</span></span>
          </button>}) })()}</div> : <div className="empty-choice rocket-unavailable"><strong>この拠点に出発できるロケットがありません</strong><p>選んだ物資はそのままにして、別の拠点を確認するか、新しいロケットを購入できます。</p><div className="rocket-unavailable-actions"><button className="secondary-button" onClick={()=>changeMarket(offer.origin==='earth_freight_port'?'selene_central':'earth_freight_port')}>別の拠点を確認 →</button><button className="primary-button" onClick={()=>setTab('rockets')}>ロケットを購入 →</button></div></div>}
          {selected && <div className="launch-confirm" role="region" aria-label="選択したロケットの出発操作"><div className="launch-confirm-copy"><strong>{cargo?.name ?? offer.cargo} · {selected.name}</strong><div className="launch-profit"><span>見込み利益</span><b>{money(total-cost)} CR</b></div><div className="launch-details"><span>契約額 <b>{money(total)} CR</b></span><span>運航費 <b>{money(cost)} CR</b></span><span>事故率 <b>{Math.round(selected.failureProbability*100)}%</b></span><span>片道 <b>{selected.travelSeconds}秒</b></span></div></div><button className={`primary-button launch-button ${tutorialStep===3 ? 'guided-target' : ''}`} disabled={game.credits+advance<cost} onClick={()=>launch(offer.id,selected.id)}>このロケットを出発</button></div>}
        </>
      })()}</div></div>}
    </section>}
    {tab === 'rockets' && <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">YOUR FLEET</p><h3>ロケット管理・購入</h3></div><span className="contract-count">{game.rockets.length}機</span></div>
      <details className="fleet-management">
        <summary>保有ロケットを管理・売却する（{game.rockets.length}機）</summary>
        <div className="fleet-bulk-actions"><span>一括売却可能：{game.rockets.filter(r=>r.status==='idle' && (fleetLocation==='all'||r.locationId===fleetLocation)).length}機（運航中を除く）</span><button className="secondary-button" disabled={!game.rockets.some(r=>r.status==='idle' && (fleetLocation==='all'||r.locationId===fleetLocation))} onClick={sellAllIdle}>待機中を一括売却</button></div>
        <div className="fleet-location-filter" role="group" aria-label="表示する拠点"><button className={fleetLocation==='all'?'active':''} onClick={()=>setFleetLocation('all')}>すべて</button><button className={fleetLocation==='earth_freight_port'?'active':''} onClick={()=>setFleetLocation('earth_freight_port')}>地球側</button><button className={fleetLocation==='selene_central'?'active':''} onClick={()=>setFleetLocation('selene_central')}>月側</button></div>
        <div className="fleet-list">{game.rockets.filter(r=>fleetLocation==='all'||r.locationId===fleetLocation).map(r => <article className="fleet-row" key={r.id}><RocketVisual capacity={r.capacityCP} generation={r.modelGeneration} compact/><div className="fleet-row-main"><div className="fleet-row-heading"><strong>{r.name}</strong><span className={`fleet-status ${r.status==='idle'?'ready':'in-flight'}`}>{r.status === 'idle' ? '待機中' : '運航中'}</span></div><span className="fleet-row-location">{formatLocation(r.locationId)}</span><div className="fleet-row-stats"><span><b>{r.capacityCP}</b> CP</span><span>事故 {Math.round(r.failureProbability*100)}%</span><span>{r.travelSeconds}秒</span><span>売却 {money(rocketSalePrice(r))} CR</span></div></div><button className="fleet-sale-button" aria-label={`${r.name}を${money(rocketSalePrice(r))} CRで売却`} disabled={r.status !== 'idle'} onClick={()=>sell(r.id)}>売却</button></article>)}</div>
      </details>
      <h4>ロケットを購入</h4><p className="small-muted">配送を成功させて信用を高めると上位世代が解放されます。購入条件は世代ごとに段階的に上がります。</p>
      {(() => {
        const unlockedModels = game.rocketMarket.filter(model => game.companyTrust >= model.trustRequired)
        const generations = [...new Set(unlockedModels.map(model => model.generation))].sort((a,b)=>a-b)
        const visibleModels = unlockedModels.filter(model =>
          (rocketGenerationFilter === 'all' || model.generation === rocketGenerationFilter) &&
          (model.name + ' ' + model.description).toLocaleLowerCase().includes(rocketSearch.trim().toLocaleLowerCase())
        )
        return <>
          <div className="rocket-market-toolbar">
            <div className="rocket-market-count"><strong>購入できる機体</strong><span>{visibleModels.length} / {unlockedModels.length} 機種</span></div>
            <input aria-label="ロケット名・説明で検索" type="search" value={rocketSearch} onChange={e=>setRocketSearch(e.target.value)} placeholder="機体名・特徴で検索"/>
          </div>
          <div className="rocket-generation-filter" role="group" aria-label="世代で絞り込む">
            <button className={rocketGenerationFilter==='all'?'active':''} onClick={()=>setRocketGenerationFilter('all')}>すべて <small>{unlockedModels.length}</small></button>
            {generations.map(generation=><button key={generation} className={rocketGenerationFilter===generation?'active':''} onClick={()=>setRocketGenerationFilter(generation)}>第{generation}世代 <small>{unlockedModels.filter(model=>model.generation===generation).length}</small></button>)}
          </div>
          {visibleModels.length ? <div className="rocket-market-list">{visibleModels.map((model,modelIndex) => <article className={`offer-card rocket-market-card ${tutorialStep===5 && modelIndex===0 ? 'tutorial-purchase-target' : ''}`} key={model.id}>
            <div className="rocket-market-heading"><RocketVisual capacity={model.capacityCP} generation={model.generation}/><div><div className="offer-top"><strong>{model.name}</strong><span className="pill">第{model.generation}世代</span></div><p className="small-muted">{model.description}</p></div></div>
            <div className="offer-numbers"><div><small>価格</small><b>{money(model.price)} CR</b></div><div><small>積載</small><b>{model.capacityCP} CP</b></div><div><small>事故率</small><b>{Math.round(model.failureProbability*100)}%</b></div><div><small>片道</small><b>{model.travelSeconds}秒</b></div><div><small>基本運航費</small><b>{money(model.operatingCostBase)} CR</b></div></div>
            <div className="action-row"><button className={`primary-button ${tutorialStep===5 && modelIndex===0 ? 'guided-target' : ''}`} disabled={game.credits<model.price || game.companyTrust<model.trustRequired || (tutorialStep===5 && modelIndex!==0)} onClick={()=>purchase('earth_freight_port',model.id)}>地球側に配置</button><button className="primary-button" disabled={game.credits<model.price || game.companyTrust<model.trustRequired || tutorialStep===5} onClick={()=>purchase('selene_central',model.id)}>月側に配置</button></div>
          </article>)}</div> : <div className="empty-choice rocket-market-empty"><strong>条件に合うロケットがありません</strong><p>世代フィルターを変更するか、検索キーワードを消してみてください。</p><button className="secondary-button" onClick={()=>{setRocketGenerationFilter('all');setRocketSearch('')}}>絞り込みを解除</button></div>}
        </>
      })()}
<div className="offer-top"><strong>デバッグ機能</strong><span className="pill">開発用</span></div><p className="small-muted">このブラウザに保存されたゲームデータを削除し、初期状態から再開します。削除後の復元はできません。</p><button className="primary-button" onClick={resetSaveForDebug}>セーブデータを削除して最初から</button>
    </section>}

    {tab === 'lunar' && <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">AUTOMATIC LUNAR INCOME</p><h3>月面小口配送・自動収入</h3></div><span className="pill">自動運行中</span></div>
      <p className="small-muted">共同運営の無人電動貨物ローバーが、生活物資をセレネ中央基地からシェクルトン南極基地へ定期配送します。操作や依頼の選択は必要ありません。配送完了ごとに報酬が会社資金へ加算され、次の便が自動で出発します。</p>
      {activeLunar && <article className="offer-card running"><div className="offer-top"><strong>生活物資・定期配送</strong><span className="pill">自動運行中</span></div><p className="route">{activeLunar.offer.origin} <span>→</span> {activeLunar.offer.destination}</p><RoverFlight delivery={activeLunar}/><div className="offer-numbers"><div><small>今回の予定報酬</small><b>{money(activeLunar.offer.reward)} CR</b></div><div><small>到着まで</small><b>{remaining(activeLunar.arrivesAt)} 秒</b></div></div></article>}
      <p className="small-muted">報酬は従来と同じく、信用度に応じた基本額と月面市場の需要をもとに毎便計算します。アプリを閉じている間も配送と報酬の精算は進みます。</p>
    </section>}

    <section className="operations-overview">
      <div className="section-heading"><div><p className="eyebrow">LIVE OPERATIONS</p><h3>現在の運航状況</h3></div><span className="live-indicator"><i/> LIVE</span></div>
      {activeVoyages.length === 0 && !activeLunar && <div className="empty-operations"><span>✧</span><div><strong>現在、進行中の配送はありません</strong><p>契約市場から次の輸送ミッションを選びましょう。</p></div></div>}
      {activeVoyages.map(v => <article className="live-operation" key={v.id}>
        <div className="live-operation-heading">
          <div className="live-operation-title"><strong>🚀 {v.rocketName ?? game.rockets.find(r => r.id === v.rocketId)?.name ?? 'ロケット'}</strong><span>{cargoNames[v.offer.cargo] ?? v.offer.cargo}</span></div>
          <span className="pill">航行中</span>
        </div>
        <div className="live-operation-meta" aria-label="運航情報">
          <span>機体：第{v.rocketGeneration ?? 1}世代</span>
          {v.rocketCapacityCP != null && <span>積載：{v.rocketCapacityCP} CP</span>}
          <span>報酬残額：{money(v.offer.remaining)} CR</span>
        </div>
        <RocketFlight voyage={v} highlight={tutorialStep===3}/>
      </article>)}
      {activeLunar && <article className="live-operation lunar-operation">
        <div className="live-operation-heading"><strong>◉ 月面共同ローバー配送</strong><span className="pill">小口配送</span></div>
        <p className="route">{activeLunar.offer.origin} <span>→</span> {activeLunar.offer.destination}</p>
        <RoverFlight delivery={activeLunar}/>
        <p className="small-muted">報酬 {money(activeLunar.offer.reward)} CR · 到着まで {remaining(activeLunar.arrivesAt)} 秒</p>
      </article>}
    </section>

    <footer>宇宙運送会社、はじめました <span>— EARTH · MOON · BEYOND</span></footer>
  </main>
}
