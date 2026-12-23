// Peças de interface do painel, em cima dos componentes Liquid Glass.
import { TrendingUp, TrendingDown, ArrowLeft, ChevronLeft, ChevronRight, Sun, Moon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent, type HTMLAttributes, type ReactNode } from 'react'
import type React from 'react'
import { GlassButton, type GlassButtonProps } from '@/components/liquid-glass'
import {
  GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { toast } from '@/components/liquid-glass/glass-toast'
import { ROTULOS } from '@/lib/fmt'
import { GatoNaBorda, type Humor, type Item } from '@/gato'
import { aplicarTema, temaAtual, type Tema } from '@/lib/tema'

// ---------------------------------------------------------------- avisos
export const avisar = (msg: string, tipo: 'ok' | 'erro' = 'ok') => (tipo === 'erro' ? toast.error(msg) : toast.success(msg))

// ---------------------------------------------------------------- fundo
export function Fundo() {
  return <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[var(--fundo)]" />
}

// ---------------------------------------------------------------- cartões
// Painel de vidro só em CSS. Sobre o fundo liso, o vidro WebGL não muda nada na tela, mas
// refaz uma "foto" da página a cada troca de tela ou rolagem, e é isso que travava.
const SOMBRA = 'shadow-[0_16px_36px_rgba(0,0,0,.08),0_26px_56px_rgba(0,0,0,.08)] dark:shadow-[0_16px_36px_rgba(0,0,0,.35)]'
export const VIDRO = `relative border border-black/[.04] bg-white dark:border-white/30 dark:bg-[#232325] ${SOMBRA}`
export function Vidro({ className = '', children, ...p }: { className?: string; children?: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return <div className={`${VIDRO} ${className}`} {...p}>{children}</div>
}
export function Cartao({ titulo, acao, children, className = '' }: { titulo?: ReactNode; acao?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <Vidro className={`min-w-0 rounded-[28px] p-5 text-tinta sm:p-6 ${className}`}>
      {(titulo || acao) && (
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          {titulo && <h2 className="mr-auto text-[17px] font-semibold tracking-tight">{titulo}</h2>}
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
function Contador({ valor }: { valor: ReactNode }) {
  const brlTxt = typeof valor === 'string' && /^-?\s*R\$/.test(valor.trim())
  const alvo = typeof valor === 'number' ? valor : brlTxt ? Number((valor as string).replace(/[^\d,-]/g, '').replace(',', '.')) : null
  const v = useConta(alvo != null && Number.isFinite(alvo) ? alvo : null)
  if (alvo == null || !Number.isFinite(alvo)) return <>{valor}</>
  return <>{brlTxt ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : Math.round(v).toLocaleString('pt-BR')}</>
}

// inclina o cartão em 3D seguindo o mouse
function inclinar(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return
  const el = e.currentTarget, r = el.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
  el.style.transform = `perspective(700px) rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 11).toFixed(2)}deg) translateY(-3px)`
}
const endireitar = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = '' }

export function Kpi({ rotulo, valor, extra, destaque, alerta }: { rotulo: ReactNode; valor: ReactNode; extra?: ReactNode; destaque?: boolean; alerta?: boolean }) {
  return (
    <div onPointerMove={inclinar} onPointerLeave={endireitar}
      className={`inclina grid min-w-0 content-start gap-1.5 rounded-[26px] p-4 sm:p-5 ${destaque ? `bg-tinta text-contra ${SOMBRA}` : `${VIDRO} text-tinta`}`}
    >
      <span className={`text-[13px] ${destaque ? 'text-contra/60' : 'text-tinta/60'}`}>{rotulo}</span>
      <strong className={`text-[22px] font-bold tracking-[-0.035em] sm:text-[27px] tabular-nums ${alerta ? 'text-red-600 dark:text-[#ff6b6b]' : ''} ${typeof valor === 'string' ? 'valor' : ''}`}><Contador valor={valor} /></strong>
      {extra && <small className={`text-xs ${destaque ? 'text-contra/60' : 'text-tinta/50'}`}>{extra}</small>}
    </div>
  )
}

export function Variacao({ atual, anterior, invertido }: { atual: number; anterior: number; invertido?: boolean }) {
  if (!anterior) return null
  const p = ((atual - anterior) / Math.abs(anterior)) * 100
  const bom = invertido ? p <= 0 : p >= 0
  return (
    <span>
      <b className={bom ? 'text-emerald-500' : 'text-red-500'}>{p >= 0 ? <TrendingUp className="inline size-3.5" /> : <TrendingDown className="inline size-3.5" />} {Math.abs(p).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</b> vs mês passado
    </span>
  )
}

// ---------------------------------------------------------------- botões
type Tom = 'claro' | 'principal' | 'verde' | 'perigo'
const TONS: Record<Tom, { material: 'clear' | 'tinted'; cls: string }> = {
  claro: { material: 'clear', cls: '' },
  principal: { material: 'tinted', cls: 'bg-tinta text-contra' },
  verde: { material: 'tinted', cls: 'bg-emerald-500 text-emerald-950' },
  perigo: { material: 'tinted', cls: 'bg-red-500 text-white' },
}
export function Botao({ tom = 'claro', className = '', size = 'md', ...p }: { tom?: Tom } & GlassButtonProps) {
  const t = TONS[tom]
  return <GlassButton material={t.material} size={size} className={`${t.cls} ${className}`} {...p} />
}
export function BotaoLink({ href, children, tom = 'claro', size = 'md', externo }: { href: string; children: ReactNode; tom?: Tom; size?: GlassButtonProps['size']; externo?: boolean }) {
  const t = TONS[tom]
  return (
    <GlassButton asChild material={t.material} size={size} className={t.cls}>
      <a href={href} {...(externo ? { target: '_blank', rel: 'noopener' } : {})}>{children}</a>
    </GlassButton>
  )
}
export function BotaoIcone({ rotulo, children, onClick, href }: { rotulo: string; children: ReactNode; onClick?: () => void; href?: string }) {
  const cls = 'inline-grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-tinta/12 bg-tinta/8 text-tinta transition hover:bg-tinta/15 active:scale-95'
  return href ? <a href={href} aria-label={rotulo} className={cls}>{children}</a>
    : <button type="button" aria-label={rotulo} onClick={onClick} className={cls}>{children}</button>
}

// ---------------------------------------------------------------- selos e estados
const SELO: Record<string, string> = {
  pago: 'bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 ring-emerald-400/25', ativo: 'bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 ring-emerald-400/25',
  pendente: 'bg-tinta/8 text-tinta/75 ring-tinta/12', atrasado: 'bg-red-400/15 text-red-600 dark:text-red-300 ring-red-400/30',
  cancelado: 'text-tinta/40 ring-tinta/10 line-through', encerrado: 'text-tinta/45 ring-tinta/10',
  pausado: 'bg-amber-400/15 text-amber-700 dark:text-amber-300 ring-amber-400/25', em_desenvolvimento: 'bg-amber-400/15 text-amber-700 dark:text-amber-300 ring-amber-400/25',
}
export function Selo({ v, mapa = ROTULOS.situacao }: { v: string; mapa?: Record<string, string> }) {
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ${SELO[v] || SELO.pendente}`}>{mapa[v] || v}</span>
}
export function Carregando() {
  return <div className="grid place-items-center py-10"><span aria-label="Carregando" className="size-6 animate-spin rounded-full border-2 border-tinta/15 border-t-tinta" /></div>
}
export function Vazio({ children, acao, gato = 'dormindo', item }: { children: ReactNode; acao?: ReactNode; gato?: Humor | false; item?: Item }) {
  return (
    <div className="grid justify-items-center gap-3 px-3 py-8 text-center text-tinta/50">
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
const CAMPO = 'w-full rounded-[14px] border border-tinta/10 bg-campo px-3.5 py-2.5 text-[15px] text-tinta shadow-[inset_0_1px_2px_rgba(0,0,0,.06)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,.4)] outline-none transition placeholder:text-tinta/30 hover:border-tinta/20 focus:border-tinta/45 focus:bg-tinta/[.02] dark:focus:bg-black/40 focus:ring-4 focus:ring-tinta/8'
export const classeCampo = CAMPO

export function Campos({ defs, valores = {} }: { defs: Campo[]; valores?: Record<string, unknown> }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {defs.map((c, i) => {
        if (c.h) return <h3 key={i} className="mt-2 text-xs font-semibold tracking-[.08em] text-tinta/45 uppercase sm:col-span-2">{c.h}</h3>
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
    <GlassDialog open={Boolean(janela)} onOpenChange={(o) => { if (!o) fechar() }}>
      <GlassDialogContent className={`${j?.estreita ? '!w-[min(29rem,calc(100%-1.5rem))]' : '!w-[min(40rem,calc(100%-1.5rem))]'} text-tinta`}>
        {j && (
          <form onSubmit={enviar} onChange={() => erro && setErro('')} noValidate className="grid gap-4">
            <GlassDialogTitle>{j.titulo}</GlassDialogTitle>
            {j.descricao && <GlassDialogDescription>{j.descricao}</GlassDialogDescription>}
            <div className="-mx-1 grid max-h-[min(calc(100dvh-14.5rem),560px)] gap-3 overflow-y-auto overscroll-contain px-1 py-1">{j.corpo}</div>
            <p role="alert" className="min-h-[1em] text-sm text-red-600 dark:text-red-400">{erro}</p>
            <GlassDialogFooter>
              <GlassDialogClose type="button">Cancelar</GlassDialogClose>
              <button type="submit" disabled={enviando}
                className="inline-flex h-12 cursor-pointer items-center justify-center rounded-full bg-tinta px-5 text-[15px] font-semibold text-contra transition hover:brightness-95 active:scale-[0.97] disabled:opacity-50">
                {enviando ? 'Salvando…' : j.textoBotao || 'Salvar'}
              </button>
            </GlassDialogFooter>
          </form>
        )}
      </GlassDialogContent>
    </GlassDialog>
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
    <GlassDialog alert open={Boolean(p)} onOpenChange={(o) => { if (!o) responder(false) }}>
      <GlassDialogContent className="text-tinta">
        {q && <>
          <GlassDialogTitle>{q.titulo}</GlassDialogTitle>
          <GlassDialogDescription>{q.msg}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => responder(false)}>Voltar</GlassDialogClose>
            <GlassDialogClose variant={q.perigo ? 'destructive' : 'solid'} onClick={() => responder(true)}>{q.botao}</GlassDialogClose>
          </GlassDialogFooter>
        </>}
      </GlassDialogContent>
    </GlassDialog>
  )
}

// ---------------------------------------------------------------- tabela responsiva
export const TH = 'px-3 py-2.5 text-left text-[11px] font-medium tracking-[.07em] whitespace-nowrap text-tinta/45 uppercase border-b border-tinta/10'
export const TD = 'px-3 py-3 align-middle border-b border-tinta/5 max-md:p-0 max-md:border-0'
// fundo opaco no hover: com transparência, o vidro dos botões lia o fundo como preto e ficava cinza
export const TR = 'transition-colors hover:bg-[#f8f8f9] dark:hover:bg-[#2a2a2c] max-md:grid max-md:grid-cols-[1fr_auto] max-md:gap-x-2.5 max-md:gap-y-1 max-md:border-b max-md:border-tinta/8 max-md:py-3.5 last:[&>td]:border-0'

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
export function Topo({ titulo, acoes, voltar }: { titulo: ReactNode; acoes?: ReactNode; voltar?: { href: string; texto: string } }) {
  return (
    <header className="mb-5 grid gap-2">
      {voltar && <a href={voltar.href} className="text-sm text-tinta/50 no-underline hover:text-tinta"><ArrowLeft className="inline size-4" /> {voltar.texto}</a>}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-[28px] font-extrabold tracking-[-0.045em] text-tinta sm:text-[36px]">{titulo}</h1>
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
      <strong className="min-w-[150px] text-center">{nome}</strong>
      <BotaoIcone rotulo="Próximo mês" onClick={() => mudar(1)}><ChevronRight className="size-[18px]" /></BotaoIcone>
    </div>
  )
}
export const Grade = ({ children, cols = 'kpis' }: { children: ReactNode; cols?: 'kpis' | '2' | 'dash' }) => (
  <div className={`cascata grid gap-4 ${cols === 'kpis' ? 'grid-cols-2 lg:grid-cols-4' : cols === '2' ? 'lg:grid-cols-2' : 'lg:grid-cols-[1.7fr_1fr]'}`}>{children}</div>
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
      className={`inline-grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-tinta/12 bg-tinta/8 text-tinta transition hover:bg-tinta/15 active:scale-95 ${className}`}>
      {tema === 'escuro' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  )
}
