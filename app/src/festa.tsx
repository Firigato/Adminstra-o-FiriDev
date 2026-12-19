// Efeitos especiais: a comemoração em tela cheia (pagamento recebido, cliente novo...)
// e a entrada animada depois do login. Só transform/opacity, e respeita "reduzir movimento".
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Gato, type Item } from '@/gato'
import { Porquinho } from '@/porquinho'
import { type Meta } from '@/lib/meta'

export type Festa = {
  titulo: string; valor?: number; sub?: string; item?: Item; moedas?: boolean
  /** ação com dinheiro: os óculos do gato caem do céu */
  dinheiro?: boolean
  /** dinheiro que entrou: o porquinho da meta enche */
  meta?: Meta
}

let mostrar: (f: Festa) => void = () => {}
export const celebrar = (f: Festa) => mostrar(f)

const CORES = ['#b8f34a', '#ff8fab', '#7cc8ff', '#ffd166', '#c9a7ff', '#ffffff', '#111113']
const OURO = ['#ffd166', '#ffe08a', '#b8f34a', '#f4b63f', '#ffffff']
const aleatorio = (i: number, s: number) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x) }
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const brlCurto = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

// número que anda de `de` até `ate` começando em `inicio` segundos.
// Escreve direto no texto (sem re-render do React a cada quadro, pra animação não travar).
function Conta({ de, ate, inicio, dur = 1500, fmt, className }: { de: number; ate: number; inicio: number; dur?: number; fmt: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(ate); return }
    const t0 = performance.now() + inicio * 1000
    let q = 0, ultimo = ''
    const passo = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - p, 3)
      const txt = fmt(de + (ate - de) * e)
      if (txt !== ultimo) { el.textContent = txt; ultimo = txt }
      if (p < 1) q = requestAnimationFrame(passo)
    }
    q = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(q)
  }, [de, ate, inicio, dur, fmt])
  return <span ref={ref} className={className}>{fmt(de)}</span>
}
const fmtPct = (v: number) => `${Math.floor(v)}%`
const fmtFalta = (v: number) => brlCurto(Math.ceil(v))
const fmtBrl = (v: number) => brl(v)

function Explosao({ s, n = 64, cores = CORES, atraso = 0.18 }: { s: number; n?: number; cores?: string[]; atraso?: number }) {
  return (
    <span className="pointer-events-none absolute top-1/2 left-1/2" aria-hidden>
      {Array.from({ length: n }, (_, i) => {
        const ang = aleatorio(i, s) * Math.PI * 2, forca = 120 + aleatorio(i + 7, s) * 260
        const st = {
          background: cores[i % cores.length], width: 6 + (i % 3) * 3, height: 8 + (i % 4) * 3,
          borderRadius: i % 3 === 0 ? '50%' : '2px',
          '--dx': `${Math.cos(ang) * forca}px`, '--dy': `${Math.sin(ang) * forca - 80}px`,
          '--queda': `${260 + aleatorio(i + 3, s) * 320}px`, '--r': `${(aleatorio(i + 1, s) - 0.5) * 1080}deg`,
          animationDelay: `${atraso + (i % 6) * 0.015}s`, animationDuration: `${1.5 + aleatorio(i + 9, s) * 0.9}s`,
        } as CSSProperties
        return <i key={i} className="festa-confete absolute" style={st} />
      })}
    </span>
  )
}

function Brilhos({ s }: { s: number }) {
  return <>{Array.from({ length: 8 }, (_, i) => (
    <svg key={i} viewBox="0 0 20 20" className="festa-brilho absolute size-5" aria-hidden
      style={{ left: `${10 + aleatorio(i + 20, s) * 80}%`, top: `${aleatorio(i + 30, s) * 90}%`, animationDelay: `${0.3 + i * 0.12}s` }}>
      <path d="M10 0 L12.5 7.5 L20 10 L12.5 12.5 L10 20 L7.5 12.5 L0 10 L7.5 7.5 Z" fill={i % 2 ? '#b8f34a' : 'var(--tinta)'} />
    </svg>
  ))}</>
}

export function FestaHost() {
  const [festa, setFesta] = useState<(Festa & { n: number }) | null>(null)
  const [saindo, setSaindo] = useState(false)
  const timer = useRef(0)
  useEffect(() => {
    mostrar = (f) => {
      clearTimeout(timer.current)
      setSaindo(false); setFesta({ ...f, n: Date.now() })
      try { navigator.vibrate?.(f.meta ? [18, 40, 28, 300, 14, 30, 14, 30, 14] : [18, 40, 28]) } catch { /* sem vibração */ }
      timer.current = window.setTimeout(() => setSaindo(true), f.meta ? 6400 : f.dinheiro ? 4300 : 3200)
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
  const m = festa.meta
  const bateu = !!m && m.depois >= m.alvo && m.antes < m.alvo
  const titulo = festa.titulo

  return (
    <div key={festa.n} data-glass-skip="" role="status" aria-live="polite" onClick={() => setSaindo(true)}
      className={`festa fixed inset-0 z-[100] grid cursor-pointer place-items-center overflow-hidden ${saindo ? 'festa-sai' : ''}`}>
      <div className="festa-fundo absolute inset-0 bg-[var(--fundo)]" />
      {/* raios girando atrás */}
      <div className={`festa-raios pointer-events-none absolute top-1/2 left-1/2 size-[140vmax] ${bateu ? 'festa-raios-ouro' : ''}`} aria-hidden />

      {/* chuva de moedas (quando não tem porquinho) */}
      {festa.moedas && !m && Array.from({ length: 16 }, (_, i) => (
        <svg key={i} viewBox="0 0 40 40" className="festa-moeda pointer-events-none absolute -top-16" aria-hidden
          style={{ left: `${aleatorio(i + 40, s) * 96}%`, width: 26 + (i % 3) * 8, animationDelay: `${0.25 + aleatorio(i + 50, s) * 0.9}s`, animationDuration: `${1.4 + aleatorio(i + 60, s)}s` }}>
          <circle cx="20" cy="20" r="17" fill="#ffd166" stroke="#111113" strokeWidth="3" />
          <path d="M24 14 q-4 -3 -8 -1 q-4 2 0 5 l5 2.5 q4 3 0 5.5 q-4 2 -8 -1 M20 10 v20" fill="none" stroke="#111113" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      ))}

      <div className="relative grid justify-items-center gap-2 px-6 text-center text-tinta">
        {m ? <CenaPorquinho festa={festa} meta={m} s={s} bateu={bateu} /> : (
          <div className="relative grid size-[260px] place-items-center">
            {/* ondas */}
            {[0, 1, 2].map((i) => <span key={i} className="festa-onda absolute size-[150px] rounded-full border-[3px] border-[#b8f34a]" style={{ animationDelay: `${0.12 + i * 0.16}s` }} />)}
            {/* bola com o check desenhando */}
            <span className="festa-bola absolute grid size-[150px] place-items-center rounded-full bg-[#b8f34a] shadow-[0_20px_60px_-10px_rgba(184,243,74,.65)]">
              <svg viewBox="0 0 60 60" className="size-[76px]" fill="none" stroke="#111113" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
                <path className="festa-check" d="M15 31 L26 42 L46 19" pathLength={1} />
              </svg>
            </span>
            {/* gatinho surgindo de trás da bola; nas ações com dinheiro os óculos caem do céu */}
            <span className="festa-gato absolute -top-[86px]" style={{ '--cai': '1.15s' } as CSSProperties}>
              <Gato humor="olhando" oculosCaem={festa.dinheiro} item={festa.item} tamanho={festa.item ? 150 : 110} />
            </span>
            <Explosao s={s} />
            <Brilhos s={s} />
          </div>
        )}

        <h2 className="festa-titulo text-[30px] leading-tight font-extrabold tracking-[-0.04em] sm:text-[40px]">
          {titulo.split(' ').map((p, i) => <span key={i} className="inline-block" style={{ animationDelay: `${0.42 + i * 0.07}s` }}>{p}&nbsp;</span>)}
        </h2>
        {festa.valor != null && <ValorContando valor={festa.valor} />}
        {festa.sub && <p className="festa-sub max-w-[420px] text-[15px] text-tinta/60">{festa.sub}</p>}
        {m && <PainelMeta meta={m} inicio={inicioEnche(festa.valor)} />}
        <p className="festa-sub mt-3 text-xs text-tinta/35">toque para continuar</p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- porquinho da meta
const qtdMoedas = (valor = 0) => Math.max(3, Math.min(10, Math.round(valor / 250)))
const INICIO_MOEDAS = 1.75
const inicioEnche = (valor?: number) => INICIO_MOEDAS + qtdMoedas(valor) * 0.085

function CenaPorquinho({ festa, meta, s, bateu }: { festa: Festa; meta: Meta; s: number; bateu: boolean }) {
  const n = qtdMoedas(festa.valor)
  const cheio = meta.depois >= meta.alvo
  return (
    <div className="relative h-[240px] w-[min(340px,86vw)]">
      {[0, 1, 2].map((i) => <span key={i} className="festa-onda absolute top-[95px] left-[calc(50%-26px)] size-[150px] rounded-full border-[3px] border-[#b8f34a]" style={{ animationDelay: `${0.12 + i * 0.16}s` }} />)}
      {/* chão */}
      <span className="festa-sub absolute inset-x-2 bottom-[5px] h-[3px] rounded-full bg-tinta/15" style={{ animationDelay: '.1s' }} />
      {/* gato saindo do chão ao lado do porquinho, esperando os óculos */}
      <span className="absolute bottom-[6px] left-[calc(50%-170px)] block" style={{ clipPath: 'inset(-600px -200px 0 -200px)' }}>
        <span className="festa-gato block" style={{ '--cai': '.95s' } as CSSProperties}>
          <Gato humor="olhando" oculosCaem tamanho={104} className="-mb-[22px] block" />
        </span>
      </span>
      <span className="festa-bola absolute -bottom-[8px] left-[calc(50%-52px)] z-[1] block">
        <Porquinho de={meta.antes / meta.alvo} ate={meta.depois / meta.alvo} moedas={n} inicio={INICIO_MOEDAS} tamanho={214} cheio={cheio} />
      </span>
      {/* +R$ saindo da fenda */}
      {festa.valor != null && (
        <span className="meta-mais pointer-events-none absolute top-[66px] left-[calc(50%+18px)] z-[2] rounded-full bg-[#111113] px-3 py-1 text-[15px] font-extrabold whitespace-nowrap text-[#b8f34a] dark:bg-[#f4f4f6] dark:text-[#111113]"
          style={{ animationDelay: `${INICIO_MOEDAS + n * 0.17}s` }}>+ {brlCurto(festa.valor)}</span>
      )}
      {bateu && (
        <span className="meta-carimbo pointer-events-none absolute top-[40px] left-1/2 z-[3] -ml-[118px] w-[236px] rounded-[18px] border-[3px] border-[#111113] bg-[#b8f34a] py-2 text-center text-[30px] leading-none font-black tracking-[-0.04em] text-[#111113] shadow-[0_14px_40px_-10px_rgba(184,243,74,.9)]"
          style={{ animationDelay: `${inicioEnche(festa.valor) + 1.25}s` }}>META BATIDA!</span>
      )}
      <Explosao s={s} />
      {bateu && <Explosao s={s + 7} n={90} cores={OURO} atraso={inicioEnche(festa.valor) + 1.2} />}
      <Brilhos s={s} />
    </div>
  )
}

function PainelMeta({ meta, inicio }: { meta: Meta; inicio: number }) {
  const p0 = Math.min(1, meta.antes / meta.alvo), p1 = Math.min(1, meta.depois / meta.alvo)
  const jaTinha = meta.antes >= meta.alvo
  const [cheio, setCheio] = useState(jaTinha)
  useEffect(() => {
    if (jaTinha || meta.depois < meta.alvo) return
    const t = setTimeout(() => setCheio(true), (inicio + 1.5) * 1000)
    return () => clearTimeout(t)
  }, [jaTinha, meta.depois, meta.alvo, inicio])
  return (
    <div className="meta-pop mt-2 w-[min(360px,86vw)] rounded-[22px] border border-black/[.06] bg-white/80 p-4 text-left shadow-[0_18px_50px_-24px_rgba(0,0,0,.35)] dark:border-white/15 dark:bg-white/[.06]"
      style={{ animationDelay: '1.1s', '--p0': p0, '--p1': p1, '--enche': `${inicio}s` } as CSSProperties}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-semibold text-tinta/55">Meta FiriDev · {brlCurto(meta.alvo)}</span>
        <strong className="text-[22px] font-black tracking-[-0.04em] tabular-nums"><Conta de={p0 * 100} ate={(meta.depois / meta.alvo) * 100} inicio={inicio} fmt={fmtPct} /></strong>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-tinta/10">
        <span className="meta-barra block h-full w-full rounded-full bg-[#b8f34a]" />
      </div>
      <p className="mt-2 text-[14px] font-semibold">
        {cheio
          ? jaTinha
            ? <>Meta já batida! Já entrou <span className="text-[#5d8f12] dark:text-[#b8f34a]">{brlCurto(meta.depois)}</span>.</>
            : <>Meta batida! <span className="text-[#5d8f12] dark:text-[#b8f34a]">{brlCurto(meta.depois)}</span> no total. Bora pra próxima!</>
          : <>Faltam <Conta className="tabular-nums text-[#5d8f12] dark:text-[#b8f34a]" de={Math.max(0, meta.alvo - meta.antes)} ate={Math.max(0, meta.alvo - meta.depois)} inicio={inicio} fmt={fmtFalta} /> pra bater a meta</>}
      </p>
    </div>
  )
}

function ValorContando({ valor }: { valor: number }) {
  return (
    <strong className="festa-valor relative inline-block text-[44px] leading-none font-black tracking-[-0.05em] tabular-nums sm:text-[60px]">
      <Conta de={0} ate={valor} inicio={0.45} dur={1100} fmt={fmtBrl} />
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
    <div aria-hidden data-glass-skip="" className={`entrada fixed inset-0 z-[90] grid place-items-center overflow-hidden ${saindo ? 'entrada-sai' : ''}`} onClick={() => { setSaindo(true); setTimeout(fim, 500) }}>
      <span className="entrada-bola absolute size-[120px] rounded-full bg-[#b8f34a]" />
      <span className="entrada-bola2 absolute size-[120px] rounded-full bg-[#111113]" />
      <div className="entrada-conteudo relative grid justify-items-center gap-3 text-center text-[#f4f4f6]">
        <span className="entrada-gato"><Gato humor="olhando" item="foguete" tamanho={190} /></span>
        <strong className="text-[40px] leading-none font-black tracking-[-0.05em] sm:text-[64px]">
          {`${oi},`.split('').map((c, i) => <span key={i} className="entrada-letra inline-block" style={{ animationDelay: `${0.55 + i * 0.03}s` }}>{c === ' ' ? ' ' : c}</span>)}
          <br />
          {`${nome}!`.split('').map((c, i) => <span key={i} className="entrada-letra inline-block text-[#b8f34a]" style={{ animationDelay: `${0.8 + i * 0.04}s` }}>{c === ' ' ? ' ' : c}</span>)}
        </strong>
      </div>
    </div>
  )
}
