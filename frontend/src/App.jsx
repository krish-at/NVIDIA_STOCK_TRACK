import { useEffect, useState } from 'react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts'

const RANGES = ['1D', '5D', '1M', '6M', '1Y']
const REFRESH_MS = 60_000
const UP = '#76b900'
const DOWN = '#f0646a'
const MUTED = '#8a8a8a'
const GRID = 'rgba(255, 255, 255, 0.06)'

async function getJSON(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || res.statusText)
  return res.json()
}

const fmtTime = (iso, range) =>
  new Date(iso).toLocaleString([], range === '1D'
    ? { hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric' })

const signed = (n, digits = 2) => `${n >= 0 ? '+' : ''}${n.toFixed(digits)}`

export default function App() {
  const [range, setRange] = useState('1M')
  const [quote, setQuote] = useState(null)
  const [history, setHistory] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    const load = () =>
      Promise.all([getJSON('/api/quote'), getJSON(`/api/history?range=${range}`)])
        .then(([q, h]) => { if (alive) { setQuote(q); setHistory(h); setError(null) } })
        .catch((e) => alive && setError(e.message))
    load()
    const id = setInterval(load, REFRESH_MS)
    return () => { alive = false; clearInterval(id) }
  }, [range])

  const q = quote?.data
  const stale = quote?.stale || history?.stale
  const pts = history?.data ?? []
  const rangePct = pts.length > 1 ? (pts.at(-1).close / pts[0].close - 1) * 100 : null
  const line = rangePct !== null && rangePct < 0 ? DOWN : UP

  return (
    <main>
      <header className="top enter">
        <div className="ticker">
          <span className="sym">NVDA</span>
          <h1>NVIDIA Corporation · Nasdaq</h1>
        </div>
        {quote && (
          <p className="meta">
            Updated {new Date(quote.updated_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
            {stale && <span className="stale">Stale data</span>}
          </p>
        )}
      </header>

      {error && <p className="error" role="alert">Couldn't load data: {error}</p>}

      <section className="hero enter" aria-label="Current quote">
        {q ? (
          <>
            <div>
              <div className="price">${q.price.toFixed(2)}</div>
              <div className={`change ${q.change >= 0 ? 'up' : 'down'}`}>
                {signed(q.change)} ({signed(q.change_pct)}%) <span className="vs">vs prev close</span>
              </div>
            </div>
            <dl className="stats">
              <div><dt>Day high</dt><dd>${q.high.toFixed(2)}</dd></div>
              <div><dt>Day low</dt><dd>${q.low.toFixed(2)}</dd></div>
              <div><dt>Volume</dt><dd>{(q.volume / 1e6).toFixed(1)}M</dd></div>
            </dl>
          </>
        ) : !error && <div className="price" aria-busy="true">—</div>}
      </section>

      <section className="panel enter" aria-labelledby="chart-title">
        <div className="panel-head">
          <h2 id="chart-title">
            Price history
            {rangePct !== null && <b className={rangePct >= 0 ? 'up' : 'down'}>{signed(rangePct)}% over {range}</b>}
          </h2>
          <div className="ranges" role="group" aria-label="Chart range">
            {RANGES.map((r) => (
              <button key={r} aria-pressed={r === range} onClick={() => setRange(r)}>{r}</button>
            ))}
          </div>
        </div>
        {pts.length ? (
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pts} margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={line} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={line} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="time" tickFormatter={(t) => fmtTime(t, range)} stroke={MUTED} tickLine={false} axisLine={false} minTickGap={48} fontSize={12} fontFamily="DM Mono" />
                <YAxis domain={['auto', 'auto']} stroke={MUTED} tickLine={false} axisLine={false} width={56} fontSize={12} fontFamily="DM Mono" tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  cursor={{ stroke: MUTED, strokeDasharray: '4 4' }}
                  contentStyle={{ background: '#0e0f10', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: 4, fontFamily: 'DM Mono', fontSize: 12 }}
                  labelStyle={{ color: MUTED }}
                  itemStyle={{ color: '#f2f2f2' }}
                  labelFormatter={(t) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  formatter={(v) => [`$${v.toFixed(2)}`, 'Close']}
                />
                <Area type="monotone" dataKey="close" stroke={line} strokeWidth={2} fill="url(#fill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : <div className="chart-empty">Loading chart…</div>}
      </section>

      <footer>Data from Yahoo Finance via yfinance. Refreshes every 60 seconds.</footer>
    </main>
  )
}
