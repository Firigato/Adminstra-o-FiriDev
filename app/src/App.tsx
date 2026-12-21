import { BadgeDollarSign, Plus, CalendarDays, Lightbulb, Eye, EyeOff, LayoutDashboard, SquareCheckBig, Users, CircleDollarSign, KeyRound, Wrench, ChartPie, LogOut, Menu } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { classeBotao, Entrada } from '@/controles'
import { GlassToaster } from '@/components/liquid-glass/glass-toast'
import { API } from '@/lib/api'
import { Botao, BotaoIcone, BotaoTema, Confirmacao, Vidro, Fundo, JanelaHost } from "@/ui"
import { Dashboard } from '@/pages/Dashboard'
import { Clientes, FichaCliente } from '@/pages/Clientes'
import { Cobrancas } from '@/pages/Cobrancas'
import { Acessos } from '@/pages/Acessos'
import { Manutencoes } from '@/pages/Manutencoes'
import { Custos } from '@/pages/Custos'
import { Tarefas } from '@/pages/Tarefas'
import { Venda } from '@/pages/Venda'
import { Ideias } from '@/pages/Ideias'
import { Agenda } from '@/pages/Agenda'
import { Gato, Logo, type Humor } from '@/gato'
import { BoasVindas, FestaHost } from '@/festa'

export type Socio = { user_id: string; nome: string }

const ROTAS = [
  { value: 'dashboard', label: 'Dashboard', ic: LayoutDashboard },
  { value: 'tarefas', label: 'Tarefas', ic: SquareCheckBig },
  { value: 'clientes', label: 'Clientes', ic: Users },
  { value: 'cobrancas', label: 'Cobranças', ic: CircleDollarSign },
  { value: 'acessos', label: 'Acessos', ic: KeyRound },
  { value: 'manutencoes', label: 'Manutenções', ic: Wrench },
  { value: 'custos', label: 'Custos e lucro', ic: ChartPie },
  { value: 'ideias', label: 'Ideias', ic: Lightbulb },
  { value: 'agenda', label: 'Agenda', ic: CalendarDays },
] as const
type Rota = (typeof ROTAS)[number]['value'] | 'venda'

function lerHash() {
  const [nome, id] = location.hash.replace(/^#\/?/, '').split('/')
  return { nome: (nome === 'venda' || ROTAS.some((r) => r.value === nome) ? nome : 'dashboard') as Rota, id }
}

export default function App() {
  const [socio, setSocio] = useState<Socio | null | undefined>(undefined)
  const [erroLogin, setErroLogin] = useState('')
  const [boasVindas, setBoasVindas] = useState('')
  const fimBoasVindas = useCallback(() => setBoasVindas(''), [])

  useEffect(() => {
    API.quemSouEu().then((r: any) => { setSocio(r.data); if (r.error) setErroLogin(r.error.message) })
  }, [])

  return (
    <>
      <Fundo />
      {API.demo && (
        <div className="border-b border-tinta/10 bg-sup px-3 py-1.5 text-center text-[13px] text-tinta/65">
          Modo prévia: dados de exemplo, nada é salvo no Supabase.
        </div>
      )}
      {socio === undefined ? null : socio ? <Painel socio={socio} sair={async () => { await API.logout(); setSocio(null) }} />
        : <Login erroInicial={erroLogin} entrar={(s) => { setBoasVindas(s.nome); setSocio(s) }} />}
      {boasVindas && <BoasVindas nome={boasVindas} fim={fimBoasVindas} />}
      <FestaHost />
      <GlassToaster labels={{ less: 'Mostrar menos', clear: 'Limpar' }} side="bottom" align="center" />
      <Confirmacao />
      <JanelaHost />
    </>
  )
}

function Login({ entrar, erroInicial }: { entrar: (s: Socio) => void; erroInicial: string }) {
  const [erro, setErro] = useState(erroInicial)
  const [enviando, setEnviando] = useState(false)
  const [verSenha, setVerSenha] = useState(false)
  const [foco, setFoco] = useState<'' | 'email' | 'senha'>('')
  const [reacao, setReacao] = useState<Humor | null>(null)
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setEnviando(true); setErro('')
    const r = await API.login(String(f.get('email') || '').trim(), String(f.get('senha') || ''))
    setEnviando(false)
    if (r.error || !r.data) {
      setErro(r.error?.message || 'Não foi possível entrar.')
      setReacao('triste'); setTimeout(() => setReacao(null), 1400)
      return
    }
    setReacao('feliz')
    setTimeout(() => entrar(r.data), 520)
  }
  // senha à mostra: o gato cobre os olhos com as patinhas (mesmo com o foco no botão do olhinho)
  const humor: Humor = reacao || (verSenha ? 'espiando' : foco === 'senha' ? 'tampando' : foco === 'email' ? 'digitando' : 'olhando')
  return (
    <main className="relative grid min-h-dvh items-center justify-items-center gap-x-10 gap-y-6 overflow-hidden px-5 py-10 text-[#f4f4f6] lg:grid-cols-[1.25fr_1fr] lg:px-[6vw]">
      {/* cena do login: sempre escura, nos dois temas */}
      <div aria-hidden className="login-cena absolute inset-0" />
      <BotaoTema className="absolute top-4 right-4 z-10 !bg-[#1d1d1f] !text-white" />
      <div className="relative lg:justify-self-start">
        <strong className="marca-login block text-[clamp(64px,13vw,190px)]">FiriDev</strong>
        <svg viewBox="0 0 400 74" aria-hidden className="mt-1 block w-[96%]" fill="none" stroke="currentColor" strokeWidth="11" strokeLinejoin="bevel">
          <path className="risca" pathLength={1} d="M6 12 L392 7 L20 41 L330 59" />
        </svg>
      </div>
      <div className="cascata relative grid w-full max-w-[400px] grid-cols-[minmax(0,1fr)] justify-items-center">
        <Gato humor={humor} tamanho={160} className="relative z-0 -mb-[12px]" rotulo="Gatinho da FiriDev" />
        <Vidro className="relative z-10 w-full rounded-[24px] p-7 text-tinta sm:p-8">
          <form onSubmit={enviar} className="grid grid-cols-[minmax(0,1fr)] gap-4"
            onFocus={(e) => { const n = (e.target as unknown as HTMLInputElement).name; setFoco(n === 'senha' ? 'senha' : n === 'email' ? 'email' : '') }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFoco('') }}>
            <h1 className="titulo mb-1 text-[28px] leading-tight">Login<span className="text-neon-tx">_</span></h1>
            <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 text-[13px] text-tinta/65">E-mail
              <Entrada name="email" type="email" autoComplete="username" required />
            </label>
            <label className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 text-[13px] text-tinta/65">Senha
              <Entrada name="senha" type={verSenha ? 'text' : 'password'} autoComplete="current-password" required
                fim={<button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setVerSenha((v) => !v)}
                  aria-label={verSenha ? 'Esconder senha' : 'Mostrar senha'} aria-pressed={verSenha}
                  className="-mr-1 grid size-9 cursor-pointer place-items-center rounded-full text-tinta/55 transition hover:bg-tinta/8 hover:text-tinta active:scale-90">
                  {verSenha ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                </button>} />
            </label>
            <p role="alert" className="min-h-[1em] text-sm text-alerta">{erro}</p>
            <Botao tom="principal" size="lg" type="submit" disabled={enviando} className="w-full justify-center">{enviando ? 'Entrando…' : 'Entrar'}</Botao>
          </form>
        </Vidro>
      </div>
    </main>
  )
}

function Painel({ socio, sair }: { socio: Socio; sair: () => void }) {
  const [rota, setRota] = useState(lerHash)
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    const f = () => { setRota(lerHash()); setMenu(false); window.scrollTo({ top: 0 }) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])

  const tela = {
    dashboard: <Dashboard />,
    clientes: rota.id ? <FichaCliente id={rota.id} key={rota.id} /> : <Clientes />,
    tarefas: <Tarefas />,
    cobrancas: <Cobrancas />,
    acessos: <Acessos />,
    manutencoes: <Manutencoes />,
    custos: <Custos />,
    venda: <Venda />,
    ideias: <Ideias />,
    agenda: <Agenda />,
  }[rota.nome]

  const indice = ROTAS.findIndex((r) => r.value === rota.nome)
  const lateral = (
    <div className="flex h-full flex-col gap-6 overflow-y-auto border-r border-tinta/10 bg-[var(--fundo)] px-4 py-6 text-tinta">
      <a href="#/dashboard" className="titulo flex items-center gap-2.5 px-2 text-[21px]"><Logo tamanho={36} /><span>FiriDev<span className="text-neon-tx">_</span></span></a>
      <a href="#/venda" aria-current={rota.nome === 'venda' ? 'page' : undefined} className={`${classeBotao('principal', 'lg')} w-full`}><BadgeDollarSign />Nova venda</a>
      <nav aria-label="Menu" className="relative grid">
        {/* a marca desliza até a tela aberta */}
        <span aria-hidden className="menu-marca absolute inset-x-0 top-0 h-11 rounded-[14px] bg-tinta/[.08]" style={{ transform: `translateY(${Math.max(0, indice) * 44}px)`, opacity: indice < 0 ? 0 : 1 }}>
          <i className="absolute top-1/2 right-3.5 size-1.5 -translate-y-1/2 rounded-full bg-neon-tx" />
        </span>
        {ROTAS.map((r) => {
          const ativa = r.value === rota.nome
          return (
            <a key={r.value} href={`#/${r.value}`} aria-current={ativa ? 'page' : undefined} onClick={() => setMenu(false)}
              className={`menu-item relative flex h-11 items-center gap-3 rounded-[14px] px-3.5 text-[15px] font-medium outline-none transition-colors focus-visible:outline-2 focus-visible:outline-tinta ${ativa ? 'text-tinta' : 'text-tinta/60 hover:text-tinta'}`}>
              <r.ic className="size-[18px] shrink-0" />{r.label}
            </a>
          )
        })}
      </nav>
      <div className="mt-auto flex items-center gap-2.5 border-t border-tinta/10 px-1 pt-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-tinta/10 text-[14px] font-semibold">{socio.nome.slice(0, 1).toUpperCase()}</span>
        <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{socio.nome}</span>
        <BotaoTema />
        <BotaoIcone rotulo="Sair" onClick={sair}><LogOut className="size-[17px]" /></BotaoIcone>
      </div>
    </div>
  )

  return (
    <div className="grid min-h-dvh md:grid-cols-[256px_1fr]">
      <aside className="sticky top-0 hidden h-dvh md:block">{lateral}</aside>
      {menu && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button aria-label="Fechar menu" className="absolute inset-0 animate-[aparece-so_.2s_ease-out] bg-black/60" onClick={() => setMenu(false)} />
          <aside className="gaveta relative h-full w-[280px]">{lateral}</aside>
        </div>
      )}
      <div className="mx-auto w-full max-w-[1360px] min-w-0 px-4 pt-4 pb-28 sm:px-7 sm:pt-8 md:pb-14">
        <div className="mb-5 flex items-center justify-between md:hidden">
          <a href="#/dashboard" className="titulo flex items-center gap-2 text-[19px] text-tinta"><Logo tamanho={32} /><span>FiriDev<span className="text-neon-tx">_</span></span></a>
          <BotaoTema />
        </div>
        <span aria-hidden data-glass-skip="" key={'b' + rota.nome + (rota.id || '')} className="barra-rota pointer-events-none fixed top-0 left-0 z-50 h-[2px] w-full bg-neon-tx" />
        <div className="cascata" key={rota.nome + (rota.id || '')}>{tela}</div>
      </div>
      {/* celular: barra de baixo, como em app de banco */}
      <nav aria-label="Atalhos" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t border-tinta/10 bg-[var(--fundo)] px-2 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] text-tinta md:hidden">
        {ATALHOS.slice(0, 2).map((v) => <Atalho key={v} v={v} ativa={rota.nome === v} />)}
        <a href="#/venda" aria-label="Nova venda" className="botao mx-auto grid size-12 place-items-center rounded-full bg-tinta text-contra"><Plus className="size-6" /></a>
        {ATALHOS.slice(2).map((v) => <Atalho key={v} v={v} ativa={rota.nome === v} />)}
        <button type="button" onClick={() => setMenu(true)} className={CLS_ATALHO + ' text-tinta/60'}><Menu className="size-[21px]" />Menu</button>
      </nav>
    </div>
  )
}

const ATALHOS = ['dashboard', 'tarefas', 'cobrancas'] as const
const CLS_ATALHO = 'grid h-12 cursor-pointer content-center justify-items-center gap-1 text-[11px] font-medium transition-[color,scale] duration-200 active:scale-90'
function Atalho({ v, ativa }: { v: (typeof ATALHOS)[number]; ativa: boolean }) {
  const r = ROTAS.find((x) => x.value === v)!
  return <a href={`#/${v}`} aria-current={ativa ? 'page' : undefined} className={`${CLS_ATALHO} ${ativa ? 'text-tinta' : 'text-tinta/60'}`}><r.ic className="size-[21px]" />{r.label}</a>
}
