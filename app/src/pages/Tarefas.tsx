// Quadro do dia: A fazer, Fazendo e Feito. Arraste os cartões entre as colunas
import { ChevronLeft, ChevronRight, Check, Plus } from 'lucide-react'
// (no celular, use as setas do cartão). O que ficou pendente de dias anteriores
// aparece no quadro de hoje com a data de origem.
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { API } from '@/lib/api'
import { data as dataBr, hoje } from '@/lib/fmt'
import { abrirJanela, fecharJanela, avisar, Botao, BotaoIcone, Campos, Carregando, Cartao, confirmar, Falha, lerForm, Topo, Vidro, type Campo } from '@/ui'
import { carregarSocios, nomeSocio } from './comum'
import { Confete, Gato, GatoNaBorda } from '@/gato'
import { celebrar } from '@/festa'

type Status = 'a_fazer' | 'fazendo' | 'feito'
type Tarefa = {
  id: string; titulo: string; descricao?: string | null; dia: string; status: Status; prioridade: 'baixa' | 'normal' | 'alta'
  ordem: number; cliente_id?: string | null; responsavel?: string | null; clientes?: { nome: string } | null
}
const COLUNAS: { id: Status; nome: string; ponto: string }[] = [
  { id: 'a_fazer', nome: 'A fazer', ponto: 'bg-tinta/40' },
  { id: 'fazendo', nome: 'Fazendo', ponto: 'bg-amber-400' },
  { id: 'feito', nome: 'Feito', ponto: 'bg-emerald-400' },
]
const PRIORIDADE = { alta: 'Alta', normal: 'Normal', baixa: 'Baixa' }

// ---------------------------------------------------------------- datas
const somaDia = (d: string, n: number) => {
  const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n)
  return x.toISOString().slice(0, 10)
}
const nomeDia = (d: string) => {
  const t = new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  return t.replace(/^./, (c) => c.toUpperCase())
}
const rotuloDia = (d: string) => {
  const h = hoje()
  if (d === h) return 'Hoje'
  if (d === somaDia(h, -1)) return 'Ontem'
  if (d === somaDia(h, 1)) return 'Amanhã'
  return nomeDia(d).split(',')[0]
}

let diaSalvo = ''

export function Tarefas() {
  const [dia, setDia] = useState(diaSalvo || hoje())
  diaSalvo = dia
  const [lista, setLista] = useState<Tarefa[] | null>(null)
  const [erro, setErro] = useState<{ message: string } | null>(null)
  const [n, setN] = useState(0)
  const recarregar = () => setN((x) => x + 1)

  useEffect(() => {
    let vivo = true
    Promise.all([API.listarTarefas(dia), carregarSocios()]).then(([r]) => {
      if (!vivo) return
      setErro(r.error); if (!r.error) setLista(r.data)
    })
    return () => { vivo = false }
  }, [dia, n])

  // move (status e/ou posição) já na tela, e grava; se falhar, recarrega
  async function mover(t: Tarefa, status: Status, antesDe?: string) {
    if (!lista) return
    const coluna = lista.filter((x) => x.status === status && x.id !== t.id).sort((a, b) => a.ordem - b.ordem)
    const i = antesDe ? coluna.findIndex((x) => x.id === antesDe) : -1
    let ordem: number
    if (i < 0) ordem = (coluna.at(-1)?.ordem ?? 0) + 1
    else ordem = i === 0 ? coluna[0].ordem - 1 : (coluna[i - 1].ordem + coluna[i].ordem) / 2
    if (t.status === status && t.ordem === ordem) return
    const campos: Partial<Tarefa> = { status, ordem }
    if (t.dia < dia && status !== t.status) campos.dia = dia // pendente de outro dia: passa a ser deste
    setLista(lista.map((x) => (x.id === t.id ? { ...x, ...campos } : x)))
    const { error } = await API.moverTarefa(t.id, campos)
    if (error) { avisar(error.message, 'erro'); recarregar() }
  }

  async function criar(titulo: string, status: Status) {
    const coluna = (lista || []).filter((x) => x.status === status)
    const ordem = Math.max(0, ...coluna.map((x) => x.ordem)) + 1
    const { data, error } = await API.salvarTarefa({ titulo, status, dia, ordem })
    if (error) { avisar(error.message, 'erro'); return }
    setLista((l) => [...(l || []), data])
  }

  const total = lista?.length || 0
  const feitas = lista?.filter((t) => t.status === 'feito').length || 0
  const tudo = total > 0 && feitas === total
  // confete quando a última tarefa do dia é concluída (não ao abrir um dia já completo)
  const [confete, setConfete] = useState(0)
  const antes = useRef<{ dia: string; tudo: boolean } | null>(null)
  useEffect(() => {
    if (!lista) return
    if (antes.current && antes.current.dia === dia && !antes.current.tudo && tudo) { setConfete(Date.now()); celebrar({ titulo: 'Dia zerado!', sub: `${total} tarefa${total > 1 ? 's' : ''} concluída${total > 1 ? 's' : ''}. Pode tirar um cochilo.`, item: 'coracao' }) }
    antes.current = { dia, tudo }
  }, [lista, dia, tudo])

  return (
    <>
      <Topo titulo="Tarefas" acoes={<Botao tom="principal" onClick={() => formTarefa({ dia }, recarregar)}><Plus />Tarefa</Botao>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-tinta">
          <BotaoIcone rotulo="Dia anterior" onClick={() => setDia(somaDia(dia, -1))}><ChevronLeft className="size-[18px]" /></BotaoIcone>
          <div className="min-w-[190px] text-center leading-tight">
            <strong className="block">{rotuloDia(dia)}</strong>
            <small className="text-tinta/50">{nomeDia(dia)}</small>
          </div>
          <BotaoIcone rotulo="Próximo dia" onClick={() => setDia(somaDia(dia, 1))}><ChevronRight className="size-[18px]" /></BotaoIcone>
        </div>
        {dia !== hoje() && <Botao size="sm" onClick={() => setDia(hoje())}>Voltar para hoje</Botao>}
        <span className="flex-1" />
        {total > 0 && (
          <div className="relative flex min-w-[200px] items-center gap-3 text-[13px] text-tinta/60 max-sm:w-full">
            {tudo && <Gato soCabeca humor="feliz" tamanho={34} className="-my-2" />}
            <span className="whitespace-nowrap">{tudo ? <b className="text-tinta">Tudo feito!</b> : <>{feitas} de {total} feitas</>}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-tinta/10">
              <span className="block h-full rounded-full bg-emerald-400 transition-[width] duration-700 ease-[cubic-bezier(.2,.9,.3,1.2)]" style={{ width: `${(feitas / total) * 100}%` }} />
            </span>
            <Confete disparo={confete} />
          </div>
        )}
      </div>

      {erro ? <Cartao><Falha erro={erro} tentar={recarregar} /></Cartao> : !lista ? <Carregando /> : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          {COLUNAS.map((c) => (
            <Coluna key={c.id} col={c} dia={dia} tarefas={lista.filter((t) => t.status === c.id).sort((a, b) => a.ordem - b.ordem)}
              mover={mover} criar={criar} lista={lista} abrir={(t) => formTarefa(t, recarregar)} />
          ))}
        </div>
      )}
    </>
  )
}

// ---------------------------------------------------------------- coluna
function Coluna({ col, tarefas, lista, dia, mover, criar, abrir }: {
  col: (typeof COLUNAS)[number]; tarefas: Tarefa[]; lista: Tarefa[]; dia: string
  mover: (t: Tarefa, s: Status, antesDe?: string) => void; criar: (titulo: string, s: Status) => Promise<void>; abrir: (t: Tarefa) => void
}) {
  const [alvo, setAlvo] = useState<string | null>(null) // id do cartão sob o arraste, ou 'fim'
  const [novo, setNovo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)

  const soltar = (e: DragEvent, antesDe?: string) => {
    e.preventDefault(); e.stopPropagation(); setAlvo(null)
    const t = lista.find((x) => x.id === e.dataTransfer.getData('text/plain'))
    if (t) mover(t, col.id, antesDe)
  }
  async function adicionar(e: FormEvent) {
    e.preventDefault()
    const titulo = novo.trim()
    if (!titulo || enviando) return
    setEnviando(true); await criar(titulo, col.id); setEnviando(false)
    setNovo(''); entrada.current?.focus()
  }
  const idx = COLUNAS.findIndex((c) => c.id === col.id)

  return (
    <Vidro
      className={`grid min-w-0 gap-2.5 rounded-[26px] p-3.5 text-tinta transition-[outline-color] outline-2 outline-offset-2 ${alvo ? 'outline-tinta/25 outline-dashed' : 'outline-transparent'}`}
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (alvo !== 'fim' && e.target === e.currentTarget) setAlvo('fim') }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setAlvo(null) }}
      onDrop={(e) => soltar(e)}
    >
      <header className="flex items-center gap-2 px-1.5 pt-1">
        <i className={`size-2 rounded-full ${col.ponto}`} />
        <h2 className="text-[15px] font-semibold">{col.nome}</h2>
        <span className="rounded-full bg-tinta/8 px-2 py-0.5 text-xs font-semibold text-tinta/60">{tarefas.length}</span>
      </header>

      {tarefas.map((t) => (
        <div key={t.id}
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); if (alvo !== t.id) setAlvo(t.id) }}
          onDrop={(e) => soltar(e, t.id)}>
          {alvo === t.id && <div className="mb-2 h-1 rounded-full bg-tinta/30" />}
          <CartaoTarefa t={t} dia={dia} abrir={() => abrir(t)}
            alternar={() => mover(t, t.status === 'feito' ? 'a_fazer' : 'feito')}
            voltar={idx > 0 ? () => mover(t, COLUNAS[idx - 1].id) : undefined}
            avancar={idx < 2 ? () => mover(t, COLUNAS[idx + 1].id) : undefined} />
        </div>
      ))}
      {alvo === 'fim' && <div className="h-1 rounded-full bg-tinta/30" />}
      {!tarefas.length && alvo !== 'fim' && <div className="grid justify-items-center gap-1 rounded-2xl border border-dashed border-tinta/12 px-3 py-5 text-center text-[13px] text-tinta/40">
        {col.id === 'a_fazer' && !lista.length && <GatoNaBorda humor="dormindo" tamanho={84} className="mb-2" />}
        {col.id === 'feito' ? 'Nada concluído ainda.' : col.id === 'fazendo' ? 'Arraste pra cá o que começou.' : lista.length ? 'Nada pra fazer. Boa!' : 'Dia livre. Bora planejar?'}</div>}

      {col.id !== 'feito' && (
        <form onSubmit={adicionar} className="flex items-center gap-2 rounded-2xl px-1.5 focus-within:bg-tinta/[.04]">
          <Plus aria-hidden className="size-4 text-tinta/40" />
          <input ref={entrada} value={novo} onChange={(e) => setNovo(e.target.value)} disabled={enviando}
            placeholder="Adicionar tarefa" aria-label={`Adicionar tarefa em ${col.nome}`}
            className="h-10 min-w-0 flex-1 bg-transparent text-[14px] text-tinta outline-none placeholder:text-tinta/40" />
        </form>
      )}
    </Vidro>
  )
}

// ---------------------------------------------------------------- cartão
function CartaoTarefa({ t, dia, abrir, alternar, voltar, avancar }: { t: Tarefa; dia: string; abrir: () => void; alternar: () => void; voltar?: () => void; avancar?: () => void }) {
  const feito = t.status === 'feito'
  const [arrastando, setArrastando] = useState(false)
  const seta = 'grid size-7 cursor-pointer place-items-center rounded-full text-tinta/50 transition hover:bg-tinta/10 hover:text-tinta lg:hidden'
  return (
    <article draggable
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; setArrastando(true) }}
      onDragEnd={() => setArrastando(false)}
      className={`group grid cursor-grab gap-2 rounded-[18px] animate-[sobe_.4s_cubic-bezier(.2,.9,.25,1.12)_both] hover:-translate-y-0.5 hover:shadow-[0_8px_20px_-8px_rgba(0,0,0,.18)] border border-tinta/8 bg-[var(--fundo)] p-3 shadow-[0_1px_2px_rgba(0,0,0,.05)] transition hover:border-tinta/20 active:cursor-grabbing ${arrastando ? 'opacity-40' : ''}`}>
      <div className="flex items-start gap-2.5">
        <button type="button" onClick={alternar} aria-label={feito ? 'Marcar como não feita' : 'Marcar como feita'}
          className={`mt-0.5 grid size-[18px] shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] text-[11px] transition ${feito ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-tinta/30 hover:border-emerald-500'}`}>
          {feito && <Check className="size-3 !stroke-[3]" />}
        </button>
        <button type="button" onClick={abrir} className={`min-w-0 flex-1 cursor-pointer text-left text-[14px] leading-snug font-medium break-words ${feito ? 'text-tinta/45 line-through' : ''}`}>
          {t.titulo}
        </button>
      </div>
      {t.descricao && <p className="line-clamp-2 pl-7 text-[13px] text-tinta/50">{t.descricao}</p>}
      <div className="flex flex-wrap items-center gap-1.5 pl-7 text-[11px] font-semibold">
        {t.prioridade === 'alta' && <span className="rounded-full bg-red-500/12 px-2 py-0.5 text-red-600 dark:text-red-300">Alta</span>}
        {t.prioridade === 'baixa' && <span className="rounded-full bg-tinta/8 px-2 py-0.5 text-tinta/50">Baixa</span>}
        {t.dia < dia && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-amber-700 dark:text-amber-300" title="Ficou pendente de outro dia">desde {dataBr(t.dia).slice(0, 5)}</span>}
        {t.clientes?.nome && <span className="max-w-[160px] truncate rounded-full bg-tinta/8 px-2 py-0.5 text-tinta/65">{t.clientes.nome}</span>}
        <span className="flex-1" />
        {voltar && <button type="button" onClick={voltar} aria-label="Mover para a coluna anterior" className={seta}><ChevronLeft className="size-4" /></button>}
        {avancar && <button type="button" onClick={avancar} aria-label="Mover para a próxima coluna" className={seta}><ChevronRight className="size-4" /></button>}
        {t.responsavel && nomeSocio(t.responsavel) && (
          <span title={nomeSocio(t.responsavel)} className="grid size-6 place-items-center rounded-full bg-tinta text-[11px] font-bold text-contra">
            {nomeSocio(t.responsavel).slice(0, 1).toUpperCase()}
          </span>
        )}
      </div>
    </article>
  )
}

// ---------------------------------------------------------------- formulário
async function formTarefa(t: Partial<Tarefa>, depois: () => void) {
  const [r, socios] = await Promise.all([API.listarClientes({}), carregarSocios()])
  if (r.error) return avisar(r.error.message, 'erro')
  const defs: Campo[] = [
    { n: 'titulo', l: 'Tarefa', req: true, cheio: true, ph: 'Ex.: responder orçamento do cliente' },
    { n: 'descricao', l: 'Detalhes', t: 'textarea', cheio: true },
    { n: 'dia', l: 'Dia', t: 'date', req: true, padrao: hoje() },
    { n: 'status', l: 'Coluna', t: 'select', op: COLUNAS.map((c) => [c.id, c.nome] as [string, string]) },
    { n: 'prioridade', l: 'Prioridade', t: 'select', op: Object.entries(PRIORIDADE) as [string, string][], padrao: 'normal' },
    { n: 'responsavel', l: 'Quem faz', t: 'select', op: [['', 'Ninguém'], ...socios.map((s) => [s.user_id, s.nome] as [string, string])] },
    { n: 'cliente_id', l: 'Cliente', t: 'select', cheio: true, op: [['', 'Nenhum'], ...(r.data as any[]).map((c) => [c.id, c.nome] as [string, string])] },
  ]
  abrirJanela({
    titulo: t.id ? 'Editar tarefa' : 'Nova tarefa',
    corpo: <>
      <Campos defs={defs} valores={t} />
      {t.id && <button type="button" className="justify-self-start text-sm text-tinta/45 underline hover:text-red-600 dark:hover:text-red-400" onClick={async () => {
        if (!await confirmar('Apagar tarefa', `Apagar "${t.titulo}"?`, 'Apagar')) return
        const { error } = await API.apagarTarefa(t.id)
        if (error) return avisar(error.message, 'erro')
        fecharJanela(); avisar('Tarefa apagada.'); depois()
      }}>Apagar esta tarefa</button>}
    </>,
    aoEnviar: async (f) => {
      const d = lerForm(f, defs)
      const { error } = await API.salvarTarefa(t.id ? { ...d, id: t.id } : d)
      if (error) return error.message
      avisar('Tarefa salva.'); depois()
    },
  })
}
