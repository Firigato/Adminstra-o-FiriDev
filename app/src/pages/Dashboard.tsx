import { ArrowUpRight, BadgeDollarSign, Eye, EyeOff, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { API } from '@/lib/api'
import { brl, curto, data, fimMes, hoje, MES_CURTO, MESES, maiuscula, nomeMes, somaMes } from '@/lib/fmt'
import { Gato } from '@/gato'
import { Porquinho } from '@/porquinho'
import { META } from '@/lib/meta'
import { alternarOculto, useOculto } from '@/lib/oculto'
import type { CSSProperties } from 'react'
import { Vidro, Botao, BotaoIcone, Carregando, Cartao, Falha, Grade, Kpi, Selo, Topo, useDados, Variacao, Vazio } from '@/ui'
import { carregarSocios, formCobranca, nomesSocios, TabelaCobrancas } from './comum'

type Mes = { mes: string; receita: number; custos: number; lucro: number; lucro_por_socio: number }

export function Dashboard() {
  const ym = hoje().slice(0, 7)
  const d = useDados(async () => {
    const [res, hist, doMes, atrasadas, , eu, tarefas, total] = await Promise.all([
      API.painelResumo(), API.resumoMensal(`${somaMes(ym, -5)}-01`, fimMes(ym)),
      API.listarCobrancas({ de: `${ym}-01`, ate: fimMes(somaMes(ym, 1)) }), API.listarCobrancas({ situacao: 'atrasado' }), carregarSocios(),
      API.quemSouEu(), API.listarTarefas(hoje()), API.totalRecebido(),
    ])
    const error = res.error || hist.error || doMes.error || atrasadas.error
    return { data: error ? null : { r: res.data, hist: hist.data, doMes: doMes.data, atrasadas: atrasadas.data, nome: eu.data?.nome || '', tarefas: (tarefas.data || []) as any[], total: total.error ? null : Number(total.data) }, error }
  }, [])

  const topo = <Topo titulo="Dashboard" acoes={<Botao tom="principal" onClick={() => formCobranca(undefined, d.recarregar)}><Plus />Cobrança</Botao>} />
  if (d.carregando && !d.data) return <>{topo}<Carregando /></>
  if (d.error || !d.data) return <>{topo}<Cartao><Falha erro={d.error!} tentar={d.recarregar} /></Cartao></>
  const { r, hist, doMes, atrasadas, nome, tarefas, total } = d.data
  const proximos = [...atrasadas, ...doMes.filter((k: any) => k.situacao === 'pendente')].slice(0, 8)
  const nomes = nomesSocios().join(' e ') || 'cada sócio'

  return (
    <>
      <Saudacao nome={nome} tarefas={tarefas} atrasadas={atrasadas.length} acao={<div className="flex flex-wrap gap-2"><a href="#/venda" className="venda-botao flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-extrabold"><BadgeDollarSign className="size-[18px]" />Nova venda</a><Botao onClick={() => formCobranca(undefined, d.recarregar)}><Plus />Cobrança</Botao><BotaoOculto /></div>} />
      <div className="grid gap-4">
        <Grade>
          <Kpi destaque rotulo={`Lucro de ${MESES[Number(ym.slice(5)) - 1]}`} valor={brl(r.lucro)} extra={<Variacao atual={r.lucro} anterior={r.lucro_mes_anterior} />} />
          <Kpi rotulo={`Para cada sócio (÷ ${r.numero_socios})`} valor={brl(r.lucro_por_socio)} extra={nomes} />
          <Kpi rotulo="Recebido no mês" valor={brl(r.receita)} extra={<Variacao atual={r.receita} anterior={r.receita_mes_anterior} />} />
          <Kpi alerta={r.atrasado_qtd > 0} rotulo="Atrasado" valor={brl(r.atrasado_total)} extra={`${r.atrasado_qtd} cobrança(s)`} />
        </Grade>
        {total != null && <CartaoMeta total={total} />}
        <Grade cols="dash">
          <Cartao titulo="Receita x custos" acao={<BotaoIcone rotulo="Ver custos e lucro" href="#/custos"><ArrowUpRight className="size-[18px]" /></BotaoIcone>}>
            <GraficoBarras meses={hist} />
          </Cartao>
          <Cartao><Calendario ym={ym} cobrancas={doMes.filter((k: any) => k.vencimento.startsWith(ym))} /></Cartao>
        </Grade>
        <Grade>
          <Kpi rotulo="A receber no mês" valor={brl(r.a_receber_mes)} />
          <Kpi rotulo="Custos do mês" valor={brl(r.custos)} extra={<Variacao atual={r.custos} anterior={r.custos_mes_anterior} invertido />} />
          <Kpi rotulo="Receita recorrente / mês" valor={brl(r.receita_recorrente_mensal)} />
          <Kpi rotulo="Clientes ativos" valor={r.clientes_ativos} extra={`${r.clientes_novos_mes} novo(s) este mês`} />
        </Grade>
        <Cartao titulo="Próximos pagamentos" acao={<Botao size="sm" onClick={() => { location.hash = '#/cobrancas' }}>Ver todas</Botao>}>
          {proximos.length ? <TabelaCobrancas lista={proximos} comCliente depois={d.recarregar} /> : <Vazio gato="feliz" item="coracao">Nada pendente. Tudo em dia.</Vazio>}
        </Cartao>
      </div>
    </>
  )
}

// Barras agrupadas receita x custos, com dica ao passar o mouse (ou tocar).
export function GraficoBarras({ meses }: { meses: Mes[] }) {
  const [dica, setDica] = useState<{ i: number; x: number; y: number } | null>(null)
  const estreito = typeof window !== 'undefined' && window.innerWidth < 700
  const W = estreito ? 360 : 640, H = estreito ? 220 : 280, esq = 40, dir = 8, topo = 14, base = 30
  const max = Math.max(1, ...meses.flatMap((m) => [Number(m.receita), Number(m.custos)]))
  const passo = [1, 2, 2.5, 5, 10].map((f) => f * 10 ** Math.floor(Math.log10(max / 4))).find((s) => max / s <= 4) || max / 4
  const teto = Math.ceil(max / passo) * passo
  const y = (v: number) => topo + (H - topo - base) * (1 - v / teto)
  const lg = (W - esq - dir) / meses.length
  const bw = Math.min(26, lg / 3.2)
  const atual = hoje().slice(0, 7)
  const barra = (x: number, v: number, cor: string) => {
    const yy = y(v), h = H - base - yy, r = Math.min(4, h, bw / 2)
    if (h <= 0) return null
    return <path className="barra-cresce" style={{ animationDelay: `${0.15 + x / W * 0.5}s` }} fill={cor} d={`M${x},${H - base} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${H - base} Z`} />
  }
  const linhas: number[] = []
  for (let v = 0; v <= teto + 1e-9; v += passo) linhas.push(v)
  const m = dica ? meses[dica.i] : null
  return (
    <div className="relative" role="img" aria-label={`Receita e custos dos últimos ${meses.length} meses`} onMouseLeave={() => setDica(null)}>
      <div className="mb-2 flex gap-4 text-[13px] text-tinta/60">
        <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-tinta" />Receita</span>
        <span><i className="mr-1.5 inline-block size-2.5 rounded-[3px] bg-[#6b6e78]" />Custos</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="block overflow-visible">
        {linhas.map((v) => <g key={v}><line x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} stroke="rgb(var(--tinta-rgb)/.07)" />
          <text x={esq - 8} y={y(v) + 4} textAnchor="end" className="valor fill-tinta/45 text-[12px]">{curto(v)}</text></g>)}
        {meses.map((mm, i) => {
          const cx = esq + lg * i + lg / 2
          const k = mm.mes.slice(0, 7)
          return (
            <g key={mm.mes} onMouseMove={(e) => { const b = (e.currentTarget.ownerSVGElement!.parentElement!).getBoundingClientRect(); setDica({ i, x: e.clientX - b.left, y: e.clientY - b.top }) }}
              onClick={(e) => { const b = (e.currentTarget.ownerSVGElement!.parentElement!).getBoundingClientRect(); setDica({ i, x: e.clientX - b.left, y: e.clientY - b.top }) }}>
              <rect x={cx - lg / 2} y={topo} width={lg} height={H - topo} fill={dica?.i === i ? 'rgb(var(--tinta-rgb)/.05)' : 'transparent'} rx={10} />
              {barra(cx - bw - 1, Number(mm.receita), 'var(--tinta)')}{barra(cx + 1, Number(mm.custos), '#6b6e78')}
              <text x={cx} y={H - 8} textAnchor="middle" className={`text-[12px] ${k === atual ? 'fill-tinta font-bold' : 'fill-tinta/45'}`}>{MES_CURTO[Number(k.slice(5, 7)) - 1]}</text>
            </g>
          )
        })}
      </svg>
      {m && dica && (
        <div className="pointer-events-none absolute z-10 rounded-2xl border border-tinta/15 bg-contra/85 px-3.5 py-2.5 text-[13px] whitespace-nowrap text-tinta shadow-xl backdrop-blur-xl"
          style={{ left: Math.max(0, Math.min(dica.x + 12, 9999)), top: Math.max(0, dica.y - 110), transform: dica.x > 260 ? 'translateX(calc(-100% - 24px))' : undefined }}>
          <strong className="mb-0.5 block">{MES_CURTO[Number(m.mes.slice(5, 7)) - 1]}/{m.mes.slice(0, 4)}</strong>
          <div className="valor">Receita {brl(m.receita)}<br />Custos {brl(m.custos)}<br />Lucro {brl(m.lucro)}<br />Cada sócio {brl(m.lucro_por_socio)}</div>
        </div>
      )}
    </div>
  )
}

function Calendario({ ym, cobrancas }: { ym: string; cobrancas: any[] }) {
  const [dia, setDia] = useState<string | null>(null)
  const ano = Number(ym.slice(0, 4)), mm = Number(ym.slice(5, 7))
  const primeiro = new Date(ano, mm - 1, 1).getDay()
  const dias = new Date(ano, mm, 0).getDate()
  const hj = hoje()
  const porDia: Record<number, any[]> = {}
  for (const k of cobrancas) (porDia[Number(k.vencimento.slice(8, 10))] ||= []).push(k)
  const lista = dia ? cobrancas.filter((k) => k.vencimento === dia)
    : cobrancas.filter((k) => k.situacao === 'pendente' && k.vencimento >= hj).slice(0, 4)
  const cor = { atrasado: 'bg-red-400 shadow-[0_0_8px_#f87171]', pendente: 'bg-tinta/70', pago: 'bg-emerald-400' } as Record<string, string>
  return (
    <div className="text-tinta">
      <h2 className="mb-4 text-[17px] font-semibold tracking-tight">{maiuscula(nomeMes(ym))}</h2>
      <div className="grid grid-cols-7 gap-1 text-center">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x, i) => <span key={i} className="py-1 text-xs text-tinta/45">{x}</span>)}
        {Array.from({ length: primeiro }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: dias }, (_, i) => {
          const d = i + 1, iso = `${ym}-${String(d).padStart(2, '0')}`, ks = porDia[d] || []
          const tipo = ks.some((k) => k.situacao === 'atrasado') ? 'atrasado' : ks.some((k) => k.situacao === 'pendente') ? 'pendente' : ks.length ? 'pago' : ''
          const eHoje = iso === hj
          return (
            <button key={d} type="button" style={{ animationDelay: `${0.1 + i * 0.012}s` }} onClick={() => setDia(dia === iso ? null : iso)} aria-label={`${d}${ks.length ? `, ${ks.length} vencimento(s)` : ''}`}
              className={`dia-entra relative cursor-pointer rounded-2xl border pt-2 pb-3 text-sm font-medium transition ${eHoje ? 'border-tinta/70 bg-tinta text-contra shadow-[0_6px_18px_-6px_rgb(var(--tinta-rgb)/.5)]' : 'border-transparent hover:bg-tinta/8'} ${dia === iso ? '!border-tinta/60' : ''}`}>
              {d}{tipo && <i className={`absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full ${eHoje && tipo === 'pendente' ? 'bg-contra' : cor[tipo]}`} />}
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-tinta/45">
        <span><i className="mr-1 inline-block size-1.5 rounded-full bg-tinta/70" />A vencer</span>
        <span><i className="mr-1 inline-block size-1.5 rounded-full bg-red-400" />Atrasado</span>
        <span><i className="mr-1 inline-block size-1.5 rounded-full bg-emerald-400" />Pago</span>
      </div>
      <h3 className="mt-4 mb-2 text-sm font-semibold">{dia ? `Vencimentos em ${data(dia)}` : 'Próximos vencimentos'}</h3>
      {lista.length ? lista.map((k) => (
        <div key={k.id} className="flex justify-between gap-2.5 border-t border-tinta/6 py-2.5">
          <div><div className="font-semibold">{k.cliente_nome}</div><div className="text-[13px] text-tinta/45">{data(k.vencimento)} · {k.descricao}</div></div>
          <div className="grid justify-items-end gap-1 text-right"><strong className="valor">{brl(k.valor)}</strong><Selo v={k.situacao} /></div>
        </div>
      )) : <p className="text-[13px] text-tinta/45">Nenhum vencimento.</p>}
    </div>
  )
}

// botão de olho: esconde todo valor em dinheiro do site
function BotaoOculto() {
  const oculto = useOculto()
  return <Botao onClick={alternarOculto} aria-pressed={oculto}>{oculto ? <Eye /> : <EyeOff />}{oculto ? 'Mostrar valores' : 'Esconder valores'}</Botao>
}

// ---------------------------------------------------------------- saudação com o gatinho
function Saudacao({ nome, tarefas, atrasadas, acao }: { nome: string; tarefas: any[]; atrasadas: number; acao: ReactNode }) {
  const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' })) % 24
  const oi = h < 5 ? 'Madrugando' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  const pendentes = tarefas.filter((t) => t.status !== 'feito').length
  const feitas = tarefas.length - pendentes
  const linkT = pendentes ? <a href="#/tarefas" className="font-semibold text-tinta underline decoration-[#8fd61f] decoration-2 underline-offset-4 dark:decoration-[#b8f34a]">{pendentes} tarefa{pendentes > 1 ? 's' : ''} pra fazer</a> : null
  const linkA = atrasadas ? <a href="#/cobrancas" className="font-semibold text-red-600 underline decoration-2 underline-offset-4 dark:text-red-400">{atrasadas} cobrança{atrasadas > 1 ? 's' : ''} atrasada{atrasadas > 1 ? 's' : ''}</a> : null
  const frase = linkT && linkA ? <>Hoje tem {linkT} e {linkA}.</>
    : linkT ? <>Hoje tem {linkT}.</>
    : linkA ? <>{feitas ? 'Tarefas de hoje feitas. ' : ''}Falta resolver {linkA}.</>
    : feitas ? 'Tarefas de hoje feitas e nada atrasado. O gatinho aprova.' : 'Tudo em dia por aqui. O gatinho aprova.'
  const humor = !pendentes && !atrasadas ? 'feliz' : 'digitando'
  return (
    <Vidro className="relative mb-4 flex items-center gap-4 overflow-hidden rounded-[30px] px-6 pt-6 pb-0 text-tinta sm:px-8 max-sm:flex-col max-sm:items-start">
      <div className="grid flex-1 gap-2 pb-6 sm:pb-8">
        <h1 className="text-[30px] leading-[1.05] font-extrabold tracking-[-0.045em] sm:text-[44px]">
          {oi}{nome ? `, ${nome}` : ''}<span className="text-[#8fd61f] dark:text-[#b8f34a]">.</span>
        </h1>
        <p className="text-[15px] text-tinta/60 sm:text-base">
          {frase}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">{acao}</div>
      </div>
      <Gato humor={humor} item={humor === 'feliz' ? 'estrela' : 'notebook'} tamanho={humor === 'feliz' ? 220 : 170} className="-mb-[26px] shrink-0 self-end max-sm:self-center" rotulo="Gatinho da FiriDev" />
    </Vidro>
  )
}

// Porquinho da meta: soma de tudo que já entrou x meta (lib/meta.ts)
function CartaoMeta({ total }: { total: number }) {
  const p = Math.min(1, total / META.valor), falta = Math.max(0, META.valor - total)
  return (
    <Vidro className="flex flex-col items-center gap-5 overflow-hidden rounded-[28px] p-5 sm:flex-row sm:p-6">
      <Porquinho de={0} ate={p} tamanho={170} cheio={total >= META.valor} className="shrink-0" />
      <div className="grid w-full min-w-0 gap-2">
        <span className="text-[13px] font-semibold text-tinta/55">Meta FiriDev · tudo que já entrou</span>
        <strong className="text-[30px] leading-none font-black tracking-[-0.05em] tabular-nums sm:text-[38px]">
          <span className="valor inline-block">{brl(total)}</span> <span className="text-[17px] font-bold tracking-[-0.02em] text-tinta/40">de {brl(META.valor)}</span>
        </strong>
        <div className="mt-1 h-3 overflow-hidden rounded-full bg-tinta/10">
          <span className="meta-barra block h-full w-full rounded-full bg-[#b8f34a]" style={{ '--p0': 0, '--p1': p, '--enche': '.25s' } as CSSProperties} />
        </div>
        <p className="text-[14px] font-semibold">
          {falta > 0 ? <>Faltam <span className="valor inline-block text-[#5d8f12] dark:text-[#b8f34a]">{brl(falta)}</span> pra encher o porquinho ({Math.floor(p * 100)}%).</>
            : <>Porquinho cheio! Meta batida.</>}
        </p>
      </div>
    </Vidro>
  )
}
