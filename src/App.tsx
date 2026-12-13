import { useEffect, useMemo, useState } from 'react'
import { buyRocket, cargoBasePrice, createNewGame, launchContract, lunarBasePrice, operatingCost, rocketSalePrice, sellRocket, setLunarAutoDispatch, simulate, startLunarDelivery } from './game/engine'
import { clearGameSave, loadGame, saveGame } from './game/storage'
import { CARGO, LOCATIONS } from './game/config'
import type { GameState, LocationId, Voyage } from './game/types'

type Tab = 'contracts' | 'rockets' | 'lunar'
const money = (n: number) => new Intl.NumberFormat('ja-JP').format(n)
const remaining = (at: number) => Math.max(0, Math.ceil((at - Date.now()) / 1000))
const cargoNames: Record<string, string> = { living_supplies: '生活物資', water_oxygen: '水・酸素補給', maintenance_parts: '汎用整備部品', power_comms: '電力・通信制御ユニット', structure: 'モジュール構造材', pipes: '配管・ケーブル資材' }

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
  const [contractStep, setContractStep] = useState<'cargo' | 'rocket'>('cargo')
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null)
  const [selectedRocketId, setSelectedRocketId] = useState<string | null>(null)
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
  const launch = (offerId: string, rocketId: string) => { act(launchContract(game, offerId, rocketId), '契約を受注し、ロケットが出発しました。'); setContractStep('cargo'); setSelectedOfferId(null); setSelectedRocketId(null) }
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

    {latestOutcome && <VoyageOutcome key={latestOutcome.id} voyage={latestOutcome}/>}



    {tab === 'contracts' && <section className="content-panel contract-wizard">
      <div className="section-heading"><div><p className="eyebrow">ROCKET CONTRACTS</p><h3>輸送ミッションを選ぶ</h3></div></div>
      <div className="market-switch"><button className={market === 'earth_freight_port' ? 'active' : ''} onClick={() => changeMarket('earth_freight_port')}>地球側から出発</button><button className={market === 'selene_central' ? 'active' : ''} onClick={() => changeMarket('selene_central')}>月側から出発</button></div>
      <div className="wizard-progress"><div className={contractStep === 'cargo' ? 'current' : 'done'}><b>1</b><span>物資を選ぶ</span></div><i/><div className={contractStep === 'rocket' ? 'current' : ''}><b>2</b><span>ロケットを選ぶ</span></div></div>
      {contractStep === 'cargo' && <>
        <div className="wizard-intro"><strong>届けたい物資を選択してください</strong><p>需要が高い物資ほど単価が高くなります。基本単価は信用度から算出されます（現在の算出基準 {money(cargoBasePrice(game.companyTrust))} CR）。需要バーと単価を比べて選びましょう。</p></div>
        <div className="cargo-choice-list">{offers.map(o => { const cargo=CARGO.find(c=>c.id===o.cargo); return <button className="cargo-choice" key={o.id} onClick={()=>{setSelectedOfferId(o.id);setSelectedRocketId(null);setContractStep('rocket')}}>
          <div className="cargo-choice-head"><strong>{cargo?.name ?? o.cargo}</strong><span>選択する →</span></div>
          <div className="demand-heading"><span>届け先の需要</span><strong>{Math.round(o.demand)} / 100</strong></div>
          <div className="demand-track" role="progressbar" aria-label="届け先の需要" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(o.demand)}><span style={{width:o.demand+'%'}}/></div>
          <div className="cargo-choice-foot"><span>物資単価</span><b>{money(o.unitPrice)} CR / CP</b></div>
          <small>信用度から算出した基準 {money(o.baseUnitPrice ?? cargoBasePrice(game.companyTrust))} CR · 届け先 {formatLocation(o.destination)}</small>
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
          {candidates.length ? <div className="rocket-choice-list">{candidates.map(r=>{const amount=offer.unitPrice*r.capacityCP,fee=operatingCost(r,r.capacityCP);return <button className={selectedRocketId===r.id?'rocket-select-card chosen':'rocket-select-card'} key={r.id} aria-pressed={selectedRocketId===r.id} onClick={()=>setSelectedRocketId(r.id)}>
            <div className="rocket-choice-top"><strong>{r.name}</strong><span>{r.capacityCP} CP積載</span></div>
            <div className="rocket-choice-values"><div><span>契約総額</span><b>{money(amount)} CR</b></div><div><span>運航費</span><b>{money(fee)} CR</b></div><div><span>事故率</span><b>{Math.round(r.failureProbability*100)}%</b></div><div><span>片道時間</span><b>{r.travelSeconds}秒</b></div></div>
            <span className="rocket-card-select">{selectedRocketId===r.id?'✓ 選択中':'このロケットを選ぶ'}</span>
          </button>})}</div> : <div className="empty-choice"><strong>この拠点に待機中のロケットがありません</strong><p>別の拠点に切り替えるか、ロケット購入画面で機体を用意してください。</p></div>}
          {selected && <div className="launch-confirm"><p className="eyebrow">MISSION CONFIRMATION</p><h4>この内容で出発しますか？</h4><div><span>物資</span><b>{cargo?.name ?? offer.cargo}</b></div><div><span>ロケット</span><b>{selected.name}</b></div><div><span>輸送量</span><b>{selected.capacityCP} CP</b></div><div><span>契約総額</span><b>{money(total)} CR</b></div><div><span>出発時の前金（1/3）</span><b>{money(advance)} CR</b></div><div><span>成功時の残金（2/3）</span><b>{money(total-advance)} CR</b></div><div><span>運航費</span><b>{money(cost)} CR</b></div><div className="launch-net"><span>成功時の差引利益</span><b>{money(total-cost)} CR</b></div><p className="small-muted">必要な出発資金：{money(Math.max(0,cost-advance))} CR（前金から運航費を差し引きます）</p><button className="primary-button launch-button" disabled={game.credits+advance<cost} onClick={()=>launch(offer.id,selected.id)}>確認して出発する</button></div>}
        </>
      })()}
    </section>}
    {tab === 'rockets' && <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">YOUR FLEET</p><h3>ロケット管理・購入</h3></div></div>
      {game.rockets.map(r => <article className="offer-card" key={r.id}><div className="offer-top"><strong>🚀 {r.name}</strong><span className="pill">{r.status === 'idle' ? '待機中' : '運航中'}</span></div><p className="route">{formatLocation(r.locationId)}</p><p className="small-muted">積載上限 {r.capacityCP} CP · 通常失敗率 {Math.round(r.failureProbability * 100)}% · 片道 {r.travelSeconds}秒</p><div className="rocket-sale-row"><div><span>売却価格</span><strong>{money(rocketSalePrice(r))} CR</strong><small>積載量 {r.capacityCP} CP × 100 CR</small></div><button className="secondary-button" disabled={r.status !== 'idle'} onClick={()=>sell(r.id)}>{r.status === 'idle' ? 'このロケットを売却' : '航行終了後に売却可能'}</button></div></article>)}
      <h4>ロケットを購入</h4><p className="small-muted">配送を成功させて信用を高めると上位世代が解放されます。購入条件は世代ごとに段階的に上がります。</p>
      {game.rocketMarket.map(model => <article className="offer-card" key={model.id}><div className="offer-top"><strong>{model.name}</strong><span className="pill">第{model.generation}世代 · 信用 {model.trustRequired} pt</span></div><p className="small-muted">{model.description}</p><div className="offer-numbers"><div><small>価格</small><b>{money(model.price)} CR</b></div><div><small>積載</small><b>{model.capacityCP} CP</b></div><div><small>事故率</small><b>{Math.round(model.failureProbability*100)}%</b></div><div><small>片道</small><b>{model.travelSeconds}秒</b></div><div><small>基本運航費</small><b>{money(model.operatingCostBase)} CR</b></div></div><div className="action-row"><button className="primary-button" disabled={game.credits<model.price || game.companyTrust<model.trustRequired} onClick={()=>purchase('earth_freight_port',model.id)}>地球側に配置</button><button className="primary-button" disabled={game.credits<model.price || game.companyTrust<model.trustRequired} onClick={()=>purchase('selene_central',model.id)}>月側に配置</button></div></article> )}
      <section className="offer-card" aria-label="デバッグ機能"><div className="offer-top"><strong>デバッグ機能</strong><span className="pill">開発用</span></div><p className="small-muted">このブラウザに保存されたゲームデータを削除し、初期状態から再開します。削除後の復元はできません。</p><button className="primary-button" onClick={resetSaveForDebug}>セーブデータを削除して最初から</button></section>
    </section>}

    {tab === 'lunar' && <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">SHARED ROVER NETWORK</p><h3>月面基地の小口配送</h3></div><span className="pill">ロケット不要</span></div>
      <p className="small-muted">共同運営の無人電動貨物ローバー網を利用します。ロケット運航とは別枠で、同時に1件進行できます。小口配送の基本報酬は信用度から算出されます（現在の算出基準 {money(lunarBasePrice(game.companyTrust))} CR）。未受注の依頼は信用度が変わると再計算され、自動運送にも反映されます。</p>
      <div className="auto-dispatch-control"><div><strong>小口配送の自動運送</strong><p className="small-muted">配送完了後、報酬が最も高い依頼を自動で開始します。</p></div><button className={game.lunarAutoDispatch ? "primary-button auto-enabled" : "primary-button"} aria-pressed={game.lunarAutoDispatch} onClick={() => act(setLunarAutoDispatch(game,!game.lunarAutoDispatch),game.lunarAutoDispatch ? "小口配送の自動運送をOFFにしました。" : "小口配送の自動運送をONにしました。")}>{game.lunarAutoDispatch ? "自動運送 ON" : "自動運送 OFF"}</button></div>
      {activeLunar && <article className="offer-card running"><strong>配送中：{activeLunar.offer.origin} → {activeLunar.offer.destination}</strong><p className="small-muted">報酬 {activeLunar.offer.reward} CR · 到着まで {remaining(activeLunar.arrivesAt)} 秒</p></article>}
      {game.lunarDelivery?.resolved && <p className="success-text">月面配送が完了し、報酬を受け取りました。</p>}
      {game.lunarOffers.map(o => <article className="offer-card" key={o.id}><div className="offer-top"><strong>{o.cargo}</strong><span className="pill">{o.packages} 梱包</span></div><p className="route">{o.origin} <span>→</span> {o.destination}</p><div className="offer-numbers"><div><small>報酬</small><b>{money(o.reward)} CR</b></div><div><small>所要時間</small><b>{o.durationSeconds}秒</b></div></div><button className="primary-button" disabled={!!activeLunar} onClick={() => lunar(o.id)}>この配送を受注</button></article>)}
      <p className="small-muted">候補は3件。受注時に即時補充、定期更新は1時間ごとです。自動運送ONなら完了後に利益最大の依頼を選びます。ロケット0機のときは再起用の30秒・70 CR以上の依頼を保証します。</p>
    </section>}

    <footer>宇宙運送会社、はじめました <span>— EARTH · MOON · BEYOND</span></footer>
  </main>
}
