// Agenda dos sócios, no jeito do Google Agenda: mês, semana, dia e lista.
// Clique num dia (ou num horário) para marcar; clique no compromisso para ver, editar ou apagar;
// arraste para mudar de dia ou de horário. Compromissos podem se repetir; ao mexer em um
// que se repete, dá pra escolher entre só aquele dia ou todos.
import {
  CalendarDays, CalendarRange, ChevronLeft, ChevronRight, CircleDollarSign, Clock, ExternalLink, List, MapPin, Pencil, Plus, Repeat,
  Trash2, UserRound, Users, Video, X, AlignLeft,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { GlassTabs } from '@/components/liquid-glass'
import {
  GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { API } from '@/lib/api'
import { brl, hoje, linkSeguro } from '@/lib/fmt'
import {
  agora, colunasDoDia, CORES, corDe, deMinutos, DIAS, DIAS_CURTO, diaInteiro, diaLongo, diaMedio, diaSemana, diffDias, expandir,
  faixasDaSemana, gradeMes, hora, inicioMes, inicioSemana, MESES, MESES_CURTO, minutos, noDia, somaDias, somaMeses, textoQuando,
  textoRepeticao, type Cor, type Evento, type Ocorrencia, type Repetir,
} from '@/lib/agenda'
import { abrirJanela, avisar, Botao, BotaoIcone, Carregando, Cartao, classeCampo, confirmar, Falha, Topo, Vazio, Vidro } from '@/ui'
import { carregarSocios, nomeSocio } from './comum'

type Vista = 'mes' | 'semana' | 'dia' | 'lista'
const VISTAS: { value: Vista; label: string; icon: ReactNode }[] = [
  { value: 'mes', label: 'Mês', icon: <CalendarDays className="size-4" /> },
  { value: 'semana', label: 'Semana', icon: <CalendarRange className="size-4" /> },
  { value: 'dia', label: 'Dia', icon: <Clock className="size-4" /> },
  { value: 'lista', label: 'Lista', icon: <List className="size-4" /> },
]
const PX_MIN = 0.8 // 48px por hora na semana/dia
const LINHAS_MES = 3 // compromissos visíveis por dia no mês, antes do "+N mais"

const guardado = (k: string, padrao: string) => { try { return localStorage.getItem(k) || padrao } catch { return padrao } }
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem espaço */ } }
let refSalva = ''

function useTelaLarga() {
  const q = '(min-width: 640px)'
  const [m, setM] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const mm = matchMedia(q), f = () => setM(mm.matches)
    mm.addEventListener('change', f)
    return () => mm.removeEventListener('change', f)
  }, [])
  return m
}

function periodo(vista: Vista, ref: string): [string, string] {
  if (vista === 'mes') { const g = gradeMes(ref); return [g[0], g[41]] }
  if (vista === 'semana') { const i = inicioSemana(ref); return [i, somaDias(i, 6)] }
  if (vista === 'dia') return [ref, ref]
  return [ref, somaDias(ref, 59)]
}
function tituloPeriodo(vista: Vista, ref: string) {
  const mes = (d: string) => MESES[Number(d.slice(5, 7)) - 1]
  const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
  if (vista === 'mes') return `${cap(mes(ref))} de ${ref.slice(0, 4)}`
  if (vista === 'dia') return diaLongo(ref)
  if (vista === 'lista') return `A partir de ${diaMedio(ref)} de ${ref.slice(0, 4)}`
  const [a, b] = periodo('semana', ref)
  if (a.slice(0, 7) === b.slice(0, 7)) return `${Number(a.slice(8))} – ${Number(b.slice(8))} de ${mes(a)} de ${a.slice(0, 4)}`
  return `${diaMedio(a)}${a.slice(0, 4) !== b.slice(0, 4) ? ` de ${a.slice(0, 4)}` : ''} – ${diaMedio(b)} de ${b.slice(0, 4)}`
}

// vencimentos de cobrança aparecem na agenda como compromissos de dia inteiro (só leitura)
const deCobranca = (k: any): Evento => ({
  id: `cob-${k.id}`, titulo: `${k.cliente_nome} · ${brl(k.valor)}`, dia: k.vencimento, cor: 'grafite', repetir: 'nao',
  cobranca: { valor: Number(k.valor), situacao: k.situacao, cliente_nome: k.cliente_nome, descricao: k.descricao },
})

// ================================================================ tela
export function Agenda() {
  const larga = useTelaLarga()
  const [vistaEscolhida, setVistaEscolhida] = useState<Vista>(() => guardado('agenda-vista', 'mes') as Vista)
  const vista: Vista = !larga && vistaEscolhida === 'semana' ? 'dia' : vistaEscolhida
  const [ref, setRef] = useState(refSalva || hoje())
  const [sel, setSel] = useState(ref)
  const [verCobrancas, setVerCobrancas] = useState(() => guardado('agenda-cobrancas', '1') === '1')
  refSalva = ref
  const mudarVista = (v: string) => { setVistaEscolhida(v as Vista); guardar('agenda-vista', v) }
  const irPara = (d: string, v?: Vista) => { setRef(d); setSel(d); if (v) mudarVista(v) }

  const [de, ate] = periodo(vista, ref)
  const [eventos, setEventos] = useState<Evento[] | null>(null)
  const [cobrancas, setCobrancas] = useState<Evento[]>([])
  const [erro, setErro] = useState<{ message: string } | null>(null)
  const [versao, setVersao] = useState(0)
  const recarregar = () => setVersao((x) => x + 1)
  useEffect(() => {
    let vivo = true
    carregarSocios()
    Promise.all([API.listarEventos(de, ate), verCobrancas ? API.listarCobrancas({ de, ate }) : Promise.resolve({ data: [], error: null })])
      .then(([r, k]: any[]) => {
        if (!vivo) return
        setErro(r.error)
        if (!r.error) setEventos(r.data)
        setCobrancas(k.error ? [] : (k.data as any[]).filter((x) => x.situacao !== 'cancelado').map(deCobranca))
      })
    return () => { vivo = false }
  }, [de, ate, verCobrancas, versao])

  const ocs = useMemo(() => expandir([...(eventos || []), ...cobrancas], de, ate), [eventos, cobrancas, de, ate])
  const acoes = useAcoes(recarregar)

  const andar = (n: number) => {
    const novo = vista === 'mes' ? inicioMes(somaMeses(inicioMes(ref), n)) : somaDias(ref, n * (vista === 'semana' ? 7 : vista === 'dia' ? 1 : 30))
    setRef(novo)
    setSel(vista === 'mes' && novo.slice(0, 7) === hoje().slice(0, 7) ? hoje() : novo)
  }

  // atalhos do Google Agenda: T hoje, M/S/D/L troca a vista, setas andam, C cria
  const atalhos = useRef<(e: KeyboardEvent) => void>(() => {})
  atalhos.current = (e) => {
    const alvo = e.target as HTMLElement
    if (e.metaKey || e.ctrlKey || e.altKey || alvo.closest('input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog]')) return
    if (document.querySelector('[role=dialog], [role=alertdialog]')) return
    const k = e.key.toLowerCase()
    if (k === 't') irPara(hoje())
    else if (k === 'm') mudarVista('mes')
    else if (k === 's' && larga) mudarVista('semana')
    else if (k === 'd') mudarVista('dia')
    else if (k === 'l') mudarVista('lista')
    else if (k === 'arrowleft' || k === 'j') andar(-1)
    else if (k === 'arrowright' || k === 'k') andar(1)
    else if (k === 'c') acoes.novo({ dia: sel })
    else return
    e.preventDefault()
  }
  useEffect(() => {
    const f = (e: KeyboardEvent) => atalhos.current(e)
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [])

  const eHoje = vista === 'mes' ? ref.slice(0, 7) === hoje().slice(0, 7) : vista === 'semana' ? inicioSemana(ref) === inicioSemana(hoje()) : ref === hoje()

  return (
    <>
      <Topo titulo="Agenda" acoes={<Botao tom="principal" onClick={() => acoes.novo({ dia: vista === 'mes' ? sel : ref })}><Plus />Compromisso</Botao>} />

      <div className="mb-4 flex flex-wrap items-center gap-2.5 text-tinta">
        <Botao size="sm" onClick={() => irPara(hoje())} disabled={eHoje && sel === hoje()}>Hoje</Botao>
        <div className="flex items-center gap-1.5">
          <BotaoIcone rotulo="Anterior" onClick={() => andar(-1)}><ChevronLeft className="size-[18px]" /></BotaoIcone>
          <BotaoIcone rotulo="Próximo" onClick={() => andar(1)}><ChevronRight className="size-[18px]" /></BotaoIcone>
        </div>
        <h2 key={vista + ref} className="mr-auto animate-[aparece_.3s_ease-out] text-[17px] font-bold tracking-tight sm:text-xl">{tituloPeriodo(vista, ref)}</h2>
        <div className="-m-1.5 max-w-[calc(100%+12px)] p-1.5 max-sm:w-full max-sm:overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <GlassTabs aria-label="Visualização" value={vista} onValueChange={mudarVista} highlightClassName="bg-tinta/90"
            className="[&_[aria-checked=true]]:text-contra max-sm:w-full" options={VISTAS.filter((v) => larga || v.value !== 'semana')} />
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_292px]">
        <div className="min-w-0">
          {erro ? <Cartao><Falha erro={erro} tentar={recarregar} /></Cartao>
            : !eventos ? <Cartao><Carregando /></Cartao>
            : vista === 'mes' ? <VistaMes key={ref.slice(0, 7)} ref_={ref} sel={sel} ocs={ocs} larga={larga} acoes={acoes}
                escolher={setSel} abrirDia={(d) => irPara(d, 'dia')} />
            : vista === 'lista' ? <VistaLista ocs={ocs} acoes={acoes} de={de} />
            : <VistaHoras key={vista + de} dias={vista === 'dia' ? [ref] : Array.from({ length: 7 }, (_, i) => somaDias(de, i))}
                ocs={ocs} acoes={acoes} abrirDia={(d) => irPara(d, 'dia')} />}
        </div>
        <Lateral ref_={ref} vista={vista} irPara={(d) => irPara(d, vista === 'lista' ? 'lista' : undefined)} versao={versao} acoes={acoes}
          verCobrancas={verCobrancas} setVerCobrancas={(v) => { setVerCobrancas(v); guardar('agenda-cobrancas', v ? '1' : '0') }} />
      </div>
      <DetalheHost acoes={acoes} />
      <EscolhaHost />
    </>
  )
}

// ================================================================ ações (criar, editar, mover, apagar)
type Acoes = ReturnType<typeof useAcoes>
function useAcoes(depois: () => void) {
  const semRepetir = { repetir: 'nao' as Repetir, repetir_ate: null, excecoes: [] }
  const ok = (msg: string) => { avisar(msg); depois() }

  // tira um dia de uma série (vira exceção)
  const tirarDia = (o: Ocorrencia) => API.salvarEvento({ id: o.ev.id, excecoes: [...new Set([...(o.ev.excecoes || []), o.dia])] })

  async function salvar(o: Ocorrencia | null, p: Partial<Evento>): Promise<string | void> {
    if (!o) {
      const r = await API.salvarEvento(p)
      if (r.error) return r.error.message
      return ok('Compromisso marcado.')
    }
    const ev = o.ev
    if (ev.repetir === 'nao') {
      const r = await API.salvarEvento({ ...p, id: ev.id })
      if (r.error) return r.error.message
      return ok('Compromisso salvo.')
    }
    const escopo = await escolher('Editar compromisso que se repete', 'Aplicar a mudança em qual deles?', [
      { v: 'este', rotulo: 'Só neste dia' }, { v: 'todos', rotulo: 'Em todos', principal: true },
    ])
    if (!escopo) return ''
    if (escopo === 'este') {
      const a = await tirarDia(o)
      if (a.error) return a.error.message
      const r = await API.salvarEvento({ ...p, ...semRepetir })
      if (r.error) return r.error.message
      return ok('Só este dia foi alterado.')
    }
    // todos: a série anda o mesmo tanto de dias que este dia andou
    const delta = diffDias(p.dia!, o.dia)
    const serie: Partial<Evento> = { ...p, id: ev.id }
    if (p.repetir !== 'nao') {
      serie.dia = somaDias(ev.dia, delta)
      serie.dia_fim = p.dia_fim ? somaDias(serie.dia, diffDias(p.dia_fim, p.dia!)) : null
      serie.excecoes = (ev.excecoes || []).map((x) => somaDias(x, delta))
      if (serie.repetir !== ev.repetir) serie.excecoes = []
    }
    const r = await API.salvarEvento(serie)
    if (r.error) return r.error.message
    return ok('Todos foram alterados.')
  }

  async function mover(o: Ocorrencia, dia: string, horaInicio?: string) {
    const ev = o.ev
    if (ev.cobranca) return
    if (dia === o.dia && (!horaInicio || horaInicio === hora(ev.hora_inicio))) return
    const dur = diffDias(o.fim, o.dia)
    const muda: Partial<Evento> = { dia, dia_fim: dur ? somaDias(dia, dur) : null }
    if (horaInicio && ev.hora_inicio) {
      const tam = ev.hora_fim ? minutos(ev.hora_fim) - minutos(ev.hora_inicio) : 0
      const ini = Math.min(minutos(horaInicio), 24 * 60 - Math.max(15, tam) - 1)
      muda.hora_inicio = deMinutos(ini)
      muda.hora_fim = ev.hora_fim ? deMinutos(ini + tam) : null
    }
    if (ev.repetir === 'nao') {
      const r = await API.salvarEvento({ id: ev.id, ...muda })
      if (r.error) { avisar(r.error.message, 'erro'); return depois() }
      return ok(`Movido para ${diaMedio(dia)}${muda.hora_inicio ? `, ${muda.hora_inicio}` : ''}.`)
    }
    const escopo = await escolher('Mover compromisso que se repete', 'Mover qual deles?', [
      { v: 'este', rotulo: 'Só este dia' }, { v: 'todos', rotulo: 'Todos', principal: true },
    ])
    if (!escopo) return depois()
    if (escopo === 'este') {
      const { id: _id, clientes: _c, cobranca: _k, ...resto } = ev
      const a = await tirarDia(o)
      const r = a.error ? a : await API.salvarEvento({ ...resto, ...muda, ...semRepetir })
      if (r.error) { avisar(r.error.message, 'erro'); return depois() }
      return ok('Só este dia foi movido.')
    }
    const delta = diffDias(dia, o.dia)
    const r = await API.salvarEvento({
      id: ev.id, ...muda, dia: somaDias(ev.dia, delta), dia_fim: dur ? somaDias(ev.dia, delta + dur) : null,
      repetir_ate: ev.repetir_ate ? somaDias(ev.repetir_ate, delta) : null, excecoes: (ev.excecoes || []).map((x) => somaDias(x, delta)),
    })
    if (r.error) { avisar(r.error.message, 'erro'); return depois() }
    ok('Todos foram movidos.')
  }

  async function apagar(o: Ocorrencia) {
    const ev = o.ev
    if (ev.repetir === 'nao') {
      if (!await confirmar('Apagar compromisso', `Apagar "${ev.titulo}"?`, 'Apagar')) return false
      const r = await API.apagarEvento(ev.id)
      if (r.error) { avisar(r.error.message, 'erro'); return false }
      ok('Compromisso apagado.'); return true
    }
    const escopo = await escolher(`Apagar "${ev.titulo}"`, 'Esse compromisso se repete. Apagar qual?', [
      { v: 'este', rotulo: 'Só este dia' }, { v: 'seguintes', rotulo: 'Este e os próximos' }, { v: 'todos', rotulo: 'Todos', perigo: true },
    ])
    if (!escopo) return false
    const r = escopo === 'este' ? await tirarDia(o)
      : escopo === 'seguintes' && o.dia > ev.dia ? await API.salvarEvento({ id: ev.id, repetir_ate: somaDias(o.dia, -1) })
      : await API.apagarEvento(ev.id)
    if (r.error) { avisar(r.error.message, 'erro'); return false }
    ok(escopo === 'este' ? 'Só este dia foi apagado.' : escopo === 'seguintes' ? 'Apagado deste dia em diante.' : 'Todos foram apagados.')
    return true
  }

  function novo(pre: Partial<Evento>) { formEvento(null, pre, salvar) }
  function editar(o: Ocorrencia) { formEvento(o, { ...o.ev, dia: o.dia, dia_fim: o.fim > o.dia ? o.fim : null }, salvar) }
  const abrir = (o: Ocorrencia) => mostrarDetalhe(o)
  return { novo, editar, abrir, mover, apagar }
}

// ================================================================ vista: mês
function VistaMes({ ref_, sel, ocs, larga, acoes, escolher: escolherDia, abrirDia }: {
  ref_: string; sel: string; ocs: Ocorrencia[]; larga: boolean; acoes: Acoes; escolher: (d: string) => void; abrirDia: (d: string) => void
}) {
  const grade = gradeMes(ref_)
  const mes = ref_.slice(0, 7)
  const semanas = Array.from({ length: 6 }, (_, i) => grade.slice(i * 7, i * 7 + 7)).filter((s, i) => i < 4 || s[0].slice(0, 7) === mes)
  const hj = hoje()
  const [alvo, setAlvo] = useState<string | null>(null)
  const doDia = ocs.filter((o) => noDia(o, sel))

  const soltar = (e: DragEvent, d: string) => {
    e.preventDefault(); setAlvo(null)
    const o = ocs.find((x) => x.chave === e.dataTransfer.getData('text/plain'))
    if (o) acoes.mover(o, somaDias(d, -(arraste.offsetDias || 0)))
  }

  return (
    <>
      <Vidro className="overflow-hidden rounded-[28px] text-tinta">
        <div className="grid grid-cols-7 border-b border-tinta/8">
          {DIAS_CURTO.map((d, i) => <span key={d} className={`py-2.5 text-center text-[11px] font-semibold tracking-[.08em] uppercase ${i === diaSemana(hj) && mes === hj.slice(0, 7) ? 'text-tinta' : 'text-tinta/45'}`}>{d}</span>)}
        </div>
        {semanas.map((dias, w) => {
          const faixas = faixasDaSemana(ocs, dias)
          return (
            <div key={dias[0]} className="relative grid grid-cols-7 border-b border-tinta/8 last:border-b-0">
              {dias.map((d, i) => {
                const deste = ocs.filter((o) => noDia(o, d))
                const barras = faixas.filter((f) => f.de <= i && f.ate >= i)
                const linhasBarras = barras.length ? Math.max(...barras.map((f) => f.linha)) + 1 : 0
                const comHora = deste.filter((o) => !diaInteiro(o.ev))
                // 3 linhas + 1 para o "+N mais" (ou para o último, se for só ele que sobrar)
                const barrasVisiveis = barras.filter((f) => f.linha < LINHAS_MES).length
                const cabe = LINHAS_MES - Math.min(linhasBarras, LINHAS_MES)
                let chips = comHora.slice(0, cabe)
                let escondidos = deste.length - barrasVisiveis - chips.length
                if (escondidos === 1 && comHora.length === chips.length + 1) { chips = comHora; escondidos = 0 }
                const fora = d.slice(0, 7) !== mes, eHoje = d === hj
                return (
                  <div key={d} role="button" tabIndex={0} aria-label={`${diaLongo(d)}${deste.length ? `, ${deste.length} compromisso${deste.length > 1 ? 's' : ''}` : ''}`}
                    onClick={() => (larga ? acoes.novo({ dia: d }) : escolherDia(d))}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); acoes.novo({ dia: d }) } }}
                    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (alvo !== d) setAlvo(d) }}
                    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setAlvo((a) => (a === d ? null : a)) }}
                    onDrop={(e) => soltar(e, d)}
                    style={{ animationDelay: `${(w * 7 + i) * 0.008}s` }}
                    className={`dia-mes group relative min-w-0 cursor-pointer border-r border-tinta/8 px-1 pt-1 pb-1.5 outline-none last:border-r-0 focus-visible:bg-tinta/[.05] sm:h-[124px]
                      max-sm:h-[62px] ${fora ? 'bg-tinta/[.018]' : ''} ${alvo === d ? '!bg-tinta/[.07]' : 'hover:bg-tinta/[.025]'} ${!larga && sel === d ? '!bg-tinta/[.06]' : ''}`}>
                    <div className="flex justify-center">
                      <button type="button" onClick={(e) => { e.stopPropagation(); if (larga) abrirDia(d); else escolherDia(d) }}
                        aria-label={`Abrir ${diaLongo(d)}`}
                        className={`grid h-7 min-w-7 cursor-pointer place-items-center rounded-full px-1 text-[13px] font-semibold tabular-nums transition
                          ${eHoje ? 'bg-tinta text-contra shadow-[0_6px_16px_-6px_rgb(var(--tinta-rgb)/.6)]' : fora ? 'text-tinta/30 hover:bg-tinta/8' : 'text-tinta/80 hover:bg-tinta/8'}
                          ${!larga && sel === d && !eHoje ? 'ring-2 ring-tinta/60' : ''}`}>
                        {d.endsWith('-01') && larga ? `${Number(d.slice(8))} ${MESES_CURTO[Number(d.slice(5, 7)) - 1]}` : Number(d.slice(8))}
                      </button>
                    </div>
                    {/* celular: bolinhas */}
                    <div className="mt-1.5 flex flex-wrap justify-center gap-[3px] sm:hidden">
                      {deste.slice(0, 4).map((o) => <i key={o.chave} className="size-[6px] rounded-full" style={{ background: corDe(o.ev).forte }} />)}
                    </div>
                    {/* computador: compromissos com horário embaixo das faixas */}
                    <div className="grid gap-[2px] max-sm:hidden" style={{ paddingTop: Math.min(linhasBarras, LINHAS_MES) * 22 + 2 }}>
                      {chips.map((o) => <ChipHora key={o.chave} o={o} acoes={acoes} />)}
                      {escondidos > 0 && (
                        <button type="button" onClick={(e) => { e.stopPropagation(); abrirDia(d) }}
                          className="h-5 cursor-pointer truncate rounded-md px-1.5 text-left text-[12px] font-semibold text-tinta/60 hover:bg-tinta/8 hover:text-tinta">
                          +{escondidos} mais
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
              {/* faixas de dia inteiro (podem atravessar vários dias) */}
              {faixas.filter((f) => f.linha < LINHAS_MES).map((f) => (
                <Faixa key={f.o.chave} o={f.o} acoes={acoes} dias={dias} de={f.de} ate={f.ate}
                  style={{ top: 31 + f.linha * 22, left: `calc(${(f.de / 7) * 100}% + 3px)`, width: `calc(${((f.ate - f.de + 1) / 7) * 100}% - 6px)` }} />
              ))}
            </div>
          )
        })}
      </Vidro>

      {/* celular: o que tem no dia escolhido */}
      {!larga && (
        <Cartao className="mt-4" titulo={diaLongo(sel, false)} acao={<Botao size="sm" onClick={() => acoes.novo({ dia: sel })}><Plus />Marcar</Botao>}>
          {doDia.length ? <div className="grid gap-1.5">{doDia.map((o) => <LinhaLista key={o.chave} o={o} acoes={acoes} />)}</div>
            : <p className="text-[14px] text-tinta/45">Nada marcado neste dia.</p>}
        </Cartao>
      )}
    </>
  )
}

// arraste: de onde o compromisso foi pego (para faixas de vários dias e para o horário)
const arraste = { offsetDias: 0, offsetMin: 0 }

function Faixa({ o, acoes, dias, de, ate, style }: { o: Ocorrencia; acoes: Acoes; dias: string[]; de: number; ate: number; style: CSSProperties }) {
  const cor = corDe(o.ev)
  const comecaAqui = o.dia >= dias[0], terminaAqui = o.fim <= dias[6]
  const cob = Boolean(o.ev.cobranca)
  return (
    <button type="button" draggable={!cob}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', o.chave); e.dataTransfer.effectAllowed = 'move'
        const r = e.currentTarget.getBoundingClientRect(), col = Math.floor(((e.clientX - r.left) / r.width) * (ate - de + 1))
        arraste.offsetDias = diffDias(dias[de + Math.max(0, col)], o.dia)
      }}
      onClick={(e) => { e.stopPropagation(); acoes.abrir(o) }}
      title={o.ev.titulo}
      className={`faixa absolute z-[1] flex h-5 min-w-0 cursor-pointer items-center gap-1 truncate px-1.5 text-left text-[12px] leading-5 font-semibold shadow-[0_1px_2px_rgba(0,0,0,.08)] transition hover:brightness-110 active:scale-[.98] max-sm:hidden
        ${comecaAqui ? 'rounded-l-md' : ''} ${terminaAqui ? 'rounded-r-md' : ''} ${o.ev.cobranca?.situacao === 'pago' ? 'opacity-70' : ''}`}
      style={{ ...style, background: cor.forte, color: cor.texto }}>
      {!comecaAqui && <ChevronLeft className="-ml-1 size-3 shrink-0 opacity-70" />}
      {cob && <CircleDollarSign className="size-3 shrink-0" />}
      <span className="truncate">{o.ev.titulo}</span>
    </button>
  )
}

function ChipHora({ o, acoes }: { o: Ocorrencia; acoes: Acoes }) {
  const cor = corDe(o.ev)
  const passou = o.dia < hoje() || (o.dia === hoje() && minutos(o.ev.hora_fim || o.ev.hora_inicio!) < agora().min)
  return (
    <button type="button" draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', o.chave); e.dataTransfer.effectAllowed = 'move'; arraste.offsetDias = 0 }}
      onClick={(e) => { e.stopPropagation(); acoes.abrir(o) }} title={`${hora(o.ev.hora_inicio)} ${o.ev.titulo}`}
      className={`flex h-5 min-w-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-left text-[12px] leading-5 text-tinta transition hover:bg-tinta/8 ${passou ? 'opacity-55' : ''}`}>
      <i className="size-2 shrink-0 rounded-full" style={{ background: cor.forte }} />
      <span className="shrink-0 text-tinta/55 tabular-nums">{hora(o.ev.hora_inicio)}</span>
      <span className="truncate font-semibold">{o.ev.titulo}</span>
    </button>
  )
}

// ================================================================ vista: semana e dia (grade de horas)
function VistaHoras({ dias, ocs, acoes, abrirDia }: { dias: string[]; ocs: Ocorrencia[]; acoes: Acoes; abrirDia: (d: string) => void }) {
  const rolagem = useRef<HTMLDivElement>(null)
  const [barra, setBarra] = useState(0)
  useLayoutEffect(() => { const el = rolagem.current; if (el) setBarra(el.offsetWidth - el.clientWidth) }, [])
  const [agoraMin, setAgoraMin] = useState(() => agora())
  const [alvo, setAlvo] = useState<{ d: string; min: number } | null>(null)
  useEffect(() => {
    const t = setInterval(() => setAgoraMin(agora()), 60_000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    // abre perto da hora atual (ou às 7h), como o Google
    const el = rolagem.current
    if (!el) return
    const temHoje = dias.includes(agoraMin.dia)
    el.scrollTop = Math.max(0, ((temHoje ? agoraMin.min - 90 : 7 * 60) * PX_MIN))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const hj = hoje()
  const cols = `52px repeat(${dias.length}, minmax(0, 1fr))`
  const doDia = (d: string) => ocs.filter((o) => noDia(o, d))
  const minDoPonteiro = (e: { clientY: number; currentTarget: HTMLElement }, menos = 0) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.max(0, Math.min(24 * 60 - 15, Math.round(((e.clientY - r.top) / PX_MIN - menos) / 15) * 15))
  }

  return (
    <Vidro className="overflow-hidden rounded-[28px] text-tinta">
      {/* cabeçalho dos dias */}
      <div className="grid border-b border-tinta/8" style={{ gridTemplateColumns: cols, paddingRight: barra }}>
        <span />
        {dias.map((d) => (
          <button key={d} type="button" onClick={() => abrirDia(d)} className="grid cursor-pointer justify-items-center gap-0.5 py-2.5 transition hover:bg-tinta/[.03]">
            <span className={`text-[11px] font-semibold tracking-[.08em] uppercase ${d === hj ? 'text-tinta' : 'text-tinta/45'}`}>{DIAS_CURTO[diaSemana(d)]}</span>
            <span className={`grid size-10 place-items-center rounded-full text-[20px] font-bold tabular-nums ${d === hj ? 'bg-tinta text-contra shadow-[0_6px_16px_-6px_rgb(var(--tinta-rgb)/.6)]' : ''}`}>{Number(d.slice(8))}</span>
          </button>
        ))}
      </div>
      {/* dia inteiro */}
      <div className="grid border-b border-tinta/8" style={{ gridTemplateColumns: cols, paddingRight: barra }}>
        <span className="self-center pr-2 text-right text-[10px] leading-tight font-semibold text-tinta/40 uppercase">dia<br />todo</span>
        {dias.map((d) => {
          const l = doDia(d).filter((o) => diaInteiro(o.ev))
          return (
            <div key={d} className="grid max-h-[104px] min-h-9 content-start gap-[3px] overflow-y-auto border-l border-tinta/8 p-1 [scrollbar-width:thin]"
              onClick={() => acoes.novo({ dia: d, hora_inicio: null, hora_fim: null })}
              onDragOver={(e) => { e.preventDefault() }}
              onDrop={(e) => {
                e.preventDefault()
                const o = ocs.find((x) => x.chave === e.dataTransfer.getData('text/plain'))
                if (o && diaInteiro(o.ev)) acoes.mover(o, d)
              }}>
              {l.map((o) => {
                const cor = corDe(o.ev)
                return (
                  <button key={o.chave} type="button" draggable={!o.ev.cobranca}
                    onDragStart={(e) => { e.dataTransfer.setData('text/plain', o.chave); arraste.offsetDias = 0 }}
                    onClick={(e) => { e.stopPropagation(); acoes.abrir(o) }}
                    className={`flex h-5 min-w-0 cursor-pointer items-center gap-1 truncate rounded-md px-1.5 text-left text-[12px] leading-5 font-semibold transition hover:brightness-110 ${o.ev.cobranca?.situacao === 'pago' ? 'opacity-70' : ''}`}
                    style={{ background: cor.forte, color: cor.texto }} title={o.ev.titulo}>
                    {o.ev.cobranca && <CircleDollarSign className="size-3 shrink-0" />}<span className="truncate">{o.ev.titulo}</span>
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
      {/* horas */}
      <div ref={rolagem} className="relative h-[calc(100dvh-330px)] min-h-[420px] overflow-y-auto [scrollbar-width:thin]">
        <div className="grid" style={{ gridTemplateColumns: cols, height: 24 * 60 * PX_MIN }}>
          <div className="relative">
            {Array.from({ length: 23 }, (_, h) => (
              <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] text-tinta/45 tabular-nums" style={{ top: (h + 1) * 60 * PX_MIN }}>{String(h + 1).padStart(2, '0')}:00</span>
            ))}
          </div>
          {dias.map((d) => {
            const itens = colunasDoDia(doDia(d).filter((o) => o.dia === d))
            return (
              <div key={d} className="horas-coluna relative cursor-pointer border-l border-tinta/8"
                onClick={(e) => { const m = Math.floor(minDoPonteiro(e) / 30) * 30; acoes.novo({ dia: d, hora_inicio: deMinutos(m), hora_fim: deMinutos(Math.min(m + 60, 23 * 60 + 59)) }) }}
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; const m = minDoPonteiro(e, arraste.offsetMin); if (alvo?.d !== d || alvo.min !== m) setAlvo({ d, min: m }) }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setAlvo(null) }}
                onDrop={(e) => {
                  e.preventDefault(); setAlvo(null)
                  const o = ocs.find((x) => x.chave === e.dataTransfer.getData('text/plain'))
                  if (!o) return
                  if (diaInteiro(o.ev)) acoes.mover(o, d)
                  else acoes.mover(o, d, deMinutos(minDoPonteiro(e, arraste.offsetMin)))
                }}>
                {alvo?.d === d && <div className="pointer-events-none absolute inset-x-1 z-[3] rounded-lg border-2 border-dashed border-tinta/35 bg-tinta/[.04]" style={{ top: alvo.min * PX_MIN, height: 60 * PX_MIN }} />}
                {itens.map(({ o, ini, fim, col, cols: n }) => {
                  const cor = corDe(o.ev), alto = (fim - ini) * PX_MIN
                  const passou = d < hj || (d === hj && fim < agoraMin.min)
                  return (
                    <button key={o.chave} type="button" draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', o.chave); e.dataTransfer.effectAllowed = 'move'; arraste.offsetDias = 0
                        arraste.offsetMin = (e.clientY - e.currentTarget.getBoundingClientRect().top) / PX_MIN
                      }}
                      onClick={(e) => { e.stopPropagation(); acoes.abrir(o) }}
                      className={`evento-hora absolute z-[2] flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-[10px] border-l-[3px] px-1.5 py-[3px] text-left text-[12px] leading-tight text-tinta shadow-[0_1px_2px_rgba(0,0,0,.06)] transition hover:z-[4] hover:shadow-[0_8px_20px_-8px_rgba(0,0,0,.3)] ${passou ? 'opacity-60' : ''}`}
                      style={{
                        top: ini * PX_MIN + 1, height: Math.max(alto - 2, 18), left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${(1 / n) * 100}% - 4px)`,
                        borderLeftColor: cor.forte, background: `color-mix(in srgb, ${cor.forte} 16%, var(--fundo))`,
                      }}>
                      <span className="truncate font-semibold">{o.ev.titulo}</span>
                      {alto >= 34 && <span className="truncate text-[11px] text-tinta/60 tabular-nums">{hora(o.ev.hora_inicio)}{o.ev.hora_fim ? ` – ${hora(o.ev.hora_fim)}` : ''}</span>}
                      {alto >= 64 && o.ev.clientes?.nome && <span className="truncate text-[11px] text-tinta/50">{o.ev.clientes.nome}</span>}
                    </button>
                  )
                })}
                {d === agoraMin.dia && (
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 z-[5] h-0.5 bg-red-500" style={{ top: agoraMin.min * PX_MIN }}>
                    <i className="absolute -top-[5px] -left-[6px] size-3 rounded-full bg-red-500" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </Vidro>
  )
}

// ================================================================ vista: lista
function VistaLista({ ocs, acoes, de }: { ocs: Ocorrencia[]; acoes: Acoes; de: string }) {
  const hj = hoje()
  const dias: string[] = []
  for (const o of ocs) {
    const d = o.dia < de ? de : o.dia
    if (!dias.includes(d)) dias.push(d)
  }
  dias.sort()
  if (!dias.length) return <Cartao><Vazio gato="dormindo" acao={<Botao size="sm" onClick={() => acoes.novo({ dia: de })}><Plus />Marcar compromisso</Botao>}>Nada marcado nos próximos 60 dias.</Vazio></Cartao>
  return (
    <Vidro className="grid rounded-[28px] p-2 text-tinta sm:p-3">
      {dias.map((d) => (
        <div key={d} className="grid grid-cols-[64px_minmax(0,1fr)] gap-2 border-b border-tinta/6 py-2.5 last:border-b-0 sm:grid-cols-[120px_minmax(0,1fr)]">
          <div className="flex items-start gap-2 px-2 pt-1">
            <span className={`grid size-9 shrink-0 place-items-center rounded-full text-[17px] font-bold tabular-nums ${d === hj ? 'bg-tinta text-contra' : ''}`}>{Number(d.slice(8))}</span>
            <span className="pt-1 text-[11px] leading-tight font-semibold text-tinta/50 uppercase max-sm:hidden">{MESES_CURTO[Number(d.slice(5, 7)) - 1]} {d.slice(0, 4)}<br />{DIAS_CURTO[diaSemana(d)]}</span>
          </div>
          <div className="grid gap-1">
            <span className="px-2.5 text-[11px] font-semibold text-tinta/45 uppercase sm:hidden">{DIAS[diaSemana(d)]}, {MESES_CURTO[Number(d.slice(5, 7)) - 1]}</span>
            {ocs.filter((o) => (o.dia < de ? de : o.dia) === d).map((o) => <LinhaLista key={o.chave} o={o} acoes={acoes} />)}
          </div>
        </div>
      ))}
    </Vidro>
  )
}

function LinhaLista({ o, acoes }: { o: Ocorrencia; acoes: Acoes }) {
  const cor = corDe(o.ev)
  const quando = diaInteiro(o.ev) ? (o.fim > o.dia ? `Até ${diaMedio(o.fim)}` : 'Dia inteiro') : `${hora(o.ev.hora_inicio)}${o.ev.hora_fim ? ` – ${hora(o.ev.hora_fim)}` : ''}`
  return (
    <button type="button" onClick={() => acoes.abrir(o)}
      className="flex min-w-0 cursor-pointer items-center gap-3 rounded-[14px] px-2.5 py-2 text-left transition hover:bg-tinta/[.05]">
      <i className="size-2.5 shrink-0 rounded-full" style={{ background: cor.forte }} />
      <span className="w-[92px] shrink-0 text-[13px] text-tinta/55 tabular-nums">{quando}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold">{o.ev.cobranca && <CircleDollarSign className="mr-1 inline size-3.5 -translate-y-px" />}{o.ev.titulo}</span>
        {(o.ev.clientes?.nome || o.ev.local) && <span className="block truncate text-[12px] text-tinta/50">{[o.ev.clientes?.nome, o.ev.local && !/^https?:\/\//i.test(o.ev.local) ? o.ev.local : ''].filter(Boolean).join(' · ')}</span>}
      </span>
      {o.ev.repetir !== 'nao' && <Repeat aria-label="Repete" className="size-3.5 shrink-0 text-tinta/40" />}
    </button>
  )
}

// ================================================================ lateral (mini calendário e próximos)
function Lateral({ ref_, vista, irPara, versao, acoes, verCobrancas, setVerCobrancas }: {
  ref_: string; vista: Vista; irPara: (d: string) => void; versao: number; acoes: Acoes; verCobrancas: boolean; setVerCobrancas: (v: boolean) => void
}) {
  const [mes, setMes] = useState(inicioMes(ref_))
  useEffect(() => setMes(inicioMes(ref_)), [ref_])
  const hj = hoje()
  const [proximos, setProximos] = useState<Ocorrencia[] | null>(null)
  useEffect(() => {
    let vivo = true
    const ate = somaDias(hj, 30)
    API.listarEventos(hj, ate).then((r: any) => {
      if (!vivo || r.error) return
      const a = agora()
      setProximos(expandir(r.data, hj, ate).filter((o) => o.fim > hj || diaInteiro(o.ev) || minutos(o.ev.hora_fim || o.ev.hora_inicio!) >= a.min).slice(0, 6))
    })
    return () => { vivo = false }
  }, [versao, hj])
  const [de, ate] = periodo(vista, ref_)

  return (
    <aside className="grid gap-4 max-xl:hidden">
      <Cartao className="!p-4">
        <div className="mb-2 flex items-center justify-between">
          <strong className="pl-1 text-[15px]">{MESES[Number(mes.slice(5, 7)) - 1].replace(/^./, (c) => c.toUpperCase())} {mes.slice(0, 4)}</strong>
          <div className="flex gap-1">
            <button type="button" aria-label="Mês anterior" onClick={() => setMes(somaMeses(mes, -1))} className="grid size-7 cursor-pointer place-items-center rounded-full text-tinta/60 hover:bg-tinta/8 hover:text-tinta"><ChevronLeft className="size-4" /></button>
            <button type="button" aria-label="Próximo mês" onClick={() => setMes(somaMeses(mes, 1))} className="grid size-7 cursor-pointer place-items-center rounded-full text-tinta/60 hover:bg-tinta/8 hover:text-tinta"><ChevronRight className="size-4" /></button>
          </div>
        </div>
        <div className="grid grid-cols-7 text-center">
          {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x, i) => <span key={i} className="py-1 text-[11px] font-semibold text-tinta/40">{x}</span>)}
          {gradeMes(mes).map((d) => {
            const noPeriodo = (vista === 'semana' || vista === 'dia') && d >= de && d <= ate
            return (
              <button key={d} type="button" onClick={() => irPara(d)} aria-label={diaLongo(d)}
                className={`mx-auto grid size-8 cursor-pointer place-items-center rounded-full text-[12px] font-semibold tabular-nums transition
                  ${d === hj ? 'bg-tinta text-contra' : noPeriodo ? 'bg-tinta/10' : d.slice(0, 7) !== mes.slice(0, 7) ? 'text-tinta/30 hover:bg-tinta/8' : 'hover:bg-tinta/8'}
                  ${d === ref_ && d !== hj ? 'ring-2 ring-tinta/50' : ''}`}>
                {Number(d.slice(8))}
              </button>
            )
          })}
        </div>
      </Cartao>

      <Cartao className="!p-4" titulo="Próximos">
        {!proximos ? <Carregando /> : proximos.length ? (
          <div className="-mx-1.5 -mt-2 grid gap-0.5">
            {proximos.map((o) => {
              const cor = corDe(o.ev)
              return (
                <button key={o.chave} type="button" onClick={() => acoes.abrir(o)} className="flex cursor-pointer items-start gap-2.5 rounded-[12px] px-1.5 py-2 text-left transition hover:bg-tinta/[.05]">
                  <i className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: cor.forte }} />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold">{o.ev.titulo}</span>
                    <span className="block text-[12px] text-tinta/50">
                      {o.dia === hj ? 'Hoje' : o.dia === somaDias(hj, 1) ? 'Amanhã' : `${DIAS_CURTO[diaSemana(o.dia)]}, ${diaMedio(o.dia)}`}
                      {diaInteiro(o.ev) ? '' : ` · ${hora(o.ev.hora_inicio)}`}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        ) : <p className="text-[13px] text-tinta/45">Nada nos próximos 30 dias.</p>}
      </Cartao>

      <Cartao className="!p-4">
        <label className="flex cursor-pointer items-center gap-2.5 text-[14px] font-medium">
          <input type="checkbox" checked={verCobrancas} onChange={(e) => setVerCobrancas(e.target.checked)} className="size-[17px] accent-[var(--tinta)]" />
          Mostrar vencimentos de cobranças
        </label>
        <p className="mt-3 text-[12px] leading-relaxed text-tinta/45">
          Atalhos: <Tecla>T</Tecla> hoje, <Tecla>M</Tecla> mês, <Tecla>S</Tecla> semana, <Tecla>D</Tecla> dia, <Tecla>L</Tecla> lista, <Tecla>←</Tecla><Tecla>→</Tecla> andar, <Tecla>C</Tecla> novo compromisso.
        </p>
      </Cartao>
    </aside>
  )
}
const Tecla = ({ children }: { children: ReactNode }) => <kbd className="mx-px inline-grid min-w-[18px] place-items-center rounded-[5px] border border-tinta/15 bg-tinta/[.05] px-1 font-sans text-[11px] font-semibold text-tinta/70">{children}</kbd>

// ================================================================ detalhe do compromisso
let mostrarDetalhe: (o: Ocorrencia | null) => void = () => {}
function DetalheHost({ acoes }: { acoes: Acoes }) {
  const [o, setO] = useState<Ocorrencia | null>(null)
  const ultima = useRef(o)
  if (o) ultima.current = o
  const x = o || ultima.current
  useEffect(() => { mostrarDetalhe = setO; return () => { mostrarDetalhe = () => {} } }, [])
  const fechar = () => setO(null)
  const ev = x?.ev
  const link = ev?.local ? linkSeguro(ev.local) : ''
  const ehLink = Boolean(ev?.local && /^https?:\/\//i.test(ev.local.trim()) && link)
  const reuniao = ehLink && /meet\.google|zoom\.us|teams\.(microsoft|live)|whereby|jitsi/i.test(link)
  return (
    <GlassDialog open={Boolean(o)} onOpenChange={(v) => { if (!v) fechar() }}>
      <GlassDialogContent className="!w-[min(32rem,calc(100%-1.5rem))] text-tinta">
        {x && ev && <>
          <div className="flex items-start gap-3">
            <i className="mt-2 size-3.5 shrink-0 rounded-[4px]" style={{ background: corDe(ev).forte }} />
            <div className="min-w-0 flex-1">
              <GlassDialogTitle className="break-words">{ev.cobranca ? `Vencimento: ${ev.cobranca.cliente_nome}` : ev.titulo}</GlassDialogTitle>
              <GlassDialogDescription className="!mt-1">{textoQuando(x)}</GlassDialogDescription>
            </div>
            <button type="button" aria-label="Fechar" onClick={fechar} className="-mt-1 -mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-tinta/50 hover:bg-tinta/8 hover:text-tinta"><X className="size-4" /></button>
          </div>
          <div className="grid gap-2.5 pl-[26px] text-[14px]">
            {ev.cobranca ? <>
              <Info icone={<CircleDollarSign />}><b>{brl(ev.cobranca.valor)}</b> · {ev.cobranca.descricao} · {corDe(ev).nome}</Info>
              <a href="#/cobrancas" onClick={fechar} className="font-semibold underline decoration-[#8fd61f] decoration-2 underline-offset-4 dark:decoration-[#b8f34a]">Abrir em Cobranças</a>
            </> : <>
              {ev.repetir !== 'nao' && <Info icone={<Repeat />}>{textoRepeticao(ev)}</Info>}
              {ev.local && <Info icone={reuniao ? <Video /> : <MapPin />}>
                {ehLink ? <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 font-semibold break-all underline decoration-tinta/30 underline-offset-4 hover:decoration-tinta">
                  {reuniao ? 'Entrar na reunião' : ev.local}<ExternalLink className="size-3.5 shrink-0" /></a> : ev.local}
              </Info>}
              {ev.cliente_id && ev.clientes?.nome && <Info icone={<UserRound />}><a href={`#/clientes/${ev.cliente_id}`} onClick={fechar} className="font-semibold hover:underline">{ev.clientes.nome}</a></Info>}
              <Info icone={<Users />}>{ev.responsavel ? nomeSocio(ev.responsavel) || 'Um dos sócios' : 'Os dois sócios'}</Info>
              {ev.descricao && <Info icone={<AlignLeft />}><span className="whitespace-pre-wrap break-words text-tinta/80">{ev.descricao}</span></Info>}
            </>}
          </div>
          {!ev.cobranca && (
            <GlassDialogFooter>
              <GlassDialogClose variant="destructive" onClick={async (e) => { e.preventDefault(); if (await acoes.apagar(x)) fechar() }}><Trash2 className="size-4" />Apagar</GlassDialogClose>
              <GlassDialogClose variant="solid" className="!bg-tinta !text-contra" onClick={() => { fechar(); acoes.editar(x) }}><Pencil className="size-4" />Editar</GlassDialogClose>
            </GlassDialogFooter>
          )}
        </>}
      </GlassDialogContent>
    </GlassDialog>
  )
}
const Info = ({ icone, children }: { icone: ReactNode; children: ReactNode }) => (
  <div className="relative min-w-0 leading-snug"><span className="absolute top-0.5 -left-[26px] text-tinta/45 [&>svg]:size-4">{icone}</span>{children}</div>
)

// ================================================================ escolha (só este / todos)
type Opcao = { v: string; rotulo: string; principal?: boolean; perigo?: boolean }
type Pergunta = { titulo: string; msg: string; opcoes: Opcao[]; responder: (v: string | null) => void }
let abrirEscolha: (p: Pergunta | null) => void = () => {}
const escolher = (titulo: string, msg: string, opcoes: Opcao[]) => new Promise<string | null>((responder) => abrirEscolha({ titulo, msg, opcoes, responder }))
function EscolhaHost() {
  const [p, setP] = useState<Pergunta | null>(null)
  const ultima = useRef(p)
  if (p) ultima.current = p
  const q = p || ultima.current
  useEffect(() => { abrirEscolha = setP; return () => { abrirEscolha = () => {} } }, [])
  const responder = (v: string | null) => { p?.responder(v); setP(null) }
  return (
    <GlassDialog alert open={Boolean(p)} onOpenChange={(o) => { if (!o) responder(null) }}>
      <GlassDialogContent className="text-tinta">
        {q && <>
          <GlassDialogTitle>{q.titulo}</GlassDialogTitle>
          <GlassDialogDescription>{q.msg}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => responder(null)}>Voltar</GlassDialogClose>
            {q.opcoes.map((o) => (
              <GlassDialogClose key={o.v} variant={o.perigo ? 'destructive' : o.principal ? 'solid' : 'quiet'} className={o.principal && !o.perigo ? '!bg-tinta !text-contra' : ''} onClick={() => responder(o.v)}>{o.rotulo}</GlassDialogClose>
            ))}
          </GlassDialogFooter>
        </>}
      </GlassDialogContent>
    </GlassDialog>
  )
}

// ================================================================ formulário
async function formEvento(o: Ocorrencia | null, pre: Partial<Evento>, salvar: (o: Ocorrencia | null, p: Partial<Evento>) => Promise<string | void>) {
  const [r, socios] = await Promise.all([API.listarClientes({}), carregarSocios()])
  if (r.error) return avisar(r.error.message, 'erro')
  // sem horário escolhido: próxima hora cheia, por 1 hora
  const a = agora()
  const h0 = Math.min(23 * 60, (Math.floor(a.min / 60) + 1) * 60)
  const ini = pre.id ? pre : { hora_inicio: deMinutos(h0), hora_fim: deMinutos(Math.min(h0 + 60, 23 * 60 + 59)), ...pre }
  abrirJanela({
    titulo: o ? 'Editar compromisso' : 'Novo compromisso',
    textoBotao: o ? 'Salvar' : 'Marcar',
    corpo: <CamposEvento e={ini} socios={socios} clientes={r.data as any[]} />,
    aoEnviar: async (form) => {
      const f = new FormData(form)
      const txt = (k: string) => { const v = String(f.get(k) ?? '').trim(); return v === '' ? null : v }
      const inteiro = f.get('dia_inteiro') === 'on'
      const dia = txt('dia')!
      const p: Partial<Evento> = {
        titulo: txt('titulo')!, descricao: txt('descricao'), local: txt('local'), dia,
        dia_fim: inteiro && txt('dia_fim') && txt('dia_fim')! > dia ? txt('dia_fim') : null,
        hora_inicio: inteiro ? null : txt('hora_inicio'), hora_fim: inteiro ? null : txt('hora_fim'),
        cor: (txt('cor') || 'grafite') as Cor, repetir: (txt('repetir') || 'nao') as Repetir,
        cliente_id: txt('cliente_id'), responsavel: txt('responsavel'),
      }
      p.repetir_ate = p.repetir === 'nao' ? null : txt('repetir_ate')
      if (!p.titulo) return 'Dê um nome ao compromisso.'
      if (!inteiro && !p.hora_inicio) return 'Escolha o horário de início (ou marque "Dia inteiro").'
      if (p.hora_inicio && p.hora_fim && p.hora_fim <= p.hora_inicio) return 'O horário de fim precisa ser depois do início.'
      if (inteiro && txt('dia_fim') && txt('dia_fim')! < dia) return 'O último dia precisa ser igual ou depois do primeiro.'
      if (p.repetir_ate && p.repetir_ate < dia) return 'A repetição precisa terminar depois do primeiro dia.'
      if (p.repetir === 'nao') p.excecoes = []
      return salvar(o, p)
    },
  })
}

function CamposEvento({ e, socios, clientes }: { e: Partial<Evento>; socios: { user_id: string; nome: string }[]; clientes: any[] }) {
  // existente: dia inteiro se não tem hora; novo: só se veio pedido assim (linha "dia todo" da semana)
  const [inteiro, setInteiro] = useState(e.id ? !e.hora_inicio : e.hora_inicio === null)
  const [dia, setDia] = useState(e.dia || hoje())
  const [repetir, setRepetir] = useState<Repetir>(e.repetir || 'nao')
  const [cor, setCor] = useState<Cor>(e.cor || 'grafite')
  const [ini, setIni] = useState(hora(e.hora_inicio))
  const [fim, setFim] = useState(hora(e.hora_fim))
  const nDia = Number(dia.slice(8, 10)), nMes = Number(dia.slice(5, 7)) - 1
  const opcoesRepetir: [Repetir, string][] = [
    ['nao', 'Não se repete'], ['diario', 'Todo dia'],
    ['semanal', `Toda semana, ${['aos domingos', 'às segundas', 'às terças', 'às quartas', 'às quintas', 'às sextas', 'aos sábados'][diaSemana(dia)]}`],
    ['mensal', `Todo mês, no dia ${nDia}`], ['anual', `Todo ano, em ${nDia} de ${MESES[nMes]}`],
  ]
  // mudou o início: o fim anda junto, mantendo a duração (como no Google)
  const mudarIni = (v: string) => {
    if (ini && fim && v) { const dur = minutos(fim) - minutos(ini); if (dur > 0) setFim(deMinutos(Math.min(minutos(v) + dur, 23 * 60 + 59))) }
    setIni(v)
  }
  const rot = 'grid min-w-0 gap-1.5 text-[13px] font-medium text-tinta/65'
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <input name="titulo" required autoFocus defaultValue={e.titulo || ''} placeholder="Adicionar título" aria-label="Título" maxLength={200}
        className="border-b-2 border-tinta/10 bg-transparent px-1 pt-1 pb-2 text-[22px] font-bold tracking-tight text-tinta outline-none transition placeholder:text-tinta/30 focus:border-tinta/60 sm:col-span-2" />
      <label className={rot}>Dia *<input type="date" name="dia" required value={dia} onChange={(x) => setDia(x.target.value || dia)} className={classeCampo} /></label>
      <label className="flex items-center gap-2.5 self-end pb-3 text-sm font-medium text-tinta">
        <input type="checkbox" name="dia_inteiro" checked={inteiro} onChange={(x) => setInteiro(x.target.checked)} className="size-[18px] accent-[var(--tinta)]" /> Dia inteiro
      </label>
      {inteiro ? (
        <label className={`${rot} sm:col-span-2`}>Até o dia (para vários dias)
          <input type="date" name="dia_fim" min={dia} defaultValue={e.dia_fim || ''} className={classeCampo} />
        </label>
      ) : <>
        <label className={rot}>Começa *<input type="time" name="hora_inicio" required step={300} value={ini} onChange={(x) => mudarIni(x.target.value)} className={classeCampo} /></label>
        <label className={rot}>Termina<input type="time" name="hora_fim" step={300} value={fim} onChange={(x) => setFim(x.target.value)} className={classeCampo} /></label>
      </>}
      <label className={rot}>Repetir
        <select name="repetir" value={repetir} onChange={(x) => setRepetir(x.target.value as Repetir)} className={classeCampo}>
          {opcoesRepetir.map(([v, l]) => <option key={v} value={v} className="bg-contra">{l}</option>)}
        </select>
      </label>
      {repetir !== 'nao'
        ? <label className={rot}>Repetir até (vazio = sempre)<input type="date" name="repetir_ate" min={dia} defaultValue={e.repetir_ate || ''} className={classeCampo} /></label>
        : <span className="max-sm:hidden" />}
      <fieldset className="grid gap-1.5 sm:col-span-2">
        <legend className="mb-1.5 text-[13px] font-medium text-tinta/65">Cor</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CORES) as Cor[]).map((c) => (
            <label key={c} title={CORES[c].nome} className="cursor-pointer">
              <input type="radio" name="cor" value={c} checked={cor === c} onChange={() => setCor(c)} className="peer sr-only" aria-label={CORES[c].nome} />
              <span className="grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-[var(--fundo)] transition peer-checked:ring-2 peer-checked:ring-tinta/70 peer-focus-visible:ring-2 peer-focus-visible:ring-tinta/40 hover:scale-110"
                style={{ background: CORES[c].forte }}>
                {cor === c && <i className="size-2.5 rounded-full" style={{ background: CORES[c].texto }} />}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className={rot}>Quem vai
        <select name="responsavel" defaultValue={e.responsavel || ''} className={classeCampo}>
          <option value="" className="bg-contra">Os dois</option>
          {socios.map((s) => <option key={s.user_id} value={s.user_id} className="bg-contra">{s.nome}</option>)}
        </select>
      </label>
      <label className={rot}>Cliente
        <select name="cliente_id" defaultValue={e.cliente_id || ''} className={classeCampo}>
          <option value="" className="bg-contra">Nenhum</option>
          {clientes.map((c) => <option key={c.id} value={c.id} className="bg-contra">{c.nome}</option>)}
        </select>
      </label>
      <label className={`${rot} sm:col-span-2`}>Local ou link da reunião
        <input name="local" defaultValue={e.local || ''} maxLength={500} placeholder="Ex.: https://meet.google.com/... ou Av. Paulista, 1000" className={classeCampo} />
      </label>
      <label className={`${rot} sm:col-span-2`}>Detalhes
        <textarea name="descricao" defaultValue={e.descricao || ''} maxLength={5000} placeholder="Pauta, o que levar, observações..." className={`${classeCampo} min-h-20`} />
      </label>
    </div>
  )
}
