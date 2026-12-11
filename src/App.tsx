const App = () => {
  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-mark" aria-hidden="true">✦</div>
        <div>
          <p className="eyebrow">SPACE COURIER COMPANY</p>
          <h1>宇宙運送会社、はじめました</h1>
        </div>
      </header>

      <section className="welcome-panel">
        <div className="orbit orbit-one" />
        <div className="orbit orbit-two" />
        <p className="eyebrow">YOUR FIRST DAY IN ORBIT</p>
        <h2>地球と月をむすぶ、<br />小さな運送会社。</h2>
        <p className="intro">
          ここから、あなたの宇宙運送事業が始まります。
          ロケットと月面基地の小口配送を少しずつ整えていきましょう。
        </p>
        <div className="status-card">
          <div>
            <span className="status-label">会社の準備</span>
            <strong>開業準備中</strong>
          </div>
          <span className="status-dot" />
        </div>
      </section>

      <section className="dashboard" aria-label="ゲーム概要">
        <article className="metric-card">
          <span className="metric-icon">◉</span>
          <span className="metric-label">所持資金</span>
          <strong>300 <small>CR</small></strong>
        </article>
        <article className="metric-card">
          <span className="metric-icon">🚀</span>
          <span className="metric-label">保有ロケット</span>
          <strong>1 <small>機</small></strong>
        </article>
      </section>

      <section className="next-step">
        <div>
          <p className="eyebrow">FIRST ASSIGNMENT</p>
          <h3>最初の仕事が待っています</h3>
          <p>次の開発段階で、契約市場・ロケット運航・月面小口配送を実装します。</p>
        </div>
        <span className="next-arrow" aria-hidden="true">↗</span>
      </section>
      <footer>宇宙運送会社、はじめました <span>— EARTH · MOON · BEYOND</span></footer>
    </main>
  )
}

export default App