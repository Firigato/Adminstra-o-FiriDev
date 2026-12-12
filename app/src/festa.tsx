// Efeitos especiais: a comemoração em tela cheia (pagamento recebido, cliente novo...)
// e a entrada animada depois do login. Só transform/opacity, e respeita "reduzir movimento".
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Gato, type Item } from '@/gato'

export type Festa = { titulo: string; valor?: number; sub?: string; item?: Item; moedas?: boolean }

let mostrar: (f: Festa) => void = () => {}
export const celebrar = (f: Festa) => mostrar(f)

const CORES = ['#b8f34a', '#ff8fab', '#7cc8ff', '#ffd166', '#c9a7ff', '#ffffff', '#111113']
const aleatorio = (i: number, s: number) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x) }
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function FestaHost() {
  const [festa, setFesta] = useState<(Festa & { n: number }) | null>(null)
  const [saindo, setSaindo] = useState(false)
  const timer = useRef(0)
  useEffect(() => {
    mostrar = (f) => {
      clearTimeout(timer.current)
      setSaindo(false); setFesta({ ...f, n: Date.now() })
      try { navigator.vibrate?.([18, 40, 28]) } catch { /* sem vibração */ }
      timer.current = window.setTimeout(() => setSaindo(true), 3200)
    }
    return () => { mostrar = () => {} }
  }, [])
  useEffect(() => {
    if (!saindo) return
    const t = setTimeout(() => setFesta(null), 420)
    return () => clearTimeout(t)
  }, [saindo])
  useEffect(() => {
    if (!festa) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') setSaindo(true) }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [festa])
  if (!festa) return null
  const s = festa.n % 1000

  return (
    <div key={festa.n} role="status" aria-live="polite" onClick={() => setSaindo(true)}
      className={`festa fixed inset-0 z-[100] grid cursor-pointer place-items-center overflow-hidden ${saindo ? 'festa-sai' : ''}`}>
      <div className="festa-fundo absolute inset-0 bg-[var(--fundo)]" />
      {/* raios girando atrás */}
      <div className="festa-raios pointer-events-none absolute top-1/2 left-1/2 size-[140vmax]" aria-hidden />

      {/* chuva de moedas (pagamento) */}
      {festa.moedas && Array.from({ length: 16 }, (_, i) => (
        <svg key={i} viewBox="0 0 40 40" className="festa-moeda pointer-events-none absolute -top-16" aria-hidden
          style={{ left: `${aleatorio(i + 40, s) * 96}%`, width: 26 + (i % 3) * 8, animationDelay: `${0.25 + aleatorio(i + 50, s) * 0.9}s`, animationDuration: `${1.4 + aleatorio(i + 60, s)}s` }}>
          <circle cx="20" cy="20" r="17" fill="#ffd166" stroke="#111113" strokeWidth="3" />
          <path d="M24 14 q-4 -3 -8 -1 q-4 2 0 5 l5 2.5 q4 3 0 5.5 q-4 2 -8 -1 M20 10 v20" fill="none" stroke="#111113" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      ))}
      <div className="relative grid justify-items-center gap-2 px-6 text-center text-tinta">
        <div className="relative grid size-[260px] place-items-center">
          {/* ondas */}
          {[0, 1, 2].map((i) => <span key={i} className="festa-onda absolute size-[150px] rounded-full border-[3px] border-[#b8f34a]" style={{ animationDelay: `${0.12 + i * 0.16}s` }} />)}
          {/* bola com o check desenhando */}
          <span className="festa-bola absolute grid size-[150px] place-items-center rounded-full bg-[#b8f34a] shadow-[0_20px_60px_-10px_rgba(184,243,74,.65)]">
            <svg viewBox="0 0 60 60" className="size-[76px]" fill="none" stroke="#111113" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
              <path className="festa-check" d="M15 31 L26 42 L46 19" pathLength={1} />
            </svg>
          </span>
          {/* gatinho surgindo de trás da bola */}
          <span className="festa-gato absolute -top-[86px]"><Gato humor="feliz" item={festa.item} tamanho={festa.item ? 150 : 110} /></span>
          {/* explosão de confete */}
          <span className="pointer-events-none absolute top-1/2 left-1/2" aria-hidden>
            {Array.from({ length: 64 }, (_, i) => {
              const ang = aleatorio(i, s) * Math.PI * 2, forca = 120 + aleatorio(i + 7, s) * 260
              const st = {
                background: CORES[i % CORES.length], width: 6 + (i % 3) * 3, height: 8 + (i % 4) * 3,
                borderRadius: i % 3 === 0 ? '50%' : '2px',
                '--dx': `${Math.cos(ang) * forca}px`, '--dy': `${Math.sin(ang) * forca - 80}px`,
                '--queda': `${260 + aleatorio(i + 3, s) * 320}px`, '--r': `${(aleatorio(i + 1, s) - 0.5) * 1080}deg`,
                animationDelay: `${0.18 + (i % 6) * 0.015}s`, animationDuration: `${1.5 + aleatorio(i + 9, s) * 0.9}s`,
              } as CSSProperties
              return <i key={i} className="festa-confete absolute" style={st} />
            })}
          </span>
          {/* brilhos */}
          {Array.from({ length: 8 }, (_, i) => (
            <svg key={i} viewBox="0 0 20 20" className="festa-brilho absolute size-5" aria-hidden
              style={{ left: `${10 + aleatorio(i + 20, s) * 80}%`, top: `${aleatorio(i + 30, s) * 90}%`, animationDelay: `${0.3 + i * 0.12}s` }}>
              <path d="M10 0 L12.5 7.5 L20 10 L12.5 12.5 L10 20 L7.5 12.5 L0 10 L7.5 7.5 Z" fill={i % 2 ? '#b8f34a' : 'var(--tinta)'} />
            </svg>
          ))}
        </div>

        <h2 className="festa-titulo text-[30px] leading-tight font-extrabold tracking-[-0.04em] sm:text-[40px]">
          {festa.titulo.split(' ').map((p, i) => <span key={i} className="inline-block" style={{ animationDelay: `${0.42 + i * 0.07}s` }}>{p}&nbsp;</span>)}
        </h2>
        {festa.valor != null && <ValorContando valor={festa.valor} />}
        {festa.sub && <p className="festa-sub max-w-[420px] text-[15px] text-tinta/60">{festa.sub}</p>}
        <p className="festa-sub mt-3 text-xs text-tinta/35">toque para continuar</p>
      </div>

    </div>
  )
}

function ValorContando({ valor }: { valor: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const ini = performance.now() + 450, dur = 1100
    let q = 0
    const passo = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - ini) / dur)), e = 1 - Math.pow(1 - p, 4)
      setV(valor * e)
      if (p < 1) q = requestAnimationFrame(passo)
    }
    q = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(q)
  }, [valor])
  return (
    <strong className="festa-valor relative inline-block text-[44px] leading-none font-black tracking-[-0.05em] tabular-nums sm:text-[60px]">
      {brl(v)}
      <span className="festa-risco absolute -bottom-1 left-0 h-[6px] w-full origin-left rounded-full bg-[#b8f34a]" />
    </strong>
  )
}

// ---------------------------------------------------------------- entrada depois do login
export function BoasVindas({ nome, fim }: { nome: string; fim: () => void }) {
  const [saindo, setSaindo] = useState(false)
  useEffect(() => {
    const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches
    const a = setTimeout(() => setSaindo(true), reduz ? 200 : 1650)
    const b = setTimeout(fim, reduz ? 400 : 2350)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [fim])
  const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' })) % 24
  const oi = h < 5 ? 'Madrugando' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  return (
    <div aria-hidden className={`entrada fixed inset-0 z-[90] grid place-items-center overflow-hidden ${saindo ? 'entrada-sai' : ''}`} onClick={() => { setSaindo(true); setTimeout(fim, 500) }}>
      <span className="entrada-bola absolute size-[120px] rounded-full bg-[#b8f34a]" />
      <span className="entrada-bola2 absolute size-[120px] rounded-full bg-[#111113]" />
      <div className="entrada-conteudo relative grid justify-items-center gap-3 text-center text-[#f4f4f6]">
        <span className="entrada-gato"><Gato humor="feliz" item="foguete" tamanho={190} /></span>
        <strong className="text-[40px] leading-none font-black tracking-[-0.05em] sm:text-[64px]">
          {`${oi},`.split('').map((c, i) => <span key={i} className="entrada-letra inline-block" style={{ animationDelay: `${0.55 + i * 0.03}s` }}>{c === ' ' ? ' ' : c}</span>)}
          <br />
          {`${nome}!`.split('').map((c, i) => <span key={i} className="entrada-letra inline-block text-[#b8f34a]" style={{ animationDelay: `${0.8 + i * 0.04}s` }}>{c === ' ' ? ' ' : c}</span>)}
        </strong>
      </div>
    </div>
  )
}
