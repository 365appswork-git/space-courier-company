import { useEffect, useMemo, useState } from 'react'
import { buyRocket, launchContract, simulate, startLunarDelivery } from './game/engine'
import { loadGame, saveGame } from './game/storage'
import { LOCATIONS, ROCKET_PRICE } from './game/config'
import type { GameState, LocationId } from './game/types'

type Tab = 'contracts' | 'rockets' | 'lunar'
const money = (n:number) => new Intl.NumberFormat('ja-JP').format(n)
const remaining = (at:number) => Math.max(0,Math.ceil((at-Date.now())/1000))
const cargoNames:Record<string,string> = { living_supplies:'生活物資', water_oxygen:'水・酸素補給', maintenance_parts:'汎用整備部品', power_comms:'電力・通信制御ユニット', structure:'モジュール構造材', pipes:'配管・ケーブル資材' }

export default function App() {
  const [game,setGame] = useState<GameState>(()=>loadGame())
  const [tab,setTab] = useState<Tab>('contracts')
  const [market,setMarket] = useState<LocationId>('earth_freight_port')
  const [notice,setNotice] = useState('最初の便は成功が保証されています。')
  useEffect(()=>{ const timer=window.setInterval(()=>setGame(g=>simulate(g)),1000); return ()=>window.clearInterval(timer) },[])
  useEffect(()=>{ saveGame(game) },[game])
  const activeVoyages=game.voyages.filter(v=>!v.resolved)
  const activeLunar=game.lunarDelivery && !game.lunarDelivery.resolved ? game.lunarDelivery : null
  const readyRockets=game.rockets.filter(r=>r.status==='idle')
  const offers=useMemo(()=>game.contractOffers.filter(o=>o.origin===market),[game.contractOffers,market])
  const act=(next:GameState,message:string)=>{setGame(simulate(next));setNotice(message)}
  const launch=(offerId:string,rocketId:string)=>act(launchContract(game,offerId,rocketId),'契約を受注し、ロケットが出発しました。')
  const lunar=(offerId:string)=>act(startLunarDelivery(game,offerId),'月面共同ローバー網が配送を開始しました。')
  const purchase=(location:LocationId)=>act(buyRocket(game,location),'標準コメット級を購入しました。')
  const formatLocation=(id:LocationId)=>LOCATIONS[id]
  return <main className="app-shell">
    <header className="topbar"><div className="brand-mark">✦</div><div><p className="eyebrow">SPACE COURIER COMPANY</p><h1>宇宙運送会社、はじめました</h1></div></header>
    <section className="welcome-panel compact">
      <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
      <p className="eyebrow">YOUR COMPANY · EARTH / MOON</p><h2>宇宙の物流を、<br/>一歩ずつ。</h2>
      <p className="intro">ロケット便と月面共同配送を運営して、会社を育てましょう。</p>
      <div className="status-card"><div><span className="status-label">会社の資金</span><strong>{money(game.credits)} CR</strong></div><span className="status-dot"/></div>
    </section>
    <section className="dashboard">
      <article className="metric-card"><span className="metric-icon">🚀</span><span className="metric-label">保有ロケット</span><strong>{game.rockets.length}<small> 機</small></strong></article>
      <article className="metric-card"><span className="metric-icon">◷</span><span className="metric-label">運航中</span><strong>{activeVoyages.length+ (activeLunar?1:0)}<small> 件</small></strong></article>
    </section>
    <nav className="tabs" aria-label="ゲームメニュー">
      <button className={tab==='contracts'?'selected':''} onClick={()=>setTab('contracts')}>契約市場</button>
      <button className={tab==='rockets'?'selected':''} onClick={()=>setTab('rockets')}>ロケット</button>
      <button className={tab==='lunar'?'selected':''} onClick={()=>setTab('lunar')}>月面小口配送</button>
    </nav>
    <p className="notice" role="status">{notice}</p>
    {tab==='contracts' && <section className="content-panel">
      <div className="section-heading"><div><p className="eyebrow">ROCKET CONTRACTS</p><h3>地球・月間 契約市場</h3></div><span className="small-muted">15分ごとに更新</span></div>
      <div className="market-switch"><button className={market==='earth_freight_port'?'active':''} onClick={()=>setMarket('earth_freight_port')}>地球側貨物港発</button><button className={market==='selene_central'?'active':''} onClick={()=>setMarket('selene_central')}>セレネ中央基地発</button></div>
      {offers.map(o=>{const candidates=readyRockets.filter(r=>r.locationId===o.origin&&r.capacityCP>=o.cargoCP);const elsewhere=readyRockets.some(r=>r.locationId!==o.origin&&r.capacityCP>=o.cargoCP);return <article className="offer-card" key={o.id}>
        <div className="offer-top"><strong>{o.isTutorial?'★ おすすめ・初回導入便':cargoNames[o.cargo]??o.cargo}</strong><span className="pill">{o.cargoCP} CP</span></div>
        <p className="route">{formatLocation(o.origin)} <span>→</span> {formatLocation(o.destination)}</p>
        <div className="offer-numbers"><div><small>契約総額</small><b>{money(o.total)} CR</b></div><div><small>前金</small><b>{money(o.advance)}</b></div><div><small>運航費</small><b>{money(o.fuelCost)}</b></div></div>
        <p className="small-muted">成功時差引収入 {money(o.total-o.fuelCost)} CR · 片道 {o.durationSeconds}秒 · {o.isTutorial?'失敗なし':'通常失敗率は機体ごと'}</p>
        {candidates.length>0?<div className="action-row">{candidates.map(r=><button className="primary-button" key={r.id} onClick={()=>launch(o.id,r.id)}> {r.name} で出発</button>)}</div>:<p className="warning-text">{elsewhere?'対応機体は別拠点にいます。空荷回送が必要です。':'この拠点に積載可能な待機ロケットがいません。'}</p>}
      </article>})}
      <p className="small-muted">候補は各市場3件。受注すると同じ市場に1件補充されます。</p>
    </section>}
    {tab==='rockets' && <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">YOUR FLEET</p><h3>ロケット管理</h3></div></div>
      {game.rockets.map(r=><article className="offer-card" key={r.id}><div className="offer-top"><strong>🚀 {r.name}</strong><span className="pill">{r.status==='idle'?'待機中':'運航中'}</span></div><p className="route">{formatLocation(r.locationId)}</p><p className="small-muted">積載上限 {r.capacityCP} CP · 通常失敗率 {Math.round(r.failureProbability*100)}% · 片道 {r.travelSeconds}秒</p></article>)}
      {activeVoyages.map(v=><article className="offer-card" key={v.id}><strong>運航中：{cargoNames[v.offer.cargo]??v.offer.cargo}</strong><p className="small-muted">到着まで {remaining(v.arrivesAt)} 秒</p></article>)}
      <h4>標準コメット級を購入</h4><p className="small-muted">価格 {money(ROCKET_PRICE)} CR · 積載8 CP · 通常失敗率8% · 片道180秒</p>
      <div className="action-row"><button className="primary-button" disabled={game.credits<ROCKET_PRICE} onClick={()=>purchase('earth_freight_port')}>地球側に配置</button><button className="primary-button" disabled={game.credits<ROCKET_PRICE} onClick={()=>purchase('selene_central')}>月側に配置</button></div>
    </section>}
    {tab==='lunar' && <section className="content-panel"><div className="section-heading"><div><p className="eyebrow">SHARED ROVER NETWORK</p><h3>月面基地の小口配送</h3></div><span className="pill">ロケット不要</span></div>
      <p className="small-muted">共同運営の無人電動貨物ローバー網を利用します。ロケット運航とは別枠で、同時に1件進行できます。</p>
      {activeLunar && <article className="offer-card running"><strong>配送中：{activeLunar.offer.origin} → {activeLunar.offer.destination}</strong><p className="small-muted">報酬 {activeLunar.offer.reward} CR · 到着まで {remaining(activeLunar.arrivesAt)} 秒</p></article>}
      {game.lunarDelivery?.resolved && <p className="success-text">月面配送が完了し、報酬を受け取りました。</p>}
      {game.lunarOffers.map(o=><article className="offer-card" key={o.id}><div className="offer-top"><strong>{o.cargo}</strong><span className="pill">{o.packages} 梱包</span></div><p className="route">{o.origin} <span>→</span> {o.destination}</p><div className="offer-numbers"><div><small>報酬</small><b>{money(o.reward)} CR</b></div><div><small>所要時間</small><b>{o.durationSeconds}秒</b></div></div><button className="primary-button" disabled={!!activeLunar} onClick={()=>lunar(o.id)}>この配送を受注</button></article>)}
      <p className="small-muted">候補は3件。受注時に即時補充、定期更新は1時間ごとです。ロケット0機のときは再起用の30秒・70 CR以上の依頼を保証します。</p>
    </section>}
    <section className="activity-panel"><p className="eyebrow">RECENT OPERATIONS</p><h3>運航・配送状況</h3>{activeVoyages.length===0&&!activeLunar&&<p className="small-muted">現在進行中の運航はありません。</p>}{activeVoyages.map(v=><p key={v.id} className="activity-line">🚀 {v.offer.isTutorial?'初回導入便':cargoNames[v.offer.cargo]}：到着まで {remaining(v.arrivesAt)} 秒</p>)}{activeLunar&&<p className="activity-line">◉ 月面配送：到着まで {remaining(activeLunar.arrivesAt)} 秒</p>}</section>
    <footer>宇宙運送会社、はじめました <span>— EARTH · MOON · BEYOND</span></footer>
  </main>
}
