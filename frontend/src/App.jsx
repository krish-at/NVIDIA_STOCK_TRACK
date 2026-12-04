import { useEffect, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const RANGES = ['1D', '5D', '1M', '6M', '1Y']
const REFRESH_MS = 60_000

async function getJSON(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || res.statusText)
  return res.json()
}

const fmtTime = (iso, range) =>
  new Date(iso).toLocaleString([], range === '1D'
    ? { hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric' })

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
  const dir = q && q.change >= 0 ? 'up' : 'down'
  const stale = quote?.stale || history?.stale

  return (
    <main>
      <h1>NVIDIA Corporation (NVDA)</h1>
      {error && <p className="error" role="alert">Couldn't load data: {error}</p>}
      {q ? (
        <>
          <div className="price">${q.price.toFixed(2)}</div>
          <div className={dir}>
            {q.change >= 0 ? '+' : ''}{q.change.toFixed(2)} ({q.change_pct >= 0 ? '+' : ''}{q.change_pct.toFixed(2)}%)
          </div>
          <div className="stats">
            <span>High <b>${q.high.toFixed(2)}</b></span>
            <span>Low <b>${q.low.toFixed(2)}</b></span>
            <span>Volume <b>{q.volume.toLocaleString()}</b></span>
          </div>
          <div className="meta">
            Last updated {new Date(quote.updated_at).toLocaleString()}
            {stale && <span className="stale">Stale data</span>}
          </div>
        </>
      ) : !error && <p>Loading…</p>}

      <div className="ranges" role="group" aria-label="Chart range">
        {RANGES.map((r) => (
          <button key={r} aria-pressed={r === range} onClick={() => setRange(r)}>{r}</button>
        ))}
      </div>

      {history && (
        <ResponsiveContainer width="100%" height={360}>
          <LineChart data={history.data}>
            <XAxis dataKey="time" tickFormatter={(t) => fmtTime(t, range)} stroke="#666" minTickGap={40} />
            <YAxis domain={['auto', 'auto']} stroke="#666" width={60} tickFormatter={(v) => `$${v}`} />
            <Tooltip
              contentStyle={{ background: '#222', border: '1px solid #333' }}
              labelFormatter={(t) => new Date(t).toLocaleString()}
              formatter={(v) => [`$${v.toFixed(2)}`, 'Close']}
            />
            <Line type="monotone" dataKey="close" stroke="#76b900" dot={false} strokeWidth={2} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </main>
  )
}
