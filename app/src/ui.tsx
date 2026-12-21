// Peças de interface do painel, em cima dos controles lisos (controles.tsx).
import { Figurinha, type NomeFigurinha } from '@/figurinhas'
import { Check, CircleAlert, TrendingUp, TrendingDown, ArrowLeft, ChevronLeft, ChevronRight, Sun, Moon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent, type HTMLAttributes, type ReactNode } from 'react'
import type React from 'react'
import { Botao, Dialogo, DialogoAcoes, DialogoConteudo, DialogoFechar, DialogoTexto, DialogoTitulo } from '@/controles'
import { ROTULOS } from '@/lib/fmt'
import { GatoNaBorda, type Humor, type Item } from '@/gato'
import { aplicarTema, temaAtual, type Tema } from '@/lib/tema'

// ---------------------------------------------------------------- avisos

// ---------------------------------------------------------------- avisos (canto de baixo)
type Aviso = { id: number; msg: string; tipo: 'ok' | 'erro' }
let mostrarAviso: (a: Aviso) => void = () => {}
let nAviso = 0
export const avisar = (msg: string, tipo: 'ok' | 'erro' = 'ok') => mostrarAviso({ id: ++nAviso, msg, tipo })
export function AvisosHost() {
  const [lista, setLista] = useState<Aviso[]>([])
  useEffect(() => {
    mostrarAviso = (a) => {
      setLista((l) => [...l, a].slice(-3))
      setTimeout(() => setLista((l) => l.filter((x) => x.id !== a.id)), a.tipo === 'erro' ? 6000 : 3500)
    }
    return () => { mostrarAviso = () => {} }
  }, [])
  return (
    <div data-glass-skip="" className="pointer-events-none fixed inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-[120] grid justify-items-center gap-2 px-4 max-lg:bottom-[calc(5.5rem+env(safe-area-inset-bottom))]">
      {lista.map((a) => (
        <button key={a.id} type="button" role={a.tipo === 'erro' ? 'alert' : 'status'} onClick={() => setLista((l) => l.filter((x) => x.id !== a.id))}
          className="aviso pointer-events-auto flex max-w-[min(26rem,100%)] cursor-pointer items-center gap-2.5 rounded-[18px] border-0 bg-tinta px-4 py-3 text-left text-[14px] font-semibold text-contra">
          {a.tipo === 'erro' ? <CircleAlert className="size-[18px] shrink-0" /> : <span className="grid size-[20px] shrink-0 place-items-center rounded-full bg-neon text-[#0a0a0b]"><Check className="size-3" strokeWidth={4} /></span>}
          {a.msg}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- fundo
export function Fundo() {
  return <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 papel" />
}

// ---------------------------------------------------------------- cartões
// Superfície lisa: um tom acima do fundo e uma linha fina. Sem sombra e sem vidro WebGL (travava).
export const VIDRO = 'relative border border-tinta/10 bg-sup'
export function Vidro({ className = '', children, ...p }: { className?: string; children?: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return <div className={`${VIDRO} ${className}`} {...p}>{children}</div>
}
export function Cartao({ titulo, acao, children, className = '' }: { titulo?: ReactNode; acao?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <Vidro className={`min-w-0 rounded-[20px] p-5 text-tinta sm:p-6 ${className}`}>
      {(titulo || acao) && (
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          {titulo && <h2 className="titulo mr-auto text-[16px]">{titulo}</h2>}
          {acao}
        </div>
      )}
      {children}
    </Vidro>
  )
}

// Número que "conta" até o valor ao aparecer ou mudar (R$ ou inteiro); o resto passa direto.
function useConta(alvo: number | null, ms = 900) {
  const [v, setV] = useState(alvo ?? 0)
  const de = useRef(0)
  useEffect(() => {
    if (alvo == null) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(alvo); de.current = alvo; return }
    const ini = performance.now(), a = de.current
    let q = 0
    const passo = (t: number) => {
      const p = Math.min(1, (t - ini) / ms), e = 1 - Math.pow(1 - p, 4)
      setV(a + (alvo - a) * e)
      if (p < 1) q = requestAnimationFrame(passo); else de.current = alvo
    }
    q = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(q)
  }, [alvo, ms])
  return v
}
export function Contador({ valor }: { valor: ReactNode }) {
  const brlTxt = typeof valor === 'string' && /^-?\s*R\$/.test(valor.trim())
  const alvo = typeof valor === 'number' ? valor : brlTxt ? Number((valor as string).replace(/[^\d,-]/g, '').replace(',', '.')) : null
  const v = useConta(alvo != null && Number.isFinite(alvo) ? alvo : null)
  if (alvo == null || !Number.isFinite(alvo)) return <>{valor}</>
  return <>{brlTxt ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : Math.round(v).toLocaleString('pt-BR')}</>
}

export function Kpi({ rotulo, valor, extra, destaque, alerta }: { rotulo: ReactNode; valor: ReactNode; extra?: ReactNode; destaque?: boolean; alerta?: boolean }) {
  return (
    <div className={`levanta grid min-w-0 content-start gap-2 rounded-[20px] p-4 sm:p-5 ${destaque ? 'border border-transparent bg-tinta text-contra' : `${VIDRO} text-tinta hover:border-tinta/25`}`}>
      <span className={`text-[13px] font-medium ${destaque ? 'text-contra/70' : 'text-tinta/60'}`}>{rotulo}</span>
      <strong className={`numero text-[19px] leading-tight sm:text-[25px] ${alerta ? 'text-alerta' : ''}`}><Contador valor={valor} /></strong>
      {extra && <small className={`text-[12px] ${destaque ? 'text-contra/70' : 'text-tinta/55'}`}>{extra}</small>}
    </div>
  )
}

export function Variacao({ atual, anterior, invertido }: { atual: number; anterior: number; invertido?: boolean }) {
  if (!anterior) return null
  const p = ((atual - anterior) / Math.abs(anterior)) * 100
  const bom = invertido ? p <= 0 : p >= 0
  return (
    <span>
      <b className={bom ? 'text-[inherit]' : 'text-alerta'}>{p >= 0 ? <TrendingUp className="inline size-3.5" /> : <TrendingDown className="inline size-3.5" />} {Math.abs(p).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</b> vs mês passado
    </span>
  )
}

// ---------------------------------------------------------------- botões
export { Botao, BotaoLink } from '@/controles'
export function BotaoIcone({ rotulo, children, onClick, href }: { rotulo: string; children: ReactNode; onClick?: () => void; href?: string }) {
  const cls = 'inline-grid size-9 shrink-0 cursor-pointer place-items-center botao rounded-full bg-btn text-tinta hover:bg-btn-h'
  return href ? <a href={href} aria-label={rotulo} className={cls}>{children}</a>
    : <button type="button" aria-label={rotulo} onClick={onClick} className={cls}>{children}</button>
}

// ---------------------------------------------------------------- selos e estados
const SELO: Record<string, string> = {
  pago: 'bg-neon/12 text-neon-tx ring-neon-tx/30', ativo: 'bg-neon/12 text-neon-tx ring-neon-tx/30',
  pendente: 'text-tinta/80 ring-tinta/20', atrasado: 'bg-alerta/12 text-alerta ring-alerta/30',
  cancelado: 'text-tinta/55 ring-tinta/10 line-through', encerrado: 'text-tinta/55 ring-tinta/10',
  pausado: 'bg-tinta/8 text-tinta/80 ring-tinta/15', em_desenvolvimento: 'bg-tinta/8 text-tinta/80 ring-tinta/15',
}
export function Selo({ v, mapa = ROTULOS.situacao }: { v: string; mapa?: Record<string, string> }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ${SELO[v] || SELO.pendente}`}>{mapa[v] || v}</span>
}
export function Carregando() {
  return <div className="grid place-items-center py-10"><span aria-label="Carregando" className="size-6 animate-spin rounded-full border-2 border-tinta/15 border-t-tinta" /></div>
}
export function Vazio({ children, acao, gato = 'dormindo', item }: { children: ReactNode; acao?: ReactNode; gato?: Humor | false; item?: Item }) {
  return (
    <div className="grid justify-items-center gap-3 px-3 py-8 text-center text-tinta/55">
      {gato && <GatoNaBorda humor={gato} item={item} tamanho={item ? 130 : 96} />}
      <p>{children}</p>{acao}
    </div>
  )
}
export function Falha({ erro, tentar }: { erro: { message: string }; tentar?: () => void }) {
  return <Vazio gato="triste" acao={tentar && <Botao size="sm" onClick={tentar}>Tentar de novo</Botao>}>{erro.message}</Vazio>
}

// ---------------------------------------------------------------- dados assíncronos
export function useDados<T>(fn: () => Promise<{ data: T; error: { message: string } | null }>, deps: unknown[]) {
  const [estado, set] = useState<{ data: T | null; error: { message: string } | null; carregando: boolean }>({ data: null, error: null, carregando: true })
  const [n, setN] = useState(0)
  useEffect(() => {
    let vivo = true
    set((s) => ({ ...s, carregando: true }))
    fn().then((r) => vivo && set({ data: r.data, error: r.error, carregando: false }))
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n])
  return { ...estado, recarregar: useCallback(() => setN((x) => x + 1), []) }
}

// ---------------------------------------------------------------- formulários
export type Campo = {
  n?: string; l?: string; t?: 'text' | 'email' | 'tel' | 'url' | 'date' | 'number' | 'password' | 'select' | 'textarea' | 'checkbox'
  op?: [string, string][]; req?: boolean; cheio?: boolean; h?: string; ph?: string; padrao?: unknown; min?: number; max?: number; step?: string
}
const CAMPO = 'w-full rounded-[14px] border border-tinta/12 bg-campo px-3.5 py-2.5 text-[15px] text-tinta outline-none transition-colors placeholder:text-tinta/30 hover:border-tinta/25 focus:border-tinta/60'
export const classeCampo = CAMPO

export function Campos({ defs, valores = {} }: { defs: Campo[]; valores?: Record<string, unknown> }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {defs.map((c, i) => {
        if (c.h) return <h3 key={i} className="mt-2 text-xs font-mono text-tinta/55 sm:col-span-2">{c.h}</h3>
        const v = valores[c.n!] ?? c.padrao ?? ''
        const span = c.cheio ? 'sm:col-span-2' : ''
        if (c.t === 'checkbox') {
          return (
            <label key={c.n} className={`flex items-center gap-2.5 text-sm text-tinta ${span}`}>
              <input type="checkbox" name={c.n} defaultChecked={v === true || (v === '' && Boolean(c.padrao))} className="size-[18px] accent-[var(--tinta)]" /> {c.l}
            </label>
          )
        }
        let input: ReactNode
        if (c.t === 'select') {
          input = <select name={c.n} required={c.req} defaultValue={String(v)} className={CAMPO}>{c.op!.map(([o, r]) => <option key={o} value={o} className="bg-contra">{r}</option>)}</select>
        } else if (c.t === 'textarea') {
          input = <textarea name={c.n} defaultValue={String(v)} className={`${CAMPO} min-h-20`} />
        } else {
          input = (
            <input name={c.n} type={c.t || 'text'} required={c.req} defaultValue={String(v)} placeholder={c.ph}
              step={c.t === 'number' ? c.step || 'any' : undefined} min={c.min} max={c.max}
              autoComplete={c.t === 'password' ? 'new-password' : undefined} className={`${CAMPO}`} />
          )
        }
        return <label key={c.n} className={`grid gap-1.5 text-[13px] font-medium text-tinta/65 ${span}`}>{c.l}{c.req ? ' *' : ''}{input}</label>
      })}
    </div>
  )
}
export function lerForm(form: HTMLFormElement, defs: Campo[]) {
  const o: Record<string, any> = {}
  for (const c of defs) {
    if (!c.n) continue
    const el = form.elements.namedItem(c.n) as HTMLInputElement | null
    if (!el) continue
    if (c.t === 'checkbox') o[c.n] = el.checked
    else if (c.t === 'number') o[c.n] = el.value === '' ? null : Number(el.value)
    else o[c.n] = el.value.trim() === '' ? null : el.value.trim()
  }
  return o
}

// ---------------------------------------------------------------- janela (modal)
export type Janela = { titulo: string; descricao?: ReactNode; corpo: ReactNode; textoBotao?: string; estreita?: boolean; aoEnviar: (form: HTMLFormElement) => Promise<string | void> }
export function JanelaForm({ janela, fechar }: { janela: Janela | null; fechar: () => void }) {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const ultima = useRef(janela)
  if (janela) ultima.current = janela
  const j = janela || ultima.current
  useEffect(() => { if (janela) setErro('') }, [janela])
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    if (!form.reportValidity() || !j) return
    setEnviando(true)
    // se der erro inesperado, o botão não pode ficar preso em "Salvando…"
    const r = await j.aoEnviar(form).catch(() => 'Não deu para salvar. Confira a internet e tente de novo.')
    setEnviando(false)
    if (typeof r === 'string') setErro(r)
    else fechar()
  }
  return (
    <Dialogo open={Boolean(janela)} onOpenChange={(o) => { if (!o) fechar() }}>
      <DialogoConteudo className={j?.estreita ? 'w-[min(29rem,calc(100%-1.5rem))]' : 'w-[min(40rem,calc(100%-1.5rem))]'}>
        {j && (
          <form onSubmit={enviar} onChange={() => erro && setErro('')} noValidate className="grid gap-4">
            <DialogoTitulo>{j.titulo}</DialogoTitulo>
            {j.descricao && <DialogoTexto>{j.descricao}</DialogoTexto>}
            <div className="-mx-1 grid max-h-[min(calc(100dvh-14.5rem),560px)] gap-3 overflow-y-auto overscroll-contain px-1 py-1">{j.corpo}</div>
            <p role="alert" className="min-h-[1em] text-sm text-alerta">{erro}</p>
            <DialogoAcoes>
              <DialogoFechar type="button">Cancelar</DialogoFechar>
              <Botao tom="principal" size="lg" type="submit" disabled={enviando}>{enviando ? 'Salvando…' : j.textoBotao || 'Salvar'}</Botao>
            </DialogoAcoes>
          </form>
        )}
      </DialogoConteudo>
    </Dialogo>
  )
}

// ---------------------------------------------------------------- confirmação
type Pergunta = { titulo: string; msg: string; botao: string; perigo: boolean; responder: (sim: boolean) => void }
let abrirPergunta: (p: Pergunta | null) => void = () => {}
export function confirmar(titulo: string, msg: string, botao = 'Confirmar', perigo = true) {
  return new Promise<boolean>((responder) => abrirPergunta({ titulo, msg, botao, perigo, responder }))
}
export function Confirmacao() {
  const [p, setP] = useState<Pergunta | null>(null)
  const ultima = useRef(p)
  if (p) ultima.current = p
  const q = p || ultima.current
  useEffect(() => { abrirPergunta = setP }, [])
  const responder = (sim: boolean) => { p?.responder(sim); setP(null) }
  return (
    <Dialogo alerta open={Boolean(p)} onOpenChange={(o) => { if (!o) responder(false) }}>
      <DialogoConteudo className="w-[min(24rem,calc(100%-2rem))]">
        {q && <>
          <DialogoTitulo>{q.titulo}</DialogoTitulo>
          <DialogoTexto>{q.msg}</DialogoTexto>
          <DialogoAcoes>
            <DialogoFechar onClick={() => responder(false)}>Voltar</DialogoFechar>
            <DialogoFechar tom={q.perigo ? 'perigo' : 'principal'} onClick={() => responder(true)}>{q.botao}</DialogoFechar>
          </DialogoAcoes>
        </>}
      </DialogoConteudo>
    </Dialogo>
  )
}

// ---------------------------------------------------------------- tabela responsiva
export const TH = 'px-3 py-2.5 text-left text-[11px] whitespace-nowrap font-mono text-tinta/55 border-b border-tinta/10'
export const TD = 'px-3 py-3 align-middle border-b border-tinta/5 max-md:p-0 max-md:border-0'
export const TR = 'transition-colors hover:bg-tinta/[.04] max-md:grid max-md:grid-cols-[1fr_auto] max-md:gap-x-2.5 max-md:gap-y-1 max-md:border-b max-md:border-tinta/8 max-md:py-3.5 last:[&>td]:border-0'

// ---------------------------------------------------------------- janela global
let mostrarJanela: (j: Janela | null) => void = () => {}
export const abrirJanela = (j: Janela) => mostrarJanela(j)
export const fecharJanela = () => mostrarJanela(null)
export function JanelaHost() {
  const [j, setJ] = useState<Janela | null>(null)
  useEffect(() => { mostrarJanela = setJ }, [])
  return <JanelaForm janela={j} fechar={() => setJ(null)} />
}

// ---------------------------------------------------------------- topo da página
export function Topo({ titulo, acoes, voltar, figura }: { titulo: ReactNode; figura?: NomeFigurinha; acoes?: ReactNode; voltar?: { href: string; texto: string } }) {
  return (
    <header className="solto mb-5 grid gap-2">
      {voltar && <a href={voltar.href} className="text-sm text-tinta/55 no-underline hover:text-tinta"><ArrowLeft className="inline size-4" /> {voltar.texto}</a>}
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto flex items-center gap-3">
          <h1 className="titulo text-[26px] leading-tight text-tinta sm:text-[32px]">{titulo}</h1>
          {figura && <Figurinha nome={figura} className="-my-2 w-14 shrink-0 text-tinta sm:-my-3 sm:w-[72px]" />}
        </div>
        {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
      </div>
    </header>
  )
}

export function NavMes({ ym, mudar }: { ym: string; mudar: (n: number) => void }) {
  const nome = (() => { const m = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro']; return `${m[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}` })()
  return (
    <div className="flex items-center gap-2 text-tinta">
      <BotaoIcone rotulo="Mês anterior" onClick={() => mudar(-1)}><ChevronLeft className="size-[18px]" /></BotaoIcone>
      <strong key={ym} className="min-w-[150px] animate-[aparece_.3s_ease-out] text-center font-semibold solto">{nome}</strong>
      <BotaoIcone rotulo="Próximo mês" onClick={() => mudar(1)}><ChevronRight className="size-[18px]" /></BotaoIcone>
    </div>
  )
}
export const Grade = ({ children, cols = 'kpis' }: { children: ReactNode; cols?: 'kpis' | '3' | '2' | 'dash' }) => (
  <div className={`cascata grid gap-4 ${cols === 'kpis' ? 'grid-cols-2 lg:grid-cols-4' : cols === '3' ? 'grid-cols-2 lg:grid-cols-3 max-lg:[&>:last-child]:col-span-2' : cols === '2' ? 'lg:grid-cols-2' : 'lg:grid-cols-[1.7fr_1fr]'}`}>{children}</div>
)

// ---------------------------------------------------------------- tema claro/escuro
export function BotaoTema({ className = '' }: { className?: string }) {
  const [tema, setTema] = useState<Tema>(temaAtual)
  useEffect(() => {
    const ouvir = () => setTema(temaAtual())
    window.addEventListener('firidev-tema', ouvir)
    return () => window.removeEventListener('firidev-tema', ouvir)
  }, [])
  const trocar = (e: React.MouseEvent) => {
    const novo = tema === 'escuro' ? 'claro' : 'escuro'
    const doc = document as Document & { startViewTransition?: (f: () => void) => unknown }
    if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return aplicarTema(novo, true)
    const r = e.currentTarget.getBoundingClientRect()
    document.documentElement.style.setProperty('--vt-x', `${r.left + r.width / 2}px`)
    document.documentElement.style.setProperty('--vt-y', `${r.top + r.height / 2}px`)
    doc.startViewTransition(() => aplicarTema(novo, true))
  }
  const rotulo = tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'
  return (
    <button type="button" onClick={trocar} aria-label={rotulo} title={rotulo}
      className={`inline-grid size-9 shrink-0 cursor-pointer place-items-center botao rounded-full bg-btn text-tinta hover:bg-btn-h ${className}`}>
      {tema === 'escuro' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  )
}
