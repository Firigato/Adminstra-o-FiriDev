import { LayoutDashboard, SquareCheckBig, Users, CircleDollarSign, KeyRound, Wrench, ChartPie, LogOut, Menu } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { GlassTabs } from '@/components/liquid-glass'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassToaster } from '@/components/liquid-glass/glass-toast'
import { API } from '@/lib/api'
import { Botao, BotaoTema, Confirmacao, Vidro, Fundo, JanelaHost } from "@/ui"
import { Dashboard } from '@/pages/Dashboard'
import { Clientes, FichaCliente } from '@/pages/Clientes'
import { Cobrancas } from '@/pages/Cobrancas'
import { Acessos } from '@/pages/Acessos'
import { Manutencoes } from '@/pages/Manutencoes'
import { Custos } from '@/pages/Custos'
import { Tarefas } from '@/pages/Tarefas'

export type Socio = { user_id: string; nome: string }

const ROTAS = [
  { value: 'dashboard', label: 'Dashboard', ic: LayoutDashboard },
  { value: 'tarefas', label: 'Tarefas', ic: SquareCheckBig },
  { value: 'clientes', label: 'Clientes', ic: Users },
  { value: 'cobrancas', label: 'Cobranças', ic: CircleDollarSign },
  { value: 'acessos', label: 'Acessos', ic: KeyRound },
  { value: 'manutencoes', label: 'Manutenções', ic: Wrench },
  { value: 'custos', label: 'Custos e lucro', ic: ChartPie },
] as const
type Rota = (typeof ROTAS)[number]['value']

function lerHash() {
  const [nome, id] = location.hash.replace(/^#\/?/, '').split('/')
  return { nome: (ROTAS.some((r) => r.value === nome) ? nome : 'dashboard') as Rota, id }
}

export default function App() {
  const [socio, setSocio] = useState<Socio | null | undefined>(undefined)
  const [erroLogin, setErroLogin] = useState('')

  useEffect(() => {
    API.quemSouEu().then((r: any) => { setSocio(r.data); if (r.error) setErroLogin(r.error.message) })
  }, [])

  return (
    <>
      <Fundo />
      {API.demo && (
        <div className="border-b border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-center text-[13px] text-amber-800 dark:text-amber-200">
          Modo prévia: dados de exemplo, nada é salvo no Supabase.
        </div>
      )}
      {socio === undefined ? null : socio ? <Painel socio={socio} sair={async () => { await API.logout(); setSocio(null) }} />
        : <Login erroInicial={erroLogin} entrar={setSocio} />}
      <GlassToaster labels={{ less: 'Mostrar menos', clear: 'Limpar' }} side="bottom" align="center" />
      <Confirmacao />
      <JanelaHost />
    </>
  )
}

function Login({ entrar, erroInicial }: { entrar: (s: Socio) => void; erroInicial: string }) {
  const [erro, setErro] = useState(erroInicial)
  const [enviando, setEnviando] = useState(false)
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setEnviando(true); setErro('')
    const r = await API.login(String(f.get('email') || '').trim(), String(f.get('senha') || ''))
    setEnviando(false)
    if (r.error) return setErro(r.error.message)
    if (!r.data) return setErro('Não foi possível entrar.')
    entrar(r.data)
  }
  return (
    <main className="relative grid min-h-dvh place-items-center p-5">
      <BotaoTema className="absolute top-4 right-4" />
      <Vidro className="w-full max-w-[400px] rounded-[34px] p-8 text-tinta">
        <form onSubmit={enviar} className="grid gap-4">
          <div className="text-[28px] font-extrabold tracking-[-0.05em]">FiriDev<span className="text-tinta/40">.</span></div>
          <h1 className="text-2xl font-bold tracking-tight">Entrar no painel</h1>
          <label className="grid gap-1.5 text-[13px] text-tinta/65">E-mail
            <GlassInput name="email" type="email" autoComplete="username" required className="w-full" clearLabel="Limpar e-mail" />
          </label>
          <label className="grid gap-1.5 text-[13px] text-tinta/65">Senha
            <GlassInput name="senha" type="password" autoComplete="current-password" required className="w-full" clearable={false} />
          </label>
          <p role="alert" className="min-h-[1em] text-sm text-red-600 dark:text-red-400">{erro}</p>
          <Botao tom="principal" size="lg" type="submit" disabled={enviando} className="w-full justify-center">{enviando ? 'Entrando…' : 'Entrar'}</Botao>
        </form>
      </Vidro>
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
  const ir = (r: string) => { location.hash = `#/${r}` }

  const tela = {
    dashboard: <Dashboard />,
    clientes: rota.id ? <FichaCliente id={rota.id} key={rota.id} /> : <Clientes />,
    tarefas: <Tarefas />,
    cobrancas: <Cobrancas />,
    acessos: <Acessos />,
    manutencoes: <Manutencoes />,
    custos: <Custos />,
  }[rota.nome]

  const lateral = (
    <Vidro className="flex h-full flex-col gap-7 rounded-[30px] p-5 text-tinta">
      <div className="px-1 text-[27px] font-extrabold tracking-[-0.05em]">FiriDev<span className="text-tinta/40">.</span></div>
      <GlassTabs
        aria-label="Menu"
        orientation="vertical"
        size="lg"
        value={rota.nome}
        onValueChange={ir}
        highlightClassName="bg-tinta/90"
        className="w-full !bg-transparent [&_[role=radio]]:justify-start [&_[role=radio]]:text-[15px] [&_[role=radio][aria-checked=true]]:text-contra"
        options={ROTAS.map((r) => ({ value: r.value, label: r.label, icon: <r.ic className="size-[18px] opacity-80" /> }))}
      />
      <div className="mt-auto grid gap-3">
        <div className="flex items-center gap-2.5 font-semibold">
          <span className="grid size-9 place-items-center rounded-full bg-tinta font-extrabold text-contra">{socio.nome.slice(0, 1).toUpperCase()}</span>
          {socio.nome}
        </div>
        <div className="flex gap-2">
          <Botao onClick={sair} className="flex-1 justify-center"><LogOut />Sair</Botao>
          <BotaoTema />
        </div>
      </div>
    </Vidro>
  )

  return (
    <div className="grid min-h-dvh md:grid-cols-[272px_1fr]">
      <aside className="sticky top-0 hidden h-dvh p-3.5 pr-0 md:block">{lateral}</aside>
      {menu && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button aria-label="Fechar menu" className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMenu(false)} />
          <aside className="relative h-full w-[280px] p-2.5">{lateral}</aside>
        </div>
      )}
      <div className="min-w-0 px-3.5 pt-4 pb-14 sm:px-7 sm:pt-7">
        <div className="mb-3 flex items-center justify-between md:hidden"><button aria-label="Abrir menu" onClick={() => setMenu(true)}
          className="inline-grid size-10 place-items-center rounded-full border border-tinta/12 bg-tinta/8 text-tinta"><Menu className="size-5" /></button><BotaoTema /></div>
        <div className="animate-[aparece_.35s_ease_both]" key={rota.nome + (rota.id || '')}>{tela}</div>
      </div>
    </div>
  )
}
