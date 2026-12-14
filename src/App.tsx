import { useEffect, useMemo, useState } from 'react'
import { buyRocket, createNewGame, launchContract, operatingCost, rocketSalePrice, sellRocket, setLunarAutoDispatch, simulate, startLunarDelivery } from './game/engine'
import { clearGameSave, loadGame, saveGame } from './game/storage'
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
  return <div className="contract-scene" aria-label="地球から月へ貨物を運ぶロケットのイラスト">
    <svg viewBox="0 0 720 210" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs><radialGradient id="sceneEarth"><stop stopColor="#8fc3c4"/><stop offset="1" stopColor="#315d78"/></radialGradient><radialGradient id="sceneMoon"><stop stopColor="#f0e4c7"/><stop offset="1" stopColor="#8c939b"/></radialGradient></defs>
      <g fill="#f4d8a4" opacity=".8"><circle cx="108" cy="38" r="2"/><circle cx="238" cy="60" r="1.5"/><circle cx="390" cy="24" r="2"/><circle cx="520" cy="70" r="1.5"/><circle cx="648" cy="34" r="2"/><circle cx="338" cy="172" r="1.5"/></g>
      <circle cx="38" cy="142" r="105" fill="url(#sceneEarth)"/><path d="M-5 106q35-32 68-9t53 4q-10 34-41 42t-56 30Z" fill="#91b89c" opacity=".8"/><path d="M-18 174q35-25 69-4t68-4" fill="none" stroke="#c7dfd4" strokeWidth="7" opacity=".45"/>
      <circle cx="650" cy="145" r="76" fill="url(#sceneMoon)"/><g fill="#7d858e" opacity=".24"><circle cx="624" cy="120" r="13"/><circle cx="674" cy="164" r="18"/><circle cx="642" cy="190" r="8"/></g>
      <path d="M128 95Q350 -5 584 94" fill="none" stroke="#e3c18d" strokeWidth="2" strokeDasharray="5 9" opacity=".75"/>
      <g transform="translate(330 75) rotate(-8)"><path d="M-40 22-67 8l8 18-8 18 27-12Z" fill="#bd8d55"/><path d="M-28 7Q0-16 33 7v30Q0 58-28 37Z" fill="#dce2df" stroke="#f4d8a4" strokeWidth="2"/><path d="M-4 0Q20 0 33 7L-4 19Z" fill="#e6ad68"/><circle cx="6" cy="24" r="8" fill="#4c657a" stroke="#f5d8a0" strokeWidth="2"/><path d="m-24 34-19 17 25-6m42-11 19 17-25-6" fill="#8798a4" stroke="#dce2df" strokeWidth="2"/><path d="M-40 22-72 12l15 14-15 14 32-10Z" fill="#e9a75c"/><path d="M-40 22-64 16l12 10-12 10 24-7Z" fill="#fff0b8"/></g>
      <g transform="translate(592 91)" fill="none" stroke="#e7d7b8" strokeWidth="2" opacity=".8"><path d="M0 0v-24m-8 24h16M-5-24h10l-5-8Z"/><path d="M-13-10 0-17l13 7"/></g>
    </svg>
    <div className="contract-scene-caption"><span>EARTH FREIGHT PORT</span><b>定期輸送ルート</b><span>SELENE CENTRAL</span></div>
  </div>
}

function RocketFlight({ voyage }: { voyage: Voyage }) {
  const seconds = remaining(voyage.arrivesAt)
  const total = Math.max(1, voyage.offer.durationSeconds)
  const progress = Math.min(1, Math.max(0, 1 - seconds / total))
  return <div className="flight-visual" aria-label="ロケットが航行中">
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
    <div className="flight-progress"><span style={{ width: progress * 100 + '%' }}/></div>
    <div className="flight-caption"><span>{LOCATIONS[voyage.offer.origin]}</span><b>到着まで {seconds} 秒</b><span>{LOCATIONS[voyage.offer.destination]}</span></div>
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
    <div className="rover-progress"><span style={{width:progress*100+'%'}}/></div>
    <div className="flight-caption"><span>{delivery.offer.origin}</span><b>到着まで {seconds} 秒</b><span>{delivery.offer.destination}</span></div>
  </div>
}

function VoyageOutcome({ voyage }: { voyage: Voyage }) {
  return <div key={voyage.id} className={`outcome-banner ${voyage.success ? 'outcome-success' : 'outcome-failure'}`}>
    <span className="outcome-icon" aria-hidden="true">{voyage.success ? '✦' : '✕'}</span>
    <div><strong>{voyage.success ? '輸送ミッション成功！' : 'ロケットを失いました'}</strong>
      <p>{voyage.success ? `${cargoNames[voyage.offer.cargo] ?? voyage.offer.cargo}を無事に届けました。` : '航行中に事故が発生し、ロケットは失われました。'}</p>
    </div>
  </div>
}

export default function App() {
  const [game, setGame] = useState<GameState>(() => loadGame())
  const [tab, setTab] = useState<Tab>('contracts')
  const [market, setMarket] = useState<LocationId>('earth_freight_port')
  const [contractSort, setContractSort] = useState<'reward' | 'demand' | 'unitPrice'>('reward')
  const [contractStep, setContractStep] = useState<'cargo' | 'rocket'>('cargo')
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null)
  const [selectedRocketId, setSelectedRocketId] = useState<string | null>(null)
  const [fleetLocation, setFleetLocation] = useState<'all' | LocationId>('all')
  const [notice, setNotice] = useState('最初の便は成功が保証されています。')
  useEffect(() => { const timer = window.setInterval(() => setGame(g => simulate(g)), 1000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { saveGame(game) }, [game])
  const activeVoyages = game.voyages.filter(v => !v.resolved)
  const activeLunar = game.lunarDelivery && !game.lunarDelivery.resolved ? game.lunarDelivery : null
  const readyRockets = game.rockets.filter(r => r.status === 'idle')
  const inFlightRockets = game.rockets.filter(r => r.status === 'in_flight')
  const latestOutcome = [...game.voyages].filter(v => v.resolved).sort((a, b) => b.arrivesAt - a.arrivesAt)[0]
  const offers = useMemo(() => game.contractOffers.filter(o => o.origin === market), [game.contractOffers, market])
  const act = (next: GameState, message: string) => { setGame(simulate(next)); setNotice(message) }
  const launch = (offerId: string, rocketId: string) => {
    const offer = game.contractOffers.find(item => item.id === offerId)
    const nextRocket = offer && game.rockets.find(rocket => rocket.id !== rocketId && rocket.status === 'idle' && rocket.locationId === offer.origin)
    act(launchContract(game, offerId, rocketId), '契約を受注し、ロケットが出発しました。')
    // Keep the cargo selection so a fleet can dispatch the same material in sequence.
    setContractStep('rocket')
    setSelectedRocketId(nextRocket?.id ?? null)
  }
  const changeMarket = (location: LocationId) => { setMarket(location); setContractStep('cargo'); setSelectedOfferId(null); setSelectedRocketId(null) }
  const sell = (rocketId: string) => { const rocket = game.rockets.find(r => r.id === rocketId); if (!rocket) return; const price = rocketSalePrice(rocket); if (!window.confirm(`${rocket.name} を ${money(price)} CR で売却します。売却後は元に戻せません。よろしいですか？`)) return; act(sellRocket(game, rocketId), `${rocket.name} を ${money(price)} CR で売却しました。`) }
  const lunar = (offerId: string) => act(startLunarDelivery(game, offerId), '月面共同ローバー網が配送を開始しました。')
  const purchase = (location: LocationId, modelId: import('./game/types').Rocket['model']) => act(buyRocket(game, location, modelId), '新しいロケットを購入しました。')
  const formatLocation = (id: LocationId) => LOCATIONS[id]
  const resetSaveForDebug = () => {
    if (!window.confirm('保存データを削除して、最初からやり直します。資金・ロケット・信用・契約・進行状況はすべて初期化されます。よろしいですか？')) return
    clearGameSave()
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
      <article className="metric-card"><span className="metric-icon">✦</span><span className="metric-label">会社の信用</span><strong>{game.companyTrust}<small> pt</small></strong></article>
      <article className="metric-card"><span className="metric-icon">◈</span><span className="metric-label">保有ロケット</span><strong>{game.rockets.length}<small> 機</small></strong></article>
      <article className="metric-card"><span className="metric-icon">🚀</span><span className="metric-label">ロケット航行中</span><strong>{inFlightRockets.length}<small> 機</small></strong></article>
      <article className="metric-card"><span className="metric-icon">⌂</span><span className="metric-label">待機中</span><strong>{readyRockets.length}<small> 機</small></strong></article>
      <article className="metric-card"><span className="metric-icon">◉</span><span className="metric-label">月面小口配送</span><strong className="metric-word">{activeLunar ? '配送中' : '待機中'}</strong></article>
    </section>

    <nav className="tabs" aria-label="ゲームメニュー">
      <button className={tab === 'contracts' ? 'selected' : ''} onClick={() => setTab('contracts')}>契約市場</button>
      <button className={tab === 'rockets' ? 'selected' : ''} onClick={() => setTab('rockets')}>ロケット購入</button>
      <button className={tab === 'lunar' ? 'selected' : ''} onClick={() => setTab('lunar')}>月面小口配送</button>
    </nav>
    <p className="notice" role="status">{notice}</p>

    {latestOutcome && <VoyageOutcome key={latestOutcome.id} voyage={latestOutcome}/>}



    {tab === 'contracts' && <section className="content-panel contract-wizard">
      <div className="section-heading"><div><p className="eyebrow">ROCKET CONTRACTS</p><h3>輸送ミッションを選ぶ</h3></div><span className="contract-count">{offers.length}件の契約</span></div>
      <ContractScene />
      <div className="market-switch"><button className={market === 'earth_freight_port' ? 'active' : ''} onClick={() => changeMarket('earth_freight_port')}>地球側から出発</button><button className={market === 'selene_central' ? 'active' : ''} onClick={() => changeMarket('selene_central')}>月側から出発</button></div>
      <div className="wizard-progress"><div className={contractStep === 'cargo' ? 'current' : 'done'}><b>1</b><span>物資を選ぶ</span></div><i/><div className={contractStep === 'rocket' ? 'current' : ''}><b>2</b><span>ロケットを選ぶ</span></div></div>
      {contractStep === 'cargo' && <>
        <div className="wizard-intro"><strong>届けたい物資を選択してください</strong><p>物資カードを比較して、報酬と市場需要のバランスがよい契約を選びましょう。</p></div>
        <div className="contract-list-toolbar"><span>{market === 'earth_freight_port' ? '地球発の輸送契約' : '月面発の輸送契約'}</span><label>並び替え<select value={contractSort} onChange={e=>setContractSort(e.target.value as typeof contractSort)}><option value="reward">推定報酬順</option><option value="demand">需要が高い順</option><option value="unitPrice">単価が高い順</option></select></label></div>
        <div className="cargo-choice-list">{[...offers].sort((a,b)=>contractSort==='demand'?b.demand-a.demand:contractSort==='unitPrice'?b.unitPrice-a.unitPrice:(b.unitPrice*Math.max(1,...readyRockets.filter(r=>r.locationId===b.origin).map(r=>r.capacityCP)))-(a.unitPrice*Math.max(1,...readyRockets.filter(r=>r.locationId===a.origin).map(r=>r.capacityCP)))).map(o => { const cargo=CARGO.find(c=>c.id===o.cargo); const bestCapacity=Math.max(0,...readyRockets.filter(r=>r.locationId===o.origin).map(r=>r.capacityCP)); const estimate=o.unitPrice*bestCapacity; return <button className="cargo-choice" key={o.id} onClick={()=>{setSelectedOfferId(o.id);setSelectedRocketId(null);setContractStep('rocket')}}>
          <div className="cargo-choice-head"><span className="cargo-title"><CargoMark cargoId={o.cargo}/><strong>{cargo?.name ?? o.cargo}</strong></span><span>詳細を見る <b>→</b></span></div>
          <div className="demand-heading"><span>市場需要</span><strong className={o.demand>=70?'demand-high':o.demand<=30?'demand-low':''}>{Math.round(o.demand)} / 100</strong></div>
          <div className="demand-track" role="progressbar" aria-label="届け先の需要" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(o.demand)}><span style={{width:o.demand+'%'}}/></div>
          <div className="cargo-choice-metrics"><div><span>物資単価</span><b>{money(o.unitPrice)} <small>CR / CP</small></b></div><div><span>推定契約額</span><b>{bestCapacity ? money(estimate)+' CR' : 'ロケット待機なし'}</b></div></div>
          <small>届け先：{formatLocation(o.destination)} · 基準単価 {money(o.baseUnitPrice ?? (50 + game.companyTrust * 3))} CR</small>
        </button>})}</div>
      </>}
      {contractStep === 'rocket' && (() => {
        const offer=offers.find(o=>o.id===selectedOfferId)
        if(!offer) return <div className="wizard-intro"><p>物資の選択情報がありません。</p><button className="secondary-button" onClick={()=>setContractStep('cargo')}>物資選択へ戻る</button></div>
        const cargo=CARGO.find(c=>c.id===offer.cargo)
        const candidates=readyRockets.filter(r=>r.locationId===offer.origin)
        const selected=game.rockets.find(r=>r.id===selectedRocketId && r.status==='idle' && r.locationId===offer.origin)
        const total=selected ? offer.unitPrice*selected.capacityCP : 0
        const cost=selected ? operatingCost(selected,selected.capacityCP) : 0
        const advance=Math.round(total/3)
        return <>
          <button className="back-link" onClick={()=>{setContractStep('cargo');setSelectedRocketId(null)}}>← 物資選択に戻る</button>
          <div className="selected-cargo-summary"><span>選択中の物資</span><strong>{cargo?.name ?? offer.cargo}</strong><div>届け先需要 {Math.round(offer.demand)}/100 · 単価 {money(offer.unitPrice)} CR / CP</div></div>
          <div className="wizard-intro"><strong>使用するロケットを選択してください</strong><p>積載量がそのまま輸送量になります。契約金額と運航費を確認して選びましょう。</p></div>
          {candidates.length ? <div className={selected ? 'rocket-choice-list has-selection' : 'rocket-choice-list'} aria-label="出発できるロケット">{candidates.map(r=>{const amount=offer.unitPrice*r.capacityCP,fee=operatingCost(r,r.capacityCP);return <button className={selectedRocketId===r.id?'rocket-select-card chosen':'rocket-select-card'} key={r.id} aria-pressed={selectedRocketId===r.id} onClick={()=>setSelectedRocketId(r.id)}>
            <span className="rocket-choice-visual"><RocketVisual capacity={r.capacityCP} generation={r.modelGeneration} compact/></span>
            <span className="rocket-choice-details"><span className="rocket-choice-name"><strong>{r.name}</strong><b>{r.capacityCP} CP</b></span><span className="rocket-choice-values"><span>契約額 <b>{money(amount)}</b></span><span>運航費 <b>{money(fee)}</b></span><span>事故率 <b>{Math.round(r.failureProbability*100)}%</b></span><span>片道 <b>{r.travelSeconds}秒</b></span></span><span className="rocket-card-select">{selectedRocketId===r.id?'選択中':'機体を選択'}</span></span>
          </button>})}</div> : <div className="empty-choice"><strong>この拠点に待機中のロケットがありません</strong><p>別の拠点に切り替えるか、ロケット購入画面で機体を用意してください。</p></div>}
          {selected && <div className="launch-confirm" role="region" aria-label="選択したロケットの出発操作"><div className="launch-confirm-copy"><strong>{cargo?.name ?? offer.cargo} · {selected.name}</strong><span>{selected.capacityCP} CP · 総額 {money(total)} CR · 運航費 {money(cost)} CR · 成功時差引 {money(total-cost)} CR</span><span>前金 {money(advance)} CR / 到着時残金 {money(total-advance)} CR · 事故率 {Math.round(selected.failureProbability*100)}% · {selected.travelSeconds}秒</span></div><button className="primary-button launch-button" disabled={game.credits+advance<cost} onClick={()=>launch(offer.id,selected.id)}>このロケットを出発</button></div>}
        </>
      })()}
    </section>}
    {tab === 'rockets' && <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">YOUR FLEET</p><h3>ロケット管理・購入</h3></div><span className="contract-count">{game.rockets.length}機</span></div>
      <div className="fleet-location-filter" role="group" aria-label="表示する拠点"><button className={fleetLocation==='all'?'active':''} onClick={()=>setFleetLocation('all')}>すべて</button><button className={fleetLocation==='earth_freight_port'?'active':''} onClick={()=>setFleetLocation('earth_freight_port')}>地球側</button><button className={fleetLocation==='selene_central'?'active':''} onClick={()=>setFleetLocation('selene_central')}>月側</button></div>
      <div className="fleet-list">{game.rockets.filter(r=>fleetLocation==='all'||r.locationId===fleetLocation).map(r => <article className="fleet-row" key={r.id}><RocketVisual capacity={r.capacityCP} generation={r.modelGeneration} compact/><div className="fleet-row-main"><div className="fleet-row-heading"><strong>{r.name}</strong><span className={`fleet-status ${r.status==='idle'?'ready':'in-flight'}`}>{r.status === 'idle' ? '待機中' : '運航中'}</span></div><span className="fleet-row-location">{formatLocation(r.locationId)}</span><div className="fleet-row-stats"><span><b>{r.capacityCP}</b> CP</span><span>事故 {Math.round(r.failureProbability*100)}%</span><span>{r.travelSeconds}秒</span><span>売却 {money(rocketSalePrice(r))} CR</span></div></div><button className="fleet-sale-button" aria-label={`${r.name}を${money(rocketSalePrice(r))} CRで売却`} disabled={r.status !== 'idle'} onClick={()=>sell(r.id)}>売却</button></article>)}</div>
      <h4>ロケットを購入</h4><p className="small-muted">配送を成功させて信用を高めると上位世代が解放されます。購入条件は世代ごとに段階的に上がります。</p>
      {game.rocketMarket.map(model => <article className="offer-card" key={model.id}><div className="rocket-market-heading"><RocketVisual capacity={model.capacityCP} generation={model.generation}/><div><div className="offer-top"><strong>{model.name}</strong><span className="pill">第{model.generation}世代 · 信用 {model.trustRequired} pt</span></div><p className="small-muted">{model.description}</p></div></div><div className="offer-numbers"><div><small>価格</small><b>{money(model.price)} CR</b></div><div><small>積載</small><b>{model.capacityCP} CP</b></div><div><small>事故率</small><b>{Math.round(model.failureProbability*100)}%</b></div><div><small>片道</small><b>{model.travelSeconds}秒</b></div><div><small>基本運航費</small><b>{money(model.operatingCostBase)} CR</b></div></div><div className="action-row"><button className="primary-button" disabled={game.credits<model.price || game.companyTrust<model.trustRequired} onClick={()=>purchase('earth_freight_port',model.id)}>地球側に配置</button><button className="primary-button" disabled={game.credits<model.price || game.companyTrust<model.trustRequired} onClick={()=>purchase('selene_central',model.id)}>月側に配置</button></div></article> )}
      <section className="offer-card" aria-label="デバッグ機能"><div className="offer-top"><strong>デバッグ機能</strong><span className="pill">開発用</span></div><p className="small-muted">このブラウザに保存されたゲームデータを削除し、初期状態から再開します。削除後の復元はできません。</p><button className="primary-button" onClick={resetSaveForDebug}>セーブデータを削除して最初から</button></section>
    </section>}

    {tab === 'lunar' && <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">SHARED ROVER NETWORK</p><h3>月面基地の小口配送</h3></div><span className="pill">ロケット不要</span></div>
      <p className="small-muted">共同運営の無人電動貨物ローバー網を利用します。ロケット運航とは別枠で、同時に1件進行できます。小口配送の基本報酬 = 50 + 信用度×2 + 0〜信用度÷3 のランダム加算です。未受注の依頼は信用度が変わると再計算され、自動運送にも反映されます。</p>
      <div className="auto-dispatch-control"><div><strong>小口配送の自動運送</strong><p className="small-muted">配送完了後、報酬が最も高い依頼を自動で開始します。</p></div><button className={game.lunarAutoDispatch ? "primary-button auto-enabled" : "primary-button"} aria-pressed={game.lunarAutoDispatch} onClick={() => act(setLunarAutoDispatch(game,!game.lunarAutoDispatch),game.lunarAutoDispatch ? "小口配送の自動運送をOFFにしました。" : "小口配送の自動運送をONにしました。")}>{game.lunarAutoDispatch ? "自動運送 ON" : "自動運送 OFF"}</button></div>
      {activeLunar && <article className="offer-card running"><strong>配送中：{activeLunar.offer.origin} → {activeLunar.offer.destination}</strong><p className="small-muted">報酬 {activeLunar.offer.reward} CR · 到着まで {remaining(activeLunar.arrivesAt)} 秒</p></article>}
      {game.lunarDelivery?.resolved && <p className="success-text">月面配送が完了し、報酬を受け取りました。</p>}
      {game.lunarOffers.map(o => <article className="offer-card" key={o.id}><div className="offer-top"><strong>{o.cargo}</strong><span className="pill">{o.packages} 梱包</span></div><p className="route">{o.origin} <span>→</span> {o.destination}</p><div className="offer-numbers"><div><small>報酬</small><b>{money(o.reward)} CR</b></div><div><small>所要時間</small><b>{o.durationSeconds}秒</b></div></div><button className="primary-button" disabled={!!activeLunar} onClick={() => lunar(o.id)}>この配送を受注</button></article>)}
      <p className="small-muted">候補は3件。受注時に即時補充、定期更新は1時間ごとです。自動運送ONなら完了後に利益最大の依頼を選びます。ロケット0機のときは再起用の30秒・70 CR以上の依頼を保証します。</p>
    </section>}

    <section className="operations-overview">
      <div className="section-heading"><div><p className="eyebrow">LIVE OPERATIONS</p><h3>現在の運航状況</h3></div><span className="live-indicator"><i/> LIVE</span></div>
      {activeVoyages.length === 0 && !activeLunar && <div className="empty-operations"><span>✧</span><div><strong>現在、進行中の配送はありません</strong><p>契約市場から次の輸送ミッションを選びましょう。</p></div></div>}
      {activeVoyages.map(v => <article className="live-operation" key={v.id}>
        <div className="live-operation-heading"><strong>🚀 {game.rockets.find(r => r.id === v.rocketId)?.name ?? 'ロケット'} · {cargoNames[v.offer.cargo] ?? v.offer.cargo}</strong><span className="pill">ロケット便</span></div>
        <RocketFlight voyage={v}/>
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

